-- CreateTable
CREATE TABLE "CrmQuoteEvent" (
    "organizationId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "quoteId" UUID NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "evidence" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrmQuoteEvent_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "CrmQuoteAccess" (
    "organizationId" UUID NOT NULL,
    "quoteId" UUID NOT NULL,
    "day" DATE NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "lastOpenedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CrmQuoteAccess_pkey" PRIMARY KEY ("organizationId","quoteId","day")
);

-- CreateIndex
CREATE INDEX "CrmQuoteEvent_organizationId_quoteId_createdAt_idx" ON "CrmQuoteEvent"("organizationId", "quoteId", "createdAt");

-- AddForeignKey
ALTER TABLE "CrmQuoteEvent" ADD CONSTRAINT "CrmQuoteEvent_organizationId_quoteId_fkey" FOREIGN KEY ("organizationId", "quoteId") REFERENCES "CrmQuote"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrmQuoteAccess" ADD CONSTRAINT "CrmQuoteAccess_organizationId_quoteId_fkey" FOREIGN KEY ("organizationId", "quoteId") REFERENCES "CrmQuote"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE public."CrmQuoteEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."CrmQuoteEvent" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public."CrmQuoteEvent" TO operia_app;
CREATE POLICY quote_events_owner ON public."CrmQuoteEvent" FOR ALL TO operia_app
  USING (public.operia_workspace_owner("organizationId")) WITH CHECK (public.operia_workspace_owner("organizationId"));

ALTER TABLE public."CrmQuoteAccess" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."CrmQuoteAccess" FORCE ROW LEVEL SECURITY;
GRANT SELECT ON public."CrmQuoteAccess" TO operia_app;
CREATE POLICY quote_access_owner ON public."CrmQuoteAccess" FOR SELECT TO operia_app USING (public.operia_workspace_owner("organizationId"));

CREATE FUNCTION public.operia_commercial_web_access(tenant_id uuid, features text[], enforce_plan boolean)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
  WITH access AS (
    SELECT COALESCE(
      (SELECT s.plan FROM public."LiveSubscription" s WHERE s."organizationId" = tenant_id AND s.state = 'active'
        AND s."activatedAt" IS NOT NULL AND s."currentEndsAt" > now()), 'COMMERCIAL'
    ) AS plan, COALESCE(
      (SELECT CASE WHEN p.sector = 'RETAIL' THEN 'GENERAL_RETAIL' ELSE p.sector END
        FROM public."WorkspaceProfile" p WHERE p."organizationId" = tenant_id), 'PHARMACY'
    ) AS industry
  )
  SELECT (NOT enforce_plan OR access.plan IN ('CONNECT','INTELLIGENCE'))
    AND NOT EXISTS (SELECT 1 FROM public."PlatformTenantState" t WHERE t."organizationId" = tenant_id AND t.suspended)
    AND NOT EXISTS (SELECT 1 FROM public."OrganizationCapability" c WHERE c."organizationId" = tenant_id AND c.capability = ANY(features) AND NOT c.enabled)
    AND NOT EXISTS (SELECT 1 FROM public."PlatformFeatureFlag" f WHERE f.capability = ANY(features) AND NOT f.enabled
      AND (f.scope = 'GLOBAL' OR (f.scope = 'ORGANIZATION' AND f.target = tenant_id::text)
        OR (f.scope = 'INDUSTRY' AND f.target = access.industry) OR (f.scope = 'PLAN' AND f.target = access.plan)))
  FROM access;
$$;
REVOKE ALL ON FUNCTION public.operia_commercial_web_access(uuid,text[],boolean) FROM PUBLIC;

DROP FUNCTION public.operia_read_shared_quote(text);
CREATE FUNCTION public.operia_read_shared_quote(token_hash text, enforce_plan boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE matched public."CrmQuote"%ROWTYPE;
DECLARE document jsonb;
BEGIN
  SELECT * INTO matched FROM public."CrmQuote" q WHERE q."shareHash" = token_hash AND q.state IN ('ISSUED', 'ACCEPTED')
    AND q."validUntil" > now();
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF NOT public.operia_commercial_web_access(matched."organizationId", ARRAY['CRM','POS','QUOTATIONS'], enforce_plan) THEN RETURN NULL; END IF;
  INSERT INTO public."CrmQuoteAccess" ("organizationId", "quoteId", "day")
    VALUES (matched."organizationId", matched.id, (now() AT TIME ZONE 'America/Guatemala')::date)
    ON CONFLICT ("organizationId", "quoteId", "day") DO UPDATE
      SET count = LEAST(2147483647::bigint, public."CrmQuoteAccess".count::bigint + 1), "lastOpenedAt" = now();
  SELECT jsonb_build_object('issuer', o.name, 'state', matched.state, 'validUntil', matched."validUntil",
    'createdAt', matched."createdAt", 'id', matched.id, 'totalCents', matched."totalCents", 'discountCents', matched."discountCents",
    'lines', (SELECT jsonb_agg(jsonb_build_object('description', line->'description', 'sku', line->'sku',
      'quantity', line->'quantity', 'expectedCents', line->'expectedCents'))
      FROM jsonb_array_elements(matched.snapshot->'lines') line))
    INTO document FROM public."Organization" o WHERE o.id = matched."organizationId";
  RETURN document;
END $$;
REVOKE ALL ON FUNCTION public.operia_read_shared_quote(text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.operia_read_shared_quote(text,boolean) TO operia_app;

CREATE FUNCTION public.operia_immutable_fiscal_snapshot() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF (NEW."organizationId", NEW."saleId", NEW."branchId", NEW.snapshot, NEW."totalCents", NEW.recipient, NEW."setupVersion",
      NEW.reference, NEW."createdBy", NEW."createdAt") IS DISTINCT FROM
     (OLD."organizationId", OLD."saleId", OLD."branchId", OLD.snapshot, OLD."totalCents", OLD.recipient, OLD."setupVersion",
      OLD.reference, OLD."createdBy", OLD."createdAt") THEN
    RAISE EXCEPTION 'Fiscal snapshot is immutable';
  END IF;
  IF NOT ((OLD.state = 'READY' AND NEW.state = 'PROCESSING') OR
      (OLD.state = 'PROCESSING' AND NEW.state IN ('TEST_CERTIFIED', 'REJECTED', 'UNKNOWN_RESULT'))) THEN
    RAISE EXCEPTION 'Invalid fiscal transition';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER fiscal_snapshot_immutable BEFORE UPDATE ON public."FiscalDocument"
  FOR EACH ROW EXECUTE FUNCTION public.operia_immutable_fiscal_snapshot();

CREATE FUNCTION public.operia_immutable_quote_snapshot() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF (NEW."organizationId", NEW.id, NEW."branchId", NEW."customerId", NEW.snapshot, NEW."totalCents", NEW."discountCents",
      NEW."validUntil", NEW."createdBy", NEW."createdAt") IS DISTINCT FROM
     (OLD."organizationId", OLD.id, OLD."branchId", OLD."customerId", OLD.snapshot, OLD."totalCents", OLD."discountCents",
      OLD."validUntil", OLD."createdBy", OLD."createdAt") THEN
    RAISE EXCEPTION 'Quote snapshot is immutable';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER quote_snapshot_immutable BEFORE UPDATE ON public."CrmQuote"
  FOR EACH ROW EXECUTE FUNCTION public.operia_immutable_quote_snapshot();

DROP FUNCTION public.operia_receive_whatsapp(text,text,text,text,text,text,timestamptz);
CREATE FUNCTION public.operia_receive_whatsapp(
  waba text, phone_id text, sender text, message_id text, message_kind text, message_body text, occurred_at timestamptz, enforce_plan boolean
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE channel public."MessageChannel"%ROWTYPE;
DECLARE contact_id uuid;
DECLARE conversation_id uuid;
BEGIN
  SELECT * INTO channel FROM public."MessageChannel" c WHERE c."wabaId" = waba AND c."phoneNumberId" = phone_id AND c.state = 'ACTIVE';
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock_shared(hashtextextended('saas-state:' || channel."organizationId", 0));
  IF NOT public.operia_commercial_web_access(channel."organizationId", ARRAY['WHATSAPP','CRM'], enforce_plan) THEN RETURN false; END IF;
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
  IF message_kind = 'TEXT' AND upper(btrim(message_body)) IN ('STOP', 'BAJA', 'SALIR', 'CANCELAR') THEN
    UPDATE public."MessageConversation" SET consent = 'REVOKED', "consentAt" = occurred_at, "consentBy" = NULL,
      "consentEvidence" = 'Solicitud recibida por WhatsApp'
    WHERE "organizationId" = channel."organizationId" AND id = conversation_id
      AND ("consentAt" IS NULL OR "consentAt" <= occurred_at);
  END IF;
  RETURN true;
END $$;


REVOKE ALL ON FUNCTION public.operia_receive_whatsapp(text,text,text,text,text,text,timestamptz,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.operia_receive_whatsapp(text,text,text,text,text,text,timestamptz,boolean) TO operia_app;
