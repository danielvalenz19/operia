-- CreateTable
CREATE TABLE "BillingEvent" (
    "id" TEXT NOT NULL,
    "organizationId" UUID NOT NULL,
    "providerIntent" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BillingEvent_providerIntent_key" ON "BillingEvent"("providerIntent");

-- AddForeignKey
ALTER TABLE "BillingEvent" ADD CONSTRAINT "BillingEvent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "BillingAttempt"("organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE FUNCTION operia_workspace_cashier(workspace_id uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$
  SELECT public.operia_workspace_member(workspace_id, false)
    AND EXISTS (
      SELECT 1 FROM public."Membership" scoped
      WHERE scoped."organizationId" = workspace_id
        AND scoped."userId" = current_setting('operia.user_id', true)
        AND scoped."role" IN ('OWNER', 'CASHIER')
    );
$$;

DO $$
DECLARE item text;
BEGIN
  FOREACH item IN ARRAY ARRAY['CashShift', 'CashMovement', 'RetailSale', 'SaleLine', 'SaleAllocation', 'SalePayment']
  LOOP
    EXECUTE format('ALTER POLICY checkout_read ON public.%I USING (public.operia_workspace_cashier("organizationId"))', item);
    EXECUTE format('ALTER POLICY checkout_write ON public.%I WITH CHECK (public.operia_workspace_cashier("organizationId"))', item);
  END LOOP;
END
$$;
ALTER POLICY checkout_read ON "RetailReturn" USING (operia_workspace_cashier("organizationId"));
ALTER POLICY cash_shift_close ON "CashShift" USING (operia_workspace_cashier("organizationId")) WITH CHECK (operia_workspace_cashier("organizationId"));
CREATE POLICY checkout_stock_update ON "Lot" FOR UPDATE TO operia_app
  USING (operia_workspace_cashier("organizationId") AND current_setting('operia.checkout', true) = 'yes')
  WITH CHECK (operia_workspace_cashier("organizationId") AND current_setting('operia.checkout', true) = 'yes');
CREATE POLICY checkout_stock_record ON "StockMovement" FOR INSERT TO operia_app
  WITH CHECK (operia_workspace_cashier("organizationId") AND current_setting('operia.checkout', true) = 'yes' AND "kind" = 'SALE'
    AND "actorId" = current_setting('operia.user_id', true));
CREATE POLICY checkout_event_create ON "WorkspaceEvent" FOR INSERT TO operia_app
  WITH CHECK (operia_workspace_cashier("organizationId") AND current_setting('operia.checkout', true) = 'yes' AND "kind" = 'CASH_CLOSED');

ALTER TABLE "BillingEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BillingEvent" FORCE ROW LEVEL SECURITY;

CREATE FUNCTION operia_recurrente_paid(message_id text, checkout_id text, intent_id text, paid_cents integer) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  workspace_id uuid;
  recorded integer;
BEGIN
  SELECT "organizationId" INTO workspace_id FROM public."BillingAttempt"
    WHERE "checkoutId" = checkout_id AND "amountCents" = paid_cents AND "state" IN ('OPEN', 'VERIFIED')
    FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;

  INSERT INTO public."BillingEvent" (id, "organizationId", "providerIntent") VALUES (message_id, workspace_id, intent_id)
    ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS recorded = ROW_COUNT;
  IF recorded > 0 THEN
    UPDATE public."BillingAttempt" SET "state" = 'VERIFIED', "checkoutUrl" = NULL, "checkedAt" = now()
      WHERE "organizationId" = workspace_id AND "state" = 'OPEN';
  END IF;
  RETURN true;
END
$$;

REVOKE EXECUTE ON FUNCTION operia_recurrente_paid(text, text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_recurrente_paid(text, text, text, integer) TO operia_app;
