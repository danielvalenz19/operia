CREATE POLICY credit_collection_event_create ON public."WorkspaceEvent" FOR INSERT TO operia_app
  WITH CHECK (
    "kind" = 'CREDIT_PAYMENT_RECORDED'
    AND public.operia_workspace_cashier("organizationId")
    AND current_setting('operia.checkout', true) = 'yes'
    AND EXISTS (
      SELECT 1 FROM public."CreditPayment" payment
      WHERE payment."organizationId" = "WorkspaceEvent"."organizationId"
        AND payment.id = "WorkspaceEvent"."referenceId"
        AND payment."recordedBy" = current_setting('operia.user_id', true)
        AND public.operia_branch_allowed(payment."organizationId", payment."branchId")
    )
  );
