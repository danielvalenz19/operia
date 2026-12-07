-- CreateTable
CREATE TABLE "WorkspaceProfile" (
    "organizationId" UUID NOT NULL,
    "legalName" TEXT,
    "taxId" TEXT,
    "sector" TEXT NOT NULL DEFAULT 'PHARMACY',
    "certifier" TEXT,
    "requestedPlan" TEXT NOT NULL DEFAULT 'COMMERCIAL',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkspaceProfile_pkey" PRIMARY KEY ("organizationId")
);

-- CreateTable
CREATE TABLE "WorkspaceInvitation" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "invitedBy" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkspaceInvitation_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "SupportRequest" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "subject" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportRequest_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WorkspaceInvitation_tokenHash_key" ON "WorkspaceInvitation"("tokenHash");

-- CreateIndex
CREATE INDEX "WorkspaceInvitation_organizationId_createdAt_idx" ON "WorkspaceInvitation"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "SupportRequest_organizationId_createdAt_idx" ON "SupportRequest"("organizationId", "createdAt");

-- AddForeignKey
ALTER TABLE "WorkspaceProfile" ADD CONSTRAINT "WorkspaceProfile_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkspaceInvitation" ADD CONSTRAINT "WorkspaceInvitation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportRequest" ADD CONSTRAINT "SupportRequest_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StockMovement" DROP CONSTRAINT stock_movement_nonzero;
ALTER TABLE "StockMovement" ADD CONSTRAINT stock_movement_nonzero CHECK ("quantity" <> 0 OR "kind" = 'ADJUSTMENT');

DO $$
DECLARE item text;
BEGIN
  FOREACH item IN ARRAY ARRAY['WorkspaceProfile', 'WorkspaceInvitation', 'SupportRequest']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', item);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', item);
    EXECUTE format('GRANT SELECT, INSERT ON public.%I TO operia_app', item);
    EXECUTE format('CREATE POLICY settings_read ON public.%I FOR SELECT TO operia_app USING (public.operia_workspace_owner("organizationId"))', item);
    EXECUTE format('CREATE POLICY settings_create ON public.%I FOR INSERT TO operia_app WITH CHECK (public.operia_workspace_owner("organizationId"))', item);
  END LOOP;
END
$$;

GRANT UPDATE ("legalName", "taxId", "sector", "certifier", "requestedPlan", "updatedAt") ON "WorkspaceProfile" TO operia_app;
CREATE POLICY settings_update ON "WorkspaceProfile" FOR UPDATE TO operia_app
  USING (operia_workspace_owner("organizationId")) WITH CHECK (operia_workspace_owner("organizationId"));

CREATE FUNCTION operia_accept_invitation(hash_input text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  actor_id text := current_setting('operia.user_id', true);
  invitation public."WorkspaceInvitation"%ROWTYPE;
BEGIN
  SELECT * INTO invitation FROM public."WorkspaceInvitation"
    WHERE "tokenHash" = hash_input AND "expiresAt" > now()
    FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public."user" u WHERE u.id = actor_id AND u."emailVerified" AND lower(u.email) = invitation.email
  ) THEN RETURN NULL; END IF;
  IF invitation."acceptedAt" IS NULL THEN
    INSERT INTO public."Membership" ("organizationId", "userId", "role")
    VALUES (invitation."organizationId", actor_id, invitation.role)
    ON CONFLICT ("organizationId", "userId") DO NOTHING;
    UPDATE public."WorkspaceInvitation"
    SET "acceptedAt" = now()
    WHERE "organizationId" = invitation."organizationId" AND id = invitation.id;
  END IF;
  RETURN invitation."organizationId";
END
$$;

REVOKE EXECUTE ON FUNCTION operia_accept_invitation(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_accept_invitation(text) TO operia_app;
