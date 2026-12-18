-- AlterTable
ALTER TABLE "CrmQuote" ADD COLUMN     "opportunityId" UUID;

-- AddForeignKey
ALTER TABLE "CrmQuote" ADD CONSTRAINT "CrmQuote_organizationId_opportunityId_fkey" FOREIGN KEY ("organizationId", "opportunityId") REFERENCES "Opportunity"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION public.operia_read_shared_quote(token_hash text, enforce_plan boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE matched public."CrmQuote"%ROWTYPE;
DECLARE document jsonb;
BEGIN
  SELECT * INTO matched FROM public."CrmQuote" q WHERE q."shareHash" = token_hash AND q.state IN ('ISSUED', 'ACCEPTED')
    AND q."validUntil" > timezone('UTC', now());
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF NOT public.operia_commercial_web_access(matched."organizationId", ARRAY['CRM','POS','QUOTATIONS'], enforce_plan) THEN RETURN NULL; END IF;
  INSERT INTO public."CrmQuoteAccess" ("organizationId", "quoteId", "day")
    VALUES (matched."organizationId", matched.id, (now() AT TIME ZONE 'America/Guatemala')::date)
    ON CONFLICT ("organizationId", "quoteId", "day") DO UPDATE
      SET count = LEAST(2147483647::bigint, public."CrmQuoteAccess".count::bigint + 1), "lastOpenedAt" = now();
  SELECT jsonb_build_object('issuer', o.name, 'state', matched.state, 'validUntil', matched."validUntil" AT TIME ZONE 'UTC',
    'createdAt', matched."createdAt" AT TIME ZONE 'UTC', 'id', matched.id, 'totalCents', matched."totalCents", 'discountCents', matched."discountCents",
    'lines', (SELECT jsonb_agg(jsonb_build_object('description', line->'description', 'sku', line->'sku',
      'quantity', line->'quantity', 'expectedCents', line->'expectedCents'))
      FROM jsonb_array_elements(matched.snapshot->'lines') line))
    INTO document FROM public."Organization" o WHERE o.id = matched."organizationId";
  RETURN document;
END $$;

CREATE OR REPLACE FUNCTION public.operia_immutable_quote_snapshot() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF (NEW."organizationId", NEW.id, NEW."branchId", NEW."customerId", NEW."opportunityId", NEW.snapshot, NEW."totalCents", NEW."discountCents",
      NEW."validUntil", NEW."createdBy", NEW."createdAt") IS DISTINCT FROM
     (OLD."organizationId", OLD.id, OLD."branchId", OLD."customerId", OLD."opportunityId", OLD.snapshot, OLD."totalCents", OLD."discountCents",
      OLD."validUntil", OLD."createdBy", OLD."createdAt") THEN
    RAISE EXCEPTION 'Quote snapshot is immutable';
  END IF;
  RETURN NEW;
END $$;
