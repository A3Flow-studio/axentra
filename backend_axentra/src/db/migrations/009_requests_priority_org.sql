-- Persist user-selected organization name and priority on portal escalation requests (Task FE-05).
ALTER TABLE requests
  ADD COLUMN IF NOT EXISTS org_name TEXT,
  ADD COLUMN IF NOT EXISTS priority TEXT;
