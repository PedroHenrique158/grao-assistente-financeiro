-- Quem voltou a anotar entre o 7º e o 13º dia. Só lê: não mostra valores nem mensagens.
WITH config AS (
  SELECT date '2027-01-01' AS inicio,              -- primeiro dia do teste
         ARRAY['seu-email@exemplo.com'] AS fora    -- suas contas, em minúsculas
),
hoje AS (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS d),
pessoas AS (
  SELECT u.id, p.display_name, (u.created_at AT TIME ZONE 'America/Sao_Paulo')::date AS cadastro
  FROM auth.users u
  CROSS JOIN config c
  LEFT JOIN public.profiles p ON p.id = u.id
  WHERE (u.created_at AT TIME ZONE 'America/Sao_Paulo')::date >= c.inicio
    AND NOT (lower(coalesce(u.email, '')) = ANY (c.fora))
),
-- Vale o dia em que a pessoa anotou, não a data do gasto.
dias AS (
  SELECT user_id, (created_at AT TIME ZONE 'America/Sao_Paulo')::date AS dia, count(*) AS n
  FROM public.transactions
  GROUP BY 1, 2
),
primeiro AS (SELECT user_id, min(dia) AS d0 FROM dias GROUP BY 1),
uso AS (
  SELECT pe.id, pe.display_name, pe.cadastro, f.d0,
         count(d.dia) AS dias_com_anotacao,
         coalesce(sum(d.n), 0) AS lancamentos,
         max(d.dia) AS ultima,
         coalesce(bool_or(d.dia BETWEEN f.d0 + 7 AND f.d0 + 13), false) AS voltou
  FROM pessoas pe
  LEFT JOIN primeiro f ON f.user_id = pe.id
  LEFT JOIN dias d ON d.user_id = pe.id
  GROUP BY 1, 2, 3, 4
)
SELECT display_name AS pessoa,
       cadastro,
       EXISTS (SELECT 1 FROM public.budgets b WHERE b.user_id = uso.id) AS informou_saldo,
       d0 AS primeira_anotacao,
       ultima AS ultima_anotacao,
       dias_com_anotacao,
       lancamentos,
       CASE
         WHEN voltou THEN 'voltou'
         -- Quem se cadastrou e nunca anotou também entra na conta.
         WHEN coalesce(d0, cadastro) + 13 < hoje.d THEN
           CASE WHEN d0 IS NULL THEN 'não voltou (nunca anotou)' ELSE 'não voltou' END
         WHEN d0 IS NULL THEN 'em andamento (ainda não anotou)'
         ELSE 'em andamento'
       END AS situacao,
       coalesce(d0, cadastro) + 14 AS conversa_final
FROM uso CROSS JOIN hoje
ORDER BY cadastro, pessoa;
