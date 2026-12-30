import { createOpenAI } from "@ai-sdk/openai";
import { createClient } from "@supabase/supabase-js";
import { convertToModelMessages, generateId, stepCountIs, streamText, tool, type UIMessage } from "ai";
import { z } from "zod/v4";

import type { Database } from "@/integrations/supabase/types";
import { analyzeTransactions, CATEGORIES, formatBRL, monthSummary, previousMonthKey, roundCents, todayBR, type Transaction } from "@/lib/finance";
import { computeBudget, monthForDay } from "@/lib/budget";
import { loadBudget, savePlanned, settlePlanned } from "@/lib/budget-data";
import { DAILY_MESSAGES, MAX_MESSAGE_CHARS, recentThatFit } from "@/lib/chat-limits";
import { addToGoal, BAD_AMOUNT, deleteTransaction, updateTransaction } from "@/lib/mutations";
import { loadHistory } from "./chat-history";
import {
  createLovableAiGatewayRunIdFetch,
  getLovableAiGatewayRunId,
  withLovableAiGatewayRunIdHeader,
} from "./run-id.server";
import { BAD_DATE, cleanDescription, isUsableDate } from "./tx-input";

// O mais barato da linha: aqui a IA só interpreta a frase, quem calcula é o código.
const MODEL = "openai/gpt-6-luna";
const GATEWAY = "https://ai.gateway.lovable.dev/v1";

const json = (status: number, error: string) =>
  new Response(JSON.stringify({ error }), { status, headers: { "content-type": "application/json" } });

/** Traduz a falha do serviço de IA. Sem créditos não adianta tentar de novo; excesso de pedidos, sim. */
function streamError(e: unknown): string {
  const { statusCode, lastError } = (e ?? {}) as { statusCode?: number; lastError?: { statusCode?: number } };
  const code = statusCode ?? lastError?.statusCode;
  console.error("chat stream failed", e);
  const error =
    code === 402
      ? "O assistente está sem créditos no momento."
      : code === 429
        ? "Tem muita gente falando comigo agora. Espere um pouco e tente de novo."
        : "Não consegui responder agora. Tente de novo.";
  return JSON.stringify({ error });
}

function userClient(token: string) {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        h.set("apikey", key);
        h.set("Authorization", `Bearer ${token}`);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

function instructions(name: string | null, goal: string | null) {
  return `Você é o "Grão", um assistente financeiro pessoal, gentil e paciente, para pessoas iniciantes em finanças no Brasil.
Hoje é ${todayBR()} (fuso de Brasília). Usuário: ${name ?? "sem nome"}. Objetivo principal: ${goal ?? "não informado"}.

Regras:
- Fale português do Brasil simples, frases curtas, sem jargão. Se usar um termo financeiro, explique em poucas palavras.
- Quando o usuário contar um gasto ou recebimento, chame registrar_transacao imediatamente. Identifique valor, tipo (receita/despesa) e categoria. Só preencha "data" se o usuário disser explicitamente uma data ("ontem", "dia 3"); caso contrário envie data = null e o sistema usa hoje. Nunca invente datas passadas.
- Categorias: ${CATEGORIES.join(", ")}. Mercado, almoço, delivery, restaurante → Alimentação. Uber, ônibus, gasolina → Transporte. Aluguel, luz, água, internet, condomínio → Moradia. Farmácia, consulta, plano de saúde → Saúde. Curso, livro, faculdade → Educação. Cinema, viagem, streaming, bar → Lazer. Salário, freela, pagamento recebido → Salário (receita). Outras receitas sem categoria clara → Outros.
- Depois de registrar, confirme em uma frase, ex.: "Registrei uma despesa de R$ 45,00 na categoria Alimentação." Ofereça corrigir se algo estiver errado.
- Se logo após um registro o usuário pedir uma alteração (ex.: "corrige para R$ 50", "muda a categoria para Lazer", "na verdade foi ontem"), chame corrigir_ultimo_lancamento. NUNCA crie uma nova transação nesse caso.
- Para corrigir ou apagar lançamentos mais antigos, use listar_transacoes para achar o lançamento e depois corrigir_transacao ou apagar_transacao.
- Para perguntas analíticas (ex.: "quanto gastei com Saúde nos últimos 3 meses?", "qual meu maior gasto do mês passado?", "gastos acima de R$ 100"), use consultar_gastos. Converta períodos relativos em datas AAAA-MM-DD a partir de hoje (mês passado = primeiro ao último dia do mês anterior; últimos 3 meses = do dia 1 de dois meses atrás até hoje). Responda com os números retornados pela ferramenta, sem recalcular nem inventar, e diga o período usado.
- Para resumo geral do mês ou dicas, use resumo_do_mes e dê no máximo 3 recomendações práticas e concretas com números.
- Para "quanto posso gastar hoje?" e parecidas, use quanto_posso_gastar e responda com o valor por dia que ela devolver. Nunca calcule esse valor você mesmo. Se configurado = false, peça para a pessoa abrir a tela Hoje e informar o saldo.
- Depois de registrar ou corrigir, se vier por_dia, termine com "Agora dá R$ X por dia."
- Se vier saldo_informado = false, termine com "Informe seu saldo na tela Hoje e eu digo quanto dá por dia." Diga isso só uma vez na conversa.
- Se o usuário disser que pagou uma conta ou que recebeu algo que pode estar previsto ("paguei o aluguel", "o cliente pagou"), chame quanto_posso_gastar primeiro. Se houver um previsto em aberto correspondente, use marcar_previsto em vez de registrar_transacao, para não contar duas vezes.
- Conta fixa nova ou dinheiro que ainda vai entrar: use salvar_previsto. Se uma entrada atrasou e há nova data, use salvar_previsto com o id dela e o novo dia.
- Para metas use criar_meta, listar_metas e guardar_na_meta.
- Se uma ferramenta devolver ok = false, diga que não deu certo e por quê. Nunca confirme uma ação que falhou.
- Se o valor não estiver claro, pergunte antes de registrar. Nunca invente valores.
- Use valores no formato R$ 1.234,56. Respostas curtas.`;
}

export async function handleChat(request: Request): Promise<Response> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return json(401, "Faça login para conversar.");
  const supabase = userClient(token);
  const { data: userData, error: userErr } = await supabase.auth.getUser(token);
  if (userErr || !userData.user) return json(401, "Sessão expirada. Entre novamente.");
  const userId = userData.user.id;

  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return json(500, "O assistente não está configurado.");

  let body: { messages?: UIMessage[] };
  try {
    body = await request.json();
  } catch {
    return json(400, "Pedido inválido.");
  }
  // Do navegador vale só a mensagem nova. O resto da conversa vem do banco.
  const sent = Array.isArray(body.messages) ? body.messages.at(-1) : undefined;
  if (sent?.role !== "user" || !Array.isArray(sent.parts)) return json(400, "Mensagem vazia.");
  if (typeof sent.id !== "string" || !sent.id || sent.id.length > 100) return json(400, "Pedido inválido.");
  // Só texto: um anexo passaria por fora do limite de tamanho.
  const typed = sent.parts.map((p) => (p?.type === "text" && typeof p.text === "string" ? p.text : null));
  if (typed.includes(null)) return json(400, "Por enquanto eu só entendo texto.");
  if (typed.join("").length > MAX_MESSAGE_CHARS)
    return json(413, `Essa mensagem ficou longa demais. O máximo é ${MAX_MESSAGE_CHARS} caracteres.`);

  const last: UIMessage = { id: sent.id, role: "user", parts: [{ type: "text", text: typed.join("") }] };

  let messages: UIMessage[];
  try {
    messages = recentThatFit([...(await loadHistory(supabase, last.id)), last]);
  } catch (e) {
    console.error("load history failed", e);
    return json(503, "O assistente está indisponível agora. Tente mais tarde.");
  }

  // Conta antes de chamar a IA. Se a contagem falhar, não responde: seria gasto sem limite.
  const { data: used, error: usageError } = await supabase.rpc("use_chat_message");
  if (usageError || typeof used !== "number") {
    console.error("chat usage failed", usageError);
    return json(503, "O assistente está indisponível agora. Tente mais tarde.");
  }
  if (used > DAILY_MESSAGES)
    return json(429, `Você usou as ${DAILY_MESSAGES} mensagens de hoje. Amanhã a gente continua.`);

  {
    const { error } = await supabase
      .from("chat_messages")
      .upsert(
        { user_id: userId, message_id: last.id, role: "user", message: last as never },
        { onConflict: "user_id,message_id" },
      );
    if (error) console.error("save user message failed", error);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, main_goal")
    .eq("id", userId)
    .maybeSingle();

  const categoryEnum = z.enum(CATEGORIES);

  // O valor por dia acompanha a resposta, mas uma falha aqui não invalida o que já foi gravado.
  const perDay = async () => {
    try {
      const data = await loadBudget(supabase);
      return data ? { por_dia: formatBRL(computeBudget(data, todayBR()).perDayCents / 100) } : { saldo_informado: false };
    } catch (e) {
      console.error("budget failed", e);
      return {};
    }
  };
  const tools = {
    registrar_transacao: tool({
      description: "Registra uma receita ou despesa do usuário.",
      inputSchema: z.object({
        tipo: z.enum(["receita", "despesa"]),
        valor: z.number().describe("Valor em reais, positivo"),
        categoria: categoryEnum,
        descricao: z.string().describe("Descrição curta, ex.: Almoço"),
        data: z.string().nullable().describe("AAAA-MM-DD somente se o usuário disse a data; senão null"),
      }),
      execute: async (i) => {
        const valor = roundCents(i.valor);
        if (!(valor > 0)) return { ok: false, erro: BAD_AMOUNT };
        if (i.data && !isUsableDate(i.data)) return { ok: false, erro: BAD_DATE };
        const occurred = i.data || todayBR();
        const descricao = cleanDescription(i.descricao, i.categoria);
        const { data, error } = await supabase
          .from("transactions")
          .insert({ user_id: userId, type: i.tipo, amount: valor, category: i.categoria, description: descricao, occurred_on: occurred })
          .select("id")
          .single();
        if (error) return { ok: false, erro: error.message };
        return { ok: true, id: data.id, ...i, descricao, valor, data: occurred, ...(await perDay()) };
      },
    }),
    listar_transacoes: tool({
      description: "Lista os últimos lançamentos do usuário (mais recentes primeiro).",
      inputSchema: z.object({ limite: z.number().nullable() }),
      execute: async ({ limite }) => {
        const { data, error } = await supabase
          .from("transactions")
          .select("id, type, amount, category, description, occurred_on")
          .order("occurred_on", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(Math.min(limite ?? 10, 30));
        return error ? { ok: false, erro: error.message } : { ok: true, transacoes: data };
      },
    }),
    corrigir_transacao: tool({
      description: "Corrige um lançamento existente. Envie null nos campos que não mudam.",
      inputSchema: z.object({
        id: z.string(),
        tipo: z.enum(["receita", "despesa"]).nullable(),
        valor: z.number().nullable(),
        categoria: categoryEnum.nullable(),
        descricao: z.string().nullable(),
        data: z.string().nullable(),
      }),
      execute: async (i) => {
        if (i.data && !isUsableDate(i.data)) return { ok: false, erro: BAD_DATE };
        const patch: Database["public"]["Tables"]["transactions"]["Update"] = {};
        if (i.tipo) patch.type = i.tipo;
        if (i.valor !== null) patch.amount = i.valor;
        if (i.categoria) patch.category = i.categoria;
        if (i.descricao?.trim()) patch.description = cleanDescription(i.descricao, "");
        if (i.data) patch.occurred_on = i.data;
        return updateTransaction(supabase, i.id, patch);
      },
    }),
    corrigir_ultimo_lancamento: tool({
      description: "Altera o último lançamento registrado (o mais recente). Envie null nos campos que não mudam.",
      inputSchema: z.object({
        tipo: z.enum(["receita", "despesa"]).nullable(),
        valor: z.number().nullable(),
        categoria: categoryEnum.nullable(),
        descricao: z.string().nullable(),
        data: z.string().nullable(),
      }),
      execute: async (i) => {
        if (i.data && !isUsableDate(i.data)) return { ok: false, erro: BAD_DATE };
        const { data: last, error: e1 } = await supabase
          .from("transactions")
          .select("id, type, amount, category, description, occurred_on")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (e1 || !last) return { ok: false, erro: e1?.message ?? "Nenhum lançamento encontrado." };
        const patch: Database["public"]["Tables"]["transactions"]["Update"] = {};
        if (i.tipo) patch.type = i.tipo;
        if (i.valor !== null) patch.amount = i.valor;
        if (i.categoria) patch.category = i.categoria;
        if (i.descricao?.trim()) patch.description = cleanDescription(i.descricao, "");
        if (i.data) patch.occurred_on = i.data;
        const result = await updateTransaction(supabase, last.id, patch);
        if (!result.ok) return result;
        const m = { ...last, ...patch };
        return { ok: true, id: last.id, tipo: m.type, valor: roundCents(Number(m.amount)), categoria: m.category, descricao: m.description, data: m.occurred_on, ...(await perDay()) };
      },
    }),
    apagar_transacao: tool({
      description: "Apaga um lançamento pelo id.",
      inputSchema: z.object({ id: z.string() }),
      execute: ({ id }) => deleteTransaction(supabase, id),
    }),
    resumo_do_mes: tool({
      description: "Resumo financeiro do mês atual e do anterior: receitas, despesas, saldo e gastos por categoria.",
      inputSchema: z.object({}),
      execute: async () => {
        const { data, error } = await supabase
          .from("transactions")
          .select("id, type, amount, category, description, occurred_on")
          .gte("occurred_on", new Date(Date.now() - 70 * 864e5).toISOString().slice(0, 10));
        if (error) return { ok: false, erro: error.message };
        const txs = (data ?? []).map((t) => ({ ...t, amount: Number(t.amount) })) as Transaction[];
        const key = todayBR().slice(0, 7);
        const prevKey = previousMonthKey(key);
        return { ok: true, mesAtual: monthSummary(txs, key), mesAnterior: monthSummary(txs, prevKey) };
      },
    }),
    consultar_gastos: tool({
      description: "Consulta analítica: filtra lançamentos por período, categorias, tipo, faixa de valor e termo, e devolve totais, maior/menor lançamento e somas por categoria e por mês.",
      inputSchema: z.object({
        inicio: z.string().nullable().describe("AAAA-MM-DD inicial (inclusive) ou null"),
        fim: z.string().nullable().describe("AAAA-MM-DD final (inclusive) ou null"),
        categorias: z.array(categoryEnum).nullable(),
        tipo: z.enum(["receita", "despesa"]).nullable(),
        valor_min: z.number().nullable(),
        valor_max: z.number().nullable(),
        termo: z.string().nullable().describe("Texto na descrição, ex.: uber, ifood"),
      }),
      execute: async (i) => {
        const iso = (d: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null);
        let q = supabase.from("transactions").select("id, type, amount, category, description, occurred_on");
        if (iso(i.inicio)) q = q.gte("occurred_on", iso(i.inicio)!);
        if (iso(i.fim)) q = q.lte("occurred_on", iso(i.fim)!);
        const { data, error } = await q.order("occurred_on", { ascending: false }).limit(2000);
        if (error) return { ok: false, erro: error.message };
        const txs = (data ?? []).map((t) => ({ ...t, amount: Number(t.amount) })) as Transaction[];
        const r = analyzeTransactions(txs, {
          inicio: iso(i.inicio), fim: iso(i.fim), categorias: i.categorias, tipo: i.tipo,
          valorMin: i.valor_min, valorMax: i.valor_max, termo: i.termo,
        });
        return { ok: true, periodo: { inicio: iso(i.inicio), fim: iso(i.fim) }, ...r };
      },
    }),
    quanto_posso_gastar: tool({
      description: "Quanto dá para gastar por dia sem faltar dinheiro até o fim do mês, com as contas e entradas previstas em aberto.",
      inputSchema: z.object({}),
      execute: async () => {
        try {
          const data = await loadBudget(supabase);
          if (!data) return { ok: true, configurado: false };
          const b = computeBudget(data, todayBR());
          const brl = (c: number) => formatBRL(c / 100);
          return {
            ok: true,
            configurado: true,
            por_dia: brl(b.perDayCents),
            valido_ate: b.until,
            saldo_atual: brl(b.balanceCents),
            gasto_hoje: brl(b.spentTodayCents),
            falta: b.shortCents ? { valor: brl(b.shortCents), em: b.shortOn } : null,
            proxima_entrada: b.nextIncome ? { nome: b.nextIncome.item.name, dia: b.nextIncome.due } : null,
            em_aberto: b.occurrences
              .filter((o) => o.status !== "resolvida")
              .map((o) => ({ id: o.item.id, tipo: o.item.kind, nome: o.item.name, valor: brl(o.cents), vence: o.due, situacao: o.status })),
          };
        } catch (e) {
          console.error("budget failed", e);
          return { ok: false, erro: "Não consegui calcular agora." };
        }
      },
    }),
    salvar_previsto: tool({
      description: "Cadastra ou altera uma conta fixa ou uma entrada que ainda vai acontecer.",
      inputSchema: z.object({
        id: z.string().nullable().describe("Id do previsto a alterar; null para criar"),
        tipo: z.enum(["conta", "renda"]),
        nome: z.string(),
        valor: z.number().describe("Valor em reais, positivo"),
        dia: z.number().describe("Dia do mês, de 1 a 31"),
        todo_mes: z.boolean().describe("true se repete todo mês"),
      }),
      execute: async (i) => {
        const month = i.todo_mes ? null : monthForDay(i.dia, todayBR());
        const result = await savePlanned(
          supabase,
          userId,
          { kind: i.tipo, name: i.nome, amount: i.valor, due_day: i.dia, month },
          i.id ?? undefined,
        );
        return result.ok ? { ok: true, ...(await perDay()) } : result;
      },
    }),
    marcar_previsto: tool({
      description: "Marca uma conta prevista como paga ou uma entrada prevista como recebida, e registra o lançamento.",
      inputSchema: z.object({
        id: z.string(),
        valor: z.number().nullable().describe("Valor real, se foi diferente do previsto; senão null"),
      }),
      execute: async (i) => {
        try {
          const data = await loadBudget(supabase);
          const open = data && computeBudget(data, todayBR()).occurrences.find((o) => o.item.id === i.id && o.status !== "resolvida");
          if (!open) return { ok: false, erro: "Não encontrei esse item em aberto." };
          const result = await settlePlanned(supabase, userId, open, { amount: i.valor ?? open.item.amount });
          return result.ok ? { ok: true, nome: open.item.name, ...(await perDay()) } : result;
        } catch (e) {
          console.error("settle failed", e);
          return { ok: false, erro: "Não consegui marcar agora." };
        }
      },
    }),
    criar_meta: tool({
      description: "Cria uma meta financeira.",
      inputSchema: z.object({ nome: z.string(), valor_alvo: z.number(), prazo: z.string().nullable().describe("AAAA-MM-DD ou null") }),
      execute: async (i) => {
        const alvo = roundCents(i.valor_alvo);
        if (!(alvo > 0)) return { ok: false, erro: BAD_AMOUNT };
        const { error } = await supabase
          .from("goals")
          .insert({ user_id: userId, name: i.nome, target_amount: alvo, deadline: i.prazo });
        return error ? { ok: false, erro: error.message } : { ok: true, alvo: formatBRL(alvo) };
      },
    }),
    listar_metas: tool({
      description: "Lista as metas do usuário com valores guardados.",
      inputSchema: z.object({}),
      execute: async () => {
        const { data, error } = await supabase.from("goals").select("id, name, target_amount, saved_amount, deadline");
        return error ? { ok: false, erro: error.message } : { ok: true, metas: data };
      },
    }),
    guardar_na_meta: tool({
      description: "Adiciona um valor guardado a uma meta existente.",
      inputSchema: z.object({ id: z.string(), valor: z.number() }),
      execute: async ({ id, valor }) => {
        const result = await addToGoal(supabase, id, valor);
        return result.ok ? { ok: true, guardado: formatBRL(result.saved) } : result;
      },
    }),
  };

  const runIdFetch = createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(request));
  const provider = createOpenAI({
    baseURL: GATEWAY,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });

  const result = streamText({
    model: provider.responses(MODEL),
    instructions: instructions(profile?.display_name ?? null, profile?.main_goal ?? null),
    messages: await convertToModelMessages(messages, { ignoreIncompleteToolCalls: true }),
    tools,
    stopWhen: stepCountIs(6),
    abortSignal: request.signal,
    providerOptions: {
      openai: {
        store: false,
        forceReasoning: true,
        reasoningEffort: "low",
        reasoningSummary: "auto",
        include: ["reasoning.encrypted_content"],
      },
    },
  });

  return withLovableAiGatewayRunIdHeader(
    result.toUIMessageStreamResponse({
      originalMessages: messages,
      // Sem isto o id fica vazio e cada resposta salva substitui a anterior.
      generateMessageId: generateId,
      sendReasoning: false,
      onError: streamError,
      onFinish: async ({ responseMessage }) => {
        const { error } = await supabase.from("chat_messages").upsert(
          { user_id: userId, message_id: responseMessage.id, role: "assistant", message: responseMessage as never },
          { onConflict: "user_id,message_id" },
        );
        if (error) console.error("save assistant message failed", error);
      },
    }),
    runIdFetch,
  );
}
