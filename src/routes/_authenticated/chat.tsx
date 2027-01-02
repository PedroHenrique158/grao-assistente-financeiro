import { createFileRoute } from "@tanstack/react-router";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, Pencil, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { Conversation, ConversationContent, ConversationEmptyState, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputFooter, PromptInputSubmit, PromptInputTextarea } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";
import { AgentAvatar } from "@/components/Logo";
import { VoiceButton } from "@/components/VoiceButton";
import { chatErrorText, MAX_MESSAGE_CHARS } from "@/lib/chat-limits";
import { fetchTransactionsByIds } from "@/lib/data";
import { CATEGORIES, formatBRL, formatDateBR, inputBRL, parseBRL, type Category, type Transaction } from "@/lib/finance";
import { deleteTransaction, updateTransaction } from "@/lib/mutations";

export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({ meta: [{ title: "Conversar — Grão" }] }),
  component: ChatPage,
});

function ChatPage() {
  const { user } = Route.useRouteContext();
  const history = useQuery({
    queryKey: ["chat-history", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chat_messages")
        .select("message")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []).map((r) => r.message as unknown as UIMessage).reverse();
    },
    // Relê ao voltar para a tela, mas nunca troca as mensagens durante a conversa.
    staleTime: Infinity,
    gcTime: 0,
  });
  if (history.isPending) return <div className="p-6"><Shimmer>Carregando conversa…</Shimmer></div>;
  if (history.isError)
    return (
      <div role="alert" className="space-y-3 p-6">
        <p>Não consegui carregar sua conversa.</p>
        <Button size="lg" onClick={() => history.refetch()}>Tentar de novo</Button>
      </div>
    );
  return <ChatWindow initial={history.data} />;
}

const QUICK = ["Gastei R$ 45 no almoço hoje", "Recebi meu salário de R$ 3.500", "Quanto posso gastar hoje?", "Quanto gastei este mês?", "Me dê uma dica de economia"];

type ToolPart = { type: string; state?: string; input?: Record<string, unknown>; output?: Record<string, unknown> };

/** Id do lançamento quando a parte da mensagem vira um cartão editável. */
function cardTxId(part: { type: string }): string | null {
  if (part.type !== "tool-registrar_transacao" && part.type !== "tool-corrigir_ultimo_lancamento") return null;
  const { state, output } = part as ToolPart;
  const id = state === "output-available" && output?.["ok"] !== false ? output?.["id"] : null;
  return typeof id === "string" ? id : null;
}

function ToolNote({ part, saved }: { part: ToolPart; saved: Map<string, Transaction | null> | undefined }) {
  const name = part.type.replace("tool-", "");
  if (part.state === "output-error") return <p className="text-sm text-destructive">Não consegui concluir essa ação.</p>;
  if (part.state !== "output-available") return <Shimmer className="text-sm">Anotando…</Shimmer>;
  if (part.output && part.output['ok'] === false) return <p className="text-sm text-destructive">Não consegui concluir essa ação.</p>;
  const txId = cardTxId(part);
  if (txId) {
    // Enquanto o banco não responde, mostra o que veio na mensagem.
    const known = saved?.get(txId);
    const current = known === undefined ? fromMessage(part.output as unknown as TxOut) : known;
    return <TxCard tx={current} corrected={name === "corrigir_ultimo_lancamento"} />;
  }
  const labels: Record<string, string> = {
    corrigir_transacao: "Lançamento corrigido",
    apagar_transacao: "Lançamento apagado",
    salvar_previsto: "Previsão salva",
    marcar_previsto: "Marcado e registrado",
    criar_meta: "Meta criada",
    guardar_na_meta: "Valor guardado na meta",
  };
  if (labels[name])
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <CheckCircle2 className="size-4 text-income" aria-hidden /> {labels[name]}
      </div>
    );
  return null;
}

type TxOut = { id: string; tipo: Transaction["type"]; valor: number; categoria: Category; descricao: string; data: string };

const fromMessage = (o: TxOut): Transaction => ({
  id: o.id, type: o.tipo, amount: o.valor, category: o.categoria, description: o.descricao, occurred_on: o.data,
});

function TxCard({ tx, corrected }: { tx: Transaction | null; corrected: boolean }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [valor, setValor] = useState("");
  const [cat, setCat] = useState<Category>("Outros");

  if (!tx)
    return <div role="status" className="rounded-2xl border border-foreground/5 bg-card px-3 py-2 text-sm text-muted-foreground">Lançamento apagado. Ele não conta mais no seu mês.</div>;
  const { id } = tx;

  function edit(current: Transaction) {
    setValor(inputBRL(current.amount));
    setCat(current.category);
    setEditing(true);
  }
  async function undo() {
    setBusy(true);
    const result = await deleteTransaction(supabase, id);
    if (result.ok) toast.success("Lançamento desfeito.");
    else toast.error("Não consegui desfazer. Confira se ele ainda existe.");
    await qc.invalidateQueries({ queryKey: ["transactions"] });
    setBusy(false);
  }
  async function save() {
    const amount = parseBRL(valor);
    if (amount === null) { toast.error("Informe um valor como 80 ou 1.234,56."); return; }
    setBusy(true);
    const result = await updateTransaction(supabase, id, { amount, category: cat });
    if (result.ok) toast.success("Lançamento atualizado.");
    else toast.error("Não consegui salvar. Confira se ele ainda existe.");
    await qc.invalidateQueries({ queryKey: ["transactions"] });
    setBusy(false);
    if (result.ok) setEditing(false);
  }

  return (
    <div role="status" className="space-y-2 rounded-2xl border border-foreground/5 bg-card p-4 text-sm">
      <div className="flex items-start gap-2">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-income" aria-hidden />
        <div>
          <p className="font-medium">{corrected ? "Lançamento corrigido" : tx.type === "receita" ? "Receita registrada" : "Despesa registrada"}</p>
          <p><strong>{formatBRL(tx.amount)}</strong> · {tx.category} · {tx.description} · {formatDateBR(tx.occurred_on)}</p>
        </div>
      </div>
      {editing ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">Valor (R$)
            <Input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className="h-11 w-28" />
          </label>
          <label className="flex flex-col gap-1">Categoria
            <Select value={cat} onValueChange={(v) => setCat(v as Category)}>
              <SelectTrigger className="h-11 w-40"><SelectValue /></SelectTrigger>
              <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </label>
          <Button size="lg" onClick={save} disabled={busy}>Salvar</Button>
          <Button size="lg" variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="min-h-11" onClick={undo} disabled={busy}><Undo2 className="size-4" aria-hidden /> Desfazer</Button>
          <Button variant="outline" className="min-h-11" onClick={() => edit(tx)} disabled={busy}><Pencil className="size-4" aria-hidden /> Editar</Button>
        </div>
      )}
    </div>
  );
}

function ChatWindow({ initial }: { initial: UIMessage[] }) {
  const qc = useQueryClient();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        // O servidor busca a conversa anterior no banco.
        prepareSendMessagesRequest: ({ messages }) => ({ body: { messages: messages.slice(-1) } }),
        headers: async (): Promise<Record<string, string>> => {
          const { data } = await supabase.auth.getSession();
          return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
        },
      }),
    [],
  );
  const { messages, sendMessage, status, stop, error } = useChat({
    id: "principal",
    messages: initial,
    transport,
    // O assistente pode ter mudado qualquer lançamento ou meta.
    onFinish: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["goals"] });
    },
  });
  const busy = status === "submitted" || status === "streaming";

  const txIds = [...new Set(messages.flatMap((m) => m.parts.map(cardTxId)).filter((id) => id !== null))];
  const saved = useQuery({
    queryKey: ["transactions", "chat", txIds],
    queryFn: () => fetchTransactionsByIds(txIds),
    enabled: txIds.length > 0,
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (!busy) inputRef.current?.focus();
  }, [busy]);

  const setInput = (text: string) => {
    const ta = inputRef.current;
    if (!ta) return;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
    setter?.call(ta, text);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  };

  const send = (text: string) => {
    if (!text.trim() || busy) return;
    sendMessage({ text });
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-5.5rem)] w-full max-w-3xl flex-col md:h-dvh">
      <header className="flex items-center gap-3 border-b px-4 py-3">
        <AgentAvatar />
        <div>
          <h1 className="text-lg font-medium leading-tight">Grão</h1>
          <p className="text-sm text-muted-foreground">Seu assistente financeiro</p>
        </div>
      </header>
      <Conversation className="flex-1">
        <ConversationContent aria-live="polite">
          {messages.length === 0 ? (
            <ConversationEmptyState
              icon={<AgentAvatar />}
              title="Olá! Me conte um gasto ou recebimento."
              description="Escreva do seu jeito, por exemplo: “Paguei R$ 120 de internet”."
            />
          ) : (
            messages.map((m) => (
              <Message key={m.id} from={m.role}>
                <MessageContent
                  className={
                    m.role === "user"
                      ? "text-base"
                      : "gap-2 bg-transparent text-base text-foreground"
                  }
                >
                  {m.parts.map((p, i) => {
                    if (p.type === "text")
                      return m.role === "user" ? <span key={i}>{p.text}</span> : <MessageResponse key={i}>{p.text}</MessageResponse>;
                    if (p.type.startsWith("tool-")) return <ToolNote key={i} part={p as ToolPart} saved={saved.data} />;
                    return null;
                  })}
                </MessageContent>
              </Message>
            ))
          )}
          {error && <p role="alert" className="rounded-2xl border border-destructive p-4 text-base">{chatErrorText(error.message)}</p>}
          {status === "submitted" && <Shimmer className="text-base">Pensando…</Shimmer>}
        </ConversationContent>
        <ConversationScrollButton aria-label="Ir para o fim da conversa" />
      </Conversation>
      <div className="space-y-3 bg-background p-3">
        <Suggestions aria-label="Sugestões rápidas" className="flex-nowrap overflow-x-auto [scrollbar-width:none] md:flex-wrap">
          {QUICK.map((q) => (
            <Suggestion key={q} suggestion={q} onClick={send} disabled={busy} className="min-h-11 shrink-0 text-sm" />
          ))}
        </Suggestions>
        <PromptInput onSubmit={(msg) => send(msg.text ?? "")}>
          <PromptInputTextarea
            ref={inputRef}
            aria-label="Escreva sua mensagem"
            maxLength={MAX_MESSAGE_CHARS}
            placeholder="Ex.: Gastei R$ 80 no mercado"
            className="text-base"
          />
          <PromptInputFooter className="justify-end gap-2">
            <VoiceButton onText={setInput} disabled={busy} />
            <PromptInputSubmit status={status === "error" ? "ready" : status} onStop={stop} aria-label={busy ? "Parar" : "Enviar"} />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  );
}
