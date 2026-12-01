export const MODULE_CODES = [
  'core',
  'wifi',
  'ftth',
  'switching',
  'radios',
  'portals',
  'ups',
  'cameras',
  'external-plant',
  'reports',
  'legacy-sync',
] as const;

export type ModuleCode = (typeof MODULE_CODES)[number];

export interface ModuleCatalogItem {
  code: ModuleCode;
  name: string;
  plan: string;
  description: string;
  stage: number;
  alwaysEnabled?: boolean;
}

export const MODULE_CATALOG: ModuleCatalogItem[] = [
  {
    code: 'core',
    name: 'RADAR Core',
    plan: 'Siempre activo',
    description: 'Sitios/Nodos, Asset + AssetLinks (Topología/RCA), Auth/RBAC, Dashboard, Buscador Global, Alertas, Auditoría y Centro de Ayuda',
    stage: 1,
    alwaysEnabled: true,
  },
  {
    code: 'wifi',
    name: 'WiFi & Cloud APs',
    plan: 'Plan Wireless',
    description: 'APs tradicionales, Cisco Meraki Cloud API, Aruba, UniFi y mapa GeoWiFi',
    stage: 2,
  },
  {
    code: 'ftth',
    name: 'FTTH / OLT Multimarca',
    plan: 'Plan ISP / Fibra',
    description: 'OLTs Huawei, Nokia, ZTE, Furukawa, Zhone, VSOL, telemetría óptica y Auditoría de Discrepancias',
    stage: 3,
  },
  {
    code: 'switching',
    name: 'Switching & Topología',
    plan: 'Plan Red / Core',
    description: 'Switches SNMP, interfaces, descubrimiento CDP/LLDP/ARP, flapping y RMA Swap',
    stage: 4,
  },
  {
    code: 'radios',
    name: 'Radios & Backhaul',
    plan: 'Plan Backhaul',
    description: 'Radioenlaces PtP/PtMP (Ubiquiti, MikroTik, Mimosa, Cambium, Huawei RTN, Ceragon)',
    stage: 5,
  },
  {
    code: 'portals',
    name: 'Portales Cautivos',
    plan: 'Add-on Acceso',
    description: 'Portales cautivos, RADIUS, DNS, sesiones activas y bloqueos',
    stage: 6,
  },
  {
    code: 'ups',
    name: 'UPS & Energía',
    plan: 'Add-on Energía',
    description: 'UPS SNMP (RFC 1628), bancos de baterías, autonomía y cortes eléctricos',
    stage: 6,
  },
  {
    code: 'cameras',
    name: 'Cámaras IP & IoT',
    plan: 'Add-on Seguridad',
    description: 'Disponibilidad ICMP/HTTP/RTSP/ONVIF separada de Switching',
    stage: 6,
  },
  {
    code: 'external-plant',
    name: 'Planta Externa / GIS',
    plan: 'Add-on GIS',
    description: 'Fibras, Pelos, ODF, Cajas/Botellas, Fusiones y capas KML/GeoJSON',
    stage: 6,
  },
  {
    code: 'reports',
    name: 'Reportes & BI',
    plan: 'Add-on BI',
    description: 'Exportaciones programadas Excel/PDF y plantillas regulatorias configurables',
    stage: 6,
  },
  {
    code: 'legacy-sync',
    name: 'Adaptadores Externos',
    plan: 'Add-on Enterprise',
    description: 'Sincronización controlada con bases legadas (SQL Server / MySQL / ERP)',
    stage: 4,
  },
];

export const ASSET_TYPES = [
  'WifiAp',
  'Olt',
  'Switch',
  'RadioLink',
  'Ups',
  'Camera',
  'Portal',
  'FiberNode',
  'Server',
  'Router',
] as const;

export type AssetType = (typeof ASSET_TYPES)[number];

export const LINK_TYPES = [
  'ConnectedTo',
  'PoweredBy',
  'UplinkVia',
  'HostedOn',
] as const;

export type LinkType = (typeof LINK_TYPES)[number];

export const OPERATIONAL_STATUSES = [
  'online',
  'degraded',
  'offline',
  'maintenance',
  'unknown',
] as const;

export type OperationalStatus = (typeof OPERATIONAL_STATUSES)[number];

export const ALERT_SEVERITIES = ['critical', 'warning', 'info'] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

export const ALERT_STATUSES = ['open', 'acknowledged', 'resolved'] as const;
export type AlertStatus = (typeof ALERT_STATUSES)[number];

export const PERMISSIONS = {
  DASHBOARD_READ: 'core.dashboard.read',
  SITES_READ: 'core.sites.read',
  SITES_WRITE: 'core.sites.write',
  ASSETS_READ: 'core.assets.read',
  ASSETS_WRITE: 'core.assets.write',
  LINKS_READ: 'core.links.read',
  LINKS_WRITE: 'core.links.write',
  ALERTS_READ: 'core.alerts.read',
  ALERTS_MANAGE: 'core.alerts.manage',
  SEARCH_READ: 'core.search.read',
  HELP_READ: 'core.help.read',
  ADMIN_BRANDING_WRITE: 'admin.branding.write',
  ADMIN_LICENSES_WRITE: 'admin.licenses.write',
  ADMIN_USERS_READ: 'admin.users.read',
  ADMIN_USERS_WRITE: 'admin.users.write',
  ADMIN_ROLES_WRITE: 'admin.roles.write',
  ADMIN_AUDIT_READ: 'admin.audit.read',
  ADMIN_APIKEYS_WRITE: 'admin.apikeys.write',
  ADMIN_TENANTS_MANAGE: 'admin.tenants.manage',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: PermissionCode[] = Object.values(PERMISSIONS);

export const OPERATOR_PERMISSIONS: PermissionCode[] = [
  PERMISSIONS.DASHBOARD_READ,
  PERMISSIONS.SITES_READ,
  PERMISSIONS.ASSETS_READ,
  PERMISSIONS.ASSETS_WRITE,
  PERMISSIONS.LINKS_READ,
  PERMISSIONS.ALERTS_READ,
  PERMISSIONS.ALERTS_MANAGE,
  PERMISSIONS.SEARCH_READ,
  PERMISSIONS.HELP_READ,
];

export const VIEWER_PERMISSIONS: PermissionCode[] = [
  PERMISSIONS.DASHBOARD_READ,
  PERMISSIONS.SITES_READ,
  PERMISSIONS.ASSETS_READ,
  PERMISSIONS.LINKS_READ,
  PERMISSIONS.ALERTS_READ,
  PERMISSIONS.SEARCH_READ,
  PERMISSIONS.HELP_READ,
];
