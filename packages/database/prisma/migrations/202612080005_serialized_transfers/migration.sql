ALTER TABLE "SerializedItem" ADD COLUMN "transferId" UUID;

ALTER TABLE "SerializedItem"
  ADD CONSTRAINT "SerializedItem_organizationId_transferId_fkey"
    FOREIGN KEY ("organizationId", "transferId") REFERENCES "StockTransfer"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "SerializedItem_organizationId_transferId_status_idx"
  ON "SerializedItem"("organizationId", "transferId", "status");

GRANT UPDATE ("transferId") ON "SerializedItem" TO operia_app;
