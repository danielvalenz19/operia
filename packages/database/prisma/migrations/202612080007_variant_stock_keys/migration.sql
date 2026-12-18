DROP INDEX "Lot_organizationId_productId_branchId_code_key";
CREATE UNIQUE INDEX "Lot_organizationId_productId_branchId_code_variantId_key"
  ON "Lot"("organizationId", "productId", "branchId", "code", "variantId");
CREATE UNIQUE INDEX "Lot_general_code_key"
  ON "Lot"("organizationId", "productId", "branchId", "code") WHERE "variantId" IS NULL;

DROP INDEX "PurchaseOrderLine_organizationId_orderId_productId_key";
CREATE UNIQUE INDEX "PurchaseOrderLine_organizationId_orderId_productId_variantId_key"
  ON "PurchaseOrderLine"("organizationId", "orderId", "productId", "variantId");
CREATE UNIQUE INDEX "PurchaseOrderLine_general_product_key"
  ON "PurchaseOrderLine"("organizationId", "orderId", "productId") WHERE "variantId" IS NULL;
