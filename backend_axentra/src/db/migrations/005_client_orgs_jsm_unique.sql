DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'client_orgs_tenant_jsm_org_key'
      AND conrelid = 'client_orgs'::regclass
  ) THEN
    ALTER TABLE client_orgs
      ADD CONSTRAINT client_orgs_tenant_jsm_org_key UNIQUE (tenant_id, jsm_org_id);
  END IF;
END $$;
