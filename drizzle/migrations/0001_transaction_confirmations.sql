CREATE TABLE public.pending_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('receita','despesa')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  category text NOT NULL CHECK (category IN ('Alimentação','Transporte','Moradia','Saúde','Educação','Lazer','Salário','Outros')),
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 120),
  occurred_on date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '15 minutes'
);
CREATE INDEX pending_transactions_user_expiry ON public.pending_transactions(user_id, expires_at);
GRANT SELECT, INSERT, DELETE ON public.pending_transactions TO authenticated;
ALTER TABLE public.pending_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own pending transaction select" ON public.pending_transactions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own pending transaction insert" ON public.pending_transactions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own pending transaction delete" ON public.pending_transactions
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.transaction_confirmations (
  pending_id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  transaction_id uuid NOT NULL UNIQUE REFERENCES public.transactions(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.transaction_confirmations TO authenticated;
ALTER TABLE public.transaction_confirmations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own transaction confirmation select" ON public.transaction_confirmations
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.confirm_pending_transaction(p_pending_id uuid)
RETURNS TABLE (
  id uuid,
  type text,
  amount numeric,
  category text,
  description text,
  occurred_on date
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  pending public.pending_transactions%ROWTYPE;
  created_transaction_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO pending
  FROM public.pending_transactions
  WHERE id = p_pending_id
    AND user_id = auth.uid()
    AND expires_at > now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pending transaction not found or expired' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.transactions AS inserted
    (user_id, type, amount, category, description, occurred_on)
  VALUES (auth.uid(), pending.type, pending.amount, pending.category, pending.description, pending.occurred_on)
  RETURNING inserted.id INTO created_transaction_id;

  INSERT INTO public.transaction_confirmations (pending_id, user_id, transaction_id)
  VALUES (pending.id, auth.uid(), created_transaction_id);

  DELETE FROM public.pending_transactions WHERE id = pending.id;

  RETURN QUERY
  SELECT saved.id, saved.type, saved.amount, saved.category, saved.description, saved.occurred_on
  FROM public.transactions AS saved
  WHERE saved.id = created_transaction_id;
END;
$$;
REVOKE ALL ON FUNCTION public.confirm_pending_transaction(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.confirm_pending_transaction(uuid) TO authenticated;
