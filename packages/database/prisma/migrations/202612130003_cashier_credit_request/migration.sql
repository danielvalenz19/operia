CREATE POLICY credit_collection_request_create ON public."InventoryOperation" FOR INSERT TO operia_app
  WITH CHECK (
    "type" = 'credit-payment'
    AND public.operia_workspace_cashier("organizationId")
    AND current_setting('operia.checkout', true) = 'yes'
    AND EXISTS (
      SELECT 1 FROM public."CreditPayment" payment
      WHERE payment."organizationId" = "InventoryOperation"."organizationId"
        AND payment.id = "InventoryOperation".id
        AND payment."recordedBy" = current_setting('operia.user_id', true)
        AND public.operia_branch_allowed(payment."organizationId", payment."branchId")
    )
  );
