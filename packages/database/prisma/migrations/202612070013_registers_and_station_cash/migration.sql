-- CreateEnum
CREATE TYPE "RegisterKind" AS ENUM ('RETAIL', 'FUEL');

-- AlterTable
ALTER TABLE "CashShift" ADD COLUMN     "registerId" UUID;

-- AlterTable
ALTER TABLE "FuelDispatch" ADD COLUMN     "cashShiftId" UUID,
ADD COLUMN     "paymentMethod" "SaleMethod";

-- AlterTable
ALTER TABLE "FuelPayment" ADD COLUMN     "cashShiftId" UUID,
ADD COLUMN     "paymentMethod" "SaleMethod";

-- CreateTable
CREATE TABLE "CashRegister" (
    "organizationId" UUID NOT NULL,
    "branchId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "RegisterKind" NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "CashRegister_pkey" PRIMARY KEY ("organizationId","branchId","id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CashRegister_organizationId_branchId_kind_name_key" ON "CashRegister"("organizationId", "branchId", "kind", "name");

-- AddForeignKey
ALTER TABLE "CashRegister" ADD CONSTRAINT "CashRegister_organizationId_branchId_fkey" FOREIGN KEY ("organizationId", "branchId") REFERENCES "Branch"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "CashRegister" ("organizationId", "branchId", id, name, kind, "isDefault")
  SELECT "organizationId", id, id, 'Caja principal', 'RETAIL', true FROM "Branch";
INSERT INTO "CashRegister" ("organizationId", "branchId", id, name, kind, "isDefault")
  SELECT b."organizationId", b.id, gen_random_uuid(), 'Caja de estación', 'FUEL', true
  FROM "Branch" b JOIN "FuelSettings" f USING ("organizationId");
UPDATE "CashShift" SET "registerId" = "branchId";
ALTER TABLE "CashShift" ALTER COLUMN "registerId" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "CashShift" ADD CONSTRAINT "CashShift_organizationId_branchId_registerId_fkey" FOREIGN KEY ("organizationId", "branchId", "registerId") REFERENCES "CashRegister"("organizationId", "branchId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FuelDispatch" ADD CONSTRAINT "FuelDispatch_organizationId_cashShiftId_fkey" FOREIGN KEY ("organizationId", "cashShiftId") REFERENCES "CashShift"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FuelPayment" ADD CONSTRAINT "FuelPayment_organizationId_cashShiftId_fkey" FOREIGN KEY ("organizationId", "cashShiftId") REFERENCES "CashShift"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

DROP INDEX one_open_shift_per_branch;
CREATE UNIQUE INDEX one_open_shift_per_register ON "CashShift" ("organizationId", "branchId", "registerId") WHERE "closedAt" IS NULL;
CREATE UNIQUE INDEX cash_register_default ON "CashRegister" ("organizationId", "branchId", kind) WHERE "isDefault";
ALTER TABLE "CashRegister" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CashRegister" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON "CashRegister" TO operia_app;
CREATE POLICY cash_register_read ON "CashRegister" FOR SELECT TO operia_app
  USING (public.operia_workspace_owner("organizationId") OR (kind = 'RETAIL' AND public.operia_workspace_cashier("organizationId")));
CREATE POLICY cash_register_insert ON "CashRegister" FOR INSERT TO operia_app
  WITH CHECK (public.operia_workspace_owner("organizationId") AND NOT "isDefault");

CREATE FUNCTION operia_default_registers() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF TG_TABLE_NAME = 'Branch' THEN
    INSERT INTO public."CashRegister" ("organizationId", "branchId", id, name, kind, "isDefault")
      VALUES (NEW."organizationId", NEW.id, NEW.id, 'Caja principal', 'RETAIL', true);
  END IF;
  IF TG_TABLE_NAME = 'FuelSettings' OR EXISTS (SELECT 1 FROM public."FuelSettings" WHERE "organizationId" = NEW."organizationId") THEN
    INSERT INTO public."CashRegister" ("organizationId", "branchId", id, name, kind, "isDefault")
      SELECT b."organizationId", b.id, gen_random_uuid(), 'Caja de estación', 'FUEL', true
      FROM public."Branch" b WHERE b."organizationId" = NEW."organizationId"
      ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION operia_default_registers() FROM PUBLIC;
CREATE TRIGGER branch_default_register AFTER INSERT ON "Branch" FOR EACH ROW EXECUTE FUNCTION operia_default_registers();
CREATE TRIGGER fuel_default_register AFTER INSERT ON "FuelSettings" FOR EACH ROW EXECUTE FUNCTION operia_default_registers();

ALTER TABLE "FuelDispatch" ADD CONSTRAINT fuel_dispatch_cash_method CHECK (
  ("type" <> 'CREDIT' OR ("paymentMethod" IS NULL AND "cashShiftId" IS NULL))
  AND ("cashShiftId" IS NULL OR "paymentMethod" IS NOT DISTINCT FROM 'CASH')
);
ALTER TABLE "FuelPayment" ADD CONSTRAINT fuel_payment_cash_method CHECK (
  "cashShiftId" IS NULL OR "paymentMethod" IS NOT DISTINCT FROM 'CASH'
);
