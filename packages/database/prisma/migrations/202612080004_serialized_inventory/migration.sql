CREATE TYPE "SerializedStatus" AS ENUM (
  'AVAILABLE', 'RESERVED', 'SOLD', 'RETURNED', 'IN_REVIEW', 'DEFECTIVE', 'WARRANTY', 'IN_TRANSIT'
);

ALTER TABLE "Product" ADD COLUMN "trackSerialized" BOOLEAN NOT NULL DEFAULT false;
GRANT UPDATE ("trackSerialized") ON "Product" TO operia_app;

ALTER TABLE "SerializedItem"
  ADD COLUMN "branchId" UUID,
  ADD COLUMN "lotId" UUID,
  ADD COLUMN "purchaseItemId" UUID,
  ADD COLUMN "saleLineId" UUID,
  ADD COLUMN "imei2" TEXT,
  ADD COLUMN "status" "SerializedStatus" NOT NULL DEFAULT 'AVAILABLE',
  ADD COLUMN "unitCostCents" INTEGER,
  ADD COLUMN "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public."SerializedItem" WHERE "branchId" IS NULL OR "lotId" IS NULL) THEN
    RAISE EXCEPTION 'SerializedItem rows require an explicit branch and lot migration before serialized inventory can be enabled';
  END IF;
END
$$;

ALTER TABLE "SerializedItem"
  ALTER COLUMN "branchId" SET NOT NULL,
  ALTER COLUMN "lotId" SET NOT NULL;

ALTER TABLE "SerializedItem"
  ADD CONSTRAINT "SerializedItem_organizationId_branchId_fkey"
    FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "SerializedItem_organizationId_lotId_fkey"
    FOREIGN KEY ("organizationId", "lotId") REFERENCES "Lot"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "SerializedItem_organizationId_purchaseItemId_fkey"
    FOREIGN KEY ("organizationId", "purchaseItemId") REFERENCES "PurchaseItem"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "SerializedItem_organizationId_saleLineId_fkey"
    FOREIGN KEY ("organizationId", "saleLineId") REFERENCES "SaleLine"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT serialized_cost_nonnegative CHECK ("unitCostCents" IS NULL OR "unitCostCents" >= 0);

ALTER TABLE "SerializedItem" DROP CONSTRAINT tracked_identifier_format;
ALTER TABLE "SerializedItem" ADD CONSTRAINT tracked_identifier_format CHECK (
  (serial IS NOT NULL OR imei IS NOT NULL OR "imei2" IS NOT NULL)
  AND (serial IS NULL OR (serial = btrim(serial) AND length(serial) BETWEEN 1 AND 100))
  AND (imei IS NULL OR imei ~ '^[0-9]{15}$')
  AND ("imei2" IS NULL OR "imei2" ~ '^[0-9]{15}$')
  AND ("imei" IS NULL OR "imei2" IS NULL OR imei <> "imei2")
);

CREATE UNIQUE INDEX "SerializedItem_organizationId_saleLineId_key"
  ON "SerializedItem"("organizationId", "saleLineId");
CREATE UNIQUE INDEX "SerializedItem_organizationId_imei2_key"
  ON "SerializedItem"("organizationId", "imei2");
CREATE INDEX "SerializedItem_organizationId_branchId_productId_status_idx"
  ON "SerializedItem"("organizationId", "branchId", "productId", "status");

DROP POLICY catalog_structure_read ON "SerializedItem";
CREATE POLICY serialized_item_read ON "SerializedItem" FOR SELECT TO operia_app
  USING (public.operia_workspace_member("organizationId", false)
    AND public.operia_branch_allowed("organizationId", "branchId"));
GRANT INSERT ON "SerializedItem" TO operia_app;
GRANT UPDATE ("branchId", "lotId", "purchaseItemId", "saleLineId", "status", "unitCostCents") ON "SerializedItem" TO operia_app;
CREATE POLICY serialized_item_create ON "SerializedItem" FOR INSERT TO operia_app
  WITH CHECK (public.operia_workspace_member("organizationId", true)
    AND public.operia_branch_allowed("organizationId", "branchId"));
CREATE POLICY serialized_item_update ON "SerializedItem" FOR UPDATE TO operia_app
  USING (public.operia_workspace_member("organizationId", true)
    AND public.operia_branch_allowed("organizationId", "branchId"))
  WITH CHECK (public.operia_workspace_member("organizationId", true)
    AND public.operia_branch_allowed("organizationId", "branchId"));
CREATE POLICY serialized_item_checkout_update ON "SerializedItem" FOR UPDATE TO operia_app
  USING (public.operia_workspace_cashier("organizationId")
    AND current_setting('operia.checkout', true) = 'yes'
    AND public.operia_branch_allowed("organizationId", "branchId")
    AND status = 'AVAILABLE')
  WITH CHECK (public.operia_workspace_cashier("organizationId")
    AND current_setting('operia.checkout', true) = 'yes'
    AND public.operia_branch_allowed("organizationId", "branchId")
    AND status = 'SOLD' AND "saleLineId" IS NOT NULL);
