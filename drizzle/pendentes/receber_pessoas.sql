-- Receber pessoas: limite diário do chat e exclusão da conta.
-- AINDA NÃO APLICADA. Fica fora de drizzle/migrations para nada rodar sozinho:
-- revise e aplique uma vez, primeiro num banco de teste. Aplicar não apaga nem altera dados existentes.
BEGIN;

-- Uma linha por pessoa, só com o dia mais recente. Fica separada de chat_messages porque
-- a pessoa pode apagar o próprio histórico, e isso não pode devolver mensagens.
CREATE TABLE public.chat_usage (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL,
  used integer NOT NULL CHECK (used > 0)
);
ALTER TABLE public.chat_usage ENABLE ROW LEVEL SECURITY;
-- O Supabase libera tabelas novas para anon e authenticated por padrão. Aqui ninguém mexe direto.
REVOKE ALL ON public.chat_usage FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.chat_usage TO service_role;

-- Conta mais uma mensagem de quem chamou e devolve o total de hoje (Brasília).
-- O limite fica no servidor (DAILY_MESSAGES). Chamar isto à toa só gasta a própria cota.
CREATE FUNCTION public.use_chat_message() RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.chat_usage AS c (user_id, day, used)
  VALUES (auth.uid(), (now() AT TIME ZONE 'America/Sao_Paulo')::date, 1)
  ON CONFLICT (user_id) DO UPDATE
    SET used = CASE WHEN c.day = excluded.day THEN c.used + 1 ELSE 1 END, day = excluded.day
  RETURNING used;
$$;
REVOKE EXECUTE ON FUNCTION public.use_chat_message() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.use_chat_message() TO authenticated;

-- Estas três tabelas não eram ligadas à conta: excluir a pessoa deixava os dados para trás.
-- NOT VALID aceita sobras antigas, mas vale para tudo que for gravado e excluído daqui em diante.
ALTER TABLE public.transactions ADD CONSTRAINT transactions_user_fk
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID;
ALTER TABLE public.goals ADD CONSTRAINT goals_user_fk
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID;
ALTER TABLE public.chat_messages ADD CONSTRAINT chat_messages_user_fk
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID;

-- Exclui a conta de quem chamou. O resto sai junto pelas ligações acima, ou nada sai.
CREATE FUNCTION public.delete_my_account() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  DELETE FROM auth.users WHERE id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'conta não encontrada'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

COMMIT;
