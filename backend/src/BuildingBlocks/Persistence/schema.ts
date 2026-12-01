import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  doublePrecision,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const tenants = pgTable(
  'tenants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 80 }).notNull(),
    name: varchar('name', { length: 160 }).notNull(),
    commercialName: varchar('commercial_name', { length: 160 }).notNull(),
    logoLightUrl: text('logo_light_url'),
    logoDarkUrl: text('logo_dark_url'),
    primaryColor: varchar('primary_color', { length: 20 }).notNull().default('#06b6d4'),
    accentColor: varchar('accent_color', { length: 20 }).notNull().default('#6366f1'),
    customDomain: varchar('custom_domain', { length: 255 }),
    timezone: varchar('timezone', { length: 80 }).notNull().default('America/Argentina/Buenos_Aires'),
    language: varchar('language', { length: 10 }).notNull().default('es'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('ux_tenants_slug').on(table.slug)],
);

export const tenantLicenses = pgTable(
  'tenant_licenses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    moduleCode: varchar('module_code', { length: 64 }).notNull(),
    isEnabled: boolean('is_enabled').notNull().default(false),
    maxAssets: integer('max_assets'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('ux_tenant_licenses_tenant_module').on(table.tenantId, table.moduleCode),
    index('ix_tenant_licenses_tenant').on(table.tenantId),
  ],
);

export const roles = pgTable(
  'roles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 80 }).notNull(),
    description: varchar('description', { length: 255 }),
    isSystem: boolean('is_system').notNull().default(false),
    permissions: jsonb('permissions').$type<string[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('ux_roles_tenant_name').on(table.tenantId, table.name),
    index('ix_roles_tenant').on(table.tenantId),
  ],
);

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id),
    username: varchar('username', { length: 80 }).notNull(),
    email: varchar('email', { length: 160 }).notNull(),
    fullName: varchar('full_name', { length: 160 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    isSuperAdmin: boolean('is_super_admin').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    totpSecretEncrypted: text('totp_secret_encrypted'),
    totpEnabled: boolean('totp_enabled').notNull().default(false),
    failedLoginAttempts: integer('failed_login_attempts').notNull().default(0),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('ux_users_tenant_username').on(table.tenantId, table.username),
    uniqueIndex('ux_users_tenant_email').on(table.tenantId, table.email),
    index('ix_users_tenant').on(table.tenantId),
  ],
);

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id').notNull(),
    tokenHash: varchar('token_hash', { length: 128 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    replacedByTokenId: uuid('replaced_by_token_id'),
    ipAddress: varchar('ip_address', { length: 80 }),
    userAgent: varchar('user_agent', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('ux_refresh_tokens_hash').on(table.tokenHash),
    index('ix_refresh_tokens_family').on(table.familyId),
    index('ix_refresh_tokens_tenant_user').on(table.tenantId, table.userId),
  ],
);

export const sites = pgTable(
  'sites',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    code: varchar('code', { length: 40 }).notNull(),
    name: varchar('name', { length: 160 }).notNull(),
    locality: varchar('locality', { length: 120 }),
    address: varchar('address', { length: 255 }),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    siteType: varchar('site_type', { length: 40 }).notNull().default('node'),
    status: varchar('status', { length: 30 }).notNull().default('online'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('ux_sites_tenant_code').on(table.tenantId, table.code),
    index('ix_sites_tenant').on(table.tenantId),
  ],
);

export const assets = pgTable(
  'assets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    siteId: uuid('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    assetType: varchar('asset_type', { length: 40 }).notNull(),
    name: varchar('name', { length: 160 }).notNull(),
    hostOrIp: varchar('host_or_ip', { length: 160 }),
    vendor: varchar('vendor', { length: 80 }),
    model: varchar('model', { length: 120 }),
    serialNumber: varchar('serial_number', { length: 120 }),
    operationalStatus: varchar('operational_status', { length: 30 }).notNull().default('online'),
    lastSeenUtc: timestamp('last_seen_utc', { withTimezone: true }).defaultNow(),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('ix_assets_tenant').on(table.tenantId),
    index('ix_assets_tenant_site').on(table.tenantId, table.siteId),
    index('ix_assets_tenant_type').on(table.tenantId, table.assetType),
  ],
);

export const assetLinks = pgTable(
  'asset_links',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    sourceAssetId: uuid('source_asset_id')
      .notNull()
      .references(() => assets.id, { onDelete: 'cascade' }),
    targetAssetId: uuid('target_asset_id')
      .notNull()
      .references(() => assets.id, { onDelete: 'cascade' }),
    linkType: varchar('link_type', { length: 32 }).notNull(),
    sourcePort: varchar('source_port', { length: 80 }),
    targetPort: varchar('target_port', { length: 80 }),
    notes: text('notes'),
    isAutoDiscovered: boolean('is_auto_discovered').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('ix_asset_links_tenant').on(table.tenantId),
    index('ix_asset_links_source').on(table.tenantId, table.sourceAssetId),
    index('ix_asset_links_target').on(table.tenantId, table.targetAssetId),
  ],
);

export const alerts = pgTable(
  'alerts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    siteId: uuid('site_id').references(() => sites.id, { onDelete: 'set null' }),
    assetId: uuid('asset_id').references(() => assets.id, { onDelete: 'set null' }),
    rootCauseAlertId: uuid('root_cause_alert_id'),
    severity: varchar('severity', { length: 24 }).notNull().default('critical'),
    status: varchar('status', { length: 24 }).notNull().default('open'),
    title: varchar('title', { length: 220 }).notNull(),
    message: text('message').notNull(),
    affectedCount: integer('affected_count').notNull().default(0),
    acknowledgedBy: varchar('acknowledged_by', { length: 120 }),
    acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('ix_alerts_tenant_status').on(table.tenantId, table.status),
    index('ix_alerts_tenant_asset').on(table.tenantId, table.assetId),
    index('ix_alerts_root_cause').on(table.tenantId, table.rootCauseAlertId),
  ],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    userId: uuid('user_id'),
    username: varchar('username', { length: 120 }).notNull(),
    ipOrigin: varchar('ip_origin', { length: 80 }),
    userAgent: varchar('user_agent', { length: 255 }),
    timestampUtc: timestamp('timestamp_utc', { withTimezone: true }).notNull().defaultNow(),
    module: varchar('module', { length: 64 }).notNull(),
    action: varchar('action', { length: 100 }).notNull(),
    entityId: varchar('entity_id', { length: 120 }),
    previousState: jsonb('previous_state'),
    newState: jsonb('new_state'),
    result: varchar('result', { length: 24 }).notNull().default('success'),
  },
  (table) => [
    index('ix_audit_logs_tenant_time').on(table.tenantId, table.timestampUtc),
    index('ix_audit_logs_tenant_module').on(table.tenantId, table.module),
  ],
);

export const apiKeys = pgTable(
  'api_keys',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    keyPrefix: varchar('key_prefix', { length: 24 }).notNull(),
    keyHash: varchar('key_hash', { length: 128 }).notNull(),
    scopes: jsonb('scopes').$type<string[]>().notNull().default([]),
    isActive: boolean('is_active').notNull().default(true),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('ux_api_keys_hash').on(table.keyHash),
    index('ix_api_keys_tenant').on(table.tenantId),
  ],
);
