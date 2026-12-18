-- AlterTable
ALTER TABLE "MessageConversation" ADD COLUMN     "controlVersion" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "ArmAgent" (
    "organizationId" UUID NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'DRAFT',
    "published" INTEGER,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "updatedBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ArmAgent_pkey" PRIMARY KEY ("organizationId")
);

-- CreateTable
CREATE TABLE "ArmVersion" (
    "organizationId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "settings" JSONB NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArmVersion_pkey" PRIMARY KEY ("organizationId","number")
);

-- CreateTable
CREATE TABLE "ArmRun" (
    "organizationId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "agentRevision" INTEGER NOT NULL,
    "branchId" UUID NOT NULL,
    "conversationId" UUID,
    "conversationVersion" INTEGER,
    "actorId" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "digest" TEXT NOT NULL,
    "input" JSONB NOT NULL,
    "result" JSONB,
    "state" TEXT NOT NULL DEFAULT 'QUEUED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "latencyMs" INTEGER,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "model" TEXT,
    "decidedBy" TEXT,
    "decidedAt" TIMESTAMP(3),
    "quoteId" UUID,

    CONSTRAINT "ArmRun_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateIndex
CREATE INDEX "ArmRun_state_createdAt_idx" ON "ArmRun"("state", "createdAt");

-- CreateIndex
CREATE INDEX "ArmRun_organizationId_createdAt_idx" ON "ArmRun"("organizationId", "createdAt");

-- AddForeignKey
ALTER TABLE "ArmVersion" ADD CONSTRAINT "ArmVersion_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "ArmAgent"("organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArmRun" ADD CONSTRAINT "ArmRun_organizationId_version_fkey" FOREIGN KEY ("organizationId", "version") REFERENCES "ArmVersion"("organizationId", "number") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE public."ArmAgent" ADD CONSTRAINT arm_agent_state CHECK (state IN ('DRAFT','ACTIVE','PAUSED'));
ALTER TABLE public."ArmRun" ADD CONSTRAINT arm_run_state CHECK (state IN ('QUEUED','RUNNING','COMPLETED','HANDOFF','SUPERSEDED','FAILED','APPROVED','REJECTED'));
ALTER TABLE public."ArmRun" ADD CONSTRAINT arm_run_mode CHECK (mode IN ('PLAYGROUND','CONVERSATION') AND provider IN ('RULES','OPENAI'));
ALTER TABLE public."ArmRun" ADD CONSTRAINT arm_run_quote CHECK ((state = 'APPROVED') = ("quoteId" IS NOT NULL));

DO $$
DECLARE relation text;
BEGIN
  FOREACH relation IN ARRAY ARRAY['ArmAgent', 'ArmVersion', 'ArmRun']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', relation);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', relation);
    EXECUTE format('GRANT SELECT, INSERT ON public.%I TO operia_app', relation);
    EXECUTE format('CREATE POLICY arm_owner ON public.%I FOR ALL TO operia_app USING (public.operia_workspace_owner("organizationId")) WITH CHECK (public.operia_workspace_owner("organizationId"))', relation);
  END LOOP;
END $$;
GRANT UPDATE ON public."ArmAgent", public."ArmRun" TO operia_app;

CREATE FUNCTION public.operia_claim_arm_run() RETURNS TABLE("organizationId" uuid, id uuid, "actorId" text)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
  UPDATE public."ArmRun" r SET state = 'FAILED', "finishedAt" = now()
    WHERE (r.state = 'RUNNING' AND r."startedAt" < now() - interval '2 minutes')
       OR (r.state = 'QUEUED' AND r."createdAt" < now() - interval '15 minutes');
  WITH candidate AS (
    SELECT r."organizationId", r.id FROM public."ArmRun" r WHERE r.state = 'QUEUED'
    ORDER BY r."createdAt", r.id FOR UPDATE SKIP LOCKED LIMIT 1
  )
  UPDATE public."ArmRun" r SET state = 'RUNNING', "startedAt" = now()
  FROM candidate c WHERE r."organizationId" = c."organizationId" AND r.id = c.id
  RETURNING r."organizationId", r.id, r."actorId";
$$;
REVOKE ALL ON FUNCTION public.operia_claim_arm_run() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.operia_claim_arm_run() TO operia_app;

CREATE FUNCTION public.operia_bump_conversation_control() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF (NEW."updatedAt", NEW.state, NEW."assignedTo", NEW.consent, NEW."lastInboundAt", NEW."consentAt") IS DISTINCT FROM
     (OLD."updatedAt", OLD.state, OLD."assignedTo", OLD.consent, OLD."lastInboundAt", OLD."consentAt") THEN
    NEW."controlVersion" := OLD."controlVersion" + 1;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER conversation_control BEFORE UPDATE ON public."MessageConversation"
  FOR EACH ROW EXECUTE FUNCTION public.operia_bump_conversation_control();
