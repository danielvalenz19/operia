ALTER TABLE "RetailSale" ADD COLUMN "analyticsKnownCostCents" BIGINT;
ALTER TABLE "RetailSale" ADD COLUMN "analyticsUncostedUnits" BIGINT;
WITH costs AS (
  SELECT l."organizationId",l."saleId",COALESCE(sum(a.units::bigint * a."unitCostCents"),0) AS known,
    sum(CASE WHEN a."unitCostCents" IS NULL THEN COALESCE(a.units,l.quantity*l.factor) ELSE 0 END) AS missing
  FROM "SaleLine" l LEFT JOIN "SaleAllocation" a ON a."organizationId"=l."organizationId" AND a."lineId"=l.id
  GROUP BY l."organizationId",l."saleId"
)
UPDATE "RetailSale" s SET "analyticsKnownCostCents"=costs.known,"analyticsUncostedUnits"=costs.missing
FROM costs WHERE s."organizationId"=costs."organizationId" AND s.id=costs."saleId";

CREATE FUNCTION operia_project_sale_cost()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  UPDATE public."RetailSale" s
  SET "analyticsKnownCostCents"=COALESCE(s."analyticsKnownCostCents",0) + COALESCE(NEW.units::bigint * NEW."unitCostCents",0),
    "analyticsUncostedUnits"=COALESCE(s."analyticsUncostedUnits",0) + CASE WHEN NEW."unitCostCents" IS NULL THEN NEW.units ELSE 0 END
  FROM public."SaleLine" l WHERE l."organizationId"=NEW."organizationId" AND l.id=NEW."lineId"
    AND s."organizationId"=l."organizationId" AND s.id=l."saleId";
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION operia_project_sale_cost() FROM PUBLIC;
CREATE TRIGGER analytics_project_sale_cost AFTER INSERT ON "SaleAllocation" FOR EACH ROW EXECUTE PROCEDURE operia_project_sale_cost();

CREATE OR REPLACE FUNCTION operia_analytics_sales(tenant uuid, branch_keys text, first_day date, last_day date,
  retail_enabled boolean, fuel_enabled boolean, include_groups boolean)
RETURNS TABLE(dimension text, label text, metrics jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp SET enable_nestloop TO off SET jit TO off AS $$
    WITH p AS (
      SELECT tenant AS org, string_to_array(branch_keys, ',')::uuid[] AS branches,
        first_day AS first, last_day AS last, first_day::timestamp + interval '6 hours' AS starts,
        last_day::timestamp + interval '1 day 6 hours' AS ends
        WHERE public.operia_analytics_scope(tenant,branch_keys,first_day,last_day)
    ), retail AS (
      SELECT s.* FROM "RetailSale" s JOIN p ON s."organizationId" = p.org
        AND s."branchId" = ANY(p.branches) AND s."businessDate" BETWEEN p.first AND p.last
      WHERE retail_enabled
    ), events AS (
      SELECT s."businessDate" AS day, s."branchId" AS branch, 'POS'::text AS channel, NULL::text AS fuel,
        s."totalCents"::bigint + s."discountCents" AS gross, s."totalCents"::bigint AS net,
        s."discountCents" AS discount, 0 AS refund, s."creditCents" AS credit, 0 AS gallons, 1 AS transactions,
        COALESCE(s."analyticsKnownCostCents",0) AS cost, COALESCE(s."analyticsUncostedUnits",1) AS missing
      FROM retail s
      UNION ALL
      SELECT ((r."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Guatemala')::date,
        s."branchId", 'POS', NULL, 0, -r."totalCents"::bigint, 0, r."totalCents", 0, 0, 0,
        -COALESCE(r."knownCostCents",0), COALESCE(r."uncostedUnits",1)
      FROM "RetailReturn" r JOIN p ON r."organizationId" = p.org AND r."createdAt" >= p.starts AND r."createdAt" < p.ends
      JOIN "RetailSale" s ON s."organizationId" = r."organizationId" AND s.id = r."saleId" AND s."branchId" = ANY(p.branches)
      WHERE retail_enabled
      UNION ALL
      SELECT d."businessDate", d."branchId", 'Combustible', f.fuel::text,
        d."totalCents"::bigint + d."discountCents", d."totalCents", d."discountCents", 0,
        CASE WHEN d.type = 'CREDIT' THEN d."totalCents" ELSE 0 END, d."milliGallons", 1, 0, 0
      FROM "FuelDispatch" d JOIN p ON d."organizationId" = p.org AND d."branchId" = ANY(p.branches)
        AND d."businessDate" BETWEEN p.first AND p.last
      JOIN "FuelPrice" f ON f."organizationId" = d."organizationId" AND f.id = d."priceId"
      WHERE fuel_enabled
    ), daily AS MATERIALIZED (
      SELECT day,branch,channel,fuel,SUM(gross) AS gross,SUM(net) AS net,SUM(discount) AS discount,SUM(refund) AS refund,
        SUM(credit) AS credit,SUM(gallons) AS gallons,SUM(transactions) AS transactions,SUM(cost) AS cost,SUM(missing) AS missing
      FROM events GROUP BY day,branch,channel,fuel
    ), buckets AS (
      SELECT e.*, g.dimension, g.label
      FROM daily e JOIN p ON true JOIN "Branch" b ON b."organizationId" = p.org AND b.id = e.branch
      CROSS JOIN LATERAL (VALUES ('total','Total'), ('day',e.day::text), ('branch',b.name), ('channel',e.channel), ('fuel',e.fuel)) g(dimension,label)
      WHERE g.label IS NOT NULL AND (include_groups OR g.dimension = 'total')
    )
    SELECT dimension, label, jsonb_build_object(
      'netCents', SUM(net), 'grossCents', SUM(gross), 'returnsCents', SUM(refund),
      'creditCents', SUM(credit), 'fuelMilliGallons', SUM(gallons), 'transactions', SUM(transactions),
      'retailNetCents', COALESCE(SUM(net) FILTER (WHERE channel='POS'),0), 'retailKnownCostCents', SUM(cost),
      'retailMissingCost', SUM(missing), 'discountsCents', SUM(discount)
    ) AS metrics
    FROM buckets GROUP BY dimension,label ORDER BY dimension,label;
$$;

