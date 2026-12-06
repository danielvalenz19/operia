ALTER TABLE "Lot" ADD CONSTRAINT lot_quantity_nonnegative CHECK ("quantity" >= 0);
ALTER TABLE "StockMovement" ADD CONSTRAINT stock_movement_nonzero CHECK ("quantity" <> 0);

GRANT SELECT, INSERT, UPDATE, DELETE ON "user", "session", "account", "verification" TO operia_app;
GRANT SELECT, INSERT ON "Organization", "Membership", "Branch", "Product", "Lot", "StockMovement" TO operia_app;

ALTER TABLE "Organization" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Organization" FORCE ROW LEVEL SECURITY;
ALTER TABLE "Membership" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Membership" FORCE ROW LEVEL SECURITY;
ALTER TABLE "Branch" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Branch" FORCE ROW LEVEL SECURITY;
ALTER TABLE "Product" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Product" FORCE ROW LEVEL SECURITY;
ALTER TABLE "Lot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Lot" FORCE ROW LEVEL SECURITY;
ALTER TABLE "StockMovement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StockMovement" FORCE ROW LEVEL SECURITY;

CREATE POLICY membership_read ON "Membership" FOR SELECT TO operia_app
  USING ("userId" = current_setting('operia.user_id', true));
CREATE POLICY organization_create ON "Organization" FOR INSERT TO operia_app
  WITH CHECK ("founderId" = current_setting('operia.user_id', true));
CREATE POLICY organization_read ON "Organization" FOR SELECT TO operia_app
  USING ("founderId" = current_setting('operia.user_id', true) OR EXISTS (
    SELECT 1 FROM "Membership" m WHERE m."organizationId" = "Organization"."id"
  ));
CREATE POLICY membership_create ON "Membership" FOR INSERT TO operia_app
  WITH CHECK ("userId" = current_setting('operia.user_id', true)
    AND "role" = 'OWNER'
    AND EXISTS (
      SELECT 1 FROM "Organization" o
      WHERE o."id" = "Membership"."organizationId"
        AND o."founderId" = current_setting('operia.user_id', true)
    ));

CREATE FUNCTION operia_workspace_member(workspace_id uuid, write_access boolean)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$
  SELECT workspace_id = nullif(current_setting('operia.organization_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM public."Membership" m
      WHERE m."organizationId" = workspace_id
        AND m."userId" = current_setting('operia.user_id', true)
        AND (NOT write_access OR m."role" IN ('OWNER', 'STOCK_MANAGER'))
    );
$$;

CREATE POLICY branch_read ON "Branch" FOR SELECT TO operia_app
  USING (operia_workspace_member("organizationId", false));
CREATE POLICY branch_create ON "Branch" FOR INSERT TO operia_app
  WITH CHECK (operia_workspace_member("organizationId", true));
CREATE POLICY product_read ON "Product" FOR SELECT TO operia_app
  USING (operia_workspace_member("organizationId", false));
CREATE POLICY product_create ON "Product" FOR INSERT TO operia_app
  WITH CHECK (operia_workspace_member("organizationId", true));
CREATE POLICY lot_read ON "Lot" FOR SELECT TO operia_app
  USING (operia_workspace_member("organizationId", false));
CREATE POLICY lot_create ON "Lot" FOR INSERT TO operia_app
  WITH CHECK (operia_workspace_member("organizationId", true));
CREATE POLICY movement_read ON "StockMovement" FOR SELECT TO operia_app
  USING (operia_workspace_member("organizationId", false));
CREATE POLICY movement_create ON "StockMovement" FOR INSERT TO operia_app
  WITH CHECK (operia_workspace_member("organizationId", true)
    AND "actorId" = current_setting('operia.user_id', true));
