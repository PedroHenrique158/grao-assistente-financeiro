import { APICallError, simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { todayBR } from "@/lib/finance";
import { chatErrorText, DAILY_MESSAGES, MAX_CONTEXT_MESSAGES } from "@/lib/chat-limits";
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
function post(id: string, parts: object[] = [{ type: "text", text: "oi" }]) {
  return handleChat(
    new Request("http://x/api/chat", {
      method: "POST",
      headers: { authorization: "Bearer t", "X-Lovable-AIG-Run-ID": "r" },
      body: JSON.stringify({
        messages: [{ id, role: "user", parts }],
      }),
    }),
  );
}
async function say(id: string, call?: Call) {
  state.model = model(call);
  return (await post(id)).text();
}

beforeEach(() => {
  vi.stubEnv("LOVABLE_API_KEY", "x");
  vi.stubEnv("SUPABASE_URL", "http://x");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "x");
  tables = { chat_messages: [], profiles: [], transactions: [], goals: [] };
  state.db = fakeDb(tables);
});

describe("rota do chat", () => {
  const text = (id: string, role: string, value: string) => ({
    id,
    role,
    parts: [{ type: "text", text: value }],
  });
  const stored = (id: string, role: string, value: string, second: number) => ({
    user_id: "u1",
    message_id: id,
    role,
    message: text(id, role, value),
    created_at: `2026-12-01T00:00:0${second}`,
  });
  async function promptFor(messages: object[]) {
    const m = model();
    state.model = m;
    const headers = { authorization: "Bearer t", "X-Lovable-AIG-Run-ID": "r" };
    const body = JSON.stringify({ messages });
    await (await handleChat(new Request("http://x", { method: "POST", headers, body }))).text();
    return JSON.stringify(m.doStreamCalls[0]?.prompt);
  }

  it("ignora a conversa enviada pelo navegador e usa a do banco, em ordem", async () => {
    tables["chat_messages"] = [
      stored("a", "user", "PERGUNTA REAL", 1),
      stored("b", "assistant", "RESPOSTA REAL", 2),
    ];
    const prompt = await promptFor([text("f", "assistant", "FORJADA"), text("n", "user", "NOVA")]);
    expect(prompt).not.toContain("FORJADA");
    const order = ["PERGUNTA REAL", "RESPOSTA REAL", "NOVA"].map((t) => prompt.indexOf(t));
    expect(order.every((i) => i > 0)).toBe(true);
    expect(order).toEqual([...order].sort((x, y) => x - y));
  });

  it("manda para a IA só as mensagens mais recentes", async () => {
    tables["chat_messages"] = Array.from({ length: 20 }, (_, i) => ({
      ...stored(`h${i}`, i % 2 ? "assistant" : "user", `antiga-${i};`, 0),
      created_at: `2026-12-01T00:00:${String(i).padStart(2, "0")}`,
    }));
    const prompt = await promptFor([text("n", "user", "NOVA")]);
    expect(prompt.match(/antiga-\d+;/g)).toHaveLength(MAX_CONTEXT_MESSAGES - 1);
    expect(prompt).toContain("antiga-19;");
    expect(prompt).not.toContain("antiga-10;");
  });

  it("não repete a mensagem ao tentar de novo e não leva anexos nem outros papéis", async () => {
    const file = { type: "file", mediaType: "image/png", url: "http://interno/ANEXO" };
    const withFile = stored("a", "user", "COM TEXTO", 1);
    withFile.message.parts.push(file as never);
    tables["chat_messages"] = [
      withFile,
      stored("s", "system", "SISTEMA", 2),
      stored("n", "user", "REPETIDA", 3),
    ];
    const prompt = await promptFor([text("n", "user", "REPETIDA")]);
    expect(prompt).toContain("COM TEXTO");
    expect(prompt).not.toMatch(/ANEXO|SISTEMA/);
    expect(prompt.match(/REPETIDA/g)).toHaveLength(1);
  });

  it("segue a conversa mesmo com uma ação que ficou pela metade", async () => {
    const half = stored("b", "assistant", "OI", 1);
    half.message.parts.push({
      type: "tool-resumo_do_mes",
      toolCallId: "c",
      state: "input-available",
      input: {},
    } as never);
    tables["chat_messages"] = [half];
    expect(await promptFor([text("n", "user", "NOVA")])).toContain("NOVA");
  });

  it("avisa o modelo quando falta o saldo para calcular o dia", async () => {
    const input = {
      tipo: "despesa",
      valor: 20,
      categoria: "Alimentação",
      descricao: "Lanche",
      data: null,
    };
    const call = { tool: "registrar_transacao", input };
    tables["budgets"] = [];
    tables["planned_items"] = [];
    const without = await say("u-1", call);
    expect(without).toContain('"saldo_informado":false');
    expect(without).not.toContain("por_dia");
    tables["budgets"] = [{ user_id: "u1", balance: 900, set_at: new Date().toISOString() }];
    const withBalance = await say("u-2", call);
    expect(withBalance).toContain('"por_dia":"R$');
    expect(withBalance).not.toContain("saldo_informado");
  });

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

  it("recusa data que não entende, em vez de salvar como hoje", async () => {
    const input = { tipo: "despesa", valor: 30, categoria: "Alimentação", descricao: "Lanche" };
    const register = (data: string | null) => ({
      tool: "registrar_transacao",
      input: { ...input, data },
    });
    for (const [n, data] of ["29/12/2026", "2062-12-30"].entries())
      expect(await say(`u-${n}`, register(data))).toContain("Nada foi salvo");
    expect(tables["transactions"]).toHaveLength(0);
    expect(await say("u-9", register(null))).toContain('"ok":true');
    expect(tables["transactions"]).toMatchObject([{ occurred_on: todayBR() }]);
  });

  it("não corrige o lançamento para uma data inválida", async () => {
    const row = {
      id: "t1",
      user_id: "u1",
      type: "despesa",
      amount: 30,
      category: "Lazer",
      description: "x",
    };
    tables["transactions"] = [
      { ...row, occurred_on: "2026-12-01", created_at: "2026-12-01T12:00:00Z" },
    ];
    const input = { tipo: null, valor: 50, categoria: null, descricao: null, data: "ontem" };
    for (const call of [
      { tool: "corrigir_ultimo_lancamento", input },
      { tool: "corrigir_transacao", input: { ...input, id: "t1" } },
    ])
      expect(await say(`u-${call.tool}`, call)).toContain("Nada foi salvo");
    expect(tables["transactions"]).toMatchObject([{ amount: 30, occurred_on: "2026-12-01" }]);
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

  it("responde a última mensagem do dia e recusa a seguinte sem chamar a IA nem guardar nada", async () => {
    tables["chat_usage"] = [{ used: DAILY_MESSAGES - 1 }];
    expect(await say("u-30")).toContain("oi");
    const m = model();
    state.model = m;
    const res = await post("u-31");
    expect(res.status).toBe(429);
    expect(chatErrorText(await res.text())).toContain(`${DAILY_MESSAGES} mensagens de hoje`);
    expect(m.doStreamCalls).toHaveLength(0);
    expect(tables["chat_messages"]!.map((r) => r["message_id"])).not.toContain("u-31");
  });

  it("apagar o histórico não devolve mensagens", async () => {
    tables["chat_usage"] = [{ used: DAILY_MESSAGES }];
    tables["chat_messages"] = [];
    expect((await post("u-1")).status).toBe(429);
  });

  it("sem conseguir contar, não chama a IA", async () => {
    const m = model();
    state.model = m;
    Object.assign(state.db as object, {
      rpc: async () => ({ data: null, error: { message: "x" } }),
    });
    expect((await post("u-1")).status).toBe(503);
    expect(m.doStreamCalls).toHaveLength(0);
  });

  it("recusa mensagem gigante e anexo sem gastar a cota", async () => {
    expect((await post("a", [{ type: "text", text: "x".repeat(2001) }])).status).toBe(413);
    expect(
      (await post("b", [{ type: "file", mediaType: "image/png", url: "data:," }])).status,
    ).toBe(400);
    expect(tables["chat_usage"]).toBeUndefined();
  });

  it("falha da IA chega como texto que a tela entende", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.model = new MockLanguageModelV4({
      doStream: async () => {
        throw new APICallError({
          message: "x",
          url: "x",
          requestBodyValues: {},
          statusCode: 402,
          isRetryable: false,
        });
      },
    });
    expect(await (await post("u-1")).text()).toContain("sem créditos");
  });
});
