-- Memberships added by an admin ('manual') must survive the JSM sync, which only prunes 'sync' rows.
ALTER TABLE client_user_orgs
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'sync' CHECK (source IN ('sync', 'manual'));

-- The sync always records the JSM account id, so a real user without one was inserted by hand.
UPDATE client_user_orgs cuo
SET source = 'manual'
FROM client_users cu
WHERE cu.id = cuo.client_user_id
  AND cu.is_demo = false
  AND cu.jsm_account_id IS NULL;

-- Hand-typed emails may carry capitals. The sync upserts lowercase on (tenant_id, email), so such a row
-- would hit the case-insensitive unique index and fail the whole organization sync.
UPDATE client_users cu
SET email = lower(cu.email)
WHERE cu.email <> lower(cu.email)
  AND NOT EXISTS (
    SELECT 1 FROM client_users other
    WHERE other.tenant_id = cu.tenant_id AND other.id <> cu.id AND lower(other.email) = lower(cu.email)
  );
