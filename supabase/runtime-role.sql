-- Run with the migration/admin connection, never with the web application's role.
-- Explicit allowlist: new tables do not become accessible automatically.
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='nutriapp_runtime') THEN
    CREATE ROLE nutriapp_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_auth_members
    WHERE member=(SELECT oid FROM pg_roles WHERE rolname='nutriapp_runtime')
  ) THEN
    RAISE EXCEPTION 'Runtime role must not inherit or assume other roles';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_roles WHERE rolname='nutriapp_runtime'
      AND (rolsuper OR rolcreatedb OR rolcreaterole OR rolinherit OR rolbypassrls)
  ) THEN
    RAISE EXCEPTION 'Refusing an existing privileged runtime role';
  END IF;
END $$;
REVOKE ALL ON SCHEMA nutriapp FROM nutriapp_runtime;
GRANT USAGE ON SCHEMA nutriapp TO nutriapp_runtime;
REVOKE ALL ON ALL TABLES IN SCHEMA nutriapp FROM nutriapp_runtime;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA nutriapp FROM nutriapp_runtime;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA nutriapp FROM nutriapp_runtime;
DO $$
DECLARE
  table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'owner','sessions','resets','products','quotes','orders','notifications',
    'shipment_notifications','merchandising','merchandising_archived',
    'merchandising_history','payment_accounts','payment_oauth_states',
    'booking_settings','booking_services','booking_packages','appointments',
    'booking_blocks','booking_notifications','international_payment_settings',
    'paypal_accounts','consultation_payments','rate_limits','admin_inbox','shipping_account'
  ] LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON nutriapp.%I TO nutriapp_runtime',table_name);
    EXECUTE format('DROP POLICY IF EXISTS nutriapp_server ON nutriapp.%I',table_name);
    EXECUTE format(
      'CREATE POLICY nutriapp_server ON nutriapp.%I FOR ALL TO nutriapp_runtime USING (true) WITH CHECK (true)',
      table_name
    );
  END LOOP;
END $$;
GRANT SELECT ON nutriapp.store_migrations TO nutriapp_runtime;
DROP POLICY IF EXISTS nutriapp_server ON nutriapp.store_migrations;
CREATE POLICY nutriapp_server ON nutriapp.store_migrations
  FOR SELECT TO nutriapp_runtime USING (true);
COMMIT;
