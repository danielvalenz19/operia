CREATE TABLE "PlatformFeatureFlag" (
  capability TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('GLOBAL','ORGANIZATION','INDUSTRY','PLAN')),
  target TEXT NOT NULL,
  enabled BOOLEAN NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (capability,scope,target),
  CHECK (capability IN ('PURCHASES','CREDIT_MANAGEMENT','FUEL_MANAGEMENT','CRM','ANALYTICS','AI_INTELLIGENCE','CUSTOM_DASHBOARDS','FEL'))
);

CREATE FUNCTION operia_blocked_features(tenant uuid, industry_name text, plan_name text)
RETURNS TABLE(capability text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT DISTINCT f.capability FROM public."PlatformFeatureFlag" f
  WHERE NOT f.enabled AND EXISTS (
    SELECT 1 FROM public."Membership" m
    WHERE m."organizationId"=tenant AND m."userId"=current_setting('operia.user_id', true)
  ) AND (
    f.scope='GLOBAL' OR (f.scope='ORGANIZATION' AND f.target=tenant::text)
    OR (f.scope='INDUSTRY' AND f.target=industry_name) OR (f.scope='PLAN' AND f.target=plan_name)
  );
$$;

CREATE FUNCTION operia_console_flags()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF public.operia_console_role() IS DISTINCT FROM 'ADMIN' THEN RETURN '[]'::jsonb; END IF;
  RETURN COALESCE((SELECT jsonb_agg(to_jsonb(f) ORDER BY f.capability,f.scope,f.target)
    FROM (SELECT * FROM public."PlatformFeatureFlag" ORDER BY "updatedAt" DESC LIMIT 100) f),'[]'::jsonb);
END $$;

CREATE FUNCTION operia_console_flag(feature text, scope_name text, target_key text, next_enabled boolean, why text, action_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE tenant uuid;
DECLARE previous boolean;
BEGIN
  IF public.operia_console_role() IS DISTINCT FROM 'ADMIN' OR length(btrim(why)) NOT BETWEEN 8 AND 240
    OR feature NOT IN ('PURCHASES','CREDIT_MANAGEMENT','FUEL_MANAGEMENT','CRM','ANALYTICS','AI_INTELLIGENCE','CUSTOM_DASHBOARDS','FEL') THEN RETURN false; END IF;
  IF scope_name='GLOBAL' AND target_key <> '' THEN RETURN false;
  ELSIF scope_name='INDUSTRY' AND target_key NOT IN ('GENERAL_RETAIL','PHARMACY','FUEL','ELECTRONICS','FASHION','WHOLESALE','HARDWARE','SUPERMARKET') THEN RETURN false;
  ELSIF scope_name='PLAN' AND target_key NOT IN ('COMMERCIAL','CONNECT','INTELLIGENCE') THEN RETURN false;
  ELSIF scope_name='ORGANIZATION' THEN
    SELECT id INTO tenant FROM public."Organization" WHERE id::text=target_key;
    IF tenant IS NULL THEN RETURN false; END IF;
  ELSIF scope_name NOT IN ('GLOBAL','INDUSTRY','PLAN') THEN RETURN false;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('platform-flag:' || feature || ':' || scope_name || ':' || target_key, 0));
  SELECT enabled INTO previous FROM public."PlatformFeatureFlag" WHERE capability=feature AND scope=scope_name AND target=target_key;
  IF COALESCE(previous,true)=next_enabled THEN RETURN false; END IF;
  INSERT INTO public."PlatformSupportAudit" (id,"actorId",action,"organizationId",reason)
    VALUES (action_id,current_setting('operia.user_id', true),format('FLAG %s %s %s %s → %s',feature,scope_name,target_key,COALESCE(previous,true),next_enabled),tenant,why)
    ON CONFLICT (id) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public."PlatformFeatureFlag"(capability,scope,target,enabled) VALUES (feature,scope_name,target_key,next_enabled)
    ON CONFLICT (capability,scope,target) DO UPDATE SET enabled=EXCLUDED.enabled,"updatedAt"=clock_timestamp();
  RETURN true;
END $$;

CREATE FUNCTION operia_console_ai_limit(tenant uuid, quota integer, why text, action_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE previous integer;
BEGIN
  IF public.operia_console_role() IS DISTINCT FROM 'ADMIN' OR quota NOT BETWEEN 1 AND 2000 OR length(btrim(why)) NOT BETWEEN 8 AND 240
    OR NOT EXISTS (SELECT 1 FROM public."Organization" WHERE id=tenant) THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('inventory:' || tenant::text,0));
  SELECT "monthlyRequests" INTO previous FROM public."AnalyticsAiConfig" WHERE "organizationId"=tenant;
  IF COALESCE(previous,100)=quota THEN RETURN false; END IF;
  INSERT INTO public."PlatformSupportAudit" (id,"actorId",action,"organizationId",reason)
    VALUES (action_id,current_setting('operia.user_id', true),format('AI_QUOTA %s → %s',COALESCE(previous,100),quota),tenant,why)
    ON CONFLICT (id) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public."AnalyticsAiConfig" ("organizationId",enabled,"monthlyRequests") VALUES (tenant,false,quota)
    ON CONFLICT ("organizationId") DO UPDATE SET "monthlyRequests"=EXCLUDED."monthlyRequests";
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION operia_blocked_features(uuid,text,text),operia_console_flags(),operia_console_flag(text,text,text,boolean,text,uuid),
  operia_console_ai_limit(uuid,integer,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_blocked_features(uuid,text,text),operia_console_flags(),operia_console_flag(text,text,text,boolean,text,uuid),
  operia_console_ai_limit(uuid,integer,text,uuid) TO operia_app;
