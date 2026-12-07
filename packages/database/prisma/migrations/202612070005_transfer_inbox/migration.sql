-- CreateTable
CREATE TABLE "StockTransfer" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "sourceLotId" UUID NOT NULL,
    "destinationId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitCostCents" INTEGER,
    "quarantined" BOOLEAN NOT NULL,
    "received" INTEGER,
    "reason" TEXT NOT NULL,
    "receivingNote" TEXT,
    "dispatchedBy" TEXT NOT NULL,
    "receivedBy" TEXT,
    "dispatchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "receivedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'IN_TRANSIT',

    CONSTRAINT "StockTransfer_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "WorkspaceEvent" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "referenceId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkspaceEvent_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "WorkspaceEventRead" (
    "organizationId" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkspaceEventRead_pkey" PRIMARY KEY ("organizationId","eventId","userId")
);

-- CreateIndex
CREATE INDEX "StockTransfer_organizationId_status_dispatchedAt_idx" ON "StockTransfer"("organizationId", "status", "dispatchedAt");

-- CreateIndex
CREATE INDEX "WorkspaceEvent_organizationId_createdAt_idx" ON "WorkspaceEvent"("organizationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "WorkspaceEvent_organizationId_kind_referenceId_key" ON "WorkspaceEvent"("organizationId", "kind", "referenceId");

-- AddForeignKey
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_organizationId_sourceLotId_fkey" FOREIGN KEY ("organizationId", "sourceLotId") REFERENCES "Lot"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_organizationId_destinationId_fkey" FOREIGN KEY ("organizationId", "destinationId") REFERENCES "Branch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkspaceEventRead" ADD CONSTRAINT "WorkspaceEventRead_organizationId_eventId_fkey" FOREIGN KEY ("organizationId", "eventId") REFERENCES "WorkspaceEvent"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StockTransfer" ADD CONSTRAINT stock_transfer_status CHECK (
  "quantity" > 0 AND ("received" IS NULL OR "received" BETWEEN 0 AND "quantity")
  AND "status" IN ('IN_TRANSIT', 'RECEIVED', 'DISCREPANCY', 'CANCELLED')
);
ALTER TABLE "StockTransfer" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StockTransfer" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON "StockTransfer" TO operia_app;
GRANT UPDATE ("received", "receivingNote", "receivedBy", "receivedAt", "status") ON "StockTransfer" TO operia_app;
CREATE POLICY transfer_read ON "StockTransfer" FOR SELECT TO operia_app
  USING (operia_workspace_member("organizationId", false));
CREATE POLICY transfer_insert ON "StockTransfer" FOR INSERT TO operia_app
  WITH CHECK (operia_workspace_member("organizationId", true) AND "dispatchedBy" = current_setting('operia.user_id', true));
CREATE POLICY transfer_receive ON "StockTransfer" FOR UPDATE TO operia_app
  USING (operia_workspace_owner("organizationId")) WITH CHECK (operia_workspace_owner("organizationId") AND "receivedBy" = current_setting('operia.user_id', true));

ALTER TABLE "WorkspaceEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkspaceEvent" FORCE ROW LEVEL SECURITY;
ALTER TABLE "WorkspaceEventRead" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkspaceEventRead" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON "WorkspaceEvent", "WorkspaceEventRead" TO operia_app;
CREATE POLICY event_read ON "WorkspaceEvent" FOR SELECT TO operia_app USING (operia_workspace_member("organizationId", false));
CREATE POLICY event_insert ON "WorkspaceEvent" FOR INSERT TO operia_app WITH CHECK (operia_workspace_member("organizationId", true));
CREATE POLICY event_receipt_read ON "WorkspaceEventRead" FOR SELECT TO operia_app USING (
  operia_workspace_member("organizationId", false) AND "userId" = current_setting('operia.user_id', true)
);
CREATE POLICY event_receipt_insert ON "WorkspaceEventRead" FOR INSERT TO operia_app WITH CHECK (
  operia_workspace_member("organizationId", false) AND "userId" = current_setting('operia.user_id', true)
);
