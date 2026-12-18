CREATE TABLE "WorkspaceOnboarding" (
  "organizationId" UUID PRIMARY KEY REFERENCES "Organization"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  step INTEGER NOT NULL DEFAULT 1 CHECK (step BETWEEN 1 AND 4),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  "displayName" TEXT,
  "logoData" TEXT CHECK (length("logoData") <= 24576),
  "completedAt" TIMESTAMP(3)
);
CREATE TABLE "SaasPlanVersion" (
  plan TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  "amountCents" INTEGER NOT NULL CHECK ("amountCents" > 0),
  "branchLimit" INTEGER CHECK ("branchLimit" > 0),
  "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(plan, version),
  CHECK (plan IN ('COMMERCIAL','CONNECT','INTELLIGENCE'))
);
INSERT INTO "SaasPlanVersion" (plan,version,"amountCents") VALUES
  ('COMMERCIAL',1,30000),('CONNECT',1,45000),('INTELLIGENCE',1,60000);
GRANT SELECT ON "SaasPlanVersion" TO operia_app;

ALTER TABLE "LiveSubscription" ADD COLUMN "planVersion" INTEGER;
ALTER TABLE "LiveSubscription" ADD COLUMN "branchLimit" INTEGER;
CREATE TABLE "SaasSubscriptionHistory" (
  "organizationId" UUID NOT NULL REFERENCES "Organization"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  plan TEXT NOT NULL,
  "amountCents" INTEGER NOT NULL,
  state TEXT NOT NULL,
  "currentEndsAt" TIMESTAMP(3),
  "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("organizationId",id)
);
CREATE INDEX "SaasSubscriptionHistory_organizationId_recordedAt_idx" ON "SaasSubscriptionHistory" ("organizationId","recordedAt");
INSERT INTO "SaasSubscriptionHistory" ("organizationId",plan,"amountCents",state,"currentEndsAt")
  SELECT "organizationId",plan,"amountCents",state,"currentEndsAt" FROM "LiveSubscription";
CREATE FUNCTION operia_record_subscription_state()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF TG_OP = 'INSERT' OR (NEW.state,NEW.plan,NEW."amountCents",NEW."currentEndsAt")
      IS DISTINCT FROM (OLD.state,OLD.plan,OLD."amountCents",OLD."currentEndsAt") THEN
    INSERT INTO public."SaasSubscriptionHistory" ("organizationId",plan,"amountCents",state,"currentEndsAt")
      VALUES (NEW."organizationId", NEW.plan, NEW."amountCents", NEW.state, NEW."currentEndsAt");
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION operia_record_subscription_state() FROM PUBLIC;
CREATE TRIGGER saas_subscription_history AFTER INSERT OR UPDATE ON "LiveSubscription"
  FOR EACH ROW EXECUTE PROCEDURE operia_record_subscription_state();

CREATE TABLE "SaasRequest" (
  "organizationId" UUID NOT NULL REFERENCES "Organization"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  id UUID NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('PLAN_CHANGE','CANCEL','REACTIVATE','ADD_ON','FEL','WHATSAPP','IMPLEMENTATION')),
  target TEXT,
  reason TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'OPEN' CHECK (state IN ('OPEN','IN_REVIEW','APPROVED','DECLINED')),
  "createdBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedBy" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewNote" TEXT,
  PRIMARY KEY ("organizationId",id)
);
CREATE INDEX "SaasRequest_organizationId_createdAt_idx" ON "SaasRequest" ("organizationId","createdAt");

DO $$
DECLARE relation text;
BEGIN
  FOREACH relation IN ARRAY ARRAY['WorkspaceOnboarding','SaasRequest','SaasSubscriptionHistory']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', relation);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', relation);
    EXECUTE format('GRANT SELECT ON public.%I TO operia_app', relation);
    EXECUTE format('CREATE POLICY saas_owner ON public.%I FOR ALL TO operia_app USING (public.operia_workspace_owner("organizationId")) WITH CHECK (public.operia_workspace_owner("organizationId"))', relation);
  END LOOP;
END $$;
GRANT INSERT, UPDATE ON "WorkspaceOnboarding" TO operia_app;
GRANT INSERT ("organizationId", id, kind, target, reason, "createdBy") ON "SaasRequest" TO operia_app;
GRANT UPDATE ("planVersion", "branchLimit") ON "LiveSubscription" TO operia_app;

CREATE TABLE "PlatformOperator" (
  "userId" TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('ADMIN','SUPPORT','BILLING')),
  active BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE "PlatformTenantState" (
  "organizationId" UUID PRIMARY KEY REFERENCES "Organization"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  suspended BOOLEAN NOT NULL DEFAULT false,
  reason TEXT NOT NULL,
  "updatedBy" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "PlatformSupportAudit" ADD COLUMN "organizationId" UUID;
ALTER TABLE "PlatformSupportAudit" ADD COLUMN reason TEXT;

CREATE FUNCTION operia_console_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT p.role FROM public."PlatformOperator" p JOIN public."user" u ON u.id = p."userId"
  WHERE p."userId" = current_setting('operia.user_id', true) AND p.active AND u."emailVerified" AND u."twoFactorEnabled";
$$;

CREATE FUNCTION operia_tenant_suspended(tenant uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM public."Membership" m WHERE m."organizationId" = tenant AND m."userId" = current_setting('operia.user_id', true)
  ) THEN COALESCE((SELECT suspended FROM public."PlatformTenantState" WHERE "organizationId" = tenant), false) ELSE false END;
$$;

CREATE FUNCTION operia_console_read(search text, page integer, state_filter text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE actor text := current_setting('operia.user_id', true);
DECLARE payload jsonb;
BEGIN
  IF COALESCE(public.operia_console_role(),'') NOT IN ('ADMIN','SUPPORT','BILLING') THEN RETURN NULL; END IF;
  IF page NOT BETWEEN 1 AND 10000 OR length(search) > 100 OR state_filter NOT IN ('all','active','suspended') THEN RETURN NULL; END IF;
  INSERT INTO public."PlatformSupportAudit" (id,"actorId",action) VALUES (gen_random_uuid(),actor,'READ_CONSOLE');
  WITH records AS (
    SELECT o.id, o.name, o.slug, o."createdAt", u.name AS owner,
      COALESCE(w.sector,'PHARMACY') AS industry, w."requestedPlan", s.plan, s.state AS "subscriptionState",
      CASE WHEN s.state='active' AND s."activatedAt" IS NOT NULL AND s."currentEndsAt" > clock_timestamp() THEN s."amountCents" ELSE NULL END AS "recurringCents",
      COALESCE(t.suspended,false) AS suspended, p."completedAt" AS "onboardingCompletedAt"
    FROM public."Organization" o
    JOIN public."user" u ON u.id = o."founderId"
    LEFT JOIN public."WorkspaceProfile" w ON w."organizationId" = o.id
    LEFT JOIN public."WorkspaceOnboarding" p ON p."organizationId" = o.id
    LEFT JOIN public."LiveSubscription" s ON s."organizationId" = o.id
    LEFT JOIN public."PlatformTenantState" t ON t."organizationId" = o.id
  ), filtered AS (
    SELECT * FROM records WHERE (strpos(lower(name),lower(search)) > 0 OR strpos(lower(slug),lower(search)) > 0 OR search = '')
      AND (state_filter = 'all' OR suspended = (state_filter = 'suspended'))
  ), paged AS (
    SELECT * FROM filtered ORDER BY "createdAt" DESC,id LIMIT 25 OFFSET (page - 1) * 25
  )
  SELECT jsonb_build_object(
    'organizations', COALESCE((SELECT jsonb_agg(to_jsonb(p) || jsonb_build_object(
      'members', (SELECT count(*) FROM public."Membership" m WHERE m."organizationId" = p.id),
      'branches', (SELECT count(*) FROM public."Branch" b WHERE b."organizationId" = p.id)
    ) ORDER BY p."createdAt" DESC,p.id) FROM paged p),'[]'::jsonb),
    'total', (SELECT count(*) FROM filtered),
    'summary', (SELECT jsonb_build_object('registered', count(*),
      'suspended', count(*) FILTER (WHERE suspended), 'paid', count("recurringCents") FILTER (WHERE NOT suspended),
      'mrrCents', COALESCE(sum("recurringCents") FILTER (WHERE NOT suspended),0),
      'openTickets', (SELECT count(*) FROM public."SupportRequest" WHERE status <> 'RESOLVED'),
      'pendingRequests', (SELECT count(*) FROM public."SaasRequest" WHERE state IN ('OPEN','IN_REVIEW'))) FROM records)
  ) INTO payload;
  RETURN payload;
END $$;

CREATE FUNCTION operia_console_tenant(tenant uuid, next_suspended boolean, why text, action_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE actor text := current_setting('operia.user_id', true);
BEGIN
  IF public.operia_console_role() IS DISTINCT FROM 'ADMIN' OR length(btrim(why)) NOT BETWEEN 8 AND 240 THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM public."Organization" WHERE id = tenant) THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('inventory:' || tenant::text, 0));
  IF COALESCE((SELECT suspended FROM public."PlatformTenantState" WHERE "organizationId" = tenant),false) = next_suspended THEN RETURN false; END IF;
  INSERT INTO public."PlatformSupportAudit" (id,"actorId",action,"organizationId",reason)
    VALUES (action_id,actor,CASE WHEN next_suspended THEN 'TENANT_SUSPENDED' ELSE 'TENANT_REACTIVATED' END,tenant,why)
    ON CONFLICT (id) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public."PlatformTenantState" ("organizationId",suspended,reason,"updatedBy")
    VALUES (tenant,next_suspended,why,actor)
    ON CONFLICT ("organizationId") DO UPDATE SET suspended = EXCLUDED.suspended,reason = EXCLUDED.reason,
      "updatedBy" = EXCLUDED."updatedBy","updatedAt" = clock_timestamp();
  INSERT INTO public."WorkspaceEvent" (id,"organizationId",kind,"referenceId",title)
    VALUES (gen_random_uuid(),tenant,CASE WHEN next_suspended THEN 'TENANT_SUSPENDED' ELSE 'TENANT_REACTIVATED' END,action_id,
      CASE WHEN next_suspended THEN 'Empresa suspendida' ELSE 'Empresa reactivada' END);
  RETURN true;
END $$;

CREATE FUNCTION operia_console_requests()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE result jsonb;
BEGIN
  IF COALESCE(public.operia_console_role(),'') NOT IN ('ADMIN','SUPPORT','BILLING') THEN RETURN NULL; END IF;
  INSERT INTO public."PlatformSupportAudit" (id,"actorId",action)
    VALUES (gen_random_uuid(),current_setting('operia.user_id', true),'READ_SAAS_REQUESTS');
  SELECT COALESCE(jsonb_agg(to_jsonb(row) ORDER BY row."createdAt" DESC,row.id),'[]'::jsonb) INTO result
  FROM (SELECT r.id,r."organizationId",o.name AS organization,r.kind,r.target,r.state,r."createdAt",r."reviewedAt"
    FROM public."SaasRequest" r JOIN public."Organization" o ON o.id = r."organizationId"
    ORDER BY r."createdAt" DESC,r.id LIMIT 100) row;
  RETURN result;
END $$;

CREATE FUNCTION operia_console_review(tenant uuid, request uuid, transition text, expected text, why text, action_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE actor text := current_setting('operia.user_id', true);
DECLARE operator_role text := public.operia_console_role();
BEGIN
  IF COALESCE(operator_role,'') NOT IN ('ADMIN','SUPPORT','BILLING') OR length(btrim(why)) NOT BETWEEN 8 AND 240
    OR NOT ((expected='OPEN' AND transition='IN_REVIEW') OR (expected IN ('OPEN','IN_REVIEW') AND transition IN ('APPROVED','DECLINED'))) THEN RETURN false; END IF;
  PERFORM 1 FROM public."SaasRequest" WHERE "organizationId"=tenant AND id=request AND state=expected
    AND (operator_role='ADMIN' OR (operator_role='SUPPORT' AND kind IN ('FEL','WHATSAPP','IMPLEMENTATION'))
      OR (operator_role='BILLING' AND kind IN ('PLAN_CHANGE','CANCEL','REACTIVATE','ADD_ON'))) FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public."PlatformSupportAudit" (id,"actorId",action,"organizationId",reason)
    VALUES (action_id,actor,'SAAS_REQUEST_' || transition,tenant,why) ON CONFLICT (id) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public."SaasRequest" SET state=transition,"reviewedBy"=actor,"reviewedAt"=clock_timestamp(),"reviewNote"=why
    WHERE "organizationId"=tenant AND id=request;
  INSERT INTO public."WorkspaceEvent" (id,"organizationId",kind,"referenceId",title)
    VALUES (gen_random_uuid(),tenant,'SAAS_REQUEST_CHANGED',action_id,'Solicitud de Operia actualizada');
  RETURN true;
END $$;

CREATE FUNCTION operia_console_publish_plan(plan_id text, expected integer, amount integer, branches integer, why text, action_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE actor text := current_setting('operia.user_id', true);
BEGIN
  IF COALESCE(public.operia_console_role(),'') NOT IN ('ADMIN','BILLING') OR plan_id NOT IN ('COMMERCIAL','CONNECT','INTELLIGENCE')
    OR amount NOT BETWEEN 1 AND 10000000 OR (branches IS NOT NULL AND branches NOT BETWEEN 1 AND 10000) OR length(btrim(why)) NOT BETWEEN 8 AND 240 THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('saas-plan:' || plan_id, 0));
  IF (SELECT MAX(version) FROM public."SaasPlanVersion" WHERE plan=plan_id) IS DISTINCT FROM expected THEN RETURN false; END IF;
  INSERT INTO public."PlatformSupportAudit" (id,"actorId",action,reason)
    VALUES (action_id,actor,'PLAN_PUBLISHED:' || plan_id,why) ON CONFLICT (id) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public."SaasPlanVersion" (plan,version,"amountCents","branchLimit") VALUES (plan_id,expected + 1,amount,branches);
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION operia_console_role(), operia_tenant_suspended(uuid), operia_console_read(text,integer,text),
  operia_console_tenant(uuid,boolean,text,uuid), operia_console_requests(), operia_console_review(uuid,uuid,text,text,text,uuid),
  operia_console_publish_plan(text,integer,integer,integer,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_console_role(), operia_tenant_suspended(uuid), operia_console_read(text,integer,text),
  operia_console_tenant(uuid,boolean,text,uuid), operia_console_requests(), operia_console_review(uuid,uuid,text,text,text,uuid),
  operia_console_publish_plan(text,integer,integer,integer,text,uuid) TO operia_app;
