-- CreateTable
CREATE TABLE "FuelClosing" (
    "organizationId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "fuel" "FuelType" NOT NULL,
    "businessDate" DATE NOT NULL,
    "revision" INTEGER NOT NULL,
    "received" INTEGER NOT NULL,
    "dispatched" INTEGER NOT NULL,
    "tanks" JSONB NOT NULL,
    "meters" JSONB NOT NULL,
    "reason" TEXT,
    "recordedBy" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FuelClosing_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateTable
CREATE TABLE "ReceiptEmail" (
    "organizationId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "recipient" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'QUEUED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReceiptEmail_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FuelClosing_organizationId_branchId_fuel_businessDate_revis_key" ON "FuelClosing"("organizationId", "branchId", "fuel", "businessDate", "revision");

-- CreateIndex
CREATE INDEX "ReceiptEmail_state_nextAttemptAt_idx" ON "ReceiptEmail"("state", "nextAttemptAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReceiptEmail_organizationId_saleId_recipient_key" ON "ReceiptEmail"("organizationId", "saleId", "recipient");

-- AddForeignKey
ALTER TABLE "FuelClosing" ADD CONSTRAINT "FuelClosing_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceiptEmail" ADD CONSTRAINT "ReceiptEmail_organizationId_saleId_fkey" FOREIGN KEY ("organizationId", "saleId") REFERENCES "RetailSale"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "FuelClosing" ADD CONSTRAINT fuel_closing_valid CHECK (
  "revision" > 0 AND "received" >= 0 AND "dispatched" >= 0
  AND jsonb_typeof("tanks") = 'array' AND jsonb_typeof("meters") = 'array'
);
ALTER TABLE "FuelClosing" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FuelClosing" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON "FuelClosing" TO operia_app;
CREATE POLICY fuel_closing_read ON "FuelClosing" FOR SELECT TO operia_app
  USING (public.operia_fuel_owner("organizationId"));
CREATE POLICY fuel_closing_insert ON "FuelClosing" FOR INSERT TO operia_app WITH CHECK (
  public.operia_fuel_owner("organizationId") AND "recordedBy" = current_setting('operia.user_id', true)
);

ALTER TABLE "ReceiptEmail" ADD CONSTRAINT receipt_email_valid CHECK (
  "state" IN ('QUEUED','SENDING','SENT','REVIEW') AND "attempts" BETWEEN 0 AND 4
);
ALTER TABLE "ReceiptEmail" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ReceiptEmail" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON "ReceiptEmail" TO operia_app;
CREATE POLICY receipt_email_read ON "ReceiptEmail" FOR SELECT TO operia_app
  USING (public.operia_workspace_cashier("organizationId"));
CREATE POLICY receipt_email_insert ON "ReceiptEmail" FOR INSERT TO operia_app WITH CHECK (
  public.operia_workspace_cashier("organizationId") AND "actorId" = current_setting('operia.user_id', true)
  AND current_setting('operia.checkout', true) = 'yes' AND "state" = 'QUEUED' AND "attempts" = 0
);

CREATE FUNCTION operia_claim_receipt_email() RETURNS TABLE(
  "organizationId" uuid, id uuid, recipient text, subject text, body text, attempts integer
) LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  UPDATE public."ReceiptEmail" AS m
    SET state = 'REVIEW'
    WHERE m.state = 'SENDING' AND m."claimedAt" < clock_timestamp() - interval '2 minutes';
  RETURN QUERY
    WITH claimed AS (
      SELECT m."organizationId", m.id FROM public."ReceiptEmail" AS m
      WHERE m.state = 'QUEUED' AND m."nextAttemptAt" <= clock_timestamp()
      ORDER BY m."nextAttemptAt", m.id LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    UPDATE public."ReceiptEmail" AS m
    SET state = 'SENDING', "claimedAt" = clock_timestamp(), attempts = m.attempts + 1
    FROM claimed
    WHERE m."organizationId" = claimed."organizationId" AND m.id = claimed.id
    RETURNING m."organizationId", m.id, m.recipient, m.subject, m.body, m.attempts;
END;
$$;

CREATE FUNCTION operia_finish_receipt_email(tenant uuid, message_id uuid, attempt integer, result text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  UPDATE public."ReceiptEmail" AS m
  SET state = CASE WHEN result = 'RETRY' AND attempt < 4 THEN 'QUEUED'
                   WHEN result = 'SENT' THEN 'SENT' ELSE 'REVIEW' END,
      "nextAttemptAt" = clock_timestamp() + make_interval(secs => 30 * attempt),
      "sentAt" = CASE WHEN result = 'SENT' THEN clock_timestamp() ELSE NULL END
  WHERE m."organizationId" = tenant AND m.id = message_id AND m.attempts = attempt AND m.state = 'SENDING';
$$;
REVOKE ALL ON FUNCTION operia_claim_receipt_email(), operia_finish_receipt_email(uuid, uuid, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_claim_receipt_email(), operia_finish_receipt_email(uuid, uuid, integer, text) TO operia_app;
