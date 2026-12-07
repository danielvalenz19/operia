-- AlterTable
ALTER TABLE "BillingAttempt" ADD COLUMN     "currentPeriodEnd" TIMESTAMP(3),
ADD COLUMN     "nextPaymentAttemptAt" TIMESTAMP(3),
ADD COLUMN     "scheduledEnd" TIMESTAMP(3),
ADD COLUMN     "subscriptionCheckedAt" TIMESTAMP(3),
ADD COLUMN     "subscriptionId" TEXT,
ADD COLUMN     "subscriptionStatus" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "BillingAttempt_subscriptionId_key" ON "BillingAttempt"("subscriptionId");

GRANT UPDATE ("subscriptionCheckedAt", "subscriptionStatus", "currentPeriodEnd", "nextPaymentAttemptAt", "scheduledEnd") ON "BillingAttempt" TO operia_app;
ALTER TABLE "BillingAttempt" ADD CONSTRAINT billing_subscription_status_valid
  CHECK ("subscriptionStatus" IS NULL OR "subscriptionStatus" IN ('active','paused','past_due','cancelled'));

CREATE FUNCTION operia_link_test_subscription(message_id text, checkout_id text, intent_id text, subscription_id text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  UPDATE public."BillingAttempt" AS a
  SET "subscriptionId" = subscription_id
  WHERE a."checkoutId" = checkout_id AND a."state" = 'VERIFIED' AND a."subscriptionId" IS NULL
    AND EXISTS (
      SELECT 1 FROM public."BillingEvent" AS e
      WHERE e."organizationId" = a."organizationId" AND e.id = message_id AND e."providerIntent" = intent_id
    )
    AND NOT EXISTS (SELECT 1 FROM public."BillingAttempt" AS linked WHERE linked."subscriptionId" = subscription_id);
$$;
REVOKE ALL ON FUNCTION operia_link_test_subscription(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_link_test_subscription(text, text, text, text) TO operia_app;
