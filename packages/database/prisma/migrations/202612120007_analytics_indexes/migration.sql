CREATE INDEX "SaleAllocation_organizationId_lineId_idx" ON "SaleAllocation" ("organizationId","lineId");
CREATE INDEX "CashShift_organizationId_branchId_closedAt_idx" ON "CashShift" ("organizationId","branchId","closedAt");
CREATE INDEX "CreditObligation_organizationId_branchId_issuedOn_idx" ON "CreditObligation" ("organizationId","branchId","issuedOn");
