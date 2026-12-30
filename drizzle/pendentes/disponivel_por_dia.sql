-- Disponível por dia: saldo de partida, contas fixas e entradas esperadas.
-- AINDA NÃO APLICADA. Fica fora de drizzle/migrations para nada rodar sozinho:
-- revise e aplique uma vez, primeiro num banco de teste. Só acrescenta; não altera nem apaga dados.
BEGIN;

-- Quanto a pessoa tinha em mãos quando informou. O saldo atual é este valor mais o que veio depois.
CREATE TABLE public.budgets (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  balance numeric(12,2) NOT NULL,
  set_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.budgets TO authenticated;
GRANT ALL ON public.budgets TO service_role;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own budget" ON public.budgets FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.planned_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('conta','renda')),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  due_day smallint NOT NULL CHECK (due_day BETWEEN 1 AND 31),
  -- Vazio: todo mês. Preenchido: só no mês indicado (sempre o dia 1).
  month date CHECK (extract(day FROM month) = 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id)
);
CREATE INDEX planned_items_user ON public.planned_items(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.planned_items TO authenticated;
GRANT ALL ON public.planned_items TO service_role;
ALTER TABLE public.planned_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own planned" ON public.planned_items FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Liga o lançamento à conta que ele pagou, para ela não ser descontada duas vezes.
-- Apagar o lançamento reabre a conta; apagar a conta mantém o lançamento.
ALTER TABLE public.transactions
  ADD COLUMN planned_item_id uuid,
  ADD COLUMN planned_month date,
  ADD CONSTRAINT transactions_planned_fk FOREIGN KEY (planned_item_id, user_id)
    REFERENCES public.planned_items(id, user_id) ON DELETE SET NULL (planned_item_id),
  ADD CONSTRAINT transactions_planned_month CHECK (planned_item_id IS NULL OR planned_month IS NOT NULL),
  ADD CONSTRAINT transactions_planned_once UNIQUE (planned_item_id, planned_month);

COMMIT;
