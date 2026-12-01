CREATE INDEX "outbox_events_comparison_revision_idx" ON "outbox_events" USING btree ("comparison_id","id");
--> statement-breakpoint
CREATE FUNCTION notify_voting_outbox() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('voting_outbox', '');
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER notify_voting_outbox_insert AFTER INSERT ON outbox_events
FOR EACH ROW EXECUTE FUNCTION notify_voting_outbox();
