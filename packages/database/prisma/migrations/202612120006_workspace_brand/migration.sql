CREATE FUNCTION operia_workspace_brand(tenant uuid)
RETURNS TABLE("displayName" text, "logoData" text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT COALESCE(p."displayName",o.name),p."logoData"
  FROM public."Organization" o LEFT JOIN public."WorkspaceOnboarding" p ON p."organizationId"=o.id
  WHERE o.id=tenant AND public.operia_workspace_member(tenant,false);
$$;
REVOKE ALL ON FUNCTION operia_workspace_brand(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operia_workspace_brand(uuid) TO operia_app;
