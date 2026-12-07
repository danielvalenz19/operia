-- CreateEnum
CREATE TYPE "OpportunityStage" AS ENUM ('NEW', 'FOLLOW_UP', 'CLOSED', 'LOST');

-- CreateTable
CREATE TABLE "Customer" (
    "organizationId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "Opportunity" (
    "organizationId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "stage" "OpportunityStage" NOT NULL DEFAULT 'NEW',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Opportunity_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateIndex
CREATE INDEX "Customer_organizationId_name_id_idx" ON "Customer"("organizationId", "name", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_organizationId_email_key" ON "Customer"("organizationId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_organizationId_phone_key" ON "Customer"("organizationId", "phone");

-- CreateIndex
CREATE INDEX "Opportunity_organizationId_updatedAt_id_idx" ON "Opportunity"("organizationId", "updatedAt", "id");

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Opportunity" ADD CONSTRAINT "Opportunity_organizationId_customerId_fkey" FOREIGN KEY ("organizationId", "customerId") REFERENCES "Customer"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Customer" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Customer" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON "Customer" TO operia_app;
CREATE POLICY crm_customer_read ON "Customer" FOR SELECT TO operia_app
  USING (public.operia_workspace_owner("organizationId"));
CREATE POLICY crm_customer_insert ON "Customer" FOR INSERT TO operia_app
  WITH CHECK (public.operia_workspace_owner("organizationId") AND "createdBy" = current_setting('operia.user_id', true));

ALTER TABLE "Opportunity" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Opportunity" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON "Opportunity" TO operia_app;
GRANT UPDATE ("stage", "version", "updatedAt") ON "Opportunity" TO operia_app;
CREATE POLICY crm_opportunity_read ON "Opportunity" FOR SELECT TO operia_app
  USING (public.operia_workspace_owner("organizationId"));
CREATE POLICY crm_opportunity_insert ON "Opportunity" FOR INSERT TO operia_app
  WITH CHECK (public.operia_workspace_owner("organizationId") AND "createdBy" = current_setting('operia.user_id', true));
CREATE POLICY crm_opportunity_update ON "Opportunity" FOR UPDATE TO operia_app
  USING (public.operia_workspace_owner("organizationId")) WITH CHECK (public.operia_workspace_owner("organizationId"));
