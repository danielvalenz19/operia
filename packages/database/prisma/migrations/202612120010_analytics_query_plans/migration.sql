-- The projections join period-sized sets. Prefer set joins when tenant statistics
-- underestimate a newly imported batch or a branch with large seasonal volumes.
ALTER FUNCTION operia_analytics_sales(uuid,text,date,date,boolean,boolean,boolean) SET enable_nestloop TO off;
ALTER FUNCTION operia_analytics_rankings(uuid,text,date,date) SET enable_nestloop TO off;
ALTER FUNCTION operia_analytics_sales(uuid,text,date,date,boolean,boolean,boolean) SET jit TO off;
ALTER FUNCTION operia_analytics_rankings(uuid,text,date,date) SET jit TO off;
