CREATE TABLE IF NOT EXISTS tenants (
  id SERIAL PRIMARY KEY,
  cloud_id TEXT UNIQUE NOT NULL,
  site_url TEXT,
  slug TEXT UNIQUE,
  portal_title TEXT,
  default_language TEXT NOT NULL DEFAULT 'en',
  assistant_enabled BOOLEAN NOT NULL DEFAULT true,
  daily_ai_limit INT NOT NULL DEFAULT 200,
  kb_space_id TEXT,
  jsm_project_key TEXT,
  jsm_service_desk_id TEXT,
  jsm_request_type_id TEXT,
  demo_mode BOOLEAN NOT NULL DEFAULT false,
  setup_completed BOOLEAN NOT NULL DEFAULT false,
  last_sync_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tenant_tokens (
  tenant_id INT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  api_base_url TEXT NOT NULL,
  token_encrypted TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
