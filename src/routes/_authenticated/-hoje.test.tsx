import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { Route } from "./hoje";

const state = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (t: string) => (state.db as { from: (t: string) => unknown }).from(t) },
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<object>()),
  Link: (p: { children: string }) => <a href="/chat">{p.children}</a>,
}));

let tables: Record<string, Record<string, unknown>[]>;
const open = () => {
  const Page = Route.options.component!;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Page />
    </QueryClientProvider>,
  );
};
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const total = () => screen.getByText("por dia, até o dia 31").parentElement!.textContent;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-12T15:00:00Z") });
  vi.spyOn(Route, "useRouteContext").mockReturnValue({ user: { id: "u1" } } as never);
  tables = { budgets: [], planned_items: [], transactions: [] };
  state.db = fakeDb(tables);
});
afterEach(() => vi.useRealTimers());

const rent = {
  id: "aluguel",
  kind: "conta",
  name: "Aluguel",
  amount: 800,
  due_day: 20,
  month: null,
  created_at: "2026-12-12T12:00:00Z",
};
const configured = () => {
  tables["budgets"]!.push({ user_id: "u1", balance: 1800, set_at: "2026-12-12T12:00:00Z" });
  tables["planned_items"]!.push(rent);
};

it("três perguntas levam ao valor por dia", async () => {
  open();
  await screen.findByText("Quais contas ainda vão vencer?");
  type(/^Conta$/, "Aluguel");
  type(/Valor/, "1.000");
  type(/Dia que vence/, "20");
  press("Adicionar");
  await screen.findByText("Aluguel");
  // O banco falso não usa o relógio do teste.
  tables["planned_items"]![0]!["created_at"] = "2026-12-12T12:00:00Z";
  press("Continuar");
  press("Pular por enquanto");
  type(/Conta, carteira/, "3.000");
  press("Ver quanto dá por dia");
  await screen.findByText("Quanto dá pra gastar hoje");
  expect(total()).toContain("R$ 100por");
});

it("pagar a conta registra o gasto e não muda o valor por dia", async () => {
  configured();
  open();
  await screen.findByText("Aluguel");
  expect(total()).toContain("R$ 50por");
  press("Paguei");
  press("Confirmar");
  await screen.findByText(/^Paga/);
  expect(total()).toContain("R$ 50por");
  expect(tables["transactions"]).toMatchObject([
    { amount: 800, type: "despesa", planned_item_id: "aluguel", planned_month: "2026-12-01" },
  ]);
});

it("usa o lançamento já anotado em vez de contar duas vezes", async () => {
  configured();
  tables["transactions"]!.push({
    id: "t1",
    type: "despesa",
    amount: 800,
    category: "Moradia",
    description: "aluguel",
    occurred_on: "2026-12-12",
    created_at: "2026-12-12T14:00:00Z",
  });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  open();
  await screen.findByText("Aluguel");
  press("Paguei");
  press("Confirmar");
  await waitFor(() => expect(tables["transactions"]![0]!["planned_item_id"]).toBe("aluguel"));
  expect(tables["transactions"]).toHaveLength(1);
  await waitFor(() => expect(total()).toContain("R$ 50por"));
});
