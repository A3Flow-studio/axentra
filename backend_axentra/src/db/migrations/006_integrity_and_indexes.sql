-- Sync lock: at most one running sync per tenant. Rows left 'running' by a crashed process
-- are closed first so the unique index can be created.
UPDATE sync_runs
SET status = 'failed',
    finished_at = COALESCE(finished_at, now()),
    error_message = COALESCE(error_message, 'Interrupted (closed by migration)')
WHERE status = 'running';

CREATE UNIQUE INDEX IF NOT EXISTS sync_runs_one_running_per_tenant
  ON sync_runs (tenant_id)
  WHERE status = 'running';

-- Indexes on foreign keys that cascade deletes or are filtered on every portal request.
CREATE INDEX IF NOT EXISTS sync_runs_tenant_started_idx ON sync_runs (tenant_id, started_at DESC);
CREATE INDEX IF NOT EXISTS client_orgs_tenant_idx ON client_orgs (tenant_id);
CREATE INDEX IF NOT EXISTS client_users_tenant_idx ON client_users (tenant_id);
CREATE INDEX IF NOT EXISTS client_user_orgs_org_idx ON client_user_orgs (client_org_id);
CREATE INDEX IF NOT EXISTS articles_tenant_idx ON articles (tenant_id);
CREATE INDEX IF NOT EXISTS magic_links_user_idx ON magic_links (client_user_id);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (client_user_id);
CREATE INDEX IF NOT EXISTS conversations_tenant_user_idx ON conversations (tenant_id, client_user_id);
CREATE INDEX IF NOT EXISTS messages_conversation_idx ON messages (conversation_id);
CREATE INDEX IF NOT EXISTS article_feedback_article_idx ON article_feedback (article_id);
CREATE INDEX IF NOT EXISTS article_feedback_user_idx ON article_feedback (client_user_id);
CREATE INDEX IF NOT EXISTS requests_tenant_user_idx ON requests (tenant_id, client_user_id);
CREATE INDEX IF NOT EXISTS access_log_tenant_idx ON access_log (tenant_id);
