CREATE TABLE IF NOT EXISTS client_orgs (
  id SERIAL PRIMARY KEY,
  tenant_id INT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  jsm_org_id TEXT,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS client_users (
  id SERIAL PRIMARY KEY,
  tenant_id INT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  name TEXT,
  jsm_account_id TEXT,
  preferred_language TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, email)
);

CREATE TABLE IF NOT EXISTS client_user_orgs (
  client_user_id INT NOT NULL REFERENCES client_users(id) ON DELETE CASCADE,
  client_org_id INT NOT NULL REFERENCES client_orgs(id) ON DELETE CASCADE,
  PRIMARY KEY (client_user_id, client_org_id)
);

CREATE TABLE IF NOT EXISTS articles (
  id SERIAL PRIMARY KEY,
  tenant_id INT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  confluence_page_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body_text TEXT NOT NULL,
  raw_labels TEXT[] NOT NULL DEFAULT '{}',
  language TEXT,
  source_version INT,
  source_updated_at TIMESTAMPTZ,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_demo BOOLEAN NOT NULL DEFAULT false,
  search TSVECTOR GENERATED ALWAYS AS (
    to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(body_text, ''))
  ) STORED,
  UNIQUE (tenant_id, confluence_page_id)
);

CREATE INDEX IF NOT EXISTS articles_search_idx ON articles USING GIN (search);

CREATE TABLE IF NOT EXISTS article_audiences (
  id SERIAL PRIMARY KEY,
  article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  audience_type TEXT NOT NULL CHECK (audience_type IN ('all', 'org', 'internal')),
  client_org_id INT REFERENCES client_orgs(id) ON DELETE CASCADE,
  CHECK ((audience_type = 'org') = (client_org_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS article_audiences_article_idx ON article_audiences (article_id);
CREATE INDEX IF NOT EXISTS article_audiences_org_idx ON article_audiences (client_org_id);
