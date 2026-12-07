-- CreateEnum
CREATE TYPE "StockKind" AS ENUM ('RECEIPT', 'PURCHASE', 'PURCHASE_RETURN', 'ADJUSTMENT', 'TRANSFER_OUT', 'TRANSFER_IN', 'SALE', 'SALE_RETURN');

-- CreateEnum
CREATE TYPE "CashKind" AS ENUM ('IN', 'OUT', 'SALE', 'RETURN');

-- CreateEnum
CREATE TYPE "SaleMethod" AS ENUM ('CASH', 'CARD', 'TRANSFER');

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "activeIngredient" TEXT,
ADD COLUMN     "baseUnit" TEXT NOT NULL DEFAULT 'Unidad',
ADD COLUMN     "brand" TEXT,
ADD COLUMN     "category" TEXT,
ADD COLUMN     "minimumStock" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "priceCents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "restricted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "trackLots" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Lot" ADD COLUMN     "quarantined" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "unitCostCents" INTEGER,
ALTER COLUMN "expiresAt" DROP NOT NULL;

-- AlterTable
ALTER TABLE "StockMovement" ADD COLUMN     "kind" "StockKind" NOT NULL DEFAULT 'RECEIPT',
ADD COLUMN     "reason" TEXT,
ADD COLUMN     "referenceId" UUID;

-- CreateTable
CREATE TABLE "Presentation" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "barcode" TEXT,
    "baseUnits" INTEGER NOT NULL,
    "priceCents" INTEGER NOT NULL,

    CONSTRAINT "Presentation_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "InventoryOperation" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "digest" TEXT NOT NULL,
    "result" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryOperation_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "Supplier" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "taxId" TEXT,
    "contact" TEXT,
    "terms" TEXT,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "PurchaseReceipt" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "document" TEXT NOT NULL,
    "referenceHash" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "businessDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchaseReceipt_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "PurchaseItem" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "receiptId" UUID NOT NULL,
    "lotId" UUID NOT NULL,
    "sku" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitCostCents" INTEGER NOT NULL,
    "returned" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PurchaseItem_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "CashShift" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "openedBy" TEXT NOT NULL,
    "openingCents" INTEGER NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedBy" TEXT,
    "closedAt" TIMESTAMP(3),
    "countedCents" INTEGER,
    "expectedCents" INTEGER,
    "closingNote" TEXT,

    CONSTRAINT "CashShift_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "CashMovement" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "shiftId" UUID NOT NULL,
    "actorId" TEXT NOT NULL,
    "kind" "CashKind" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CashMovement_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "RetailSale" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "shiftId" UUID NOT NULL,
    "actorId" TEXT NOT NULL,
    "number" BIGSERIAL NOT NULL,
    "requestHash" TEXT NOT NULL,
    "businessDate" DATE NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "discountCents" INTEGER NOT NULL,
    "discountReason" TEXT,
    "tenderedCents" INTEGER NOT NULL,
    "changeCents" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RetailSale_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "SaleLine" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "sku" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "unitName" TEXT NOT NULL,
    "factor" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPriceCents" INTEGER NOT NULL,

    CONSTRAINT "SaleLine_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "SaleAllocation" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "lineId" UUID NOT NULL,
    "lotId" UUID NOT NULL,
    "units" INTEGER NOT NULL,
    "unitCostCents" INTEGER,

    CONSTRAINT "SaleAllocation_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "SalePayment" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "method" "SaleMethod" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "reference" TEXT,

    CONSTRAINT "SalePayment_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "RetailReturn" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "actorId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RetailReturn_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Presentation_organizationId_barcode_key" ON "Presentation"("organizationId", "barcode");

-- CreateIndex
CREATE UNIQUE INDEX "Presentation_organizationId_productId_name_key" ON "Presentation"("organizationId", "productId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_organizationId_name_key" ON "Supplier"("organizationId", "name");

-- CreateIndex
CREATE INDEX "PurchaseReceipt_organizationId_branchId_createdAt_idx" ON "PurchaseReceipt"("organizationId", "branchId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseReceipt_organizationId_supplierId_document_key" ON "PurchaseReceipt"("organizationId", "supplierId", "document");

-- CreateIndex
CREATE INDEX "CashShift_organizationId_branchId_openedAt_idx" ON "CashShift"("organizationId", "branchId", "openedAt");

-- CreateIndex
CREATE INDEX "CashMovement_organizationId_shiftId_createdAt_idx" ON "CashMovement"("organizationId", "shiftId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RetailSale_number_key" ON "RetailSale"("number");

-- CreateIndex
CREATE INDEX "RetailSale_organizationId_branchId_businessDate_idx" ON "RetailSale"("organizationId", "branchId", "businessDate");

-- CreateIndex
CREATE INDEX "SaleLine_organizationId_saleId_idx" ON "SaleLine"("organizationId", "saleId");

-- CreateIndex
CREATE INDEX "SalePayment_organizationId_saleId_idx" ON "SalePayment"("organizationId", "saleId");

-- CreateIndex
CREATE UNIQUE INDEX "RetailReturn_organizationId_saleId_key" ON "RetailReturn"("organizationId", "saleId");

-- CreateIndex
CREATE INDEX "Product_organizationId_name_idx" ON "Product"("organizationId", "name");

-- CreateIndex
CREATE INDEX "Lot_organizationId_branchId_productId_expiresAt_idx" ON "Lot"("organizationId", "branchId", "productId", "expiresAt");

-- CreateIndex
CREATE INDEX "StockMovement_organizationId_createdAt_idx" ON "StockMovement"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "StockMovement_organizationId_referenceId_idx" ON "StockMovement"("organizationId", "referenceId");

-- AddForeignKey
ALTER TABLE "Presentation" ADD CONSTRAINT "Presentation_organizationId_productId_fkey" FOREIGN KEY ("organizationId", "productId") REFERENCES "Product"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseReceipt" ADD CONSTRAINT "PurchaseReceipt_organizationId_supplierId_fkey" FOREIGN KEY ("organizationId", "supplierId") REFERENCES "Supplier"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseReceipt" ADD CONSTRAINT "PurchaseReceipt_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_organizationId_receiptId_fkey" FOREIGN KEY ("organizationId", "receiptId") REFERENCES "PurchaseReceipt"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_organizationId_lotId_fkey" FOREIGN KEY ("organizationId", "lotId") REFERENCES "Lot"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashShift" ADD CONSTRAINT "CashShift_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashMovement" ADD CONSTRAINT "CashMovement_organizationId_shiftId_fkey" FOREIGN KEY ("organizationId", "shiftId") REFERENCES "CashShift"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailSale" ADD CONSTRAINT "RetailSale_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailSale" ADD CONSTRAINT "RetailSale_organizationId_shiftId_fkey" FOREIGN KEY ("organizationId", "shiftId") REFERENCES "CashShift"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleLine" ADD CONSTRAINT "SaleLine_organizationId_saleId_fkey" FOREIGN KEY ("organizationId", "saleId") REFERENCES "RetailSale"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleAllocation" ADD CONSTRAINT "SaleAllocation_organizationId_lineId_fkey" FOREIGN KEY ("organizationId", "lineId") REFERENCES "SaleLine"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleAllocation" ADD CONSTRAINT "SaleAllocation_organizationId_lotId_fkey" FOREIGN KEY ("organizationId", "lotId") REFERENCES "Lot"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalePayment" ADD CONSTRAINT "SalePayment_organizationId_saleId_fkey" FOREIGN KEY ("organizationId", "saleId") REFERENCES "RetailSale"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetailReturn" ADD CONSTRAINT "RetailReturn_organizationId_saleId_fkey" FOREIGN KEY ("organizationId", "saleId") REFERENCES "RetailSale"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Product" ADD CONSTRAINT catalog_nonnegative CHECK ("priceCents" >= 0 AND "minimumStock" >= 0);
ALTER TABLE "Presentation" ADD CONSTRAINT presentation_units CHECK ("baseUnits" > 0 AND "priceCents" > 0);
ALTER TABLE "Lot" ADD CONSTRAINT lot_cost_nonnegative CHECK ("unitCostCents" IS NULL OR "unitCostCents" >= 0);
ALTER TABLE "PurchaseItem" ADD CONSTRAINT purchase_amounts CHECK ("quantity" > 0 AND "unitCostCents" >= 0 AND "returned" BETWEEN 0 AND "quantity");
ALTER TABLE "CashMovement" ADD CONSTRAINT cash_movement_sign CHECK (
  ("kind" IN ('IN', 'SALE') AND "amountCents" > 0)
  OR ("kind" IN ('OUT', 'RETURN') AND "amountCents" < 0)
);
ALTER TABLE "RetailSale" ADD CONSTRAINT retail_sale_amounts CHECK ("totalCents" > 0 AND "discountCents" >= 0 AND "changeCents" >= 0);
ALTER TABLE "SaleLine" ADD CONSTRAINT sale_line_amounts CHECK ("factor" > 0 AND "quantity" > 0 AND "unitPriceCents" > 0);
ALTER TABLE "SaleAllocation" ADD CONSTRAINT sale_allocation_units CHECK ("units" > 0);
ALTER TABLE "SalePayment" ADD CONSTRAINT sale_payment_amount CHECK ("amountCents" > 0);
CREATE UNIQUE INDEX one_open_shift_per_branch ON "CashShift" ("organizationId", "branchId") WHERE "closedAt" IS NULL;

CREATE FUNCTION operia_workspace_owner(workspace_id uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$
  SELECT public.operia_workspace_member(workspace_id, false)
    AND EXISTS (
      SELECT 1 FROM public."Membership" scoped
      WHERE scoped."organizationId" = workspace_id
        AND scoped."userId" = current_setting('operia.user_id', true)
        AND scoped."role" = 'OWNER'
    );
$$;

DO $$
DECLARE item text;
BEGIN
  FOREACH item IN ARRAY ARRAY['Presentation', 'InventoryOperation', 'Supplier', 'PurchaseReceipt', 'PurchaseItem']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', item);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', item);
    EXECUTE format('GRANT SELECT, INSERT ON public.%I TO operia_app', item);
    EXECUTE format('CREATE POLICY operations_read ON public.%I FOR SELECT TO operia_app USING (public.operia_workspace_member("organizationId", false))', item);
    EXECUTE format('CREATE POLICY operations_write ON public.%I FOR INSERT TO operia_app WITH CHECK (public.operia_workspace_member("organizationId", true))', item);
  END LOOP;

  FOREACH item IN ARRAY ARRAY['CashShift', 'CashMovement', 'RetailSale', 'SaleLine', 'SaleAllocation', 'SalePayment', 'RetailReturn']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', item);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', item);
    EXECUTE format('GRANT SELECT, INSERT ON public.%I TO operia_app', item);
    EXECUTE format('CREATE POLICY checkout_read ON public.%I FOR SELECT TO operia_app USING (public.operia_workspace_owner("organizationId"))', item);
    EXECUTE format('CREATE POLICY checkout_write ON public.%I FOR INSERT TO operia_app WITH CHECK (public.operia_workspace_owner("organizationId"))', item);
  END LOOP;
END
$$;

GRANT USAGE ON SEQUENCE "RetailSale_number_seq" TO operia_app;
GRANT UPDATE ("sku", "name", "category", "brand", "activeIngredient", "baseUnit", "priceCents", "minimumStock", "trackLots", "active", "restricted") ON "Product" TO operia_app;
GRANT UPDATE ("quantity", "unitCostCents", "quarantined") ON "Lot" TO operia_app;
GRANT UPDATE ("returned") ON "PurchaseItem" TO operia_app;
GRANT UPDATE ("closedBy", "closedAt", "expectedCents", "countedCents", "closingNote") ON "CashShift" TO operia_app;

CREATE POLICY product_update ON "Product" FOR UPDATE TO operia_app
  USING (operia_workspace_member("organizationId", true)) WITH CHECK (operia_workspace_member("organizationId", true));
CREATE POLICY lot_update ON "Lot" FOR UPDATE TO operia_app
  USING (operia_workspace_member("organizationId", true)) WITH CHECK (operia_workspace_member("organizationId", true));
CREATE POLICY purchase_item_update ON "PurchaseItem" FOR UPDATE TO operia_app
  USING (operia_workspace_member("organizationId", true)) WITH CHECK (operia_workspace_member("organizationId", true));
CREATE POLICY cash_shift_close ON "CashShift" FOR UPDATE TO operia_app
  USING (operia_workspace_owner("organizationId")) WITH CHECK (operia_workspace_owner("organizationId"));
