import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Layers, Palette, Plus, ScrollText, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/app/AuthContext';
import { Button, Card, Input, Modal, Select, StatusPill } from '@/components/ui';

type AdminTab = 'branding' | 'licenses' | 'users' | 'apikeys' | 'audit';

export function AdminPage() {
  const { tenant, updateTenantLocal, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AdminTab>('branding');
  const [toast, setToast] = useState<string | null>(null);

  // Branding state
  const [commercialName, setCommercialName] = useState(tenant?.commercialName ?? 'RADAR');
  const [primaryColor, setPrimaryColor] = useState(tenant?.primaryColor ?? '#06b6d4');
  const [accentColor, setAccentColor] = useState(tenant?.accentColor ?? '#6366f1');
  const [timezone, setTimezone] = useState(tenant?.timezone ?? 'America/Argentina/Buenos_Aires');
  const [language, setLanguage] = useState<'es' | 'en' | 'pt'>(tenant?.language ?? 'es');
  const [logoDarkUrl, setLogoDarkUrl] = useState(tenant?.logoDarkUrl ?? '');
  const [logoLightUrl, setLogoLightUrl] = useState(tenant?.logoLightUrl ?? '');

  // User modal state
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRoleId, setNewRoleId] = useState('');

  // API Key modal state
  const [apiKeyName, setApiKeyName] = useState('');
  const [createdKeyOnce, setCreatedKeyOnce] = useState<string | null>(null);

  useEffect(() => {
    if (!tenant) return;
    setCommercialName(tenant.commercialName);
    setPrimaryColor(tenant.primaryColor);
    setAccentColor(tenant.accentColor);
    if (tenant.timezone) setTimezone(tenant.timezone);
    setLanguage(tenant.language);
    setLogoDarkUrl(tenant.logoDarkUrl ?? '');
    setLogoLightUrl(tenant.logoLightUrl ?? '');
  }, [tenant]);

  const { data: licenses = [] } = useQuery({
    queryKey: ['admin-licenses'],
    queryFn: api.getLicenses,
    enabled: tab === 'licenses',
  });

  const { data: usersList = [] } = useQuery({
    queryKey: ['admin-users'],
    queryFn: api.getUsers,
    enabled: tab === 'users',
  });

  const { data: rolesData } = useQuery({
    queryKey: ['admin-roles'],
    queryFn: api.getRoles,
    enabled: tab === 'users',
  });

  const { data: apiKeysList = [] } = useQuery({
    queryKey: ['admin-apikeys'],
    queryFn: api.getApiKeys,
    enabled: tab === 'apikeys' && hasPermission('admin.apikeys.write'),
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['admin-audit'],
    queryFn: () => api.getAuditLogs('all'),
    enabled: tab === 'audit' && hasPermission('admin.audit.read'),
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const saveBrandingMut = useMutation({
    mutationFn: api.updateBranding,
    onSuccess: (updated) => {
      updateTenantLocal({
        commercialName: updated.commercialName,
        primaryColor: updated.primaryColor,
        accentColor: updated.accentColor,
        timezone: updated.timezone,
        language: updated.language,
        logoDarkUrl: updated.logoDarkUrl,
        logoLightUrl: updated.logoLightUrl,
      });
      showToast('Marca blanca actualizada y aplicada en vivo.');
    },
  });

  const updateLicensesMut = useMutation({
    mutationFn: api.updateLicenses,
    onSuccess: (res) => {
      updateTenantLocal({ enabledModules: res.enabledModules });
      void queryClient.invalidateQueries({ queryKey: ['admin-licenses'] });
      void queryClient.invalidateQueries({ queryKey: ['help-manuals'] });
      showToast('Licencias de módulos actualizadas. El menú y /ayuda ya reflejan el cambio.');
    },
  });

  const createUserMut = useMutation({
    mutationFn: api.createUser,
    onSuccess: () => {
      setUserModalOpen(false);
      setNewUsername('');
      setNewFullName('');
      setNewEmail('');
      setNewPassword('');
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      showToast('Usuario creado correctamente.');
    },
  });

  const createKeyMut = useMutation({
    mutationFn: ({ name, scopes }: { name: string; scopes: string[] }) =>
      api.createApiKey(name, scopes),
    onSuccess: (res) => {
      setApiKeyName('');
      setCreatedKeyOnce(res.plainKeyOnce);
      void queryClient.invalidateQueries({ queryKey: ['admin-apikeys'] });
    },
  });

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'branding', label: 'Marca Blanca', icon: Palette },
    { id: 'licenses', label: 'Licencias & Módulos', icon: Layers },
    { id: 'users', label: 'Usuarios & RBAC', icon: Users },
    { id: 'apikeys', label: 'API Keys', icon: KeyRound },
    { id: 'audit', label: 'Auditoría Inmutable', icon: ScrollText },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Administración &amp; Gobierno</h1>
        <p className="text-xs text-[var(--text-muted)]">
          Personalización Marca Blanca, Licenciamiento por Módulos, RBAC, API Pública y Auditoría Append-Only.
        </p>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
          {toast}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-400'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-slate-500'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Branding */}
      {tab === 'branding' && (
        <Card className="p-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveBrandingMut.mutate({
                commercialName,
                primaryColor,
                accentColor,
                timezone,
                language,
                logoDarkUrl: logoDarkUrl.trim() || null,
                logoLightUrl: logoLightUrl.trim() || null,
              });
            }}
            className="max-w-2xl space-y-4"
          >
            <h2 className="text-sm font-semibold">Identidad Visual Marca Blanca (White-Label)</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Nombre Comercial en Consola"
                value={commercialName}
                onChange={(e) => setCommercialName(e.target.value)}
                required
              />
              <Select
                label="Idioma"
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'es' | 'en' | 'pt')}
              >
                <option value="es">Español</option>
                <option value="en">English</option>
                <option value="pt">Português</option>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="space-y-1.5 text-xs font-medium text-[var(--text-secondary)]">
                <span>Color Primario</span>
                <div className="radar-elevated flex items-center gap-2 rounded-lg px-3 py-1.5">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-6 w-8 cursor-pointer bg-transparent"
                  />
                  <span className="font-mono-tech">{primaryColor}</span>
                </div>
              </label>
              <label className="space-y-1.5 text-xs font-medium text-[var(--text-secondary)]">
                <span>Color Acento</span>
                <div className="radar-elevated flex items-center gap-2 rounded-lg px-3 py-1.5">
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-6 w-8 cursor-pointer bg-transparent"
                  />
                  <span className="font-mono-tech">{accentColor}</span>
                </div>
              </label>
              <Input
                label="Zona horaria"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="URL Logo Modo Oscuro (opcional)"
                placeholder="https://..."
                value={logoDarkUrl}
                onChange={(e) => setLogoDarkUrl(e.target.value)}
              />
              <Input
                label="URL Logo Modo Claro (opcional)"
                placeholder="https://..."
                value={logoLightUrl}
                onChange={(e) => setLogoLightUrl(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={saveBrandingMut.isPending}>
              {saveBrandingMut.isPending ? 'Guardando...' : 'Guardar Marca Blanca'}
            </Button>
          </form>
        </Card>
      )}

      {/* Tab 2: Licenses */}
      {tab === 'licenses' && (
        <Card className="p-6">
          <div className="mb-4">
            <h2 className="text-sm font-semibold">Licenciamiento Modular (Feature Flags)</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Activá o desactivá módulos para este Tenant. El menú lateral, la API y el Centro de Ayuda (`/ayuda`) se adaptan instantáneamente.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {licenses.map((mod) => (
              <div
                key={mod.code}
                className="radar-elevated flex items-start justify-between gap-3 rounded-xl p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">{mod.name}</p>
                    <span className="rounded bg-slate-500/15 px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                      {mod.plan}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">{mod.description}</p>
                </div>
                <button
                  type="button"
                  disabled={mod.alwaysEnabled || updateLicensesMut.isPending}
                  onClick={() =>
                    updateLicensesMut.mutate([
                      { moduleCode: mod.code, isEnabled: !mod.isEnabled },
                    ])
                  }
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer disabled:opacity-60 ${
                    mod.isEnabled ? 'bg-cyan-500' : 'bg-slate-600'
                  }`}
                >
                  <span
                    className={`block h-4 w-4 translate-x-1 rounded-full bg-white transition-transform ${
                      mod.isEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Tab 3: Users & RBAC */}
      {tab === 'users' && (
        <div className="space-y-4">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Usuarios del Tenant ({usersList.length})</h2>
              {hasPermission('admin.users.write') && (
                <Button
                  size="sm"
                  onClick={() => {
                    setNewRoleId(rolesData?.roles[0]?.id ?? '');
                    setUserModalOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nuevo Usuario
                </Button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <tr>
                    <th className="pb-2 font-medium">Usuario</th>
                    <th className="pb-2 font-medium">Nombre</th>
                    <th className="pb-2 font-medium">Email</th>
                    <th className="pb-2 font-medium">Rol RBAC</th>
                    <th className="pb-2 font-medium">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {usersList.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 font-mono-tech font-semibold">{u.username}</td>
                      <td className="py-2.5">{u.fullName}</td>
                      <td className="py-2.5 text-[var(--text-muted)]">{u.email}</td>
                      <td className="py-2.5">
                        <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-[11px] text-indigo-300">
                          {u.roleName}
                        </span>
                      </td>
                      <td className="py-2.5">
                        <StatusPill status={u.isActive ? 'online' : 'offline'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Roles Configurados</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {(rolesData?.roles ?? []).map((r) => (
                <div key={r.id} className="radar-elevated rounded-xl p-3.5">
                  <p className="text-sm font-semibold">{r.name}</p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">{r.description}</p>
                  <p className="mt-2 text-[11px] font-mono-tech text-cyan-400">
                    {r.permissions.length} permisos asignados
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Tab 4: API Keys */}
      {tab === 'apikeys' && (
        <Card className="p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold">API Keys para Integración Comercial / ERP</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Permite que sistemas de facturación externos envíen órdenes autenticadas hacia RADAR. Las claves se guardan hasheadas (SHA-256).
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!apiKeyName.trim()) return;
              createKeyMut.mutate({ name: apiKeyName.trim(), scopes: ['core.read', 'commercial.execute'] });
            }}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="w-72">
              <Input
                label="Nombre de la integración"
                placeholder="Ej: Facturador Wisphub / ERP"
                value={apiKeyName}
                onChange={(e) => setApiKeyName(e.target.value)}
                required
              />
            </div>
            <Button type="submit" disabled={createKeyMut.isPending}>
              Generar API Key
            </Button>
          </form>

          {createdKeyOnce && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs">
              <p className="font-semibold text-amber-300">
                Copiá esta clave ahora — por seguridad no volverá a mostrarse:
              </p>
              <code className="mt-2 block break-all rounded bg-black/40 p-2 font-mono-tech text-emerald-300">
                {createdKeyOnce}
              </code>
            </div>
          )}

          <div className="space-y-2">
            {apiKeysList.map((k) => (
              <div
                key={k.id}
                className="radar-elevated flex items-center justify-between rounded-xl px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-semibold">{k.name}</p>
                  <p className="font-mono-tech text-[var(--text-muted)]">
                    {k.keyPrefix}•••••••• · Creada {new Date(k.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <StatusPill status={k.isActive ? 'online' : 'offline'} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Tab 5: Immutable Audit Logs */}
      {tab === 'audit' && (
        <Card className="p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold">Auditoría Inmutable (Append-Only)</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Registro trazable de todas las acciones operativas y administrativas (sin borrado ni edición).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="pb-2 font-medium">Fecha UTC</th>
                  <th className="pb-2 font-medium">Usuario</th>
                  <th className="pb-2 font-medium">Módulo</th>
                  <th className="pb-2 font-medium">Acción</th>
                  <th className="pb-2 font-medium">IP Origen</th>
                  <th className="pb-2 font-medium">Resultado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 font-mono-tech text-[11px] text-[var(--text-muted)]">
                      {new Date(log.timestampUtc).toLocaleString()}
                    </td>
                    <td className="py-2 font-medium">{log.username}</td>
                    <td className="py-2 font-mono-tech">{log.module}</td>
                    <td className="py-2 font-mono-tech text-cyan-400">{log.action}</td>
                    <td className="py-2 font-mono-tech text-[var(--text-muted)]">
                      {log.ipOrigin || '—'}
                    </td>
                    <td className="py-2">
                      <StatusPill
                        status={log.result === 'success' ? 'online' : 'critical'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={userModalOpen} title="Crear Usuario" onClose={() => setUserModalOpen(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createUserMut.mutate({
              username: newUsername.trim(),
              fullName: newFullName.trim(),
              email: newEmail.trim(),
              password: newPassword,
              roleId: newRoleId,
            });
          }}
          className="space-y-3"
        >
          <Input
            label="Usuario"
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            required
          />
          <Input
            label="Nombre completo"
            value={newFullName}
            onChange={(e) => setNewFullName(e.target.value)}
            required
          />
          <Input
            label="Email"
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            required
          />
          <Input
            label="Contraseña (mín. 10 caracteres)"
            type="password"
            minLength={10}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <Select label="Rol RBAC" value={newRoleId} onChange={(e) => setNewRoleId(e.target.value)}>
            {(rolesData?.roles ?? []).map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setUserModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={createUserMut.isPending}>
              Crear Usuario
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
