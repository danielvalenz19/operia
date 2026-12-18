CREATE TABLE "AnalyticsDashboard" (
  "organizationId" UUID NOT NULL REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  id UUID NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  widgets JSONB NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  archived BOOLEAN NOT NULL DEFAULT false,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("organizationId", id),
  CHECK (jsonb_typeof(widgets) = 'array'),
  CHECK (version > 0 AND (NOT archived OR NOT "isDefault"))
);

CREATE UNIQUE INDEX analytics_dashboard_default ON "AnalyticsDashboard" ("organizationId") WHERE "isDefault";
CREATE INDEX "RetailReturn_organizationId_createdAt_idx" ON "RetailReturn" ("organizationId", "createdAt");

CREATE TABLE "AnalyticsAiConfig" (
  "organizationId" UUID PRIMARY KEY REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT true,
  "monthlyRequests" INTEGER NOT NULL DEFAULT 100,
  CHECK ("monthlyRequests" BETWEEN 1 AND 2000)
);

CREATE TABLE "AnalyticsAiRun" (
  "organizationId" UUID NOT NULL REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  id UUID NOT NULL,
  "actorId" TEXT NOT NULL,
  model TEXT NOT NULL,
  tool TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  "inputTokens" INTEGER,
  "outputTokens" INTEGER,
  "elapsedMs" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("organizationId", id),
  CHECK (status IN ('PENDING','SUCCEEDED','FAILED'))
);

CREATE INDEX "AnalyticsAiRun_organizationId_createdAt_idx" ON "AnalyticsAiRun" ("organizationId", "createdAt");

DO $$
DECLARE relation text;
BEGIN
  FOREACH relation IN ARRAY ARRAY['AnalyticsDashboard','AnalyticsAiConfig','AnalyticsAiRun']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', relation);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', relation);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO operia_app', relation);
    EXECUTE format('CREATE POLICY analytics_owner ON public.%I FOR ALL TO operia_app USING (public.operia_workspace_owner("organizationId")) WITH CHECK (public.operia_workspace_owner("organizationId"))', relation);
  END LOOP;
END $$;
GRANT DELETE ON "AnalyticsDashboard" TO operia_app;
