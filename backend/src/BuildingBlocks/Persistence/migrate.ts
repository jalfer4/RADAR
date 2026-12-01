export const CORE_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(80) NOT NULL,
  name VARCHAR(160) NOT NULL,
  commercial_name VARCHAR(160) NOT NULL,
  logo_light_url TEXT,
  logo_dark_url TEXT,
  primary_color VARCHAR(20) NOT NULL DEFAULT '#06b6d4',
  accent_color VARCHAR(20) NOT NULL DEFAULT '#6366f1',
  custom_domain VARCHAR(255),
  timezone VARCHAR(80) NOT NULL DEFAULT 'America/Argentina/Buenos_Aires',
  language VARCHAR(10) NOT NULL DEFAULT 'es',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_tenants_slug ON tenants (slug);

CREATE TABLE IF NOT EXISTS tenant_licenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  module_code VARCHAR(64) NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  max_assets INTEGER,
  expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_tenant_licenses_tenant_module ON tenant_licenses (tenant_id, module_code);
CREATE INDEX IF NOT EXISTS ix_tenant_licenses_tenant ON tenant_licenses (tenant_id);

CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(255),
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_roles_tenant_name ON roles (tenant_id, name);
CREATE INDEX IF NOT EXISTS ix_roles_tenant ON roles (tenant_id);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id),
  username VARCHAR(80) NOT NULL,
  email VARCHAR(160) NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  password_hash TEXT NOT NULL,
  is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  totp_secret_encrypted TEXT,
  totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_users_tenant_username ON users (tenant_id, username);
CREATE UNIQUE INDEX IF NOT EXISTS ux_users_tenant_email ON users (tenant_id, email);
CREATE INDEX IF NOT EXISTS ix_users_tenant ON users (tenant_id);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  family_id UUID NOT NULL,
  token_hash VARCHAR(128) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  replaced_by_token_id UUID,
  ip_address VARCHAR(80),
  user_agent VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_refresh_tokens_hash ON refresh_tokens (token_hash);
CREATE INDEX IF NOT EXISTS ix_refresh_tokens_family ON refresh_tokens (family_id);
CREATE INDEX IF NOT EXISTS ix_refresh_tokens_tenant_user ON refresh_tokens (tenant_id, user_id);

CREATE TABLE IF NOT EXISTS sites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(160) NOT NULL,
  locality VARCHAR(120),
  address VARCHAR(255),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  site_type VARCHAR(40) NOT NULL DEFAULT 'node',
  status VARCHAR(30) NOT NULL DEFAULT 'online',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_sites_tenant_code ON sites (tenant_id, code);
CREATE INDEX IF NOT EXISTS ix_sites_tenant ON sites (tenant_id);

CREATE TABLE IF NOT EXISTS assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  asset_type VARCHAR(40) NOT NULL,
  name VARCHAR(160) NOT NULL,
  host_or_ip VARCHAR(160),
  vendor VARCHAR(80),
  model VARCHAR(120),
  serial_number VARCHAR(120),
  operational_status VARCHAR(30) NOT NULL DEFAULT 'online',
  last_seen_utc TIMESTAMPTZ DEFAULT NOW(),
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_assets_tenant ON assets (tenant_id);
CREATE INDEX IF NOT EXISTS ix_assets_tenant_site ON assets (tenant_id, site_id);
CREATE INDEX IF NOT EXISTS ix_assets_tenant_type ON assets (tenant_id, asset_type);

CREATE TABLE IF NOT EXISTS asset_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  source_asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  target_asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  link_type VARCHAR(32) NOT NULL,
  source_port VARCHAR(80),
  target_port VARCHAR(80),
  notes TEXT,
  is_auto_discovered BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_asset_links_tenant ON asset_links (tenant_id);
CREATE INDEX IF NOT EXISTS ix_asset_links_source ON asset_links (tenant_id, source_asset_id);
CREATE INDEX IF NOT EXISTS ix_asset_links_target ON asset_links (tenant_id, target_asset_id);

CREATE TABLE IF NOT EXISTS alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  site_id UUID REFERENCES sites(id) ON DELETE SET NULL,
  asset_id UUID REFERENCES assets(id) ON DELETE SET NULL,
  root_cause_alert_id UUID,
  severity VARCHAR(24) NOT NULL DEFAULT 'critical',
  status VARCHAR(24) NOT NULL DEFAULT 'open',
  title VARCHAR(220) NOT NULL,
  message TEXT NOT NULL,
  affected_count INTEGER NOT NULL DEFAULT 0,
  acknowledged_by VARCHAR(120),
  acknowledged_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_alerts_tenant_status ON alerts (tenant_id, status);
CREATE INDEX IF NOT EXISTS ix_alerts_tenant_asset ON alerts (tenant_id, asset_id);
CREATE INDEX IF NOT EXISTS ix_alerts_root_cause ON alerts (tenant_id, root_cause_alert_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  user_id UUID,
  username VARCHAR(120) NOT NULL,
  ip_origin VARCHAR(80),
  user_agent VARCHAR(255),
  timestamp_utc TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  module VARCHAR(64) NOT NULL,
  action VARCHAR(100) NOT NULL,
  entity_id VARCHAR(120),
  previous_state JSONB,
  new_state JSONB,
  result VARCHAR(24) NOT NULL DEFAULT 'success'
);
CREATE INDEX IF NOT EXISTS ix_audit_logs_tenant_time ON audit_logs (tenant_id, timestamp_utc DESC);
CREATE INDEX IF NOT EXISTS ix_audit_logs_tenant_module ON audit_logs (tenant_id, module);

CREATE TABLE IF NOT EXISTS api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  key_prefix VARCHAR(24) NOT NULL,
  key_hash VARCHAR(128) NOT NULL,
  scopes JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_api_keys_hash ON api_keys (key_hash);
CREATE INDEX IF NOT EXISTS ix_api_keys_tenant ON api_keys (tenant_id);
`;
