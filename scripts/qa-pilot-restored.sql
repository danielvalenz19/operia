DO $$
DECLARE tenant uuid;
BEGIN
  SELECT id INTO STRICT tenant FROM public."Organization" WHERE slug = 'comercio-piloto-ficticio';
  IF (SELECT count(*) FROM public."RetailSale" WHERE "organizationId" = tenant) IS DISTINCT FROM 2
    OR (SELECT sum("totalCents") FROM public."RetailSale" WHERE "organizationId" = tenant) IS DISTINCT FROM 3750
    OR (SELECT count(*) FROM public."CreditPayment" WHERE "organizationId" = tenant) IS DISTINCT FROM 1
    OR (SELECT count(*) FROM public."WorkspaceEvent" e JOIN public."CreditPayment" p
        ON p."organizationId" = e."organizationId" AND p.id = e."referenceId" AND p."recordedBy" = e."actorId"
        WHERE e."organizationId" = tenant AND e.kind = 'CREDIT_PAYMENT_RECORDED') IS DISTINCT FROM 1
    OR (SELECT sum("amountCents" - "settledCents") FROM public."CreditObligation" WHERE "organizationId" = tenant) IS DISTINCT FROM 1700
    OR (SELECT l.quantity FROM public."Lot" l JOIN public."Product" p
        ON p."organizationId" = l."organizationId" AND p.id = l."productId"
        WHERE p."organizationId" = tenant AND p.sku = 'PILOTO-00') IS DISTINCT FROM 21
    OR (SELECT count(*) FROM public."CashShift" WHERE "organizationId" = tenant AND "closedAt" IS NOT NULL AND "countedCents" = 7050) IS DISTINCT FROM 1
    OR (SELECT count(*) FROM public."ReceiptEmail" WHERE "organizationId" = tenant AND state = 'SENT') IS DISTINCT FROM 1
  THEN RAISE EXCEPTION 'La recuperación no conservó las cifras del piloto ficticio';
  END IF;
END $$;
