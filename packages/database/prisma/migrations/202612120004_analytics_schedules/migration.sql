CREATE TABLE "AnalyticsSchedule" (
  "organizationId" UUID NOT NULL REFERENCES "Organization"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  id UUID NOT NULL,
  name TEXT NOT NULL,
  frequency TEXT NOT NULL CHECK (frequency IN ('DAILY','WEEKLY','MONTHLY','ONCE')),
  branches JSONB NOT NULL CHECK (jsonb_typeof(branches) = 'array'),
  channel TEXT NOT NULL CHECK (channel IN ('all','retail','fuel')),
  "createdBy" TEXT NOT NULL,
  "nextAt" TIMESTAMP(3),
  cancelled BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY ("organizationId",id)
);
CREATE INDEX "AnalyticsSchedule_nextAt_idx" ON "AnalyticsSchedule" ("nextAt");
CREATE TABLE "AnalyticsExecution" (
  "organizationId" UUID NOT NULL,
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  "scheduleId" UUID NOT NULL,
  "dueAt" TIMESTAMP(3) NOT NULL,
  status TEXT NOT NULL DEFAULT 'READY' CHECK (status IN ('READY','RUNNING','SUCCEEDED','FAILED','CANCELLED')),
  attempts INTEGER NOT NULL DEFAULT 0,
  "leaseUntil" TIMESTAMP(3),
  "finishedAt" TIMESTAMP(3),
  result JSONB,
  PRIMARY KEY ("organizationId", id),
  CONSTRAINT "AnalyticsExecution_organizationId_scheduleId_fkey"
    FOREIGN KEY ("organizationId","scheduleId") REFERENCES "AnalyticsSchedule" ("organizationId",id) ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AnalyticsExecution_organizationId_scheduleId_dueAt_key" ON "AnalyticsExecution" ("organizationId","scheduleId","dueAt");
CREATE INDEX "AnalyticsExecution_status_dueAt_idx" ON "AnalyticsExecution" (status,"dueAt");

DO $$
DECLARE relation text;
BEGIN
  FOREACH relation IN ARRAY ARRAY['AnalyticsSchedule','AnalyticsExecution']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', relation);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', relation);
    EXECUTE format('GRANT SELECT, UPDATE ON public.%I TO operia_app', relation);
    EXECUTE format('CREATE POLICY analytics_schedule_owner ON public.%I FOR ALL TO operia_app USING (public.operia_workspace_owner("organizationId")) WITH CHECK (public.operia_workspace_owner("organizationId"))', relation);
  END LOOP;
END $$;
GRANT INSERT ON "AnalyticsSchedule" TO operia_app;

CREATE FUNCTION operia_claim_analytics_execution()
RETURNS TABLE("organizationId" uuid, id uuid, "dueAt" timestamp, attempts integer, frequency text, branches jsonb, channel text,
  slug text, "createdBy" text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  UPDATE public."AnalyticsExecution" e SET status='FAILED',"finishedAt"=clock_timestamp()
    WHERE e.status='RUNNING' AND e.attempts >= 3 AND e."leaseUntil" < clock_timestamp();
  WITH due AS (
    SELECT s.* FROM public."AnalyticsSchedule" s WHERE NOT s.cancelled AND s."nextAt" <= clock_timestamp()
      ORDER BY s."nextAt",s.id LIMIT 5 FOR UPDATE SKIP LOCKED
  ), advance AS (
    UPDATE public."AnalyticsSchedule" s SET "nextAt"=CASE d.frequency
        WHEN 'DAILY' THEN d."nextAt" + interval '1 day'
        WHEN 'WEEKLY' THEN d."nextAt" + interval '7 days'
        WHEN 'MONTHLY' THEN d."nextAt" + interval '1 month'
        ELSE NULL END
    FROM due d WHERE s."organizationId"=d."organizationId" AND s.id=d.id
    RETURNING d."organizationId",d.id,d."nextAt"
  )
  INSERT INTO public."AnalyticsExecution" ("organizationId","scheduleId","dueAt")
    SELECT a."organizationId",a.id,a."nextAt" FROM advance a ON CONFLICT DO NOTHING;

  RETURN QUERY WITH target AS (
    SELECT e."organizationId",e.id FROM public."AnalyticsExecution" e
    JOIN public."AnalyticsSchedule" s ON s."organizationId"=e."organizationId" AND s.id=e."scheduleId"
    WHERE NOT s.cancelled AND e.attempts < 3 AND (e.status='READY' OR (e.status='RUNNING' AND e."leaseUntil" < clock_timestamp()))
    ORDER BY e."dueAt",e.id LIMIT 1 FOR UPDATE OF e SKIP LOCKED
  ), claimed AS (
    UPDATE public."AnalyticsExecution" e SET status='RUNNING', attempts=e.attempts+1,"leaseUntil"=clock_timestamp()+interval '90 seconds'
    FROM target a WHERE e."organizationId"=a."organizationId" AND e.id=a.id RETURNING e.*
  )
  SELECT e."organizationId",e.id,e."dueAt",e.attempts,s.frequency,s.branches,s.channel,o.slug,s."createdBy"
    FROM claimed e JOIN public."AnalyticsSchedule" s ON s."organizationId"=e."organizationId" AND s.id=e."scheduleId"
    JOIN public."Organization" o ON o.id=s."organizationId";
END $$;

CREATE FUNCTION operia_close_analytics_execution(tenant uuid, execution uuid, attempt integer, outcome text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF outcome NOT IN ('FAILED','CANCELLED') THEN RETURN false; END IF;
  UPDATE public."AnalyticsExecution" SET status=outcome,"finishedAt"=clock_timestamp(),"leaseUntil"=NULL
    WHERE "organizationId"=tenant AND id=execution AND status='RUNNING' AND attempts=attempt;
  RETURN FOUND;
END $$;

REVOKE ALL ON FUNCTION operia_claim_analytics_execution(),operia_close_analytics_execution(uuid,uuid,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_claim_analytics_execution(),operia_close_analytics_execution(uuid,uuid,integer,text) TO operia_app;
