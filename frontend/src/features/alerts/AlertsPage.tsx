import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/app/AuthContext';
import { Button, Card, StatusPill } from '@/components/ui';

export function AlertsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'open' | 'acknowledged' | 'resolved'>('all');

  const { data: alerts = [], isLoading } = useQuery({
    queryKey: ['alerts', filter],
    queryFn: () => api.getAlerts(filter),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const ackMut = useMutation({ mutationFn: api.acknowledgeAlert, onSuccess: invalidate });
  const resolveMut = useMutation({ mutationFn: api.resolveAlert, onSuccess: invalidate });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Alertas &amp; Correlación RCA</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Consola centralizada con agrupación por Causa Raíz sobre <code className="font-mono-tech">AssetLinks</code>.
          </p>
        </div>
        <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
          {(['all', 'open', 'acknowledged', 'resolved'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                filter === tab
                  ? 'bg-cyan-500/15 text-cyan-400'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab === 'all'
                ? 'Todas'
                : tab === 'open'
                  ? 'Abiertas'
                  : tab === 'acknowledged'
                    ? 'Reconocidas'
                    : 'Resueltas'}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Card className="h-40 animate-pulse p-5" />
      ) : alerts.length === 0 ? (
        <Card className="p-12 text-center">
          <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-400" />
          <p className="text-sm font-semibold">Sin alertas en este filtro</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Cuando se detecte una caída o degradación en un activo, aparecerá aquí instantáneamente vía Socket.IO.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {alerts.map((al) => (
            <Card key={al.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={al.severity} />
                    <StatusPill status={al.status} />
                    {al.siteName && (
                      <span className="rounded bg-slate-500/15 px-2 py-0.5 text-[11px] font-mono-tech text-[var(--text-secondary)]">
                        {al.siteName}
                      </span>
                    )}
                    {al.affectedCount > 0 && (
                      <span className="flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
                        <ShieldAlert className="h-3 w-3" />
                        RCA · {al.affectedCount} dependientes
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold">{al.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)]">{al.message}</p>
                  <p className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                    Detectada: {new Date(al.createdAt).toLocaleString()}
                    {al.acknowledgedBy ? ` · Reconocida por ${al.acknowledgedBy}` : ''}
                    {al.resolvedAt ? ` · Resuelta: ${new Date(al.resolvedAt).toLocaleString()}` : ''}
                  </p>
                </div>

                {hasPermission('core.alerts.manage') && al.status !== 'resolved' && (
                  <div className="flex items-center gap-2">
                    {al.status === 'open' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => ackMut.mutate(al.id)}
                      >
                        Reconocer
                      </Button>
                    )}
                    <Button size="sm" onClick={() => resolveMut.mutate(al.id)}>
                      Resolver
                    </Button>
                  </div>
                )}
              </div>

              {al.correlatedChildren && al.correlatedChildren.length > 0 && (
                <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                  <p className="mb-2 text-[11px] font-semibold text-[var(--text-muted)]">
                    Alertas dependientes agrupadas bajo esta causa raíz:
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {al.correlatedChildren.map((child) => (
                      <div
                        key={child.id}
                        className="radar-elevated flex items-center justify-between rounded-lg px-3 py-2 text-xs"
                      >
                        <span className="truncate">{child.assetName || child.title}</span>
                        <StatusPill status={child.status} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
