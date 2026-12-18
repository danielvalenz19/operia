ALTER TABLE "WorkspaceEvent" ALTER COLUMN "actorId" DROP DEFAULT;

CREATE FUNCTION operia_stamp_event_actor()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  NEW."actorId" := NULLIF(current_setting('operia.user_id', true), '');
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION operia_stamp_event_actor() FROM PUBLIC;
CREATE TRIGGER workspace_event_actor
BEFORE INSERT ON "WorkspaceEvent"
FOR EACH ROW EXECUTE FUNCTION operia_stamp_event_actor();
