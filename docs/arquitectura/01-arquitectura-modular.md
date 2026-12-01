# 01 — Arquitectura Modular y Grafo de Relaciones de RADAR

## 1. Principio Rector: Monolito Modular (Modular Monolith en TypeScript)
RADAR gestiona tecnologías muy distintas (WiFi/Meraki, FTTH/OLTs, Switches, Radios, Portales Cautivos, UPS, Cámaras IP, Planta Externa GIS). Para evitar el acoplamiento ("código espagueti") sin caer en la complejidad operativa de decenas de microservicios ni depender de stacks difíciles de hospedar:

- Todo el ecosistema corre sobre **Node.js 22/24 LTS + TypeScript 5**, maximizando portabilidad, bajo consumo de recursos y facilidad de instalación en cualquier hosting o VPS.
- Cada dominio tecnológico vive en un **módulo independiente** (`backend/src/Modules/<Dominio>`).
- **Regla de Oro de Aislamiento:** Un módulo **NUNCA** importa directamente código interno de otro módulo. La comunicación entre módulos se realiza únicamente a través de contratos y eventos en `backend/src/BuildingBlocks/SharedKernel`.
- **Verificación Automática:** `backend/src/Tests/architecture/` (con **Vitest**) analiza los imports entre módulos y falla el build si alguien introduce una dependencia cruzada prohibida.

## 2. Capas del Sistema

```mermaid
flowchart TD
    UI["Frontend SPA (React 19 + TS + Tailwind + shadcn/ui)"]
    API["Radar API (Node.js + Fastify + Socket.IO + Rate Limiting)"]
    WRK["Radar Workers (Polling SNMP / Telnet / SSH / Meraki / Radios / Alertas)"]
    CORE["Module: Core (Auth, Tenants, Branding, Sites, Assets, AssetLinks, Alerts, Audit)"]
    MODS["Módulos Licenciables (Wifi | Ftth | Switching | Radios | Portals | Ups | Cameras | ExternalPlant | Integrations)"]
    DRV["BuildingBlocks/Drivers (SDK: OLT, SNMP, Telnet/SSH, CloudWifi, Radios, Portals, Cameras)"]
    ADP["Adapters (Plugins Externos Opcionales: ExternalDbSync / ERP)"]
    DB[("Base Nativa: PostgreSQL 16+ (o PGlite embebido 1-click)")]

    UI -->|HTTPS JSON + WSS Socket.IO| API
    API --> CORE
    API --> MODS
    WRK --> MODS
    MODS --> DRV
    MODS --> ADP
    CORE --> DB
    MODS --> DB
```

## 3. Modelo Unificado de Activos y Relaciones (`Site` → `Asset` → `AssetLinks`)
Para poder construir RADAR **por etapas** (primero Diseño/Core, luego WiFi, FTTH, Switches, Radios, etc.) **manteniendo total interrelación operativa entre ellos**, el módulo `Core` define desde el día 1 tres entidades universales:

1. **`Site` (Sitio / Nodo físico):** Contenedor geográfico común (coordenadas, localidad, dirección). Al abrir un Nodo se visualizan todos sus equipos de cualquier módulo.
2. **`Asset` (Activo Base):** Todo equipo de cualquier módulo posee un registro padre en Core:
   - `AssetId`, `TenantId`, `SiteId`, `AssetType` (`WifiAp`, `Olt`, `Switch`, `RadioLink`, `Ups`, `Camera`, `Portal`, `FiberNode`), `Name`, `HostOrIp`, `OperationalStatus`, `LastSeenUtc`, `Tags`.
   - Cada módulo especializado guarda **únicamente** los datos técnicos de su dominio referenciando a `AssetId`.
3. **`AssetLinks` (Grafo Universal de Relaciones Padre ↔ Hijo):**
   - `LinkId`, `TenantId`, `SourceAssetId`, `TargetAssetId`, `LinkType`, `SourcePort`, `TargetPort`, `Notes`, `IsAutoDiscovered`.
   - Tipos de vínculo estándar:
     - **`ConnectedTo`:** AP WiFi, Radioenlace, Cámara IP u OLT conectado a un puerto específico de un Switch.
     - **`PoweredBy`:** Switch, OLT, Radioenlace o AP alimentado eléctricamente por una UPS.
     - **`UplinkVia`:** Nodo o Switch cuyo transporte depende de un Radioenlace o de un pelo de Fibra Unifilar.
     - **`HostedOn`:** Servicio lógico (ej. Portal Cautivo) alojado sobre un servidor o gateway.

```mermaid
flowchart LR
    UPS["UPS Nodo A"] -->|PoweredBy| SW["Switch Nodo A"]
    UPS -->|PoweredBy| OLT["OLT FTTH"]
    UPS -->|PoweredBy| RAD1["Radio Backhaul A"]
    SW -->|"ConnectedTo (Gi1/0/5)"| AP["AP WiFi / Meraki"]
    SW -->|"ConnectedTo (Gi1/0/6)"| CAM["Cámara IP"]
    SW -->|"ConnectedTo (Te1/1/1)"| OLT
    RAD1 -->|"UplinkVia (PtP 5GHz/11GHz)"| RAD2["Radio Backhaul B (Nodo B)"]
```

### Correlación de Causa Raíz (RCA)
Gracias a `AssetLinks`, cuando cae un activo raíz (ej. corte eléctrico en una **UPS** o caída de un **Radioenlace troncal**), el motor de alertas de `Core` recorre el grafo y agrupa las caídas dependientes en una sola alerta inteligente:
> *«Causa raíz: Corte de energía en UPS Nodo A — afecta a 1 Switch, 1 OLT, 1 Radioenlace, 4 APs WiFi y 3 Cámaras»*.

## 4. Reglas de Integridad Operativa
1. **Separación Estricta de Activos:** Antenas WiFi, APs Meraki, radioenlaces, teléfonos VoIP, terminales y cámaras IP **nunca** se mezclan en el inventario de Switches; viven en su módulo propio y se vinculan al Switch únicamente mediante `AssetLinks`.
2. **Potestad Comercial Exclusiva:** Los colectores en `Radar Workers` son de **solo lectura** respecto al estado comercial del cliente. Las activaciones o suspensiones de servicio solo se originan por un operador autorizado desde la UI de RADAR o una llamada autenticada vía API/Webhooks.
3. **Desacoplamiento HTTP:** La API Fastify jamás ejecuta sesiones Telnet/SNMP bloqueantes dentro de un request HTTP largo; dispara tareas controladas con timeouts estrictos y notifica el avance vía **Socket.IO**.
4. **Empaquetado Autónomo:** En producción, el proceso Fastify sirve tanto la API `/api/v1` y WebSockets como los archivos estáticos compilados del Frontend React, permitiendo correr todo RADAR con un único servicio Node.js desde `C:\publicar\RADAR\`.
