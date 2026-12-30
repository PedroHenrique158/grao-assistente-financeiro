import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Download, Trash2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { deleteAccount, exportAll, exportCsv } from "@/lib/account";
import { todayBR } from "@/lib/finance";

const WORD = "excluir";

function save(content: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Privacidade, cópia dos dados e exclusão da conta. */
export function AccountData({
  email,
  onClearChat,
}: {
  email: string | undefined;
  onClearChat: () => void;
}) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState("");

  async function download(kind: "csv" | "json") {
    setBusy(true);
    try {
      if (kind === "csv")
        save(await exportCsv(supabase), "text/csv", `grao-lancamentos-${todayBR()}.csv`);
      else {
        const all = await exportAll(supabase, email);
        save(JSON.stringify(all, null, 2), "application/json", `grao-dados-${todayBR()}.json`);
      }
    } catch (e) {
      console.error("export failed", e);
      toast.error("Não consegui preparar o arquivo. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    if (!(await deleteAccount(supabase))) {
      setBusy(false);
      toast.error("Não consegui excluir a conta. Nada foi apagado.");
      return;
    }
    // A conta já não existe: aqui basta esquecer a sessão neste aparelho.
    await supabase.auth.signOut({ scope: "local" });
    await navigate({ to: "/" });
    qc.clear();
    toast.success("Conta e dados excluídos.");
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Privacidade e seus dados</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-base">
          <p>
            Outros usuários não veem o que é seu. Para eu responder, suas mensagens e os dados que a
            resposta precisar passam por um serviço de IA externo.{" "}
            <Link
              to="/privacidade"
              className="underline decoration-input underline-offset-4 hover:decoration-primary"
            >
              Ver tudo sobre privacidade
            </Link>
          </p>
          <div className="grid gap-3">
            <Button variant="outline" size="lg" disabled={busy} onClick={() => download("csv")}>
              <Download className="size-5" aria-hidden /> Baixar lançamentos
            </Button>
            <Button variant="outline" size="lg" disabled={busy} onClick={() => download("json")}>
              <Download className="size-5" aria-hidden /> Baixar tudo
            </Button>
            <Button variant="outline" size="lg" className="px-4" onClick={onClearChat}>
              <Trash2 className="size-5" aria-hidden /> Apagar histórico da conversa
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Os lançamentos abrem no Excel. “Baixar tudo” inclui também conversa, contas e metas.
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Excluir conta</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-base">
          <p>Apaga sua conta, seus lançamentos, contas, metas e conversas. Não tem volta.</p>
          <AlertDialog onOpenChange={() => setTyped("")}>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                size="lg"
                className="w-full text-destructive hover:border-destructive"
              >
                Excluir minha conta
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="w-[calc(100%-2rem)] rounded-3xl">
              <form
                className="grid gap-5"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (typed.trim().toLowerCase() === WORD && !busy) void remove();
                }}
              >
                <AlertDialogHeader>
                  <AlertDialogTitle>Excluir a conta e todos os dados?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Não dá para recuperar depois. Se quiser uma cópia, cancele e baixe antes.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <div className="grid gap-2">
                  <Label htmlFor="confirma">Digite “{WORD}” para confirmar</Label>
                  <Input
                    id="confirma"
                    className="h-12"
                    autoComplete="off"
                    autoCapitalize="none"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                  />
                </div>
                <AlertDialogFooter className="gap-3 sm:space-x-0">
                  <AlertDialogCancel className="mt-0 h-11" disabled={busy}>
                    Cancelar
                  </AlertDialogCancel>
                  <Button
                    type="submit"
                    variant="destructive"
                    size="lg"
                    disabled={busy || typed.trim().toLowerCase() !== WORD}
                  >
                    {busy ? "Excluindo…" : "Excluir de vez"}
                  </Button>
                </AlertDialogFooter>
              </form>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </>
  );
}
