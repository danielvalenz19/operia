-- CreateTable
CREATE TABLE "FuelReceipt" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "fuel" "FuelType" NOT NULL,
    "businessDate" DATE NOT NULL,
    "milliGallons" INTEGER NOT NULL,
    "totalCostCents" INTEGER,
    "supplier" TEXT NOT NULL,
    "reference" TEXT,
    "recordedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "requestHash" TEXT NOT NULL,

    CONSTRAINT "FuelReceipt_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateIndex
CREATE INDEX "FuelReceipt_organizationId_branchId_businessDate_createdAt_idx" ON "FuelReceipt"("organizationId", "branchId", "businessDate", "createdAt");

-- AddForeignKey
ALTER TABLE "FuelReceipt" ADD CONSTRAINT "FuelReceipt_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "FuelReceipt" ADD CONSTRAINT fuel_receipt_amounts CHECK (
  "milliGallons" BETWEEN 1 AND 10000000 AND ("totalCostCents" IS NULL OR "totalCostCents" BETWEEN 0 AND 1000000000)
);
ALTER TABLE "FuelReceipt" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FuelReceipt" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON "FuelReceipt" TO operia_app;
CREATE POLICY fuel_read ON "FuelReceipt" FOR SELECT TO operia_app
  USING (public.operia_fuel_owner("organizationId"));
CREATE POLICY fuel_insert ON "FuelReceipt" FOR INSERT TO operia_app WITH CHECK (
  public.operia_fuel_owner("organizationId") AND "recordedBy" = current_setting('operia.user_id', true)
);
