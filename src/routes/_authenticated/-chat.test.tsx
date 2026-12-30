import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { Route } from "./chat";

const state = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (t: string) => (state.db as { from: (t: string) => unknown }).from(t) },
}));

const card = (id: string, valor: number) => ({
  id: `m-${id}`,
  role: "assistant",
  parts: [
    {
      type: "tool-registrar_transacao",
      toolCallId: id,
      state: "output-available",
      input: {},
      output: {
        ok: true,
        id,
        tipo: "despesa",
        valor,
        categoria: "Lazer",
        descricao: id,
        data: "2026-12-01",
      },
    },
  ],
});
const text = (n: number) => ({
  id: `t-${n}`,
  role: "user",
  parts: [{ type: "text", text: `msg ${n}` }],
});
const stamp = (n: number) => `2026-12-01T00:${String(n).padStart(4, "0")}`;

let tables: Record<string, Record<string, unknown>[]>;
function open(messages: object[]) {
  tables["chat_messages"] = messages.map((message, i) => ({ message, created_at: stamp(i) }));
  const Page = Route.options.component!;
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Page />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(Route, "useRouteContext").mockReturnValue({ user: { id: "u1" } } as never);
  const row = { type: "despesa", category: "Lazer", occurred_on: "2026-12-01" };
  tables = { transactions: [{ ...row, id: "vivo", amount: 70, description: "vivo" }] };
  state.db = fakeDb(tables);
});

it("mostra a situação atual do lançamento, mesmo que a mensagem seja antiga", async () => {
  open([card("vivo", 45), card("apagado", 30)]);
  expect(await screen.findByText(/Lançamento apagado/)).toBeInTheDocument();
  expect(screen.getByText(/70,00/)).toBeInTheDocument();
  expect(screen.queryByText(/45,00/)).toBeNull();
});

it("editar para 1.500 grava mil e quinhentos, e desfazer apaga", async () => {
  open([card("vivo", 70)]);
  fireEvent.click(await screen.findByRole("button", { name: "Editar" }));
  fireEvent.change(screen.getByLabelText(/Valor/), { target: { value: "1.500" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  expect(await screen.findByText(/1\.500,00/)).toBeInTheDocument();
  expect(tables["transactions"]![0]!["amount"]).toBe(1500);
  fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
  expect(await screen.findByText(/Lançamento apagado/)).toBeInTheDocument();
  expect(tables["transactions"]).toHaveLength(0);
});

it("em conversa longa, carrega as mensagens mais recentes em ordem", async () => {
  open(Array.from({ length: 205 }, (_, i) => text(i)));
  await waitFor(() => expect(screen.getByText("msg 204")).toBeInTheDocument());
  expect(screen.queryByText("msg 4")).toBeNull();
  const shown = screen.getAllByText(/^msg \d+$/).map((e) => e.textContent);
  expect(shown[0]).toBe("msg 5");
  expect(shown.at(-1)).toBe("msg 204");
});

it("avisa quando uma ação foi recusada, em vez de ficar anotando para sempre", async () => {
  const part = {
    type: "tool-registrar_transacao",
    toolCallId: "e",
    state: "output-error",
    input: {},
    errorText: "x",
  };
  open([{ id: "m-e", role: "assistant", parts: [part] }]);
  expect(await screen.findByText("Não consegui concluir essa ação.")).toBeInTheDocument();
  expect(screen.queryByText(/Anotando/)).toBeNull();
});
