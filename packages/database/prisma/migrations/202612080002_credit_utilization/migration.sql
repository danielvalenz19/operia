CREATE FUNCTION public.operia_credit_used(workspace_id uuid, customer_id uuid)
RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
SET row_security = off
AS $$
  SELECT COALESCE(SUM(o."amountCents"::bigint - o."settledCents"::bigint), 0)
  FROM public."CreditObligation" o
  WHERE o."organizationId" = workspace_id
    AND o."customerId" = customer_id
    AND o.status <> 'PAID'::public."CreditStatus"
    AND workspace_id = NULLIF(current_setting('operia.organization_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM public."Membership" m
      WHERE m."organizationId" = workspace_id
        AND m."userId" = current_setting('operia.user_id', true)
    );
$$;

REVOKE ALL ON FUNCTION public.operia_credit_used(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.operia_credit_used(uuid, uuid) TO operia_app;
