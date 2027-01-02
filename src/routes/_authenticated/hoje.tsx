import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WeekBars } from "@/components/WeekBars";
import { supabase } from "@/integrations/supabase/client";
import {
  computeBudget,
  findMatch,
  monthForDay,
  weekOf,
  type BudgetData,
  type BudgetView,
  type Occurrence,
  type PlannedItem,
  type PlannedKind,
} from "@/lib/budget";
import {
  deletePlanned,
  loadBudget,
  loadPlannedItems,
  saveBalance,
  savePlanned,
  settlePlanned,
} from "@/lib/budget-data";
import { formatBRL, formatDateBR, inputBRL, parseBRL, todayBR } from "@/lib/finance";

export const Route = createFileRoute("/_authenticated/hoje")({
  head: () => ({ meta: [{ title: "Hoje — Grão" }] }),
  component: Today,
});

const brl = (cents: number) => formatBRL(cents / 100);
/** Número grande sem centavos, sempre para baixo; valores pequenos mostram tudo. */
const headline = (cents: number) =>
  cents > 0 && cents < 1000
    ? inputBRL(cents / 100)
    : Math.floor(cents / 100).toLocaleString("pt-BR");
const dayMonth = (iso: string) => formatDateBR(iso).slice(0, 5);
const dayOf = (iso: string) => Number(iso.slice(8));
const BAD_VALUE = "Informe um valor como 80 ou 1.234,56.";

function useRefresh() {
  const qc = useQueryClient();
  // Marcar uma conta cria um lançamento, então o resumo e o chat também precisam saber.
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["transactions"] }),
      qc.invalidateQueries({ queryKey: ["planned"] }),
    ]);
}

function Today() {
  const budget = useQuery({
    queryKey: ["transactions", "budget"],
    queryFn: () => loadBudget(supabase),
  });
  if (budget.isPending) return <p className="p-6 text-muted-foreground">Carregando…</p>;
  if (budget.isError)
    return (
      <div role="alert" className="space-y-3 p-6">
        <p>Não consegui calcular seu dia agora. Seus lançamentos continuam salvos.</p>
        <Button size="lg" onClick={() => budget.refetch()}>
          Tentar de novo
        </Button>
      </div>
    );
  return budget.data ? <DayView data={budget.data} /> : <Setup />;
}

function DayView({ data }: { data: BudgetData }) {
  const today = todayBR();
  const b = computeBudget(data, today);
  const [adding, setAdding] = useState<PlannedKind | null>(null);
  const [balance, setBalance] = useState(false);
  const lists = (["conta", "renda"] as const).map((kind) => ({
    kind,
    list: b.occurrences.filter((o) => o.item.kind === kind),
    // Itens que só passam a valer no mês que vem também precisam aparecer.
    later: data.items.filter(
      (i) => i.kind === kind && !b.occurrences.some((o) => o.item.id === i.id),
    ),
  }));

  return (
    <div className="mx-auto w-full max-w-5xl space-y-3 px-4 py-6">
      <div className="grid items-center gap-8 lg:grid-cols-2">
        <section aria-labelledby="dia" className="space-y-4 text-center lg:text-left">
          <h1 id="dia" className="text-lg text-muted-foreground">
            Quanto dá pra gastar hoje
          </h1>
          <p>
            <strong className="flex items-start justify-center gap-2 font-light tabular-nums lg:justify-start">
              <span className="mt-2 text-3xl text-muted-foreground">R$</span>
              <span
                key={b.perDayCents}
                className="day-value inline-block text-7xl leading-none tracking-tighter sm:text-8xl"
              >
                {headline(b.perDayCents)}
              </span>
            </strong>
            <span className="mt-3 block text-lg text-muted-foreground">
              {b.until === today ? "pra usar hoje" : `por dia, até o dia ${dayOf(b.until)}`}
            </span>
          </p>
          <Explain b={b} />
          <div className="flex flex-wrap justify-center gap-3 lg:justify-start">
            <Button asChild size="lg" className="h-12">
              <Link to="/chat">Contar um gasto</Link>
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="h-12"
              aria-expanded={balance}
              onClick={() => setBalance((v) => !v)}
            >
              Acertar saldo
            </Button>
          </div>
          {balance && (
            <BalanceForm initial={b.balanceCents / 100} onDone={() => setBalance(false)} />
          )}
        </section>
        <Card className="mx-auto w-full max-w-md px-4 py-5">
          <section aria-label="Sua semana">
            <WeekBars days={weekOf(data.txs, today)} perDayCents={b.perDayCents} grow />
            <p className="mt-3 text-center text-sm text-muted-foreground">
              Cinza: o que você gastou, sem as contas fixas. Amarela: quanto ainda dá hoje.
              Tracejadas: quanto dá nos próximos dias.
            </p>
          </section>
        </Card>
      </div>

      <dl className="grid grid-cols-2 gap-3 pt-3 lg:grid-cols-4">
        {[
          ["Você tem agora", b.balanceCents],
          ["Contas a pagar", -b.billsCents],
          ["Ainda vai entrar", b.incomeCents],
          ["Livre no mês", b.freeCents],
        ].map(([label, value]) => (
          <Card key={label} className="p-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-4 text-xl font-medium tabular-nums tracking-tight">
              {brl(Number(value) || 0)}
            </dd>
          </Card>
        ))}
      </dl>

      <div className="grid items-start gap-3 lg:grid-cols-2">
        {lists.map(({ kind, list, later }) => (
          <Card key={kind} className="p-4 sm:p-5">
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl">{kind === "conta" ? "Contas" : "Dinheiro pra entrar"}</h2>
                <Button
                  variant="outline"
                  className="min-h-11"
                  aria-expanded={adding === kind}
                  onClick={() => setAdding(adding === kind ? null : kind)}
                >
                  <Plus className="size-4" aria-hidden /> Adicionar
                </Button>
              </div>
              {adding === kind && <ItemForm kind={kind} onDone={() => setAdding(null)} />}
              {!list.length && !later.length && adding !== kind && (
                <p className="text-muted-foreground">
                  {kind === "conta"
                    ? "Nenhuma conta cadastrada. Aluguel, luz e internet ficam separados do que dá pra gastar."
                    : "Nada previsto. Anote o que ainda deve cair, como um freela ou uma diária."}
                </p>
              )}
              <ul className="divide-y">
                {list.map((o) => (
                  <OccurrenceRow key={o.item.id + o.month} o={o} data={data} />
                ))}
                {later.map((i) => (
                  <LaterRow key={i.id} item={i} />
                ))}
              </ul>
            </section>
          </Card>
        ))}
      </div>
    </div>
  );
}

/** Diz em palavras de onde sai o número, e avisa do que pode pegar a pessoa de surpresa. */
function Explain({ b }: { b: BudgetView }) {
  const late = b.occurrences.filter((o) => o.item.kind === "renda" && o.status === "atrasada");
  return (
    <div className="space-y-2">
      {b.shortCents > 0 && b.shortOn && (
        <p role="alert" className="font-medium text-destructive">
          {b.shortOn === b.today
            ? `Faltam ${brl(b.shortCents)} pra cobrir o que já venceu.`
            : `Do jeito que está, faltam ${brl(b.shortCents)} no dia ${dayOf(b.shortOn)}.`}
        </p>
      )}
      {b.spentTodayCents > 0 && <p>Hoje você já gastou {brl(b.spentTodayCents)}.</p>}
      {b.nextIncome && !b.shortCents && (
        <p>
          No dia {dayOf(b.nextIncome.due)} deve cair {b.nextIncome.item.name}. Quando cair, eu
          refaço a conta.
        </p>
      )}
      {late.map((o) => (
        <p key={o.item.id}>
          {o.item.name} era pra ter caído no dia {dayMonth(o.due)}. Tirei da conta até você receber.
        </p>
      ))}
      {b.nextMonthBillsCents > 0 && (
        <p>
          Atenção: {brl(b.nextMonthBillsCents)} em contas vencem nos primeiros dez dias do mês que
          vem e ainda não estão separados aqui.
        </p>
      )}
    </div>
  );
}

function OccurrenceRow({ o, data }: { o: Occurrence; data: BudgetData }) {
  const { user } = Route.useRouteContext();
  const refresh = useRefresh();
  const [mode, setMode] = useState<"ver" | "pagar" | "editar">("ver");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const bill = o.item.kind === "conta";

  async function settle(e: FormEvent) {
    e.preventDefault();
    const value = parseBRL(amount);
    if (value === null) {
      toast.error(BAD_VALUE);
      return;
    }
    const match = findMatch({ ...o, cents: Math.round(value * 100) }, data.txs);
    const same =
      match &&
      confirm(
        `Você já anotou "${match.description || match.category}" de ${formatBRL(match.amount)} em ${dayMonth(match.occurred_on)}. É este ${bill ? "pagamento" : "recebimento"}?\n\nOK: é o mesmo.\nCancelar: é outro, registrar mais um.`,
      );
    setBusy(true);
    const result = await settlePlanned(
      supabase,
      user.id,
      o,
      match && same ? { txId: match.id } : { amount: value },
    );
    if (result.ok) toast.success(bill ? `${o.item.name} paga.` : `${o.item.name} recebido.`);
    else toast.error("Não consegui marcar. Atualizei a lista para você conferir.");
    await refresh();
    setBusy(false);
    setMode("ver");
  }

  if (mode === "editar")
    return (
      <li className="py-3">
        <ItemForm kind={o.item.kind} item={o.item} onDone={() => setMode("ver")} />
      </li>
    );
  const done = o.status === "resolvida";
  return (
    <li className="space-y-3 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-40 lg:basis-24">
          <p className={done ? "text-muted-foreground" : "font-medium"}>{o.item.name}</p>
          <p
            className={`text-sm ${o.status === "atrasada" ? "text-destructive" : "text-muted-foreground"}`}
          >
            {done
              ? bill
                ? "Paga"
                : "Recebido"
              : o.status === "atrasada"
                ? `${bill ? "Venceu" : "Era pra cair"} em ${dayMonth(o.due)}`
                : `Dia ${dayOf(o.due)}`}
            {o.item.month === null && ", todo mês"}
          </p>
        </div>
        <span className={`tabular-nums ${done ? "text-muted-foreground" : "font-medium"}`}>
          {brl(o.cents)}
        </span>
        {done ? (
          <Check className="size-5 text-income" aria-hidden />
        ) : (
          <Button
            variant="outline"
            className="min-h-11"
            aria-expanded={mode === "pagar"}
            onClick={() => {
              setAmount(inputBRL(o.item.amount));
              setMode(mode === "pagar" ? "ver" : "pagar");
            }}
          >
            {bill ? "Paguei" : "Já caiu"}
          </Button>
        )}
        <ItemActions item={o.item} onEdit={() => setMode("editar")} />
      </div>
      {mode === "pagar" && !done && (
        <form onSubmit={settle} className="flex flex-wrap items-end gap-3">
          <div className="grid gap-2">
            <Label htmlFor={`p-${o.item.id}`}>
              {bill ? "Quanto você pagou (R$)" : "Quanto caiu (R$)"}
            </Label>
            <Input
              id={`p-${o.item.id}`}
              inputMode="decimal"
              className="h-12 w-40"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
            />
          </div>
          <Button type="submit" size="lg" className="h-12" disabled={busy}>
            Confirmar
          </Button>
        </form>
      )}
    </li>
  );
}

function LaterRow({ item }: { item: PlannedItem }) {
  const [editing, setEditing] = useState(false);
  if (editing)
    return (
      <li className="py-3">
        <ItemForm kind={item.kind} item={item} onDone={() => setEditing(false)} />
      </li>
    );
  const past = item.month !== null && item.month < todayBR().slice(0, 7);
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-muted-foreground">{item.name}</p>
        <p className="text-sm text-muted-foreground">
          {past ? "De um mês anterior" : `Dia ${item.due_day}, a partir do mês que vem`}
        </p>
      </div>
      <span className="tabular-nums text-muted-foreground">{formatBRL(item.amount)}</span>
      <ItemActions item={item} onEdit={() => setEditing(true)} />
    </li>
  );
}

function ItemActions({ item, onEdit }: { item: PlannedItem; onEdit?: () => void }) {
  const refresh = useRefresh();
  async function remove() {
    if (!confirm(`Apagar "${item.name}"? O que já foi pago ou recebido continua no seu resumo.`))
      return;
    const result = await deletePlanned(supabase, item.id);
    if (!result.ok) toast.error("Não consegui apagar.");
    await refresh();
  }
  return (
    <span className="flex">
      {onEdit && (
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label={`Editar ${item.name}`}
          onClick={onEdit}
        >
          <Pencil className="size-5" />
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        aria-label={`Apagar ${item.name}`}
        onClick={remove}
      >
        <Trash2 className="size-5" />
      </Button>
    </span>
  );
}

function ItemForm({
  kind,
  item,
  onDone,
}: {
  kind: PlannedKind;
  item?: PlannedItem;
  onDone?: () => void;
}) {
  const { user } = Route.useRouteContext();
  const refresh = useRefresh();
  const bill = kind === "conta";
  const blank = { name: "", amount: "", day: "", monthly: bill };
  const [f, setF] = useState(
    item
      ? {
          name: item.name,
          amount: inputBRL(item.amount),
          day: String(item.due_day),
          monthly: item.month === null,
        }
      : blank,
  );
  const [busy, setBusy] = useState(false);
  const today = todayBR();
  const day = /^\d{1,2}$/.test(f.day.trim()) ? Number(f.day) : 0;
  const valid = day >= 1 && day <= 31;
  const passed = !item && valid && monthForDay(day, today) > today;
  const id = item?.id ?? `novo-${kind}`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const amount = parseBRL(f.amount);
    if (!f.name.trim() || amount === null || !valid) {
      toast.error("Preencha o nome, um valor como 80 ou 1.234,56 e um dia de 1 a 31.");
      return;
    }
    setBusy(true);
    const month = f.monthly ? null : monthForDay(day, today);
    const result = await savePlanned(
      supabase,
      user.id,
      { kind, name: f.name, amount, due_day: day, month },
      item?.id,
    );
    if (result.ok) await refresh();
    setBusy(false);
    if (!result.ok) {
      toast.error("Não consegui salvar. Tente de novo.");
      return;
    }
    setF(blank);
    onDone?.();
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-3xl border p-5 text-left">
      <div className="grid gap-2">
        <Label htmlFor={`n-${id}`}>{bill ? "Conta" : "De onde vem"}</Label>
        <Input
          id={`n-${id}`}
          className="h-12"
          placeholder={bill ? "Aluguel" : "Freela do site"}
          value={f.name}
          onChange={(e) => setF({ ...f, name: e.target.value })}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-2">
          <Label htmlFor={`v-${id}`}>Valor (R$)</Label>
          <Input
            id={`v-${id}`}
            inputMode="decimal"
            className="h-12"
            placeholder="800"
            value={f.amount}
            onChange={(e) => setF({ ...f, amount: e.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`d-${id}`}>{bill ? "Dia que vence" : "Dia que cai"}</Label>
          <Input
            id={`d-${id}`}
            inputMode="numeric"
            className="h-12"
            placeholder="10"
            value={f.day}
            onChange={(e) => setF({ ...f, day: e.target.value })}
          />
        </div>
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          checked={f.monthly}
          onChange={(e) => setF({ ...f, monthly: e.target.checked })}
        />
        Repete todo mês
      </label>
      {passed && (
        <p className="text-sm text-muted-foreground">
          O dia {day} já passou, então conta a partir do mês que vem.
          {bill && " Se ainda não pagou a deste mês, use o dia de hoje."}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" className="h-12" disabled={busy}>
          {item ? "Salvar" : "Adicionar"}
        </Button>
        {onDone && (
          <Button type="button" variant="ghost" size="lg" className="h-12" onClick={onDone}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}

function BalanceForm({ initial, onDone }: { initial?: number; onDone?: () => void }) {
  const { user } = Route.useRouteContext();
  const refresh = useRefresh();
  const [value, setValue] = useState(initial === undefined ? "" : inputBRL(Math.abs(initial)));
  const [negative, setNegative] = useState((initial ?? 0) < 0);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const amount = /^0+([.,]0{1,2})?$/.test(value.trim()) ? 0 : parseBRL(value);
    if (amount === null) {
      toast.error(BAD_VALUE);
      return;
    }
    setBusy(true);
    const result = await saveBalance(supabase, user.id, negative ? -amount : amount);
    if (result.ok) await refresh();
    setBusy(false);
    if (result.ok) onDone?.();
    else toast.error("Não consegui salvar. Tente de novo.");
  }

  return (
    <form onSubmit={submit} className="grid gap-4 text-left">
      <div className="grid gap-2">
        <Label htmlFor="saldo" className="text-base">
          Conta, carteira e dinheiro na mão (R$)
        </Label>
        <Input
          id="saldo"
          inputMode="decimal"
          className="h-12 text-lg"
          placeholder="1.200"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus
        />
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          checked={negative}
          onChange={(e) => setNegative(e.target.checked)}
        />
        Estou no negativo
      </label>
      <Button type="submit" size="lg" className="h-12 justify-self-start" disabled={busy}>
        {initial === undefined ? "Ver quanto dá por dia" : "Salvar saldo"}
      </Button>
    </form>
  );
}

const STEPS = [
  {
    kind: "conta",
    title: "Quais contas ainda vão vencer?",
    text: "Aluguel, luz, internet, parcela da moto. Eu separo esse dinheiro antes de dizer quanto dá pra gastar.",
  },
  {
    kind: "renda",
    title: "O que ainda deve entrar?",
    text: "Freela, diária, salário. Só anote o que você espera de verdade. Se não souber, pode pular.",
  },
] as const;

/** Três perguntas. O saldo vem por último: é ele que libera a tela do dia. */
function Setup() {
  const [step, setStep] = useState(0);
  const items = useQuery({ queryKey: ["planned"], queryFn: () => loadPlannedItems(supabase) });
  const ask = STEPS[step];
  const list = ask ? (items.data ?? []).filter((i) => i.kind === ask.kind) : [];
  return (
    <div className="mx-auto w-full max-w-lg space-y-6 px-4 py-8">
      <p className="text-sm font-medium text-muted-foreground">Pergunta {step + 1} de 3</p>
      {ask ? (
        <>
          <div className="space-y-2">
            <h1 className="text-4xl">{ask.title}</h1>
            <p className="text-muted-foreground">{ask.text}</p>
          </div>
          {list.length > 0 && (
            <Card>
              <CardContent className="py-2">
                <ul className="divide-y">
                  {list.map((i) => (
                    <li key={i.id} className="flex items-center gap-3 py-2">
                      <span className="min-w-0 flex-1">
                        {i.name}
                        <span className="block text-sm text-muted-foreground">Dia {i.due_day}</span>
                      </span>
                      <strong className="font-medium tabular-nums">{formatBRL(i.amount)}</strong>
                      <ItemActions item={i} />
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          <ItemForm key={ask.kind} kind={ask.kind} />
        </>
      ) : (
        <>
          <div className="space-y-2">
            <h1 className="text-4xl">Quanto você tem hoje?</h1>
            <p className="text-muted-foreground">
              O que está com você agora, já sem o que gastou. Não precisa conectar banco.
            </p>
          </div>
          <BalanceForm />
        </>
      )}
      <div className="flex gap-3">
        {step > 0 && (
          <Button variant="outline" size="lg" className="h-12" onClick={() => setStep(step - 1)}>
            Voltar
          </Button>
        )}
        {ask && (
          <Button
            variant={list.length ? "default" : "outline"}
            size="lg"
            className="h-12"
            onClick={() => setStep(step + 1)}
          >
            {list.length ? "Continuar" : "Pular por enquanto"}
          </Button>
        )}
      </div>
    </div>
  );
}
