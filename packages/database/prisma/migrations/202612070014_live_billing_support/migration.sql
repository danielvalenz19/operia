-- AlterTable
ALTER TABLE "user" ADD COLUMN     "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "twoFactor" (
    "id" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "backupCodes" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT true,
    "failedVerificationCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),

    CONSTRAINT "twoFactor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformSupportAttempt" (
    "actorId" TEXT NOT NULL,
    "windowAt" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "PlatformSupportAttempt_pkey" PRIMARY KEY ("actorId")
);

-- CreateTable
CREATE TABLE "PlatformSupportAudit" (
    "id" UUID NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "performedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformSupportAudit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiveSubscription" (
    "organizationId" UUID NOT NULL,
    "attemptId" UUID NOT NULL,
    "plan" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "state" TEXT NOT NULL,
    "checkoutId" TEXT,
    "checkoutUrl" TEXT,
    "subscriptionId" TEXT,
    "currentEndsAt" TIMESTAMP(3),
    "reconciledAt" TIMESTAMP(3),
    "activatedAt" TIMESTAMP(3),

    CONSTRAINT "LiveSubscription_pkey" PRIMARY KEY ("organizationId")
);

-- CreateTable
CREATE TABLE "LiveBillingEvent" (
    "id" TEXT NOT NULL,
    "organizationId" UUID NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LiveBillingEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "twoFactor_userId_key" ON "twoFactor"("userId");

-- CreateIndex
CREATE INDEX "twoFactor_secret_idx" ON "twoFactor"("secret");

-- CreateIndex
CREATE UNIQUE INDEX "LiveSubscription_attemptId_key" ON "LiveSubscription"("attemptId");

-- CreateIndex
CREATE UNIQUE INDEX "LiveSubscription_checkoutId_key" ON "LiveSubscription"("checkoutId");

-- CreateIndex
CREATE UNIQUE INDEX "LiveSubscription_subscriptionId_key" ON "LiveSubscription"("subscriptionId");

-- AddForeignKey
ALTER TABLE "twoFactor" ADD CONSTRAINT "twoFactor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveSubscription" ADD CONSTRAINT "LiveSubscription_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveBillingEvent" ADD CONSTRAINT "LiveBillingEvent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "LiveSubscription"("organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

GRANT SELECT, INSERT, UPDATE, DELETE ON "twoFactor" TO operia_app;
ALTER TABLE "LiveSubscription" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LiveSubscription" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON "LiveSubscription" TO operia_app;
GRANT UPDATE ("checkoutId", "checkoutUrl", "state") ON "LiveSubscription" TO operia_app;
CREATE POLICY live_subscription_read ON "LiveSubscription" FOR SELECT TO operia_app
  USING (public.operia_workspace_member("organizationId", false));
CREATE POLICY live_subscription_insert ON "LiveSubscription" FOR INSERT TO operia_app
  WITH CHECK (public.operia_workspace_owner("organizationId") AND state = 'REQUESTED' AND "subscriptionId" IS NULL
    AND "currentEndsAt" IS NULL AND "activatedAt" IS NULL AND "reconciledAt" IS NULL AND "checkoutId" IS NULL AND "checkoutUrl" IS NULL);
CREATE POLICY live_subscription_update ON "LiveSubscription" FOR UPDATE TO operia_app
  USING (public.operia_workspace_owner("organizationId") AND state = 'REQUESTED')
  WITH CHECK (public.operia_workspace_owner("organizationId") AND state IN ('OPEN','REVIEW'));
ALTER TABLE "LiveSubscription" ADD CONSTRAINT live_subscription_state_check CHECK (
  state IN ('REQUESTED','OPEN','REVIEW','active','paused','past_due','cancelled') AND "amountCents" > 0
);
ALTER TABLE "LiveBillingEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LiveBillingEvent" FORCE ROW LEVEL SECURITY;

CREATE FUNCTION operia_live_subscription_candidate(checkout_id text, subscription_id text)
RETURNS TABLE("checkoutId" text, "subscriptionId" text, "amountCents" integer)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = pg_catalog, public AS $$
  SELECT s."checkoutId", s."subscriptionId", s."amountCents" FROM public."LiveSubscription" s
  WHERE s."subscriptionId" = subscription_id OR (s."checkoutId" = checkout_id AND s."subscriptionId" IS NULL AND s.state = 'OPEN')
  ORDER BY (s."subscriptionId" IS NOT NULL) DESC LIMIT 1;
$$;

CREATE FUNCTION operia_reconcile_live_subscription(
  delivery_id text, checkout_id text, subscription_id text, state_value text, ends_at timestamptz, observed_at timestamptz, first_payment integer
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE matched public."LiveSubscription"%ROWTYPE;
BEGIN
  SELECT * INTO matched FROM public."LiveSubscription" s WHERE s."checkoutId" = checkout_id FOR UPDATE;
  IF NOT FOUND OR (matched."subscriptionId" IS NOT NULL AND matched."subscriptionId" <> subscription_id) THEN RETURN false; END IF;
  IF matched."subscriptionId" IS NULL AND (matched.state <> 'OPEN' OR first_payment IS DISTINCT FROM matched."amountCents") THEN RETURN false; END IF;
  INSERT INTO public."LiveBillingEvent" (id, "organizationId") VALUES (delivery_id, matched."organizationId") ON CONFLICT DO NOTHING;
  IF FOUND AND (matched."reconciledAt" IS NULL OR matched."reconciledAt" <= observed_at) THEN
    UPDATE public."LiveSubscription" SET
      "subscriptionId" = subscription_id, "currentEndsAt" = ends_at, "reconciledAt" = observed_at,
      state = state_value, "checkoutUrl" = NULL, "activatedAt" = COALESCE("activatedAt", observed_at)
      WHERE "organizationId" = matched."organizationId";
  END IF;
  RETURN true;
END;
$$;

CREATE FUNCTION operia_support_attempt(actor_id text) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  INSERT INTO public."PlatformSupportAttempt" ("actorId", "windowAt", count)
  VALUES (actor_id, clock_timestamp(), 1)
  ON CONFLICT ("actorId") DO UPDATE SET
    "windowAt" = CASE WHEN "PlatformSupportAttempt"."windowAt" < clock_timestamp() - interval '10 minutes'
      THEN clock_timestamp() ELSE "PlatformSupportAttempt"."windowAt" END,
    count = CASE WHEN "PlatformSupportAttempt"."windowAt" < clock_timestamp() - interval '10 minutes' THEN 1
      ELSE LEAST("PlatformSupportAttempt".count + 1, 6) END
  RETURNING count <= 5;
$$;

CREATE FUNCTION operia_support_inbox(actor_id text)
RETURNS TABLE(id uuid, organization text, priority text, "createdAt" timestamp)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public."user" u WHERE u.id = actor_id AND u."emailVerified" AND u."twoFactorEnabled") THEN RETURN; END IF;
  INSERT INTO public."PlatformSupportAudit" (id, "actorId", action) VALUES (gen_random_uuid(), actor_id, 'READ_SUPPORT_METADATA');
  RETURN QUERY SELECT r.id, o.name, r.priority, r."createdAt"
    FROM public."SupportRequest" r JOIN public."Organization" o ON o.id = r."organizationId"
    ORDER BY r."createdAt" DESC, r.id LIMIT 100;
END;
$$;

REVOKE ALL ON FUNCTION operia_live_subscription_candidate(text, text), operia_reconcile_live_subscription(text, text, text, text, timestamptz, timestamptz, integer),
  operia_support_attempt(text), operia_support_inbox(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_live_subscription_candidate(text, text), operia_reconcile_live_subscription(text, text, text, text, timestamptz, timestamptz, integer),
  operia_support_attempt(text), operia_support_inbox(text) TO operia_app;
