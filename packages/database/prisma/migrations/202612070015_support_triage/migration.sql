ALTER TABLE "SupportRequest" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'OPEN';
ALTER TABLE "SupportRequest" ADD CONSTRAINT support_status_valid CHECK ("status" IN ('OPEN','IN_PROGRESS','RESOLVED'));
ALTER POLICY settings_create ON "SupportRequest" TO operia_app
  WITH CHECK (public.operia_workspace_owner("organizationId") AND "status" = 'OPEN');
DROP FUNCTION operia_support_inbox(text);
CREATE FUNCTION operia_support_inbox(actor_id text)
RETURNS TABLE(id uuid, "organizationId" uuid, organization text, priority text, status text, "createdAt" timestamp)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public."user" u WHERE u.id = actor_id AND u."emailVerified" AND u."twoFactorEnabled") THEN RETURN; END IF;
  INSERT INTO public."PlatformSupportAudit" (id, "actorId", action) VALUES (gen_random_uuid(), actor_id, 'READ_SUPPORT_METADATA');
  RETURN QUERY SELECT r.id, r."organizationId", o.name, r.priority, r.status, r."createdAt"
    FROM public."SupportRequest" r JOIN public."Organization" o ON o.id = r."organizationId"
    ORDER BY (r.status <> 'RESOLVED') DESC, r."createdAt" DESC, r.id LIMIT 100;
END;
$$;
CREATE FUNCTION operia_triage_ticket(actor_id text, tenant uuid, ticket_id uuid, expected_status text, next_status text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public."user" u WHERE u.id = actor_id AND u."emailVerified" AND u."twoFactorEnabled") THEN RETURN false; END IF;
  UPDATE public."SupportRequest" r SET status = next_status
    WHERE r.id = ticket_id AND r."organizationId" = tenant AND r.status = expected_status
      AND ((r.status = 'OPEN' AND next_status = 'IN_PROGRESS')
        OR (r.status = 'IN_PROGRESS' AND next_status IN ('OPEN','RESOLVED')));
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public."PlatformSupportAudit" (id, "actorId", action)
    VALUES (gen_random_uuid(), actor_id, concat('TICKET_', next_status, ':', tenant, ':', ticket_id));
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION operia_support_inbox(text), operia_triage_ticket(text, uuid, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_support_inbox(text), operia_triage_ticket(text, uuid, uuid, text, text) TO operia_app;
