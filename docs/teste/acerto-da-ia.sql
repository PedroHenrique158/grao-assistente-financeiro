-- Quantos lançamentos do chat ficaram como a IA anotou. Só lê, e mostra apenas totais.
-- Quem apagou o histórico da conversa fica de fora.
WITH config AS (
  SELECT date '2027-01-01' AS inicio,              -- primeiro dia do teste
         ARRAY['seu-email@exemplo.com'] AS fora    -- suas contas, em minúsculas
),
anotados AS (
  SELECT DISTINCT ON (parte->'output'->>'id') m.user_id, parte->'output' AS o
  FROM public.chat_messages m
  JOIN auth.users u ON u.id = m.user_id
  CROSS JOIN config c
  CROSS JOIN LATERAL jsonb_array_elements(m.message->'parts') AS parte
  WHERE m.role = 'assistant'
    AND (u.created_at AT TIME ZONE 'America/Sao_Paulo')::date >= c.inicio
    AND NOT (lower(coalesce(u.email, '')) = ANY (c.fora))
    AND parte->>'type' = 'tool-registrar_transacao'
    AND parte->'output'->>'ok' = 'true'
),
comparados AS (
  SELECT t.id IS NULL AS apagado,
         t.amount IS DISTINCT FROM (o->>'valor')::numeric AS valor,
         t.category IS DISTINCT FROM o->>'categoria' AS categoria,
         t.type IS DISTINCT FROM o->>'tipo' AS tipo,
         t.occurred_on::text IS DISTINCT FROM o->>'data' AS data
  FROM anotados a
  LEFT JOIN public.transactions t ON t.id::text = o->>'id' AND t.user_id = a.user_id
)
SELECT count(*) AS anotados_pela_ia,
       count(*) FILTER (WHERE NOT (apagado OR valor OR categoria OR tipo OR data)) AS mantidos,
       round(100.0 * count(*) FILTER (WHERE NOT (apagado OR valor OR categoria OR tipo OR data))
             / nullif(count(*), 0)) AS pct_mantidos,
       count(*) FILTER (WHERE apagado) AS apagados,
       count(*) FILTER (WHERE valor AND NOT apagado) AS valor_corrigido,
       count(*) FILTER (WHERE categoria AND NOT apagado) AS categoria_corrigida,
       count(*) FILTER (WHERE tipo AND NOT apagado) AS tipo_corrigido,
       count(*) FILTER (WHERE data AND NOT apagado) AS data_corrigida
FROM comparados;
