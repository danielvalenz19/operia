DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public._prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL) THEN
    RAISE EXCEPTION 'Hay migraciones incompletas en la copia';
  END IF;
  IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname IN ('RetailSale','CreditPayment','FiscalDocument','CrmQuote','ConversationMessage','ArmRun')
      AND c.relrowsecurity AND c.relforcerowsecurity) <> 6 THEN
    RAISE EXCEPTION 'La copia carece de políticas obligatorias RLS';
  END IF;
  IF to_regprocedure('public.operia_claim_arm_run()') IS NULL THEN RAISE EXCEPTION 'Falta la cola de ARM'; END IF;
END $$;
SET ROLE operia_app;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public."RetailSale") OR EXISTS (SELECT 1 FROM public."ArmRun") THEN
    RAISE EXCEPTION 'La copia permite acceder sin contexto de empresa';
  END IF;
END $$;
RESET ROLE;
