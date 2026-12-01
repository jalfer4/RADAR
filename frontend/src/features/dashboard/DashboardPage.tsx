import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Cpu,
  GitFork,
  ArrowRight,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Button, Card, StatusPill } from '@/components/ui';

export function DashboardPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: api.getDashboard,
    refetchInterval: 15000,
  });

  const ackMutation = useMutation({
    mutationFn: (id: string) => api.acknowledgeAlert(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
  });

  const resolveMutation = useMutation({
    mutationFn: (id: string) => api.resolveAlert(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
  });

  if (isLoading || !data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="h-28 animate-pulse p-5" />
        ))}
      </div>
    );
  }

  const { kpis, assetsByType, siteSummaries, rootAlerts } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Dashboard Ejecutivo NOC</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Visión en tiempo real de salud de red, sitios, activos y correlación de Causa Raíz (RCA).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/topology">
            <Button variant="secondary" size="sm">
              <GitFork className="h-3.5 w-3.5" />
              Explorar Topología
            </Button>
          </Link>
          <Link to="/sites">
            <Button size="sm">
              <Building2 className="h-3.5 w-3.5" />
              Gestionar Nodos
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Disponibilidad</span>
            <Activity className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-3xl font-bold font-mono-tech">{kpis.availabilityPct}%</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {kpis.statusCounts.online} online · {kpis.statusCounts.offline} offline
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Sitios / Nodos</span>
            <Building2 className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-3xl font-bold font-mono-tech">{kpis.totalSites}</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Contenedores físicos monitoreados
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Activos &amp; Vínculos</span>
            <Cpu className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-2 text-3xl font-bold font-mono-tech">{kpis.totalAssets}</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {kpis.totalLinks} relaciones <code className="font-mono-tech">AssetLinks</code> activas
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">Alertas Causa Raíz</span>
            <AlertTriangle
              className={`h-4 w-4 ${kpis.openRootAlerts > 0 ? 'text-rose-400' : 'text-emerald-400'}`}
            />
          </div>
          <p className="mt-2 text-3xl font-bold font-mono-tech">{kpis.openRootAlerts}</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {kpis.criticalAlerts} críticas abiertas
          </p>
        </Card>
      </div>

      {/* Main Split: Root Cause Alerts + Site Health */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Alertas Inteligentes (Causa Raíz)</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Las caídas dependientes se agrupan automáticamente bajo el activo raíz.
              </p>
            </div>
            <Link to="/alerts" className="flex items-center gap-1 text-xs text-cyan-400 hover:underline">
              Ver todas <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {rootAlerts.length === 0 ? (
            <div className="radar-elevated flex flex-col items-center justify-center rounded-xl py-10 text-center">
              <CheckCircle2 className="mb-2 h-8 w-8 text-emerald-400" />
              <p className="text-sm font-semibold">Operación Nominal</p>
              <p className="mt-1 max-w-sm text-xs text-[var(--text-muted)]">
                No hay alertas abiertas. Podés probar el motor de correlación cambiando el estado de una UPS o Radioenlace desde la vista de Topología.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {rootAlerts.map((al) => (
                <div
                  key={al.id}
                  className="radar-elevated rounded-xl p-4 transition-colors hover:border-rose-500/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusPill status={al.severity} />
                      <StatusPill status={al.status} />
                      {al.affectedCount > 0 && (
                        <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                          {al.affectedCount} dependientes impactados
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                      {new Date(al.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold">{al.title}</p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{al.message}</p>
                  <div className="mt-3 flex items-center gap-2">
                    {al.status === 'open' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => ackMutation.mutate(al.id)}
                      >
                        Reconocer
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => resolveMutation.mutate(al.id)}
                    >
                      Marcar resuelta
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Salud por Sitio / Nodo</h2>
            {siteSummaries.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                Todavía no hay Sitios cargados.
              </p>
            ) : (
              <div className="space-y-2.5">
                {siteSummaries.map((s) => (
                  <div
                    key={s.id}
                    className="radar-elevated flex items-center justify-between rounded-xl px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{s.name}</p>
                      <p className="text-xs font-mono-tech text-[var(--text-muted)]">
                        {s.code} · {s.totalAssets} activos
                      </p>
                    </div>
                    <StatusPill status={s.health} />
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Distribución por Tecnología</h2>
            {assetsByType.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Sin activos registrados.</p>
            ) : (
              <div className="space-y-2.5">
                {assetsByType.map((item) => {
                  const pct = item.total > 0 ? Math.round((item.online / item.total) * 100) : 100;
                  return (
                    <div key={item.assetType} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium">{item.assetType}</span>
                        <span className="font-mono-tech text-[var(--text-muted)]">
                          {item.online}/{item.total} online
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor:
                              item.offline > 0 ? '#f43f5e' : 'var(--radar-primary)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
