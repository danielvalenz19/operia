ALTER TABLE "WorkspaceEvent"
  ADD COLUMN "actorId" TEXT DEFAULT NULLIF(current_setting('operia.user_id', true), '');

CREATE POLICY company_activity_scope ON "WorkspaceEvent" AS RESTRICTIVE FOR SELECT TO operia_app
  USING (EXISTS (
    SELECT 1 FROM public."Membership" m
    WHERE m."organizationId" = "WorkspaceEvent"."organizationId"
      AND m."userId" = current_setting('operia.user_id', true)
      AND NOT m."branchRestricted"
  ));

CREATE POLICY event_actor_identity ON "WorkspaceEvent" AS RESTRICTIVE FOR INSERT TO operia_app
  WITH CHECK ("actorId" = current_setting('operia.user_id', true));
