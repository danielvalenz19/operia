ALTER TABLE "ProductVariant"
  ADD COLUMN "sku" TEXT,
  ADD COLUMN "attributesKey" TEXT,
  ADD COLUMN "barcode" TEXT,
  ADD COLUMN "priceCents" INTEGER,
  ADD COLUMN "unitCostCents" INTEGER,
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "Lot" ADD COLUMN "variantId" UUID;
ALTER TABLE "PurchaseOrderLine" ADD COLUMN "variantId" UUID;
ALTER TABLE "SaleLine" ADD COLUMN "productId" UUID, ADD COLUMN "variantId" UUID;

ALTER TABLE "Lot"
  ADD CONSTRAINT "Lot_organizationId_productId_variantId_fkey"
    FOREIGN KEY ("organizationId", "productId", "variantId") REFERENCES "ProductVariant"("organizationId", "productId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrderLine"
  ADD CONSTRAINT "PurchaseOrderLine_organizationId_productId_variantId_fkey"
    FOREIGN KEY ("organizationId", "productId", "variantId") REFERENCES "ProductVariant"("organizationId", "productId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SaleLine"
  ADD CONSTRAINT "SaleLine_organizationId_productId_variantId_fkey"
    FOREIGN KEY ("organizationId", "productId", "variantId") REFERENCES "ProductVariant"("organizationId", "productId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "ProductVariant_organizationId_sku_key" ON "ProductVariant"("organizationId", "sku");
CREATE UNIQUE INDEX "ProductVariant_organizationId_barcode_key" ON "ProductVariant"("organizationId", "barcode");
CREATE UNIQUE INDEX "ProductVariant_organizationId_productId_attributesKey_key"
  ON "ProductVariant"("organizationId", "productId", "attributesKey");
CREATE INDEX "Lot_organizationId_branchId_productId_variantId_idx"
  ON "Lot"("organizationId", "branchId", "productId", "variantId");
CREATE INDEX "PurchaseOrderLine_organizationId_productId_variantId_idx"
  ON "PurchaseOrderLine"("organizationId", "productId", "variantId");
CREATE INDEX "SaleLine_organizationId_productId_variantId_idx"
  ON "SaleLine"("organizationId", "productId", "variantId");

ALTER TABLE "ProductVariant"
  ADD CONSTRAINT variant_price_cost_nonnegative CHECK (
    ("priceCents" IS NULL OR "priceCents" >= 0) AND ("unitCostCents" IS NULL OR "unitCostCents" >= 0)
  );
ALTER TABLE "ProductVariant" ADD CONSTRAINT variant_attributes_key_present CHECK (
  "attributesKey" IS NULL OR length(btrim("attributesKey")) > 0
);

GRANT INSERT ON "ProductVariant" TO operia_app;
GRANT UPDATE ("code", "sku", "name", "attributes", "attributesKey", "barcode", "priceCents", "unitCostCents", "active") ON "ProductVariant" TO operia_app;
CREATE POLICY product_variant_create ON "ProductVariant" FOR INSERT TO operia_app
  WITH CHECK (public.operia_workspace_member("organizationId", true));
CREATE POLICY product_variant_update ON "ProductVariant" FOR UPDATE TO operia_app
  USING (public.operia_workspace_member("organizationId", true))
  WITH CHECK (public.operia_workspace_member("organizationId", true));
