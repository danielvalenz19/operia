CREATE OR REPLACE FUNCTION public.operia_receive_whatsapp(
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
  IF message_kind = 'TEXT' AND upper(btrim(message_body)) IN ('STOP', 'BAJA', 'SALIR', 'CANCELAR') THEN
    UPDATE public."MessageConversation" SET consent = 'REVOKED', "consentAt" = occurred_at, "consentBy" = NULL,
      "consentEvidence" = 'Solicitud recibida por WhatsApp'
    WHERE "organizationId" = channel."organizationId" AND id = conversation_id
      AND ("consentAt" IS NULL OR "consentAt" <= occurred_at);
  END IF;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.operia_whatsapp_status(waba text, phone_id text, message_id text, message_status text, occurred_at timestamptz)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE channel public."MessageChannel"%ROWTYPE;
BEGIN
  SELECT * INTO channel FROM public."MessageChannel" c WHERE c."wabaId" = waba AND c."phoneNumberId" = phone_id;
  IF NOT FOUND OR message_status NOT IN ('SENT', 'DELIVERED', 'READ', 'FAILED') THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('inventory:' || channel."organizationId", 0));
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

