CREATE POLICY checkout_request_write ON "InventoryOperation" FOR INSERT TO operia_app
  WITH CHECK (
    public.operia_workspace_cashier("organizationId")
    AND current_setting('operia.checkout', true) = 'yes'
    AND "type" IN ('cash-open', 'cash-movement', 'cash-close')
  );
