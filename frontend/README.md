# RADAR Frontend (React 19 + TypeScript + Vite)

Estructura SPA a inicializar en la **Etapa 1**:
- `src/app/`: Router, Providers (Auth en memoria + Refresh Cookie `HttpOnly`, TenantTheme Marca Blanca, i18n, TanStack Query, Socket.IO).
- `src/components/`: `shadcn/ui`, DataTable virtualizada (TanStack Table), gráficos y visor de mapas.
- `src/layouts/`: Shell dinámico por licencia y rol, buscador global (`Ctrl+K`) y campanita de alertas en vivo.
- `src/lib/`: Cliente HTTP con refresh automático por cookie `HttpOnly`, cliente Socket.IO autenticado y helpers RBAC.
- `src/features/`: `setup-wizard`, `auth`, `dashboard`, `global-search`, `topology` (`Site`/`Asset`/`AssetLinks`), `wifi-meraki`, `ftth`, `switching`, `radios`, `portals`, `ups`, `cameras`, `external-plant`, `integrations-api`, `admin`, `help-center`.
