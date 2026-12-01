# 05 — Hoja de Ruta por Etapas (Construcción Modular Interrelacionada)

RADAR se construye **etapa por etapa** bajo la regla **"1 Etapa Abierta, 1 Etapa Cerrada"** (*Definition of Done*: Backend + Frontend + RBAC + Auditoría + Tests + Doc Técnica + Manual de Usuario + Compilación y paquete autónomo limpio en `C:\publicar\RADAR\`).

Desde la **Etapa 1** quedan definidos los contratos `Site`, `Asset` y `AssetLinks`, garantizando que cada módulo nuevo que se agregue se interrelacione de inmediato con los anteriores (topología y Causa Raíz).

---

## Etapa 1 — Diseño UX/UI + RADAR Core (Cimientos y Relaciones)
- [x] Estructura del repositorio, `.agents/AGENTS.md` y documentación arquitectónica base (Node.js + TypeScript Full-Stack).
- [x] Sistema de Diseño UX/UI (Modo Oscuro/Claro, Marca Blanca dinámica, Responsive Mobile-First, componentes reutilizables).
- [x] Monorepo/Workspace TypeScript (`backend/` Fastify + Drizzle ORM + PostgreSQL/PGlite + Socket.IO, `frontend/` React 19 + Vite), `docker-compose.yml`, `iniciar-radar.bat`, `compilar-y-publicar.bat` y `publicar.ps1` (`C:\publicar\RADAR\`).
- [x] **RADAR Core & Seguridad:** Multi-Tenancy, Setup Wizard 1-click, Branding, Licencias/Feature Flags, Login JWT + Refresh Cookie `HttpOnly` con detección de reuso, RBAC granular, cifrado `AES-256-GCM` y `AuditLogs` inmutables.
- [x] **Núcleo de Inventario y Relaciones:** Entidades `Site` (Nodos), `Asset` (ADN común) y `AssetLinks` (`ConnectedTo`, `PoweredBy`, `UplinkVia`, `HostedOn`) + motor de correlación de Causa Raíz (RCA).
- [x] **Shell UI Operativa:** Dashboard ejecutivo, Menú dinámico por licencia y rol, Campanita Socket.IO en vivo, Buscador Global (`Ctrl+K`) y **Centro de Ayuda integrado** (`/ayuda`).
- [x] Tests de arquitectura modular, seguridad multi-tenant, cifrado, motor RCA e integración E2E (Vitest).
- [x] Documentación técnica (`docs/tecnico/core.md`) y Manuales de Usuario de Etapa 1.

## Etapa 2 — Módulo WiFi (Antenas / Aruba / Cisco Meraki)
- [ ] Driver nativo **Cisco Meraki Dashboard API** (Organizaciones, Redes, APs, Clientes, Salud y Alertas).
- [ ] Gestión de APs tradicionales (Aruba / UniFi / SNMP), clientes conectados/bloqueados, canales y mapa interactivo **GeoWiFi**.
- [ ] Integración con `Site` y `AssetLinks` (listo para enlazarse a Switches/Radios/UPS).
- [ ] Documentación técnica y Manual de Usuario de WiFi.

## Etapa 3 — Módulo FTTH (OLTs Multimarca + Auditoría Comercial)
- [ ] Drivers enchufables (`IOltDriver`) para Huawei, Nokia, ZTE, Furukawa, Zhone y VSOL.
- [ ] Telemetría óptica (Rx/Tx, alertas, atenuación), aprovisionamiento, reemplazos y control de ONUs "fantasma".
- [ ] **Auditoría de Discrepancias (Físico vs Comercial)** + **API Pública REST / Webhooks HMAC** para activaciones/suspensiones desde cualquier facturador/ERP externo.
- [ ] Integración con `Site` y `AssetLinks`.
- [ ] Documentación técnica y Manual de Usuario de FTTH.

## Etapa 4 — Módulo Switches (SNMP, Topología y Paridad)
- [ ] Motor SNMP v2c/v3 asíncrono (`ISwitchDriver`), monitoreo de interfaces (tráfico, errores, flapping, velocidad) y RMA Swap.
- [ ] Descubrimiento de vecindad CDP/LLDP/ARP: auto-onboarding exclusivo de switches reales; dispositivos finales (APs, cámaras, VoIP, radios) a `ConnectedDevices` + enlace automático en `AssetLinks` hacia WiFi y FTTH.
- [ ] **Plugin Opcional `ExternalDbSync`** para integrar clientes con bases legadas (SQL Server / MySQL) en modo convivencia.
- [ ] Documentación técnica y Manual de Usuario de Switching.

## Etapa 5 — Módulo Radios (Radioenlaces PtP / PtMP)
- [ ] Drivers `IRadioLinkDriver` (Ubiquiti AirFiber/AirMax, MikroTik, Mimosa, Cambium, Huawei RTN, Ceragon).
- [ ] Telemetría de enlace: señal RSSI/CINR, frecuencia/canal, modulación, capacidad Tx/Rx, uptime y detección de degradación climática o desalineación.
- [ ] Modelado de enlace **Nodo A ↔ Nodo B** en `AssetLinks` (`UplinkVia`) con correlación automática de Causa Raíz hacia Switches, OLTs y APs dependientes.
- [ ] Documentación técnica y Manual de Usuario de Radios.

## Etapa 6 — Portales Cautivos, Energía (UPS), Cámaras IP, Planta Externa GIS y Reportes
- [ ] **Portales Cautivos:** sesiones activas, redirección DNS, políticas y bloqueos MAC/IP.
- [ ] **UPS / Energía:** SNMP (RFC 1628), cortes de red eléctrica, carga, autonomía + relación `PoweredBy` en `AssetLinks` con correlación de Causa Raíz.
- [ ] **Cámaras IP & Periféricos IoT:** probes ICMP/HTTP/RTSP/ONVIF estrictamente separados de Switching.
- [ ] **Planta Externa / Unifilar GIS:** Fibras, Pelos, ODF, Cajas/Botellas, Fusiones, capas KML/GeoJSON y vínculos `UplinkVia` hacia Switches/OLTs.
- [ ] **Reportes Programados & BI:** Excel/PDF y plantillas regulatorias configurables + Alertas multicanal (Telegram, Email, Webhooks).
- [ ] Documentación técnica y Manual de Usuario de todos los módulos de Etapa 6.
