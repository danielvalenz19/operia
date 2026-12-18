CREATE TABLE "SaasDemoLead" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  industry TEXT NOT NULL,
  bucket DATE NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SaasDemoLead_email_bucket_key" UNIQUE (email,bucket)
);
CREATE INDEX "SaasDemoLead_createdAt_idx" ON "SaasDemoLead" ("createdAt");

CREATE TABLE "SaasDemoRate" (
  fingerprint TEXT PRIMARY KEY,
  "windowAt" TIMESTAMP(3) NOT NULL,
  count INTEGER NOT NULL
);

CREATE FUNCTION operia_demo_lead(visitor text, contact text, sector text, fingerprint_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE allowed boolean;
BEGIN
  IF length(btrim(visitor)) NOT BETWEEN 2 AND 100 OR length(contact) NOT BETWEEN 3 AND 254
    OR contact !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    OR sector NOT IN ('GENERAL_RETAIL','PHARMACY','FUEL','ELECTRONICS','FASHION','WHOLESALE','HARDWARE','SUPERMARKET')
    OR fingerprint_id !~ '^[a-f0-9]{64}$' THEN RETURN false; END IF;
  DELETE FROM public."SaasDemoRate" WHERE "windowAt" < clock_timestamp() - interval '2 days';
  INSERT INTO public."SaasDemoRate" (fingerprint,"windowAt",count) VALUES (fingerprint_id,clock_timestamp(),1)
    ON CONFLICT (fingerprint) DO UPDATE SET
      count = CASE WHEN "SaasDemoRate"."windowAt" < clock_timestamp() - interval '1 hour' THEN 1 ELSE LEAST(6,"SaasDemoRate".count + 1) END,
      "windowAt" = CASE WHEN "SaasDemoRate"."windowAt" < clock_timestamp() - interval '1 hour' THEN clock_timestamp() ELSE "SaasDemoRate"."windowAt" END
    RETURNING count <= 5 INTO allowed;
  IF NOT allowed THEN RETURN false; END IF;
  INSERT INTO public."SaasDemoLead" (name,email,industry,bucket)
    VALUES (btrim(visitor),lower(contact),sector,(clock_timestamp() AT TIME ZONE 'America/Guatemala')::date)
    ON CONFLICT (email,bucket) DO NOTHING;
  RETURN true;
END $$;

CREATE FUNCTION operia_console_activity()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE operator_role text := public.operia_console_role();
DECLARE lead_rows jsonb := '[]'::jsonb;
DECLARE audit_rows jsonb := '[]'::jsonb;
BEGIN
  IF COALESCE(operator_role,'') NOT IN ('ADMIN','SUPPORT','BILLING') THEN RETURN NULL; END IF;
  IF operator_role IN ('ADMIN','SUPPORT') THEN
    SELECT COALESCE(jsonb_agg(to_jsonb(lead) ORDER BY lead."createdAt" DESC,lead.id),'[]'::jsonb) INTO lead_rows
    FROM (SELECT id,name,email,industry,"createdAt" FROM public."SaasDemoLead" ORDER BY "createdAt" DESC,id LIMIT 50) lead;
  END IF;
  IF operator_role = 'ADMIN' THEN
    SELECT COALESCE(jsonb_agg(to_jsonb(entry) ORDER BY entry."performedAt" DESC,entry.id),'[]'::jsonb) INTO audit_rows
    FROM (SELECT a.id, COALESCE(u.name,a."actorId") AS actor, a.action, a."performedAt", o.name AS organization, a.reason
      FROM public."PlatformSupportAudit" a
      LEFT JOIN public."user" u ON u.id = a."actorId" LEFT JOIN public."Organization" o ON o.id = a."organizationId"
      ORDER BY a."performedAt" DESC,a.id LIMIT 100) entry;
  END IF;
  INSERT INTO public."PlatformSupportAudit" (id,"actorId",action)
    VALUES (gen_random_uuid(),current_setting('operia.user_id', true),'READ_PLATFORM_ACTIVITY');
  RETURN jsonb_build_object(
    'leads', lead_rows, 'audit', audit_rows, 'database', 'available'
  );
END $$;

REVOKE ALL ON FUNCTION operia_demo_lead(text,text,text,text), operia_console_activity() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_demo_lead(text,text,text,text), operia_console_activity() TO operia_app;
