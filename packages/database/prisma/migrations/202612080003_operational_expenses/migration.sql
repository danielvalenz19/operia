CREATE TYPE "ExpenseMethod" AS ENUM ('CASH', 'CARD', 'TRANSFER', 'OTHER');

CREATE TABLE "OperationalExpense" (
  "organizationId" UUID NOT NULL,
  id UUID NOT NULL,
  "branchId" UUID NOT NULL,
  "cashShiftId" UUID,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "businessDate" DATE NOT NULL,
  method "ExpenseMethod" NOT NULL,
  reference TEXT,
  notes TEXT,
  "recordedBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OperationalExpense_pkey" PRIMARY KEY ("organizationId", id),
  CONSTRAINT "OperationalExpense_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "OperationalExpense_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "OperationalExpense_organizationId_cashShiftId_fkey" FOREIGN KEY ("organizationId", "cashShiftId") REFERENCES "CashShift"("organizationId", id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT operational_expense_fields CHECK (
    "amountCents" > 0 AND length(btrim(category)) BETWEEN 2 AND 60
    AND length(btrim(description)) BETWEEN 2 AND 180
    AND (reference IS NULL OR length(reference) <= 180)
    AND (notes IS NULL OR length(notes) <= 180)
    AND ((method = 'CASH' AND "cashShiftId" IS NOT NULL) OR (method <> 'CASH' AND "cashShiftId" IS NULL))
  )
);

CREATE INDEX "OperationalExpense_organizationId_branchId_businessDate_idx"
  ON "OperationalExpense"("organizationId", "branchId", "businessDate");
CREATE INDEX "OperationalExpense_organizationId_cashShiftId_createdAt_idx"
  ON "OperationalExpense"("organizationId", "cashShiftId", "createdAt");

ALTER TABLE "OperationalExpense" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OperationalExpense" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON "OperationalExpense" TO operia_app;
CREATE POLICY operational_expense_read ON "OperationalExpense" FOR SELECT TO operia_app
  USING (public.operia_workspace_member("organizationId", false));
CREATE POLICY operational_expense_create ON "OperationalExpense" FOR INSERT TO operia_app
  WITH CHECK (public.operia_workspace_member("organizationId", true)
    AND "recordedBy" = current_setting('operia.user_id', true));
CREATE POLICY operational_expense_branch_scope ON "OperationalExpense" AS RESTRICTIVE FOR ALL TO operia_app
  USING (public.operia_branch_allowed("organizationId", "branchId"))
  WITH CHECK (public.operia_branch_allowed("organizationId", "branchId"));
