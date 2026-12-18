-- CreateTable
CREATE TABLE "MeasureUnit" (
    "organizationId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dimension" TEXT NOT NULL,
    "decimals" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MeasureUnit_pkey" PRIMARY KEY ("organizationId","code")
);

-- CreateTable
CREATE TABLE "ProductUnitConversion" (
    "organizationId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "unitCode" TEXT NOT NULL,
    "baseUnits" DECIMAL(18,6) NOT NULL,

    CONSTRAINT "ProductUnitConversion_pkey" PRIMARY KEY ("organizationId","productId","unitCode")
);

-- CreateTable
CREATE TABLE "ProductVariant" (
    "organizationId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "attributes" JSONB,

    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("organizationId","productId","id")
);

-- CreateTable
CREATE TABLE "SerializedItem" (
    "organizationId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "variantId" UUID,
    "serial" TEXT,
    "imei" TEXT,

    CONSTRAINT "SerializedItem_pkey" PRIMARY KEY ("organizationId","id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_organizationId_productId_code_key" ON "ProductVariant"("organizationId", "productId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "SerializedItem_organizationId_productId_serial_key" ON "SerializedItem"("organizationId", "productId", "serial");

-- CreateIndex
CREATE UNIQUE INDEX "SerializedItem_organizationId_imei_key" ON "SerializedItem"("organizationId", "imei");

-- AddForeignKey
ALTER TABLE "MeasureUnit" ADD CONSTRAINT "MeasureUnit_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductUnitConversion" ADD CONSTRAINT "ProductUnitConversion_organizationId_productId_fkey" FOREIGN KEY ("organizationId", "productId") REFERENCES "Product"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductUnitConversion" ADD CONSTRAINT "ProductUnitConversion_organizationId_unitCode_fkey" FOREIGN KEY ("organizationId", "unitCode") REFERENCES "MeasureUnit"("organizationId", "code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_organizationId_productId_fkey" FOREIGN KEY ("organizationId", "productId") REFERENCES "Product"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SerializedItem" ADD CONSTRAINT "SerializedItem_organizationId_productId_fkey" FOREIGN KEY ("organizationId", "productId") REFERENCES "Product"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SerializedItem" ADD CONSTRAINT "SerializedItem_organizationId_productId_variantId_fkey" FOREIGN KEY ("organizationId", "productId", "variantId") REFERENCES "ProductVariant"("organizationId", "productId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "MeasureUnit" ADD CONSTRAINT measure_unit_format CHECK (
  code ~ '^[A-Z][A-Z0-9_]{0,23}$' AND dimension IN ('COUNT','VOLUME','MASS','LENGTH','CUSTOM')
  AND decimals BETWEEN 0 AND 6 AND length(btrim(name)) > 0
);
ALTER TABLE "ProductUnitConversion" ADD CONSTRAINT positive_conversion CHECK ("baseUnits" > 0);
ALTER TABLE "ProductVariant" ADD CONSTRAINT variant_format CHECK (length(btrim(code)) > 0 AND length(btrim(name)) > 0);
ALTER TABLE "SerializedItem" ADD CONSTRAINT tracked_identifier_format CHECK (
  (serial IS NOT NULL OR imei IS NOT NULL)
  AND (serial IS NULL OR (serial = btrim(serial) AND length(serial) BETWEEN 1 AND 100))
  AND (imei IS NULL OR imei ~ '^[0-9]{15}$')
);

DO $$
DECLARE relation text;
BEGIN
  FOREACH relation IN ARRAY ARRAY['MeasureUnit','ProductUnitConversion','ProductVariant','SerializedItem']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', relation);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', relation);
    EXECUTE format('GRANT SELECT ON public.%I TO operia_app', relation);
    EXECUTE format('CREATE POLICY catalog_structure_read ON public.%I FOR SELECT TO operia_app USING (public.operia_workspace_member("organizationId",false))', relation);
  END LOOP;
END
$$;

CREATE FUNCTION operia_workspace_industry(workspace_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT p.sector FROM public."WorkspaceProfile" p
  WHERE p."organizationId" = workspace_id AND public.operia_workspace_member(workspace_id, false)
$$;
REVOKE ALL ON FUNCTION operia_workspace_industry(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_workspace_industry(uuid) TO operia_app;

CREATE POLICY allocation_lot_branch ON "SaleAllocation" AS RESTRICTIVE FOR ALL TO operia_app
  USING (EXISTS (SELECT 1 FROM public."Lot" l WHERE l."organizationId" = "SaleAllocation"."organizationId" AND l.id = "SaleAllocation"."lotId"))
  WITH CHECK (EXISTS (SELECT 1 FROM public."Lot" l WHERE l."organizationId" = "SaleAllocation"."organizationId" AND l.id = "SaleAllocation"."lotId"));
