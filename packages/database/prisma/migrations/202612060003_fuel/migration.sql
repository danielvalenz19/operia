-- CreateEnum
CREATE TYPE "FuelType" AS ENUM ('REGULAR', 'SUPERIOR', 'DIESEL');

-- CreateEnum
CREATE TYPE "FuelSaleType" AS ENUM ('CASH', 'CREDIT');

-- CreateTable
CREATE TABLE "FuelSettings" (
    "organizationId" UUID NOT NULL,
    "creditEnabled" BOOLEAN NOT NULL,

    CONSTRAINT "FuelSettings_pkey" PRIMARY KEY ("organizationId")
);

-- CreateTable
CREATE TABLE "FuelPrice" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "fuel" "FuelType" NOT NULL,
    "effectiveOn" DATE NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "authorizedBy" TEXT NOT NULL,
    "revision" BIGSERIAL NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FuelPrice_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "FuelCustomer" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "creditCents" INTEGER NOT NULL,
    "termsDays" INTEGER NOT NULL,

    CONSTRAINT "FuelCustomer_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "FuelDispatch" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "priceId" UUID NOT NULL,
    "customerId" UUID,
    "type" "FuelSaleType" NOT NULL,
    "businessDate" DATE NOT NULL,
    "milliGallons" INTEGER NOT NULL,
    "unitPriceCents" INTEGER NOT NULL,
    "discountCents" INTEGER NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "outstandingCents" INTEGER NOT NULL,
    "dueOn" DATE,
    "plate" TEXT,
    "voucher" TEXT,
    "recordedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FuelDispatch_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "FuelPayment" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "dispatchId" UUID NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "reference" TEXT,
    "recordedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FuelPayment_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FuelPrice_revision_key" ON "FuelPrice"("revision");

-- CreateIndex
CREATE INDEX "FuelPrice_organizationId_branchId_fuel_effectiveOn_revision_idx" ON "FuelPrice"("organizationId", "branchId", "fuel", "effectiveOn", "revision");

-- CreateIndex
CREATE UNIQUE INDEX "FuelCustomer_organizationId_name_key" ON "FuelCustomer"("organizationId", "name");

-- CreateIndex
CREATE INDEX "FuelDispatch_organizationId_branchId_businessDate_createdAt_idx" ON "FuelDispatch"("organizationId", "branchId", "businessDate", "createdAt");

-- CreateIndex
CREATE INDEX "FuelDispatch_organizationId_customerId_outstandingCents_idx" ON "FuelDispatch"("organizationId", "customerId", "outstandingCents");

-- CreateIndex
CREATE INDEX "FuelPayment_organizationId_dispatchId_idx" ON "FuelPayment"("organizationId", "dispatchId");

-- AddForeignKey
ALTER TABLE "FuelSettings" ADD CONSTRAINT "FuelSettings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FuelPrice" ADD CONSTRAINT "FuelPrice_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FuelCustomer" ADD CONSTRAINT "FuelCustomer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FuelDispatch" ADD CONSTRAINT "FuelDispatch_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FuelDispatch" ADD CONSTRAINT "FuelDispatch_organizationId_priceId_fkey" FOREIGN KEY ("organizationId", "priceId") REFERENCES "FuelPrice"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FuelDispatch" ADD CONSTRAINT "FuelDispatch_organizationId_customerId_fkey" FOREIGN KEY ("organizationId", "customerId") REFERENCES "FuelCustomer"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FuelPayment" ADD CONSTRAINT "FuelPayment_organizationId_dispatchId_fkey" FOREIGN KEY ("organizationId", "dispatchId") REFERENCES "FuelDispatch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "FuelPrice" ADD CONSTRAINT fuel_price_positive CHECK ("priceCents" BETWEEN 1 AND 99999);
ALTER TABLE "FuelCustomer" ADD CONSTRAINT fuel_credit_limit CHECK ("creditCents" BETWEEN 1 AND 1000000000 AND "termsDays" BETWEEN 0 AND 365);
ALTER TABLE "FuelDispatch" ADD CONSTRAINT fuel_dispatch_amounts CHECK (
  "milliGallons" BETWEEN 1 AND 10000000 AND "unitPriceCents" > 0
  AND "discountCents" >= 0 AND "totalCents" > 0
  AND "outstandingCents" BETWEEN 0 AND "totalCents"
  AND (("type" = 'CASH' AND "customerId" IS NULL AND "dueOn" IS NULL AND "outstandingCents" = 0)
    OR ("type" = 'CREDIT' AND "customerId" IS NOT NULL AND "dueOn" IS NOT NULL))
);
ALTER TABLE "FuelPayment" ADD CONSTRAINT fuel_payment_positive CHECK ("amountCents" > 0);
ALTER TABLE "FuelDispatch" ADD COLUMN "requestHash" TEXT NOT NULL;

CREATE FUNCTION operia_fuel_owner(workspace_id uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$
  SELECT public.operia_workspace_member(workspace_id, false)
    AND EXISTS (
      SELECT 1 FROM public."Membership" m
      WHERE m."organizationId" = workspace_id
        AND m."userId" = current_setting('operia.user_id', true)
        AND m."role" = 'OWNER'
    );
$$;

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['FuelSettings', 'FuelPrice', 'FuelCustomer', 'FuelDispatch', 'FuelPayment']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format('GRANT SELECT, INSERT ON public.%I TO operia_app', table_name);
    EXECUTE format('CREATE POLICY fuel_read ON public.%I FOR SELECT TO operia_app USING (public.operia_fuel_owner("organizationId"))', table_name);
    EXECUTE format('CREATE POLICY fuel_insert ON public.%I FOR INSERT TO operia_app WITH CHECK (public.operia_fuel_owner("organizationId"))', table_name);
  END LOOP;
END
$$;

GRANT USAGE ON SEQUENCE "FuelPrice_revision_seq" TO operia_app;
GRANT UPDATE ("creditEnabled") ON "FuelSettings" TO operia_app;
GRANT UPDATE ("outstandingCents") ON "FuelDispatch" TO operia_app;

CREATE POLICY fuel_settings_update ON "FuelSettings" FOR UPDATE TO operia_app
  USING (operia_fuel_owner("organizationId")) WITH CHECK (operia_fuel_owner("organizationId"));
CREATE POLICY fuel_dispatch_update ON "FuelDispatch" FOR UPDATE TO operia_app
  USING (operia_fuel_owner("organizationId")) WITH CHECK (operia_fuel_owner("organizationId"));
