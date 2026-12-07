-- CreateEnum
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT', 'APPROVED', 'SENT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');

-- DropIndex
DROP INDEX "RetailReturn_organizationId_saleId_key";

-- AlterTable
ALTER TABLE "PurchaseReceipt" ADD COLUMN     "orderId" UUID;

-- AlterTable
ALTER TABLE "PurchaseItem" ADD COLUMN     "orderLineId" UUID;

-- AlterTable
ALTER TABLE "SaleLine" ADD COLUMN     "returned" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "SaleAllocation" ADD COLUMN     "returnedUnits" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "RetailReturn" ADD COLUMN     "knownCostCents" BIGINT,
ADD COLUMN     "uncostedUnits" INTEGER;

-- CreateTable
CREATE TABLE "PurchaseOrder" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "document" TEXT NOT NULL,
    "expectedOn" DATE,
    "state" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "PurchaseOrderLine" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "sku" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "planned" INTEGER NOT NULL,
    "received" INTEGER NOT NULL DEFAULT 0,
    "unitCostCents" INTEGER NOT NULL,
    "taxCents" INTEGER NOT NULL,

    CONSTRAINT "PurchaseOrderLine_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateIndex
CREATE INDEX "PurchaseOrder_organizationId_state_createdAt_idx" ON "PurchaseOrder"("organizationId", "state", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseOrder_organizationId_document_key" ON "PurchaseOrder"("organizationId", "document");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseOrderLine_organizationId_orderId_productId_key" ON "PurchaseOrderLine"("organizationId", "orderId", "productId");

-- CreateIndex
CREATE INDEX "RetailReturn_organizationId_saleId_idx" ON "RetailReturn"("organizationId", "saleId");

-- AddForeignKey
ALTER TABLE "PurchaseReceipt" ADD CONSTRAINT "PurchaseReceipt_organizationId_orderId_fkey" FOREIGN KEY ("organizationId", "orderId") REFERENCES "PurchaseOrder"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_organizationId_orderLineId_fkey" FOREIGN KEY ("organizationId", "orderLineId") REFERENCES "PurchaseOrderLine"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_organizationId_supplierId_fkey" FOREIGN KEY ("organizationId", "supplierId") REFERENCES "Supplier"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT "PurchaseOrderLine_organizationId_orderId_fkey" FOREIGN KEY ("organizationId", "orderId") REFERENCES "PurchaseOrder"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT "PurchaseOrderLine_organizationId_productId_fkey" FOREIGN KEY ("organizationId", "productId") REFERENCES "Product"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

UPDATE "SaleLine" sl SET "returned" = sl.quantity
WHERE EXISTS (SELECT 1 FROM "RetailReturn" rr WHERE rr."organizationId" = sl."organizationId" AND rr."saleId" = sl."saleId");
UPDATE "SaleAllocation" sa SET "returnedUnits" = sa.units
WHERE EXISTS (
  SELECT 1 FROM "SaleLine" sl WHERE sl."organizationId" = sa."organizationId" AND sl.id = sa."lineId" AND sl.returned = sl.quantity
);
ALTER TABLE "SaleLine" ADD CONSTRAINT sold_returned_limit CHECK ("returned" BETWEEN 0 AND "quantity");
ALTER TABLE "SaleAllocation" ADD CONSTRAINT allocation_returned_limit CHECK ("returnedUnits" BETWEEN 0 AND "units");
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT purchase_order_qty CHECK ("planned" > 0 AND "received" BETWEEN 0 AND "planned" AND "unitCostCents" >= 0 AND "taxCents" >= 0);
ALTER TABLE "RetailReturn" ADD CONSTRAINT retail_return_amount CHECK ("totalCents" >= 0);

GRANT UPDATE ("returned") ON "SaleLine" TO operia_app;
GRANT UPDATE ("returnedUnits") ON "SaleAllocation" TO operia_app;
CREATE POLICY sale_line_return ON "SaleLine" FOR UPDATE TO operia_app
  USING (operia_workspace_owner("organizationId")) WITH CHECK (operia_workspace_owner("organizationId"));
CREATE POLICY allocation_return ON "SaleAllocation" FOR UPDATE TO operia_app
  USING (operia_workspace_owner("organizationId")) WITH CHECK (operia_workspace_owner("organizationId"));

DO $$
DECLARE item text;
BEGIN
  FOREACH item IN ARRAY ARRAY['PurchaseOrder', 'PurchaseOrderLine']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', item);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', item);
    EXECUTE format('GRANT SELECT, INSERT ON public.%I TO operia_app', item);
    EXECUTE format('CREATE POLICY order_read ON public.%I FOR SELECT TO operia_app USING (public.operia_workspace_member("organizationId", false))', item);
    EXECUTE format('CREATE POLICY order_create ON public.%I FOR INSERT TO operia_app WITH CHECK (public.operia_workspace_member("organizationId", true))', item);
    EXECUTE format('CREATE POLICY order_update ON public.%I FOR UPDATE TO operia_app USING (public.operia_workspace_member("organizationId", true)) WITH CHECK (public.operia_workspace_member("organizationId", true))', item);
  END LOOP;
END
$$;
GRANT UPDATE ("state", "updatedBy", "updatedAt") ON "PurchaseOrder" TO operia_app;
GRANT UPDATE ("received") ON "PurchaseOrderLine" TO operia_app;
