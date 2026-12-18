-- CreateTable
CREATE TABLE "FiscalSetup" (
    "organizationId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "taxId" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "establishment" TEXT NOT NULL,
    "tradeName" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "postalCode" TEXT NOT NULL,
    "municipality" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "credentials" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "verifiedAt" TIMESTAMP(3),
    "verifiedBy" TEXT,

    CONSTRAINT "FiscalSetup_pkey" PRIMARY KEY ("organizationId","branchId")
);

-- CreateTable
CREATE TABLE "FiscalDocument" (
    "organizationId" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'READY',
    "snapshot" JSONB NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "recipient" TEXT NOT NULL,
    "setupVersion" INTEGER NOT NULL,
    "reference" UUID NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedBy" TEXT,
    "submittedAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "authorization" TEXT,
    "series" TEXT,
    "serial" TEXT,
    "xml" BYTEA,
    "pdf" BYTEA,

    CONSTRAINT "FiscalDocument_pkey" PRIMARY KEY ("organizationId","saleId")
);

-- CreateTable
CREATE TABLE "BillingPayment" (
    "intentId" TEXT NOT NULL,
    "organizationId" UUID NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "deliveryId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'GTQ',
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingPayment_pkey" PRIMARY KEY ("intentId")
);

-- CreateTable
CREATE TABLE "CrmQuote" (
    "organizationId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "snapshot" JSONB NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "discountCents" INTEGER NOT NULL,
    "validUntil" TIMESTAMP(3) NOT NULL,
    "saleId" UUID,
    "shareHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "decisionBy" TEXT,
    "decisionAt" TIMESTAMP(3),

    CONSTRAINT "CrmQuote_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "CrmActivity" (
    "organizationId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrmActivity_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "MessageChannel" (
    "organizationId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "wabaId" TEXT NOT NULL,
    "phoneNumberId" TEXT NOT NULL,
    "displayPhone" TEXT NOT NULL,
    "credentials" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessageChannel_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "MessageConversation" (
    "organizationId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "channelId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "phone" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'OPEN',
    "assignedTo" TEXT,
    "consent" TEXT NOT NULL DEFAULT 'UNSPECIFIED',
    "consentEvidence" TEXT,
    "consentAt" TIMESTAMP(3),
    "consentBy" TEXT,
    "lastInboundAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessageConversation_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "ConversationMessage" (
    "organizationId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "conversationId" UUID NOT NULL,
    "externalId" TEXT,
    "direction" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConversationMessage_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "WhatsAppDelivery" (
    "phoneNumberId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsAppDelivery_pkey" PRIMARY KEY ("phoneNumberId","externalId","status")
);

-- CreateIndex
CREATE UNIQUE INDEX "FiscalDocument_reference_key" ON "FiscalDocument"("reference");

-- CreateIndex
CREATE INDEX "FiscalDocument_organizationId_createdAt_idx" ON "FiscalDocument"("organizationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "BillingPayment_deliveryId_key" ON "BillingPayment"("deliveryId");

-- CreateIndex
CREATE INDEX "BillingPayment_organizationId_receivedAt_idx" ON "BillingPayment"("organizationId", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CrmQuote_shareHash_key" ON "CrmQuote"("shareHash");

-- CreateIndex
CREATE INDEX "CrmQuote_organizationId_customerId_createdAt_idx" ON "CrmQuote"("organizationId", "customerId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CrmQuote_organizationId_saleId_key" ON "CrmQuote"("organizationId", "saleId");

-- CreateIndex
CREATE INDEX "CrmActivity_organizationId_customerId_createdAt_idx" ON "CrmActivity"("organizationId", "customerId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "MessageChannel_phoneNumberId_key" ON "MessageChannel"("phoneNumberId");

-- CreateIndex
CREATE INDEX "MessageConversation_organizationId_updatedAt_idx" ON "MessageConversation"("organizationId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "MessageConversation_organizationId_channelId_phone_key" ON "MessageConversation"("organizationId", "channelId", "phone");

-- CreateIndex
CREATE INDEX "ConversationMessage_organizationId_conversationId_createdAt_idx" ON "ConversationMessage"("organizationId", "conversationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ConversationMessage_organizationId_externalId_key" ON "ConversationMessage"("organizationId", "externalId");

-- AddForeignKey
ALTER TABLE "FiscalSetup" ADD CONSTRAINT "FiscalSetup_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FiscalDocument" ADD CONSTRAINT "FiscalDocument_organizationId_saleId_fkey" FOREIGN KEY ("organizationId", "saleId") REFERENCES "RetailSale"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmQuote" ADD CONSTRAINT "CrmQuote_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmQuote" ADD CONSTRAINT "CrmQuote_organizationId_customerId_fkey" FOREIGN KEY ("organizationId", "customerId") REFERENCES "Customer"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmQuote" ADD CONSTRAINT "CrmQuote_organizationId_saleId_fkey" FOREIGN KEY ("organizationId", "saleId") REFERENCES "RetailSale"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmActivity" ADD CONSTRAINT "CrmActivity_organizationId_customerId_fkey" FOREIGN KEY ("organizationId", "customerId") REFERENCES "Customer"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageConversation" ADD CONSTRAINT "MessageConversation_organizationId_channelId_fkey" FOREIGN KEY ("organizationId", "channelId") REFERENCES "MessageChannel"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageConversation" ADD CONSTRAINT "MessageConversation_organizationId_customerId_fkey" FOREIGN KEY ("organizationId", "customerId") REFERENCES "Customer"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversationMessage" ADD CONSTRAINT "ConversationMessage_organizationId_conversationId_fkey" FOREIGN KEY ("organizationId", "conversationId") REFERENCES "MessageConversation"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE public."FiscalDocument" ADD CONSTRAINT fiscal_state CHECK (
  state IN ('READY', 'PROCESSING', 'TEST_CERTIFIED', 'REJECTED', 'UNKNOWN_RESULT'));
ALTER TABLE public."CrmQuote" ADD CONSTRAINT quote_state CHECK (
  state IN ('DRAFT', 'ISSUED', 'ACCEPTED', 'REJECTED', 'CONVERTED', 'CANCELLED'));
ALTER TABLE public."CrmQuote" ADD CONSTRAINT quote_sale_state CHECK ((state = 'CONVERTED') = ("saleId" IS NOT NULL));
ALTER TABLE public."BillingPayment" ADD CONSTRAINT billing_payment_amount CHECK ("amountCents" > 0 AND currency = 'GTQ');
ALTER TABLE public."MessageChannel" ADD CONSTRAINT channel_state CHECK (state IN ('ACTIVE', 'REVOKED'));
ALTER TABLE public."MessageConversation" ADD CONSTRAINT conversation_state CHECK (state IN ('OPEN', 'CLOSED') AND consent IN ('UNSPECIFIED', 'GRANTED', 'REVOKED'));
ALTER TABLE public."ConversationMessage" ADD CONSTRAINT conversation_message_direction CHECK (direction IN ('INBOUND', 'OUTBOUND', 'NOTE'));

DO $$
DECLARE relation text;
BEGIN
  FOREACH relation IN ARRAY ARRAY['FiscalSetup', 'FiscalDocument', 'BillingPayment', 'CrmQuote', 'CrmActivity', 'MessageChannel', 'MessageConversation', 'ConversationMessage', 'WhatsAppDelivery']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', relation);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', relation);
  END LOOP;
  FOREACH relation IN ARRAY ARRAY['FiscalSetup', 'FiscalDocument', 'CrmQuote', 'CrmActivity', 'MessageChannel', 'MessageConversation', 'ConversationMessage']
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO operia_app', relation);
    EXECUTE format('CREATE POLICY commercial_owner ON public.%I FOR ALL TO operia_app USING (public.operia_workspace_owner("organizationId")) WITH CHECK (public.operia_workspace_owner("organizationId"))', relation);
  END LOOP;
END $$;

GRANT SELECT ON public."BillingPayment" TO operia_app;
CREATE POLICY billing_payments_owner ON public."BillingPayment" FOR SELECT TO operia_app USING (public.operia_workspace_owner("organizationId"));

CREATE FUNCTION public.operia_reconcile_billing_event(
  delivery_id text, checkout_id text, subscription_id text, state_value text,
  ends_at timestamptz, observed_at timestamptz, first_payment integer, intent_id text, payment integer
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE tenant_id uuid;
BEGIN
  SELECT s."organizationId" INTO tenant_id FROM public."LiveSubscription" s WHERE s."checkoutId" = checkout_id FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF intent_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public."BillingPayment" p WHERE p."intentId" = intent_id
      AND (p."organizationId" <> tenant_id OR p."subscriptionId" <> subscription_id OR p."amountCents" <> payment)
  ) THEN RETURN false; END IF;
  IF NOT public.operia_reconcile_live_subscription(delivery_id, checkout_id, subscription_id, state_value, ends_at, observed_at, first_payment) THEN RETURN false; END IF;
  IF intent_id IS NOT NULL THEN
    INSERT INTO public."BillingPayment" ("intentId", "organizationId", "subscriptionId", "deliveryId", "amountCents", "receivedAt")
      VALUES (intent_id, tenant_id, subscription_id, delivery_id, payment, observed_at) ON CONFLICT DO NOTHING;
  END IF;
  RETURN true;
END $$;

CREATE FUNCTION public.operia_read_shared_quote(token_hash text) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = pg_catalog, public, pg_temp AS $$
  SELECT jsonb_build_object('issuer', o.name, 'state', q.state, 'validUntil', q."validUntil",
    'totalCents', q."totalCents", 'discountCents', q."discountCents",
    'lines', (SELECT jsonb_agg(line - 'productId' - 'variantId' - 'presentationId')
      FROM jsonb_array_elements(q.snapshot->'lines') line))
  FROM public."CrmQuote" q JOIN public."Organization" o ON o.id = q."organizationId"
  WHERE q."shareHash" = token_hash AND q.state IN ('ISSUED', 'ACCEPTED')
    AND q."validUntil" > now() AND NOT public.operia_tenant_suspended(q."organizationId");
$$;

CREATE FUNCTION public.operia_receive_whatsapp(
  waba text, phone_id text, sender text, message_id text, message_kind text, message_body text, occurred_at timestamptz
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE channel public."MessageChannel"%ROWTYPE;
DECLARE contact_id uuid;
DECLARE conversation_id uuid;
BEGIN
  SELECT * INTO channel FROM public."MessageChannel" c WHERE c."wabaId" = waba AND c."phoneNumberId" = phone_id AND c.state = 'ACTIVE';
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock_shared(hashtextextended('saas-state:' || channel."organizationId", 0));
  IF public.operia_tenant_suspended(channel."organizationId") THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('inventory:' || channel."organizationId", 0));
  IF NOT EXISTS (SELECT 1 FROM public."MessageChannel" c WHERE c."organizationId" = channel."organizationId" AND c.id = channel.id AND c.state = 'ACTIVE') THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public."ConversationMessage" m WHERE m."organizationId" = channel."organizationId" AND m."externalId" = message_id) THEN RETURN true; END IF;
  INSERT INTO public."Customer" ("organizationId", id, name, phone, "createdBy")
    VALUES (channel."organizationId", gen_random_uuid(), sender, sender, channel."createdBy")
    ON CONFLICT ("organizationId", phone) DO NOTHING;
  SELECT c.id INTO STRICT contact_id FROM public."Customer" c
    WHERE c."organizationId" = channel."organizationId" AND c.phone = sender;
  INSERT INTO public."MessageConversation" ("organizationId", id, "channelId", "customerId", phone, "lastInboundAt")
    VALUES (channel."organizationId", gen_random_uuid(), channel.id, contact_id, sender, occurred_at)
    ON CONFLICT ("organizationId", "channelId", phone) DO UPDATE
      SET "lastInboundAt" = GREATEST(public."MessageConversation"."lastInboundAt", EXCLUDED."lastInboundAt"),
        "updatedAt" = now(), state = 'OPEN'
    RETURNING id INTO conversation_id;
  INSERT INTO public."ConversationMessage" ("organizationId", id, "conversationId", "externalId", direction, kind, state, content, "createdAt")
    VALUES (channel."organizationId", gen_random_uuid(), conversation_id, message_id, 'INBOUND', message_kind, 'RECEIVED', message_body, occurred_at);
  RETURN true;
END $$;

CREATE FUNCTION public.operia_whatsapp_status(waba text, phone_id text, message_id text, message_status text, occurred_at timestamptz)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE channel public."MessageChannel"%ROWTYPE;
BEGIN
  SELECT * INTO channel FROM public."MessageChannel" c WHERE c."wabaId" = waba AND c."phoneNumberId" = phone_id;
  IF NOT FOUND OR message_status NOT IN ('SENT', 'DELIVERED', 'READ', 'FAILED') THEN RETURN false; END IF;
  INSERT INTO public."WhatsAppDelivery" ("phoneNumberId", "externalId", status, "occurredAt")
    VALUES (phone_id, message_id, message_status, occurred_at) ON CONFLICT DO NOTHING;
  UPDATE public."ConversationMessage" m SET state = message_status
    FROM public."MessageConversation" c
    WHERE m."organizationId" = channel."organizationId" AND m."conversationId" = c.id
      AND c."organizationId" = m."organizationId" AND c."channelId" = channel.id
      AND m."externalId" = message_id AND m.direction = 'OUTBOUND'
      AND array_position(ARRAY['SENDING','ACCEPTED','SENT','FAILED','DELIVERED','READ'], m.state)
        < array_position(ARRAY['SENDING','ACCEPTED','SENT','FAILED','DELIVERED','READ'], message_status);
  RETURN true;
END $$;

CREATE FUNCTION public.operia_whatsapp_recorded_status(tenant_id uuid, channel_id uuid, message_id text) RETURNS text
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = pg_catalog, public, pg_temp AS $$
  SELECT d.status FROM public."WhatsAppDelivery" d JOIN public."MessageChannel" c ON c."phoneNumberId" = d."phoneNumberId"
  WHERE c."organizationId" = tenant_id AND c.id = channel_id AND d."externalId" = message_id
    AND public.operia_workspace_owner(tenant_id)
  ORDER BY array_position(ARRAY['SENT','FAILED','DELIVERED','READ'], d.status) DESC LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.operia_reconcile_billing_event(text,text,text,text,timestamptz,timestamptz,integer,text,integer),
  public.operia_read_shared_quote(text), public.operia_receive_whatsapp(text,text,text,text,text,text,timestamptz),
  public.operia_whatsapp_status(text,text,text,text,timestamptz), public.operia_whatsapp_recorded_status(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.operia_reconcile_billing_event(text,text,text,text,timestamptz,timestamptz,integer,text,integer),
  public.operia_read_shared_quote(text), public.operia_receive_whatsapp(text,text,text,text,text,text,timestamptz),
  public.operia_whatsapp_status(text,text,text,text,timestamptz), public.operia_whatsapp_recorded_status(uuid,uuid,text) TO operia_app;
