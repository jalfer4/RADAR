// Cliente HTTP Zero Trust: el Access Token vive exclusivamente en memoria (NUNCA en localStorage)
let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export interface ApiError extends Error {
  status: number;
  details?: unknown;
}

async function trySilentRefresh(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = fetch('/api/v1/auth/refresh', {
      method: 'POST',
      credentials: 'include',
    })
      .then(async (res) => {
        if (!res.ok) {
          inMemoryAccessToken = null;
          return null;
        }
        const data = (await res.json()) as { accessToken?: string };
        inMemoryAccessToken = data.accessToken ?? null;
        return inMemoryAccessToken;
      })
      .catch(() => {
        inMemoryAccessToken = null;
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  retryOnUnauthorized = true,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryAccessToken) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (response.status === 401 && retryOnUnauthorized && !url.includes('/auth/')) {
    const renewed = await trySilentRefresh();
    if (renewed) {
      return apiRequest<T>(url, options, false);
    }
  }

  const contentType = response.headers.get('content-type') || '';
  const body = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const err = new Error(
      typeof body === 'object' && body && 'error' in body
        ? String((body as { error: unknown }).error)
        : `Error HTTP ${response.status}`,
    ) as ApiError;
    err.status = response.status;
    err.details = typeof body === 'object' && body && 'details' in body ? body.details : undefined;
    throw err;
  }

  return body as T;
}

export interface UserSession {
  id: string;
  username: string;
  email: string;
  fullName: string;
  roleName: string;
  isSuperAdmin: boolean;
  permissions: string[];
}

export interface TenantBranding {
  id?: string;
  slug?: string;
  name?: string;
  commercialName: string;
  primaryColor: string;
  accentColor: string;
  logoLightUrl?: string | null;
  logoDarkUrl?: string | null;
  customDomain?: string | null;
  timezone?: string;
  language: 'es' | 'en' | 'pt';
  enabledModules?: string[];
  initialized?: boolean;
}

export interface AuthResponse {
  accessToken: string;
  user: UserSession;
  tenant: TenantBranding & { id: string; enabledModules: string[] };
}

export interface SiteDto {
  id: string;
  code: string;
  name: string;
  locality: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  siteType: string;
  status: string;
  notes: string | null;
  assetCount?: number;
  onlineCount?: number;
  offlineCount?: number;
  assets?: AssetDto[];
}

export interface AssetDto {
  id: string;
  siteId: string;
  siteName?: string;
  siteCode?: string;
  assetType: string;
  name: string;
  hostOrIp: string | null;
  vendor: string | null;
  model: string | null;
  serialNumber: string | null;
  operationalStatus: 'online' | 'degraded' | 'offline' | 'maintenance' | 'unknown';
  lastSeenUtc: string | null;
  tags: string[];
}

export interface AssetLinkDto {
  id: string;
  sourceAssetId: string;
  targetAssetId: string;
  linkType: 'ConnectedTo' | 'PoweredBy' | 'UplinkVia' | 'HostedOn';
  sourcePort: string | null;
  targetPort: string | null;
  notes: string | null;
  isAutoDiscovered: boolean;
}

export interface AlertDto {
  id: string;
  siteId: string | null;
  siteName?: string | null;
  assetId: string | null;
  assetName?: string | null;
  assetType?: string | null;
  rootCauseAlertId: string | null;
  severity: 'critical' | 'warning' | 'info';
  status: 'open' | 'acknowledged' | 'resolved';
  title: string;
  message: string;
  affectedCount: number;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
  correlatedChildren?: Array<{
    id: string;
    title: string;
    assetId: string | null;
    assetName: string | null;
    severity: string;
    status: string;
  }>;
}

export interface DashboardSummary {
  kpis: {
    totalSites: number;
    totalAssets: number;
    totalLinks: number;
    availabilityPct: number;
    openRootAlerts: number;
    criticalAlerts: number;
    statusCounts: Record<string, number>;
  };
  assetsByType: Array<{ assetType: string; total: number; online: number; offline: number }>;
  siteSummaries: Array<{
    id: string;
    code: string;
    name: string;
    locality: string | null;
    siteType: string;
    totalAssets: number;
    offlineAssets: number;
    degradedAssets: number;
    health: 'healthy' | 'degraded' | 'critical';
  }>;
  rootAlerts: AlertDto[];
}

export interface LicenseModuleDto {
  code: string;
  name: string;
  plan: string;
  description: string;
  stage: number;
  alwaysEnabled?: boolean;
  isEnabled: boolean;
  maxAssets: number | null;
}

export interface AuditLogDto {
  id: string;
  username: string;
  ipOrigin: string | null;
  timestampUtc: string;
  module: string;
  action: string;
  entityId: string | null;
  previousState: unknown;
  newState: unknown;
  result: string;
}

export const api = {
  getSetupStatus: () => apiRequest<{ initialized: boolean; requiresSetup: boolean }>('/api/v1/setup/status'),
  initializeSetup: (payload: Record<string, unknown>) =>
    apiRequest('/api/v1/setup/initialize', { method: 'POST', body: JSON.stringify(payload) }),
  getPublicBranding: () => apiRequest<TenantBranding>('/api/v1/public/branding'),
  login: (username: string, password: string, tenantSlug?: string) =>
    apiRequest<AuthResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password, tenantSlug }),
    }),
  refresh: () => apiRequest<AuthResponse>('/api/v1/auth/refresh', { method: 'POST' }, false),
  logout: () => apiRequest<{ ok: boolean }>('/api/v1/auth/logout', { method: 'POST' }),
  getDashboard: () => apiRequest<DashboardSummary>('/api/v1/dashboard/summary'),
  getSites: () => apiRequest<SiteDto[]>('/api/v1/sites'),
  getSite: (id: string) => apiRequest<SiteDto>(`/api/v1/sites/${id}`),
  createSite: (payload: Record<string, unknown>) =>
    apiRequest<SiteDto>('/api/v1/sites', { method: 'POST', body: JSON.stringify(payload) }),
  deleteSite: (id: string) => apiRequest('/api/v1/sites/' + id, { method: 'DELETE' }),
  getAssets: () => apiRequest<AssetDto[]>('/api/v1/assets'),
  createAsset: (payload: Record<string, unknown>) =>
    apiRequest<AssetDto>('/api/v1/assets', { method: 'POST', body: JSON.stringify(payload) }),
  updateAssetStatus: (id: string, operationalStatus: string) =>
    apiRequest<{ asset: AssetDto; rca: unknown }>(`/api/v1/assets/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ operationalStatus }),
    }),
  deleteAsset: (id: string) => apiRequest('/api/v1/assets/' + id, { method: 'DELETE' }),
  getTopologyGraph: () =>
    apiRequest<{ sites: SiteDto[]; nodes: AssetDto[]; edges: AssetLinkDto[] }>('/api/v1/topology/graph'),
  createAssetLink: (payload: Record<string, unknown>) =>
    apiRequest<AssetLinkDto>('/api/v1/asset-links', { method: 'POST', body: JSON.stringify(payload) }),
  deleteAssetLink: (id: string) => apiRequest('/api/v1/asset-links/' + id, { method: 'DELETE' }),
  getAlerts: (status = 'all') => apiRequest<AlertDto[]>(`/api/v1/alerts?status=${status}`),
  acknowledgeAlert: (id: string) =>
    apiRequest<AlertDto>(`/api/v1/alerts/${id}/acknowledge`, { method: 'POST' }),
  resolveAlert: (id: string) =>
    apiRequest<AlertDto>(`/api/v1/alerts/${id}/resolve`, { method: 'POST' }),
  search: (q: string) =>
    apiRequest<{ sites: SiteDto[]; assets: AssetDto[]; alerts: AlertDto[] }>(
      `/api/v1/search?q=${encodeURIComponent(q)}`,
    ),
  updateBranding: (payload: Record<string, unknown>) =>
    apiRequest<TenantBranding>('/api/v1/tenant/branding', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getLicenses: () => apiRequest<LicenseModuleDto[]>('/api/v1/admin/licenses'),
  updateLicenses: (modules: Array<{ moduleCode: string; isEnabled: boolean }>) =>
    apiRequest<{ enabledModules: string[] }>('/api/v1/admin/licenses', {
      method: 'PUT',
      body: JSON.stringify({ modules }),
    }),
  getUsers: () =>
    apiRequest<
      Array<{
        id: string;
        username: string;
        email: string;
        fullName: string;
        roleId: string;
        roleName: string;
        isSuperAdmin: boolean;
        isActive: boolean;
        lastLoginAt: string | null;
      }>
    >('/api/v1/admin/users'),
  createUser: (payload: Record<string, unknown>) =>
    apiRequest('/api/v1/admin/users', { method: 'POST', body: JSON.stringify(payload) }),
  getRoles: () =>
    apiRequest<{
      roles: Array<{
        id: string;
        name: string;
        description: string | null;
        isSystem: boolean;
        permissions: string[];
      }>;
      availablePermissions: string[];
    }>('/api/v1/admin/roles'),
  getApiKeys: () =>
    apiRequest<
      Array<{
        id: string;
        name: string;
        keyPrefix: string;
        scopes: string[];
        isActive: boolean;
        createdAt: string;
      }>
    >('/api/v1/admin/api-keys'),
  createApiKey: (name: string, scopes: string[]) =>
    apiRequest<{ id: string; name: string; keyPrefix: string; plainKeyOnce: string }>(
      '/api/v1/admin/api-keys',
      { method: 'POST', body: JSON.stringify({ name, scopes }) },
    ),
  getAuditLogs: (module = 'all') =>
    apiRequest<AuditLogDto[]>(`/api/v1/admin/audit-logs?module=${module}&limit=120`),
  getHelpManuals: () =>
    apiRequest<
      Array<{ id: string; title: string; moduleCode: string; available: boolean; order: number }>
    >('/api/v1/help/manuals'),
  getHelpManualContent: (id: string) =>
    apiRequest<{ id: string; title: string; moduleCode: string; content: string }>(
      `/api/v1/help/manuals/${id}`,
    ),
};
