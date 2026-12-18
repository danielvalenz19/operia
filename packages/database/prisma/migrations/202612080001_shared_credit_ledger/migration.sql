CREATE TYPE "CreditSource" AS ENUM ('RETAIL_SALE', 'FUEL_DISPATCH');
CREATE TYPE "CreditStatus" AS ENUM ('OPEN', 'PARTIAL', 'PAID');

ALTER TABLE "Customer"
  ADD COLUMN "creditEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "creditBlocked" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "creditLimitCents" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "creditTermsDays" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "creditNotes" TEXT;

ALTER TABLE "RetailSale" ADD COLUMN "creditCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "RetailReturn" ADD COLUMN "creditAdjustedCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Customer" ADD CONSTRAINT customer_credit_terms_check CHECK (
  "creditLimitCents" >= 0 AND "creditTermsDays" BETWEEN 0 AND 365
);

DROP POLICY crm_customer_read ON "Customer";
DROP POLICY crm_customer_insert ON "Customer";
CREATE POLICY company_customer_read ON "Customer" FOR SELECT TO operia_app
  USING (public.operia_workspace_member("organizationId", false));
CREATE POLICY company_customer_insert ON "Customer" FOR INSERT TO operia_app
  WITH CHECK (public.operia_workspace_member("organizationId", true) AND "createdBy" = current_setting('operia.user_id', true));
GRANT UPDATE ("creditEnabled", "creditBlocked", "creditLimitCents", "creditTermsDays", "creditNotes") ON "Customer" TO operia_app;
CREATE POLICY customer_credit_update ON "Customer" FOR UPDATE TO operia_app
  USING (public.operia_workspace_owner("organizationId"))
  WITH CHECK (public.operia_workspace_owner("organizationId"));
GRANT UPDATE ("creditCents", "termsDays") ON "FuelCustomer" TO operia_app;
CREATE POLICY sync_fuel_customer_credit ON "FuelCustomer" FOR UPDATE TO operia_app
  USING (public.operia_workspace_owner("organizationId"))
  WITH CHECK (public.operia_workspace_owner("organizationId"));

CREATE TEMP TABLE fuel_customer_credit_migration ON COMMIT DROP AS
SELECT "organizationId", id AS "fuelCustomerId", COALESCE("customerId", gen_random_uuid()) AS "customerId",
       name, "creditCents", "termsDays"
FROM "FuelCustomer";

INSERT INTO "Customer" (
  "organizationId", id, name, "createdBy", kind, "legalName", active, "creditEnabled", "creditLimitCents", "creditTermsDays"
)
SELECT f."organizationId", f."customerId", f.name, 'system:fuel-credit-migration', 'COMPANY', f.name, true, true, f."creditCents", f."termsDays"
FROM fuel_customer_credit_migration f
WHERE NOT EXISTS (
  SELECT 1 FROM "Customer" c WHERE c."organizationId" = f."organizationId" AND c.id = f."customerId"
);

UPDATE "FuelCustomer" f
SET "customerId" = migration."customerId"
FROM fuel_customer_credit_migration migration
WHERE f."organizationId" = migration."organizationId" AND f.id = migration."fuelCustomerId";

UPDATE "Customer" c
SET "creditEnabled" = true, "creditLimitCents" = f."creditCents", "creditTermsDays" = f."termsDays"
FROM fuel_customer_credit_migration f
WHERE f."organizationId" = c."organizationId" AND f."customerId" = c.id;

CREATE TABLE "CreditObligation" (
  "organizationId" UUID NOT NULL,
  id UUID NOT NULL,
  "customerId" UUID NOT NULL,
  "branchId" UUID NOT NULL,
  source "CreditSource" NOT NULL,
  "saleId" UUID,
  "fuelDispatchId" UUID,
  "amountCents" INTEGER NOT NULL,
  "settledCents" INTEGER NOT NULL DEFAULT 0,
  "issuedOn" DATE NOT NULL,
  "dueOn" DATE NOT NULL,
  status "CreditStatus" NOT NULL DEFAULT 'OPEN',
  "createdBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreditObligation_pkey" PRIMARY KEY ("organizationId", id),
  CONSTRAINT "CreditObligation_source_check" CHECK (
    (source = 'RETAIL_SALE' AND "saleId" IS NOT NULL AND "fuelDispatchId" IS NULL) OR
    (source = 'FUEL_DISPATCH' AND "fuelDispatchId" IS NOT NULL AND "saleId" IS NULL)
  ),
  CONSTRAINT "CreditObligation_amount_check" CHECK ("amountCents" > 0 AND "settledCents" >= 0 AND "settledCents" <= "amountCents"),
  CONSTRAINT "CreditObligation_due_check" CHECK ("dueOn" >= "issuedOn")
);

CREATE UNIQUE INDEX "CreditObligation_organizationId_saleId_key" ON "CreditObligation"("organizationId", "saleId");
CREATE UNIQUE INDEX "CreditObligation_organizationId_fuelDispatchId_key" ON "CreditObligation"("organizationId", "fuelDispatchId");
CREATE INDEX "CreditObligation_organizationId_customerId_dueOn_status_idx" ON "CreditObligation"("organizationId", "customerId", "dueOn", status);
CREATE INDEX "CreditObligation_organizationId_branchId_dueOn_status_idx" ON "CreditObligation"("organizationId", "branchId", "dueOn", status);

CREATE TABLE "CreditPayment" (
  "organizationId" UUID NOT NULL,
  id UUID NOT NULL,
  "customerId" UUID NOT NULL,
  "branchId" UUID NOT NULL,
  "amountCents" INTEGER NOT NULL,
  method "SaleMethod" NOT NULL,
  reference TEXT,
  "cashShiftId" UUID,
  "recordedBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreditPayment_pkey" PRIMARY KEY ("organizationId", id),
  CONSTRAINT "CreditPayment_amount_check" CHECK ("amountCents" > 0)
);

CREATE INDEX "CreditPayment_organizationId_customerId_createdAt_idx" ON "CreditPayment"("organizationId", "customerId", "createdAt");
CREATE INDEX "CreditPayment_organizationId_branchId_createdAt_idx" ON "CreditPayment"("organizationId", "branchId", "createdAt");

CREATE TABLE "CreditApplication" (
  "organizationId" UUID NOT NULL,
  id UUID NOT NULL,
  "paymentId" UUID NOT NULL,
  "obligationId" UUID NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreditApplication_pkey" PRIMARY KEY ("organizationId", id),
  CONSTRAINT "CreditApplication_amount_check" CHECK ("amountCents" > 0)
);

CREATE UNIQUE INDEX "CreditApplication_organizationId_paymentId_obligationId_key"
  ON "CreditApplication"("organizationId", "paymentId", "obligationId");
CREATE INDEX "CreditApplication_organizationId_obligationId_createdAt_idx"
  ON "CreditApplication"("organizationId", "obligationId", "createdAt");

ALTER TABLE "CreditObligation"
  ADD CONSTRAINT "CreditObligation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "CreditObligation_organizationId_customerId_fkey" FOREIGN KEY ("organizationId", "customerId") REFERENCES "Customer"("organizationId", id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "CreditObligation_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "CreditObligation_organizationId_saleId_fkey" FOREIGN KEY ("organizationId", "saleId") REFERENCES "RetailSale"("organizationId", id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "CreditObligation_organizationId_fuelDispatchId_fkey" FOREIGN KEY ("organizationId", "fuelDispatchId") REFERENCES "FuelDispatch"("organizationId", id) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CreditPayment"
  ADD CONSTRAINT "CreditPayment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "CreditPayment_organizationId_customerId_fkey" FOREIGN KEY ("organizationId", "customerId") REFERENCES "Customer"("organizationId", id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "CreditPayment_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "CreditPayment_organizationId_cashShiftId_fkey" FOREIGN KEY ("organizationId", "cashShiftId") REFERENCES "CashShift"("organizationId", id) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CreditApplication"
  ADD CONSTRAINT "CreditApplication_organizationId_paymentId_fkey" FOREIGN KEY ("organizationId", "paymentId") REFERENCES "CreditPayment"("organizationId", id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "CreditApplication_organizationId_obligationId_fkey" FOREIGN KEY ("organizationId", "obligationId") REFERENCES "CreditObligation"("organizationId", id) ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "CreditObligation" (
  "organizationId", id, "customerId", "branchId", source, "fuelDispatchId", "amountCents", "settledCents",
  "issuedOn", "dueOn", status, "createdBy", "createdAt", "updatedAt"
)
SELECT d."organizationId", gen_random_uuid(), fc."customerId", d."branchId", 'FUEL_DISPATCH', d.id,
       d."totalCents", d."totalCents" - d."outstandingCents", d."businessDate", COALESCE(d."dueOn", d."businessDate"),
       CASE WHEN d."outstandingCents" = 0 THEN 'PAID'::"CreditStatus"
            WHEN d."outstandingCents" < d."totalCents" THEN 'PARTIAL'::"CreditStatus"
            ELSE 'OPEN'::"CreditStatus" END,
       d."recordedBy", d."createdAt", d."createdAt"
FROM "FuelDispatch" d
JOIN "FuelCustomer" fc ON fc."organizationId" = d."organizationId" AND fc.id = d."customerId"
WHERE d.type = 'CREDIT';

INSERT INTO "CreditPayment" (
  "organizationId", id, "customerId", "branchId", "amountCents", method, reference, "cashShiftId", "recordedBy", "createdAt"
)
SELECT p."organizationId", p.id, fc."customerId", d."branchId", p."amountCents", COALESCE(p."paymentMethod", 'CASH'::"SaleMethod"),
       p.reference, p."cashShiftId", p."recordedBy", p."createdAt"
FROM "FuelPayment" p
JOIN "FuelDispatch" d ON d."organizationId" = p."organizationId" AND d.id = p."dispatchId"
JOIN "FuelCustomer" fc ON fc."organizationId" = d."organizationId" AND fc.id = d."customerId"
WHERE d.type = 'CREDIT';

INSERT INTO "CreditApplication" ("organizationId", id, "paymentId", "obligationId", "amountCents", "createdAt")
SELECT p."organizationId", gen_random_uuid(), p.id, o.id, p."amountCents", p."createdAt"
FROM "FuelPayment" p
JOIN "CreditObligation" o ON o."organizationId" = p."organizationId" AND o."fuelDispatchId" = p."dispatchId";

DO $$
DECLARE relation text;
BEGIN
  FOREACH relation IN ARRAY ARRAY['CreditObligation','CreditPayment','CreditApplication']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', relation);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', relation);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO operia_app', relation);
    EXECUTE format('CREATE POLICY credit_member_read ON public.%I FOR SELECT TO operia_app USING (public.operia_workspace_member("organizationId",false))', relation);
    EXECUTE format('CREATE POLICY credit_write ON public.%I FOR INSERT TO operia_app WITH CHECK (public.operia_workspace_member("organizationId",true) OR (current_setting(''operia.checkout'',true) = ''yes'' AND public.operia_workspace_member("organizationId",false)))', relation);
    EXECUTE format('CREATE POLICY credit_update ON public.%I FOR UPDATE TO operia_app USING (public.operia_workspace_member("organizationId",true) OR (current_setting(''operia.checkout'',true) = ''yes'' AND public.operia_workspace_member("organizationId",false))) WITH CHECK (public.operia_workspace_member("organizationId",true) OR (current_setting(''operia.checkout'',true) = ''yes'' AND public.operia_workspace_member("organizationId",false)))', relation);
  END LOOP;
END
$$;

CREATE POLICY credit_obligation_branch_scope ON "CreditObligation" AS RESTRICTIVE FOR ALL TO operia_app
  USING (public.operia_branch_allowed("organizationId", "branchId"))
  WITH CHECK (public.operia_branch_allowed("organizationId", "branchId"));
CREATE POLICY credit_payment_branch_scope ON "CreditPayment" AS RESTRICTIVE FOR ALL TO operia_app
  USING (public.operia_branch_allowed("organizationId", "branchId"))
  WITH CHECK (public.operia_branch_allowed("organizationId", "branchId"));
CREATE POLICY credit_application_parent_branch_scope ON "CreditApplication" AS RESTRICTIVE FOR ALL TO operia_app
  USING (EXISTS (
    SELECT 1 FROM public."CreditObligation" o
    WHERE o."organizationId" = "CreditApplication"."organizationId"
      AND o.id = "CreditApplication"."obligationId"
      AND public.operia_branch_allowed(o."organizationId", o."branchId")
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public."CreditObligation" o
    WHERE o."organizationId" = "CreditApplication"."organizationId"
      AND o.id = "CreditApplication"."obligationId"
      AND public.operia_branch_allowed(o."organizationId", o."branchId")
  ));
