import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, MapPin, Plus, Trash2 } from 'lucide-react';
import { api, type SiteDto } from '@/lib/api';
import { useAuth } from '@/app/AuthContext';
import { Button, Card, Input, Modal, Select, StatusPill } from '@/components/ui';

export function SitesPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [locality, setLocality] = useState('');
  const [address, setAddress] = useState('');
  const [siteType, setSiteType] = useState('node');
  const [notes, setNotes] = useState('');

  const { data: sites = [], isLoading } = useQuery({
    queryKey: ['sites'],
    queryFn: api.getSites,
  });

  const { data: siteDetail } = useQuery({
    queryKey: ['site', selectedSiteId],
    queryFn: () => api.getSite(selectedSiteId!),
    enabled: Boolean(selectedSiteId),
  });

  const createMutation = useMutation({
    mutationFn: api.createSite,
    onSuccess: () => {
      setModalOpen(false);
      setCode('');
      setName('');
      setLocality('');
      setAddress('');
      setNotes('');
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ['sites'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : 'Error creando sitio'),
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteSite,
    onSuccess: () => {
      setSelectedSiteId(null);
      void queryClient.invalidateQueries({ queryKey: ['sites'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      code: code.trim().toUpperCase(),
      name: name.trim(),
      locality: locality.trim() || null,
      address: address.trim() || null,
      siteType,
      notes: notes.trim() || null,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Sitios / Nodos Físicos</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Contenedor geográfico unificado: cada Nodo agrupa sus equipos WiFi, FTTH, Switches, Radios, UPS y Cámaras.
          </p>
        </div>
        {hasPermission('core.sites.write') && (
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Nuevo Sitio / Nodo
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {isLoading ? (
            <Card className="h-40 animate-pulse p-5" />
          ) : sites.length === 0 ? (
            <Card className="p-10 text-center">
              <Building2 className="mx-auto mb-2 h-8 w-8 text-[var(--text-muted)]" />
              <p className="text-sm font-semibold">Aún no registraste Sitios / Nodos</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Creá tu primer Nodo para empezar a alojar activos y vincularlos en la topología.
              </p>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {sites.map((site: SiteDto) => {
                const isSelected = selectedSiteId === site.id;
                const health = (site.offlineCount ?? 0) > 0 ? 'critical' : 'healthy';
                return (
                  <Card
                    key={site.id}
                    className={`cursor-pointer p-4 transition-all hover:border-cyan-500/40 ${
                      isSelected ? 'ring-2 ring-cyan-500/50' : ''
                    }`}
                  >
                    <div onClick={() => setSelectedSiteId(site.id)}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="rounded bg-slate-500/15 px-2 py-0.5 text-[10px] font-mono-tech font-semibold text-cyan-400">
                            {site.code}
                          </span>
                          <h3 className="mt-1.5 text-sm font-semibold">{site.name}</h3>
                        </div>
                        <StatusPill status={health} />
                      </div>
                      <div className="mt-3 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                        <MapPin className="h-3.5 w-3.5" />
                        <span>{site.locality || 'Sin localidad'}</span>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
                        <span className="font-mono-tech">
                          {site.onlineCount ?? 0}/{site.assetCount ?? 0} activos online
                        </span>
                        <span className="capitalize text-[var(--text-muted)]">
                          {site.siteType}
                        </span>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Detail Inspector */}
        <Card className="p-5">
          {!selectedSiteId || !siteDetail ? (
            <div className="py-12 text-center text-xs text-[var(--text-muted)]">
              Seleccioná un Sitio / Nodo para inspeccionar todos sus equipos alojados.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-mono-tech text-cyan-400">
                    {siteDetail.code}
                  </span>
                  <h2 className="text-base font-bold">{siteDetail.name}</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    {siteDetail.address || siteDetail.locality || 'Sin dirección'}
                  </p>
                </div>
                {hasPermission('core.sites.write') && (
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(siteDetail.id)}
                    title="Eliminar Sitio"
                    className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              {siteDetail.notes && (
                <p className="radar-elevated rounded-lg p-3 text-xs text-[var(--text-secondary)]">
                  {siteDetail.notes}
                </p>
              )}

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase text-[var(--text-muted)]">
                  Activos en este Nodo ({siteDetail.assets?.length ?? 0})
                </h3>
                <div className="space-y-2">
                  {(siteDetail.assets ?? []).length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">
                      Sin activos cargados en este nodo.
                    </p>
                  ) : (
                    siteDetail.assets!.map((a) => (
                      <div
                        key={a.id}
                        className="radar-elevated flex items-center justify-between rounded-lg px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">{a.name}</p>
                          <p className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                            {a.assetType} {a.hostOrIp ? `· ${a.hostOrIp}` : ''}
                          </p>
                        </div>
                        <StatusPill status={a.operationalStatus} />
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>

      <Modal open={modalOpen} title="Crear Sitio / Nodo" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Código único"
              placeholder="NODO-SUR"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
            <Select
              label="Tipo de sitio"
              value={siteType}
              onChange={(e) => setSiteType(e.target.value)}
            >
              <option value="datacenter">Data Center</option>
              <option value="node">Nodo Distribución</option>
              <option value="tower">Torre / Radio</option>
              <option value="pop">POP / PoP Fibra</option>
              <option value="branch">Sucursal</option>
              <option value="cabinet">Gabinete Exterior</option>
            </Select>
          </div>
          <Input
            label="Nombre del Sitio"
            placeholder="Nodo Distribución Sur"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Localidad"
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
            />
            <Input
              label="Dirección / Ubicación"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>
          <Input
            label="Notas operativas"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          {formError && (
            <p className="rounded-lg bg-rose-500/10 p-2.5 text-xs text-rose-400">{formError}</p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Guardando...' : 'Crear Sitio'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
