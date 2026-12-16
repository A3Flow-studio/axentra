-- Emails are compared case-insensitively everywhere (login, sync). Enforce it in the database,
-- but only when no case-variant duplicates exist yet, so the migration can never fail a deploy.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM client_users GROUP BY tenant_id, lower(email) HAVING count(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS client_users_tenant_email_ci_idx
      ON client_users (tenant_id, lower(email));
  ELSE
    RAISE NOTICE 'Skipped client_users_tenant_email_ci_idx: case-variant duplicate emails exist';
  END IF;
END $$;
