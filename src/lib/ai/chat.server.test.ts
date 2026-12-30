import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { todayBR } from "@/lib/finance";
import { handleChat } from "./chat.server";

const state = vi.hoisted(() => ({ db: null as unknown, model: null as unknown }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => state.db }));
vi.mock("@ai-sdk/openai", () => ({ createOpenAI: () => ({ responses: () => state.model }) }));

type Call = { tool: string; input: object };
/** Modelo falso: na primeira passada chama a ferramenta, na seguinte responde em texto. */
function model(call?: Call) {
  const usage = { inputTokens: { total: 1 }, outputTokens: { total: 1 } };
  let step = 0;
  return new MockLanguageModelV4({
    doStream: async () => {
      const useTool = call && step++ === 0;
      const chunks = useTool
        ? [
            {
              type: "tool-call",
              toolCallId: "c1",
              toolName: call.tool,
              input: JSON.stringify(call.input),
            },
            { type: "finish", finishReason: { unified: "tool-calls" }, usage },
          ]
        : [
            { type: "text-start", id: "t" },
            { type: "text-delta", id: "t", delta: "oi" },
            { type: "text-end", id: "t" },
            { type: "finish", finishReason: { unified: "stop" }, usage },
          ];
      return { stream: simulateReadableStream({ chunks: chunks as never[] }) };
    },
  });
}

let tables: Record<string, Record<string, unknown>[]>;
async function say(id: string, call?: Call) {
  state.model = model(call);
  const res = await handleChat(
    new Request("http://x/api/chat", {
      method: "POST",
      headers: { authorization: "Bearer t", "X-Lovable-AIG-Run-ID": "r" },
      body: JSON.stringify({
        messages: [{ id, role: "user", parts: [{ type: "text", text: "oi" }] }],
      }),
    }),
  );
  return res.text();
}

beforeEach(() => {
  vi.stubEnv("LOVABLE_API_KEY", "x");
  vi.stubEnv("SUPABASE_URL", "http://x");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "x");
  tables = { chat_messages: [], profiles: [], transactions: [], goals: [] };
  state.db = fakeDb(tables);
});

describe("rota do chat", () => {
  it("guarda todas as respostas, não só a última", async () => {
    await say("u-1");
    await say("u-2");
    const saved = tables["chat_messages"]!.filter((m) => m["role"] === "assistant");
    expect(saved).toHaveLength(2);
    expect(saved.every((m) => m["message_id"])).toBe(true);
  });

  it("não diz que apagou um lançamento que não existe", async () => {
    const body = await say("u-1", { tool: "apagar_transacao", input: { id: "nao-existe" } });
    expect(body).toContain('"ok":false');
    expect(body).not.toContain('"ok":true');
  });

  it("não registra valor negativo", async () => {
    const input = { tipo: "despesa", valor: -10, categoria: "Outros", descricao: "x", data: null };
    expect(await say("u-1", { tool: "registrar_transacao", input })).toContain('"ok":false');
    expect(tables["transactions"]).toHaveLength(0);
  });

  it("sem saldo informado, avisa em vez de inventar um valor", async () => {
    const body = await say("u-1", { tool: "quanto_posso_gastar", input: {} });
    expect(body).toContain('"configurado":false');
  });

  it("paga a conta prevista uma vez só e devolve o valor por dia", async () => {
    const now = new Date().toISOString();
    const today = Number(todayBR().slice(8));
    tables["budgets"] = [{ user_id: "u1", balance: 5000, set_at: now }];
    tables["planned_items"] = [
      {
        id: "p1",
        kind: "conta",
        name: "Luz",
        amount: 90,
        due_day: today,
        month: null,
        created_at: now,
      },
    ];
    const pay = { tool: "marcar_previsto", input: { id: "p1", valor: 95.5 } };
    expect(await say("u-1", pay)).toContain('"por_dia":"R$');
    expect(await say("u-2", pay)).toContain('"ok":false');
    expect(tables["transactions"]).toMatchObject([{ amount: 95.5, planned_item_id: "p1" }]);
  });
});
