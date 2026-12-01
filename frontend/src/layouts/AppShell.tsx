import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  BookOpen,
  Building2,
  Camera,
  GitFork,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  Radio,
  Search,
  Settings,
  Shield,
  Sun,
  Wifi,
  Zap,
  Cable,
  X,
} from 'lucide-react';
import { useAuth } from '@/app/AuthContext';
import { api, type AlertDto, type AssetDto, type SiteDto } from '@/lib/api';
import { cn, StatusPill } from '@/components/ui';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
  moduleCode?: string;
  badge?: string;
}

const CORE_NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, permission: 'core.dashboard.read' },
  { to: '/sites', label: 'Sitios / Nodos', icon: Building2, permission: 'core.sites.read' },
  { to: '/topology', label: 'Topología & Activos', icon: GitFork, permission: 'core.assets.read' },
  { to: '/alerts', label: 'Alertas & RCA', icon: Bell, permission: 'core.alerts.read' },
  { to: '/admin', label: 'Administración', icon: Settings, permission: 'admin.users.read' },
  { to: '/ayuda', label: 'Centro de Ayuda', icon: BookOpen, permission: 'core.help.read' },
];

const MODULE_NAV: NavItem[] = [
  { to: '/modules/wifi', label: 'WiFi & Meraki', icon: Wifi, moduleCode: 'wifi', badge: 'Etapa 2' },
  { to: '/modules/ftth', label: 'FTTH / OLTs', icon: Cable, moduleCode: 'ftth', badge: 'Etapa 3' },
  { to: '/modules/switching', label: 'Switches', icon: Network, moduleCode: 'switching', badge: 'Etapa 4' },
  { to: '/modules/radios', label: 'Radios PtP/PtMP', icon: Radio, moduleCode: 'radios', badge: 'Etapa 5' },
  { to: '/modules/ups', label: 'UPS & Energía', icon: Zap, moduleCode: 'ups', badge: 'Etapa 6' },
  { to: '/modules/cameras', label: 'Cámaras IP', icon: Camera, moduleCode: 'cameras', badge: 'Etapa 6' },
];

export function AppShell() {
  const {
    user,
    tenant,
    theme,
    wsConnected,
    liveNotifications,
    toggleTheme,
    logout,
    clearNotifications,
    hasPermission,
    hasModule,
  } = useAuth();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{
    sites: SiteDto[];
    assets: AssetDto[];
    alerts: AlertDto[];
  }>({ sites: [], assets: [], alerts: [] });
  const [bellOpen, setBellOpen] = useState(false);

  // Atajo Ctrl+K para Buscador Global
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setBellOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    if (!searchQuery.trim()) {
      setSearchResults({ sites: [], assets: [], alerts: [] });
      return;
    }
    const timer = setTimeout(() => {
      void api.search(searchQuery).then(setSearchResults).catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, searchOpen]);

  const visibleCoreNav = CORE_NAV.filter(
    (item) => !item.permission || hasPermission(item.permission),
  );
  const visibleModuleNav = MODULE_NAV.filter(
    (item) => item.moduleCode && hasModule(item.moduleCode),
  );

  const brandName = tenant?.commercialName || 'RADAR';
  const brandLogo = theme === 'dark' ? tenant?.logoDarkUrl : tenant?.logoLightUrl;

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
        {brandLogo ? (
          <img src={brandLogo} alt={brandName} className="h-8 w-8 rounded-lg object-contain" />
        ) : (
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-md"
            style={{ backgroundColor: 'var(--radar-primary)' }}
          >
            <Activity className="h-5 w-5" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold tracking-tight">{brandName}</p>
          <p className="truncate text-[11px] text-[var(--text-muted)]">
            RADAR Platform · NOC
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        <div className="space-y-1">
          <p className="px-3 text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
            RADAR Core
          </p>
          {visibleCoreNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-cyan-500/15 text-[var(--radar-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-slate-500/10 hover:text-[var(--text-primary)]',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </div>

        {visibleModuleNav.length > 0 && (
          <div className="space-y-1">
            <p className="px-3 text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Módulos Licenciados
            </p>
            {visibleModuleNav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-cyan-500/15 text-[var(--radar-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-slate-500/10 hover:text-[var(--text-primary)]',
                    )
                  }
                >
                  <span className="flex items-center gap-3 truncate">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && (
                    <span className="rounded bg-slate-500/15 px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        )}
      </nav>

      <div className="border-t border-[var(--border-subtle)] p-3">
        <div className="radar-elevated flex items-center justify-between rounded-xl px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold">{user?.fullName}</p>
            <p className="truncate text-[11px] text-[var(--text-muted)]">
              {user?.roleName} · {tenant?.slug}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            title="Cerrar sesión"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 bg-[var(--bg-surface)] shadow-2xl">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-4 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-slate-500/10 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="radar-elevated flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm text-[var(--text-muted)] hover:border-cyan-500/40 sm:w-72 cursor-pointer"
            >
              <Search className="h-4 w-4" />
              <span className="flex-1 text-left text-xs sm:text-sm">
                Buscar nodo, IP, activo...
              </span>
              <kbd className="hidden rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] font-mono-tech sm:inline">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={cn(
                'hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium sm:flex',
                wsConnected
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-400',
              )}
              title="Estado de telemetría en tiempo real (Socket.IO)"
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  wsConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400',
                )}
              />
              {wsConnected ? 'Live' : 'Reconectando'}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-slate-500/10 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((prev) => !prev)}
                className="relative rounded-lg p-2 text-[var(--text-secondary)] hover:bg-slate-500/10 cursor-pointer"
                title="Alertas en tiempo real"
              >
                <Bell className="h-4 w-4" />
                {liveNotifications.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {liveNotifications.length}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="radar-surface absolute right-0 mt-2 w-80 rounded-xl shadow-2xl">
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
                    <span className="text-xs font-semibold">Alertas Live (Socket.IO)</span>
                    {liveNotifications.length > 0 && (
                      <button
                        type="button"
                        onClick={clearNotifications}
                        className="text-[11px] text-cyan-400 hover:underline cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 divide-y divide-[var(--border-subtle)] overflow-y-auto">
                    {liveNotifications.length === 0 ? (
                      <p className="p-4 text-center text-xs text-[var(--text-muted)]">
                        Sin alertas nuevas en esta sesión.
                      </p>
                    ) : (
                      liveNotifications.map((n, idx) => (
                        <button
                          key={`${n.alertId}-${idx}`}
                          type="button"
                          onClick={() => {
                            setBellOpen(false);
                            navigate('/alerts');
                          }}
                          className="w-full p-3 text-left hover:bg-slate-500/10 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <StatusPill status={n.severity} />
                            <span className="text-[10px] text-[var(--text-muted)] font-mono-tech">
                              {new Date(n.createdAt).toLocaleTimeString()}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs font-semibold">{n.title}</p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--text-muted)]">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>

      {/* Global Search Modal (Ctrl+K) */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-20 backdrop-blur-xs">
          <div className="radar-surface w-full max-w-xl overflow-hidden rounded-2xl shadow-2xl">
            <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
              <Search className="h-4 w-4 text-[var(--text-muted)]" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar nodos, equipos, direcciones IP, tags o alertas..."
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded p-1 text-[var(--text-muted)] hover:bg-slate-500/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto p-3 space-y-4">
              {!searchQuery.trim() ? (
                <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                  Escribí un nombre de nodo, IP, tipo de activo (UPS, Switch, OLT, WifiAp) o alerta.
                </p>
              ) : (
                <>
                  {searchResults.sites.length > 0 && (
                    <div>
                      <p className="px-2 pb-1 text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                        Sitios / Nodos
                      </p>
                      {searchResults.sites.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate('/sites');
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-500/10 cursor-pointer"
                        >
                          <span className="font-medium">{s.name}</span>
                          <span className="text-xs font-mono-tech text-[var(--text-muted)]">
                            {s.code}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.assets.length > 0 && (
                    <div>
                      <p className="px-2 pb-1 text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                        Activos
                      </p>
                      {searchResults.assets.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate('/topology');
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-500/10 cursor-pointer"
                        >
                          <div>
                            <p className="font-medium">{a.name}</p>
                            <p className="text-xs font-mono-tech text-[var(--text-muted)]">
                              {a.assetType} {a.hostOrIp ? `· ${a.hostOrIp}` : ''}
                            </p>
                          </div>
                          <StatusPill status={a.operationalStatus} />
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.alerts.length > 0 && (
                    <div>
                      <p className="px-2 pb-1 text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                        Alertas
                      </p>
                      {searchResults.alerts.map((al) => (
                        <button
                          key={al.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate('/alerts');
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-500/10 cursor-pointer"
                        >
                          <span className="truncate pr-2 font-medium">{al.title}</span>
                          <StatusPill status={al.severity} />
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.sites.length === 0 &&
                    searchResults.assets.length === 0 &&
                    searchResults.alerts.length === 0 && (
                      <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                        Sin coincidencias para "{searchQuery}".
                      </p>
                    )}
                </>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-4 py-2 text-[11px] text-[var(--text-muted)]">
              <span className="flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-cyan-400" />
                Resultados aislados a tu Tenant
              </span>
              <span>ESC para cerrar</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
