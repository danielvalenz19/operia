-- The bounded owner projections avoid repeated row-by-row joins through nested RLS.
-- Each fact query requires an active workspace and validates its entire branch vector.
CREATE FUNCTION operia_analytics_scope(tenant uuid, branch_keys text, first_day date, last_day date)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT tenant = nullif(current_setting('operia.organization_id', true),'')::uuid
    AND first_day <= last_day AND last_day - first_day < 366
    AND length(branch_keys) <= 370000
    AND EXISTS (
      SELECT 1 FROM public."Membership" m WHERE m."organizationId"=tenant
        AND m."userId"=current_setting('operia.user_id', true)
        AND m.role='OWNER' AND NOT m."branchRestricted"
    )
    AND NOT EXISTS (
      SELECT 1 FROM unnest(string_to_array(branch_keys, ',')::uuid[]) input(id)
      WHERE NOT EXISTS (SELECT 1 FROM public."Branch" b WHERE b."organizationId"=tenant AND b.id=input.id)
    );
$$;

CREATE FUNCTION operia_analytics_sales(tenant uuid, branch_keys text, first_day date, last_day date,
  retail_enabled boolean, fuel_enabled boolean, include_groups boolean)
RETURNS TABLE(dimension text, label text, metrics jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
    WITH p AS (
      SELECT tenant AS org, string_to_array(branch_keys, ',')::uuid[] AS branches,
        first_day AS first, last_day AS last, first_day::timestamp + interval '6 hours' AS starts,
        last_day::timestamp + interval '1 day 6 hours' AS ends
        WHERE public.operia_analytics_scope(tenant,branch_keys,first_day,last_day)
    ), retail AS (
      SELECT s.* FROM "RetailSale" s JOIN p ON s."organizationId" = p.org
        AND s."branchId" = ANY(p.branches) AND s."businessDate" BETWEEN p.first AND p.last
      WHERE retail_enabled
    ), costs AS (
      SELECT s.id, SUM(a.units::bigint * a."unitCostCents") AS cost,
        COUNT(*) FILTER (WHERE a."unitCostCents" IS NULL) AS missing
      FROM retail s JOIN "SaleLine" l ON l."organizationId" = s."organizationId" AND l."saleId" = s.id
      LEFT JOIN "SaleAllocation" a ON a."organizationId" = l."organizationId" AND a."lineId" = l.id
      GROUP BY s.id
    ), events AS (
      SELECT s."businessDate" AS day, s."branchId" AS branch, 'POS'::text AS channel, NULL::text AS fuel,
        s."totalCents"::bigint + s."discountCents" AS gross, s."totalCents"::bigint AS net,
        s."discountCents" AS discount, 0 AS refund, s."creditCents" AS credit, 0 AS gallons, 1 AS transactions,
        COALESCE(c.cost,0) AS cost, COALESCE(c.missing,1) AS missing
      FROM retail s LEFT JOIN costs c ON c.id = s.id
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
    ), buckets AS (
      SELECT e.*, g.dimension, g.label
      FROM events e JOIN p ON true JOIN "Branch" b ON b."organizationId" = p.org AND b.id = e.branch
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

CREATE FUNCTION operia_analytics_rankings(tenant uuid, branch_keys text, first_day date, last_day date)
RETURNS TABLE(dimension text, label text, "amountCents" double precision)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
    WITH sales AS MATERIALIZED (
      SELECT s."organizationId", s.id, s."customerId", s."actorId"
      FROM "RetailSale" s WHERE public.operia_analytics_scope(tenant,branch_keys,first_day,last_day)
        AND s."organizationId" = tenant
        AND s."branchId" = ANY(string_to_array(branch_keys, ',')::uuid[])
        AND s."businessDate" BETWEEN first_day AND last_day
    ), lines AS MATERIALIZED (
      SELECT l."productId", l."variantId", l.sku, l."productName", s."customerId", s."actorId",
        l.quantity::bigint * l."unitPriceCents" AS gross
      FROM sales s JOIN "SaleLine" l ON l."organizationId" = s."organizationId" AND l."saleId" = s.id
    ), catalog AS MATERIALIZED (
      SELECT id,category FROM "Product" WHERE "organizationId" = tenant
    ), clients AS MATERIALIZED (
      SELECT id,name FROM "Customer" WHERE "organizationId" = tenant AND id IN (SELECT "customerId" FROM sales)
    ), employees AS MATERIALIZED (
      SELECT id,name FROM "user" WHERE id IN (SELECT "actorId" FROM sales)
    ), labeled AS MATERIALIZED (
      SELECT l.gross, l.sku || ' · ' || l."productName" AS product,
        COALESCE(p.category,'Sin categoría') AS category,
        CASE WHEN c.id IS NOT NULL THEN c.name || ' · ' || LEFT(c.id::text,8) END AS customer,
        COALESCE(u.name,'Cuenta histórica') || ' · ' || LEFT(l."actorId",8) AS employee,
        CASE WHEN l."variantId" IS NOT NULL THEN l.sku || ' · ' || l."productName" END AS variant
      FROM lines l LEFT JOIN catalog p ON p.id = l."productId"
      LEFT JOIN clients c ON c.id = l."customerId"
      LEFT JOIN employees u ON u.id = l."actorId"
    ), totals AS (
      SELECT g.dimension,g.label,SUM(l.gross)::float8 AS "amountCents"
      FROM labeled l CROSS JOIN LATERAL (VALUES ('product',l.product),('category',l.category),('customer',l.customer),
        ('employee',l.employee),('variant',l.variant)) g(dimension,label)
      WHERE g.label IS NOT NULL GROUP BY g.dimension,g.label
    ), ranked AS (
      SELECT *, ROW_NUMBER() OVER (PARTITION BY dimension ORDER BY "amountCents" DESC,label) AS rank FROM totals
    )
    SELECT dimension, label, "amountCents" FROM ranked WHERE rank <= 10 ORDER BY dimension, rank;
$$;

REVOKE ALL ON FUNCTION operia_analytics_scope(uuid,text,date,date),operia_analytics_sales(uuid,text,date,date,boolean,boolean,boolean),
  operia_analytics_rankings(uuid,text,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_analytics_sales(uuid,text,date,date,boolean,boolean,boolean),
  operia_analytics_rankings(uuid,text,date,date) TO operia_app;
