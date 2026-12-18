\set ON_ERROR_STOP on
BEGIN;
INSERT INTO "user" (id,name,email,"emailVerified","twoFactorEnabled","updatedAt")
VALUES ('saas_test_admin','Operador ficticio','console-admin-fixture@example.test',true,true,CURRENT_TIMESTAMP),
       ('saas_test_owner','Titular ficticio','console-owner-fixture@example.test',true,false,CURRENT_TIMESTAMP);
INSERT INTO "PlatformOperator" ("userId",role) VALUES ('saas_test_admin','ADMIN');
INSERT INTO "Organization" (id,slug,name,"founderId")
VALUES ('c2c7bf82-644d-4905-99d5-f5acd79309d3','saas-consola-fixture','Empresa ficticia de consola','saas_test_owner');
INSERT INTO "Membership" ("organizationId","userId",role)
VALUES ('c2c7bf82-644d-4905-99d5-f5acd79309d3','saas_test_owner','OWNER');
INSERT INTO "SaasRequest" ("organizationId",id,kind,reason,"createdBy")
VALUES ('c2c7bf82-644d-4905-99d5-f5acd79309d3','02738803-a578-4129-84b2-978eb924d9f5','FEL','Motivo ficticio de integración','saas_test_owner');
INSERT INTO "LiveSubscription" ("organizationId","attemptId",plan,"planVersion","amountCents",state)
VALUES ('c2c7bf82-644d-4905-99d5-f5acd79309d3','10bbfd33-5078-4277-9458-47908135037d','COMMERCIAL',1,30000,'OPEN');

SET LOCAL ROLE operia_app;
DO $$
DECLARE company uuid := 'c2c7bf82-644d-4905-99d5-f5acd79309d3';
DECLARE snapshot jsonb;
DECLARE version_number integer;
BEGIN
  PERFORM set_config('operia.user_id','saas_test_owner',true);
  PERFORM set_config('operia.organization_id',company::text,true);
  IF operia_console_role() IS NOT NULL OR operia_console_read('',1,'all') IS NOT NULL THEN RAISE EXCEPTION 'owner can read platform'; END IF;
  IF operia_console_tenant(company,true,'Solicitud ficticia',gen_random_uuid()) THEN RAISE EXCEPTION 'owner can suspend'; END IF;
  PERFORM set_config('operia.user_id','saas_test_admin',true);
  IF operia_console_role() IS DISTINCT FROM 'ADMIN' THEN RAISE EXCEPTION 'verified operator blocked'; END IF;
  snapshot := operia_console_read('saas-consola-fixture',1,'all');
  IF (snapshot->>'total')::integer <> 1 OR snapshot->'organizations'->0->>'slug' IS DISTINCT FROM 'saas-consola-fixture'
    OR snapshot->'organizations'->0 ?| ARRAY['sales','credit','stock','email'] THEN RAISE EXCEPTION 'invalid scope or directory'; END IF;
  IF operia_console_activity()->>'database' IS DISTINCT FROM 'available' THEN RAISE EXCEPTION 'activity unavailable'; END IF;
  IF NOT operia_console_tenant(company,true,'Suspensión de prueba',gen_random_uuid()) THEN RAISE EXCEPTION 'suspension failed'; END IF;
  IF NOT operia_console_review(company,'02738803-a578-4129-84b2-978eb924d9f5','IN_REVIEW','OPEN','Revisión de prueba',gen_random_uuid())
    THEN RAISE EXCEPTION 'request review failed'; END IF;
  SELECT MAX(version) INTO version_number FROM "SaasPlanVersion" WHERE plan='COMMERCIAL';
  IF NOT operia_console_publish_plan('COMMERCIAL',version_number,30100,1,'Versión ficticia',gen_random_uuid())
    THEN RAISE EXCEPTION 'plan publish failed'; END IF;
  IF operia_console_publish_plan('COMMERCIAL',version_number,30100,1,'Versión ya aplicada',gen_random_uuid())
    THEN RAISE EXCEPTION 'accepted stale plan version'; END IF;
  IF NOT operia_console_flag('ANALYTICS','ORGANIZATION',company::text,false,'Pausa de prueba',gen_random_uuid())
    THEN RAISE EXCEPTION 'feature pause failed'; END IF;
  IF NOT operia_console_ai_limit(company,75,'Cuota ficticia',gen_random_uuid()) THEN RAISE EXCEPTION 'quota failed'; END IF;
  PERFORM set_config('operia.user_id','saas_test_owner',true);
  IF NOT EXISTS (SELECT 1 FROM operia_blocked_features(company,'PHARMACY','COMMERCIAL') WHERE capability='ANALYTICS')
    THEN RAISE EXCEPTION 'feature restriction missing'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "AnalyticsAiConfig" WHERE "organizationId"=company AND NOT enabled AND "monthlyRequests"=75)
    THEN RAISE EXCEPTION 'quota granted capability'; END IF;
  IF NOT operia_tenant_suspended(company) THEN RAISE EXCEPTION 'tenant state invisible'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "SaasRequest" WHERE "organizationId"=company AND state='IN_REVIEW') THEN RAISE EXCEPTION 'missing request state'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "LiveSubscription" WHERE "organizationId"=company AND "amountCents"=30000)
    THEN RAISE EXCEPTION 'price of existing contract changed'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "SaasSubscriptionHistory" WHERE "organizationId"=company AND state='OPEN')
    THEN RAISE EXCEPTION 'subscription history missing'; END IF;
END $$;

RESET ROLE;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "PlatformSupportAudit" WHERE "actorId"='saas_test_admin' AND action='TENANT_SUSPENDED')
    THEN RAISE EXCEPTION 'missing administrative audit'; END IF;
END $$;
ROLLBACK;
