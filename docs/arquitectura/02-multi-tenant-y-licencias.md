# 02 — Multi-Tenancy, Marca Blanca y Licenciamiento

## 1. Modalidades de Despliegue
RADAR soporta nativamente dos modelos comerciales con exactamente el mismo código base y despliegue 100% autónomo:
- **SaaS Multi-Tenant:** Una única instancia Node.js + PostgreSQL 16+ aloja múltiples clientes (ISPs, cooperativas, gobiernos, empresas) con aislamiento lógico estricto por `TenantId`.
- **On-Premise Marca Blanca:** Instalación dedicada (Node.js directo con PM2 / Servicio Windows / `systemd`, o Docker Compose) en cualquier VPS, servidor propio o hosting Node.js, ejecutando en modo single-tenant con branding propio.
- **Modo Portable / Demo 1-Click (PGlite):** Si no se configura una cadena `DATABASE_URL` externa, RADAR puede iniciar con **PostgreSQL embebido en disco (`PGlite`)** usando exactamente el mismo esquema SQL de PostgreSQL, permitiendo evaluar o desplegar instalaciones pequeñas sin instalar motores externos.

## 2. Marca Blanca (White-Label) por Tenant
Configurable desde el panel de administración sin recompilar:
- Nombre comercial, logotipo (claro/oscuro) y favicon.
- Paleta de colores primarios y de acento (inyectada dinámicamente vía variables CSS).
- Dominio personalizado (ej. `radar.miisp.com`).
- Zona horaria, formato de fechas e idioma (`es`, `en`, `pt`).
- Plantillas personalizables de notificaciones (Email, Telegram, Webhooks).

## 3. Licenciamiento por Módulos (Feature Flags)
Cada Tenant posee un perfil de licencia firmado que habilita o deshabilita módulos:

| Código de Módulo | Incluido en | Alcance |
| :--- | :--- | :--- |
| `core` | **Siempre activo** | Sitios/Nodos, Modelo `Asset` + `AssetLinks` (Topología/RCA), Auth/RBAC, Dashboard, Buscador Global, Alertas, Auditoría, Centro de Ayuda |
| `wifi` | Plan Wireless | APs tradicionales, Cisco Meraki Cloud API, Aruba, UniFi, GeoWiFi |
| `ftth` | Plan ISP / Fibra | OLTs multimarca, ONUs, telemetría óptica, aprovisionamiento y Auditoría de Discrepancias |
| `switching` | Plan Red / Core | Switches SNMP, interfaces, topología CDP/LLDP/ARP, alertas de errores/flapping, RMA Swap |
| `radios` | Plan Backhaul | Radioenlaces PtP/PtMP (Ubiquiti, MikroTik, Mimosa, Cambium, Huawei RTN, Ceragon), señal, modulación y capacidad |
| `portals` | Add-on Acceso | Portales cautivos, RADIUS, DNS, sesiones y bloqueos |
| `ups` | Add-on Energía | UPS SNMP, autonomía de baterías, alertas de corte eléctrico |
| `cameras` | Add-on Seguridad | Cámaras IP y dispositivos conectados (disponibilidad ICMP/HTTP/RTSP/ONVIF) |
| `external-plant` | Add-on GIS | Planta Externa / Unifilar: Fibras, Pelos, ODF, Cajas, Fusiones, capas KML/GeoJSON |
| `reports` | Add-on BI | Reportes programados Excel/PDF y plantillas regulatorias configurables |
| `legacy-sync` | Add-on Enterprise | Adaptadores de sincronización con bases externas (SQL Server / MySQL) |

## 4. Aislamiento Garantizado en Datos
- Toda tabla de negocio exige `tenant_id` obligatorio + índices compuestos `(tenant_id, ...)`.
- La capa de persistencia con **Drizzle ORM** provee repositorios con alcance obligatorio por Tenant (`TenantContext` inyectado por request) y filtros automáticos que impiden cualquier fuga de información entre clientes.
- Los canales de **Socket.IO** autentican el JWT en el handshake y aíslan suscripciones mediante rooms `tenant:{TenantId}`.
