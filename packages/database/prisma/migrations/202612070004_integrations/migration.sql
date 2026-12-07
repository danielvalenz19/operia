-- CreateTable
CREATE TABLE "BillingAttempt" (
    "organizationId" UUID NOT NULL,
    "attemptId" UUID NOT NULL,
    "plan" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "state" TEXT NOT NULL,
    "checkoutId" TEXT,
    "checkoutUrl" TEXT,
    "checkedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingAttempt_pkey" PRIMARY KEY ("organizationId")
);

-- CreateTable
CREATE TABLE "FiscalConnection" (
    "organizationId" UUID NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL,
    "taxId" TEXT NOT NULL,

    CONSTRAINT "FiscalConnection_pkey" PRIMARY KEY ("organizationId")
);

-- CreateTable
CREATE TABLE "FiscalPreparation" (
    "organizationId" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "recipient" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "issuerName" TEXT NOT NULL,
    "issuerTaxId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FiscalPreparation_pkey" PRIMARY KEY ("organizationId","saleId")
);

-- CreateIndex
CREATE UNIQUE INDEX "BillingAttempt_attemptId_key" ON "BillingAttempt"("attemptId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingAttempt_checkoutId_key" ON "BillingAttempt"("checkoutId");

-- AddForeignKey
ALTER TABLE "BillingAttempt" ADD CONSTRAINT "BillingAttempt_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FiscalConnection" ADD CONSTRAINT "FiscalConnection_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FiscalPreparation" ADD CONSTRAINT "FiscalPreparation_organizationId_saleId_fkey" FOREIGN KEY ("organizationId", "saleId") REFERENCES "RetailSale"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

DO $$
DECLARE item text;
BEGIN
  FOREACH item IN ARRAY ARRAY['BillingAttempt', 'FiscalConnection', 'FiscalPreparation']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', item);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', item);
    EXECUTE format('GRANT SELECT, INSERT ON public.%I TO operia_app', item);
    EXECUTE format('CREATE POLICY integration_read ON public.%I FOR SELECT TO operia_app USING (public.operia_workspace_owner("organizationId"))', item);
    EXECUTE format('CREATE POLICY integration_create ON public.%I FOR INSERT TO operia_app WITH CHECK (public.operia_workspace_owner("organizationId"))', item);
  END LOOP;
END
$$;

GRANT UPDATE ("state", "checkoutId", "checkoutUrl", "checkedAt") ON "BillingAttempt" TO operia_app;
GRANT UPDATE ("checkedAt", "status", "taxId") ON "FiscalConnection" TO operia_app;
CREATE POLICY billing_update ON "BillingAttempt" FOR UPDATE TO operia_app
  USING (operia_workspace_owner("organizationId")) WITH CHECK (operia_workspace_owner("organizationId"));
CREATE POLICY fiscal_connection_update ON "FiscalConnection" FOR UPDATE TO operia_app
  USING (operia_workspace_owner("organizationId")) WITH CHECK (operia_workspace_owner("organizationId"));
