-- AlterTable
ALTER TABLE "Membership" ADD COLUMN     "branchRestricted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "description" TEXT,
ADD COLUMN     "model" TEXT;

-- AlterTable
ALTER TABLE "Supplier" ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'COMPANY',
ADD COLUMN     "paymentDays" INTEGER;

-- AlterTable
ALTER TABLE "RetailSale" ADD COLUMN     "customerId" UUID;

-- AlterTable
ALTER TABLE "FuelCustomer" ADD COLUMN     "customerId" UUID;

-- AlterTable
ALTER TABLE "FuelReceipt" ADD COLUMN     "supplierId" UUID;

-- AlterTable
ALTER TABLE "WorkspaceProfile" ADD COLUMN     "country" TEXT NOT NULL DEFAULT 'GT',
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'GTQ',
ADD COLUMN     "timeZone" TEXT NOT NULL DEFAULT 'America/Guatemala';

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'PERSON',
ADD COLUMN     "legalName" TEXT,
ADD COLUMN     "taxId" TEXT;

-- CreateTable
CREATE TABLE "OrganizationCapability" (
    "organizationId" UUID NOT NULL,
    "capability" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrganizationCapability_pkey" PRIMARY KEY ("organizationId","capability")
);

-- CreateTable
CREATE TABLE "MembershipBranch" (
    "organizationId" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "branchId" UUID NOT NULL,

    CONSTRAINT "MembershipBranch_pkey" PRIMARY KEY ("organizationId","userId","branchId")
);

-- CreateIndex
CREATE UNIQUE INDEX "FuelCustomer_organizationId_customerId_key" ON "FuelCustomer"("organizationId", "customerId");

-- AddForeignKey
ALTER TABLE "RetailSale" ADD CONSTRAINT "RetailSale_organizationId_customerId_fkey" FOREIGN KEY ("organizationId", "customerId") REFERENCES "Customer"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FuelCustomer" ADD CONSTRAINT "FuelCustomer_organizationId_customerId_fkey" FOREIGN KEY ("organizationId", "customerId") REFERENCES "Customer"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FuelReceipt" ADD CONSTRAINT "FuelReceipt_organizationId_supplierId_fkey" FOREIGN KEY ("organizationId", "supplierId") REFERENCES "Supplier"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrganizationCapability" ADD CONSTRAINT "OrganizationCapability_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipBranch" ADD CONSTRAINT "MembershipBranch_organizationId_userId_fkey" FOREIGN KEY ("organizationId", "userId") REFERENCES "Membership"("organizationId", "userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipBranch" ADD CONSTRAINT "MembershipBranch_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "Customer" ADD CONSTRAINT customer_kind CHECK (kind IN ('PERSON','COMPANY'));
ALTER TABLE "Supplier" ADD CONSTRAINT supplier_kind_terms CHECK (kind IN ('PERSON','COMPANY') AND ("paymentDays" IS NULL OR "paymentDays" BETWEEN 0 AND 365));
ALTER TABLE "Membership" ADD CONSTRAINT owner_has_organizational_scope CHECK (role <> 'OWNER' OR NOT "branchRestricted");
ALTER TABLE "OrganizationCapability" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrganizationCapability" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON "OrganizationCapability" TO operia_app;
GRANT UPDATE ("enabled", "updatedBy", "updatedAt") ON "OrganizationCapability" TO operia_app;
CREATE POLICY capability_read ON "OrganizationCapability" FOR SELECT TO operia_app
  USING (operia_workspace_member("organizationId", false));
CREATE POLICY capability_create ON "OrganizationCapability" FOR INSERT TO operia_app
  WITH CHECK (operia_workspace_owner("organizationId") AND "updatedBy" = current_setting('operia.user_id', true));
CREATE POLICY capability_update ON "OrganizationCapability" FOR UPDATE TO operia_app
  USING (operia_workspace_owner("organizationId"))
  WITH CHECK (operia_workspace_owner("organizationId") AND "updatedBy" = current_setting('operia.user_id', true));

ALTER TABLE "MembershipBranch" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MembershipBranch" FORCE ROW LEVEL SECURITY;
GRANT SELECT ON "MembershipBranch" TO operia_app;
CREATE POLICY own_branch_assignment ON "MembershipBranch" FOR SELECT TO operia_app
  USING (operia_workspace_member("organizationId", false)
    AND ("userId" = current_setting('operia.user_id', true) OR operia_workspace_owner("organizationId")));

CREATE FUNCTION operia_branch_allowed(workspace_id uuid, branch_id uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public."Membership" m
    WHERE m."organizationId" = workspace_id AND m."userId" = current_setting('operia.user_id', true)
      AND (NOT m."branchRestricted" OR EXISTS (
        SELECT 1 FROM public."MembershipBranch" a
        WHERE a."organizationId" = workspace_id AND a."userId" = m."userId" AND a."branchId" = branch_id
      ))
  );
$$;
REVOKE ALL ON FUNCTION operia_branch_allowed(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_branch_allowed(uuid,uuid) TO operia_app;

CREATE FUNCTION operia_manage_branch_access(workspace_id uuid, member_id text, assigned uuid[])
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT public.operia_workspace_owner(workspace_id) THEN RETURN false; END IF;
  IF assigned IS NOT NULL AND (cardinality(assigned) = 0 OR EXISTS (
    SELECT 1 FROM unnest(assigned) b(id) WHERE NOT EXISTS (
      SELECT 1 FROM public."Branch" br WHERE br."organizationId" = workspace_id AND br.id = b.id
    )
  )) THEN RETURN false; END IF;
  UPDATE public."Membership" SET "branchRestricted" = assigned IS NOT NULL
    WHERE "organizationId" = workspace_id AND "userId" = member_id AND role <> 'OWNER';
  IF NOT FOUND THEN RETURN false; END IF;
  DELETE FROM public."MembershipBranch" WHERE "organizationId" = workspace_id AND "userId" = member_id;
  IF assigned IS NOT NULL THEN
    INSERT INTO public."MembershipBranch" ("organizationId","userId","branchId")
      SELECT DISTINCT workspace_id, member_id, id FROM unnest(assigned) b(id);
  END IF;
  RETURN true;
END;
$$;
CREATE FUNCTION operia_team_members(workspace_id uuid)
RETURNS TABLE("userId" text, name text, role text, "branchRestricted" boolean, branches uuid[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT m."userId", u.name, m.role::text, m."branchRestricted",
    ARRAY(SELECT a."branchId" FROM public."MembershipBranch" a WHERE a."organizationId" = workspace_id AND a."userId" = m."userId" ORDER BY a."branchId")
  FROM public."Membership" m JOIN public."user" u ON u.id = m."userId"
  WHERE m."organizationId" = workspace_id AND public.operia_workspace_owner(workspace_id)
  ORDER BY u.name, m."userId";
$$;
REVOKE ALL ON FUNCTION operia_manage_branch_access(uuid,text,uuid[]), operia_team_members(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_manage_branch_access(uuid,text,uuid[]), operia_team_members(uuid) TO operia_app;

CREATE POLICY branch_scope ON "Branch" AS RESTRICTIVE FOR ALL TO operia_app
  USING (operia_branch_allowed("organizationId", id))
  WITH CHECK (operia_branch_allowed("organizationId", id));
DO $$
DECLARE relation text;
BEGIN
  FOREACH relation IN ARRAY ARRAY['Lot','CashRegister','CashShift','RetailSale','PurchaseReceipt','PurchaseOrder','FuelPrice','FuelDispatch','FuelReceipt','FuelClosing']
  LOOP
    EXECUTE format('CREATE POLICY branch_scope ON public.%I AS RESTRICTIVE FOR ALL TO operia_app USING (public.operia_branch_allowed("organizationId","branchId")) WITH CHECK (public.operia_branch_allowed("organizationId","branchId"))', relation);
  END LOOP;
END
$$;

DO $$
DECLARE edge record;
DECLARE predicate text;
BEGIN
  FOR edge IN SELECT * FROM (VALUES
    ('StockMovement','Lot','lotId'), ('PurchaseItem','PurchaseReceipt','receiptId'), ('PurchaseOrderLine','PurchaseOrder','orderId'),
    ('CashMovement','CashShift','shiftId'), ('SaleLine','RetailSale','saleId'), ('SalePayment','RetailSale','saleId'),
    ('RetailReturn','RetailSale','saleId'), ('FiscalPreparation','RetailSale','saleId'), ('ReceiptEmail','RetailSale','saleId'),
    ('FuelPayment','FuelDispatch','dispatchId'), ('SaleAllocation','SaleLine','lineId')
  ) AS links(child,parent,field)
  LOOP
    predicate := format('EXISTS (SELECT 1 FROM public.%I p WHERE p."organizationId" = %I."organizationId" AND p.id = %I.%I)', edge.parent, edge.child, edge.child, edge.field);
    EXECUTE format('CREATE POLICY parent_branch_scope ON public.%I AS RESTRICTIVE FOR ALL TO operia_app USING (%s) WITH CHECK (%s)', edge.child,predicate,predicate);
  END LOOP;
END
$$;

CREATE POLICY transfer_branches ON "StockTransfer" AS RESTRICTIVE FOR ALL TO operia_app
  USING (operia_branch_allowed("organizationId","destinationId") AND EXISTS (
    SELECT 1 FROM public."Lot" l WHERE l."organizationId" = "StockTransfer"."organizationId" AND l.id = "StockTransfer"."sourceLotId"))
  WITH CHECK (operia_branch_allowed("organizationId","destinationId") AND EXISTS (
    SELECT 1 FROM public."Lot" l WHERE l."organizationId" = "StockTransfer"."organizationId" AND l.id = "StockTransfer"."sourceLotId"));

GRANT UPDATE ("customerId") ON "FuelCustomer" TO operia_app;
CREATE POLICY link_fuel_customer ON "FuelCustomer" FOR UPDATE TO operia_app
  USING (operia_fuel_owner("organizationId") AND "customerId" IS NULL)
  WITH CHECK (operia_fuel_owner("organizationId") AND "customerId" IS NOT NULL);
GRANT UPDATE ("description","model") ON "Product" TO operia_app;
