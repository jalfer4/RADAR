import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GitFork, Link2, Plus, Power, Trash2, Zap } from 'lucide-react';
import { api, type AssetDto, type AssetLinkDto } from '@/lib/api';
import { useAuth } from '@/app/AuthContext';
import { Button, Card, Input, Modal, Select, StatusPill } from '@/components/ui';

const ASSET_TYPE_OPTIONS = [
  'Ups',
  'Switch',
  'Olt',
  'RadioLink',
  'WifiAp',
  'Camera',
  'Portal',
  'FiberNode',
  'Router',
  'Server',
];

const LINK_TYPE_STYLES: Record<string, { color: string; label: string }> = {
  PoweredBy: { color: '#f59e0b', label: 'PoweredBy (Energía)' },
  UplinkVia: { color: '#06b6d4', label: 'UplinkVia (Transporte)' },
  ConnectedTo: { color: '#6366f1', label: 'ConnectedTo (Puerto)' },
  HostedOn: { color: '#10b981', label: 'HostedOn (Alojado)' },
};

const LAYER_ORDER: Record<string, number> = {
  Ups: 0,
  Router: 1,
  Switch: 1,
  RadioLink: 2,
  FiberNode: 2,
  Olt: 2,
  Server: 2,
  WifiAp: 3,
  Camera: 3,
  Portal: 3,
};

export function TopologyPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();

  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Asset form
  const [siteId, setSiteId] = useState('');
  const [assetType, setAssetType] = useState('Switch');
  const [name, setName] = useState('');
  const [hostOrIp, setHostOrIp] = useState('');
  const [vendor, setVendor] = useState('');
  const [model, setModel] = useState('');

  // Link form
  const [sourceAssetId, setSourceAssetId] = useState('');
  const [targetAssetId, setTargetAssetId] = useState('');
  const [linkType, setLinkType] = useState<'ConnectedTo' | 'PoweredBy' | 'UplinkVia' | 'HostedOn'>('ConnectedTo');
  const [sourcePort, setSourcePort] = useState('');
  const [targetPort, setTargetPort] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['topology'],
    queryFn: api.getTopologyGraph,
  });

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['topology'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['sites'] });
  };

  const createAssetMut = useMutation({
    mutationFn: api.createAsset,
    onSuccess: () => {
      setAssetModalOpen(false);
      setName('');
      setHostOrIp('');
      setVendor('');
      setModel('');
      setErrorMsg(null);
      refreshAll();
    },
    onError: (e) => setErrorMsg(e instanceof Error ? e.message : 'Error creando activo'),
  });

  const createLinkMut = useMutation({
    mutationFn: api.createAssetLink,
    onSuccess: () => {
      setLinkModalOpen(false);
      setSourcePort('');
      setTargetPort('');
      setErrorMsg(null);
      refreshAll();
    },
    onError: (e) => setErrorMsg(e instanceof Error ? e.message : 'Error creando vínculo'),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.updateAssetStatus(id, status),
    onSuccess: refreshAll,
  });

  const deleteAssetMut = useMutation({
    mutationFn: api.deleteAsset,
    onSuccess: () => {
      setSelectedAssetId(null);
      refreshAll();
    },
  });

  const deleteLinkMut = useMutation({
    mutationFn: api.deleteAssetLink,
    onSuccess: refreshAll,
  });

  const nodes = data?.nodes ?? [];
  const edges = data?.edges ?? [];
  const sites = data?.sites ?? [];

  // Layout en capas jerárquicas (Energía -> Core/Switch -> Transporte/OLT -> Acceso WiFi/Cámaras)
  const positionedNodes = useMemo(() => {
    const layers = new Map<number, AssetDto[]>();
    for (const node of nodes) {
      const layer = LAYER_ORDER[node.assetType] ?? 2;
      const list = layers.get(layer) ?? [];
      list.push(node);
      layers.set(layer, list);
    }

    const coords = new Map<string, { x: number; y: number; node: AssetDto }>();
    const layerY = [70, 185, 300, 415];
    const width = 900;

    for (let l = 0; l < 4; l++) {
      const list = layers.get(l) ?? [];
      const spacing = width / Math.max(list.length + 1, 2);
      list.forEach((node, idx) => {
        coords.set(node.id, {
          x: Math.round(spacing * (idx + 1)),
          y: layerY[l],
          node,
        });
      });
    }
    return coords;
  }, [nodes]);

  const selectedAsset = nodes.find((n) => n.id === selectedAssetId) ?? nodes[0] ?? null;

  const relatedLinks = selectedAsset
    ? edges.filter(
        (e) => e.sourceAssetId === selectedAsset.id || e.targetAssetId === selectedAsset.id,
      )
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            Topología Unificada &amp; Activos (<code className="font-mono-tech">AssetLinks</code>)
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Modelo transversal <code className="font-mono-tech">Site → Asset → AssetLinks</code>. Cambiá el estado de un activo raíz (ej. UPS o Radioenlace) para ver la correlación RCA en tiempo real.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasPermission('core.links.write') && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setErrorMsg(null);
                setSourceAssetId(nodes[0]?.id ?? '');
                setTargetAssetId(nodes[1]?.id ?? '');
                setLinkModalOpen(true);
              }}
              disabled={nodes.length < 2}
            >
              <Link2 className="h-3.5 w-3.5" />
              Vincular Activos
            </Button>
          )}
          {hasPermission('core.assets.write') && (
            <Button
              size="sm"
              onClick={() => {
                setErrorMsg(null);
                setSiteId(sites[0]?.id ?? '');
                setAssetModalOpen(true);
              }}
              disabled={sites.length === 0}
            >
              <Plus className="h-3.5 w-3.5" />
              Nuevo Activo
            </Button>
          )}
        </div>
      </div>

      {/* Interactive SVG Graph + Inspector */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
            <span className="flex items-center gap-2 text-xs font-semibold">
              <GitFork className="h-4 w-4 text-cyan-400" />
              Grafo de Dependencias ({nodes.length} activos · {edges.length} vínculos)
            </span>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
              {Object.entries(LINK_TYPE_STYLES).map(([k, v]) => (
                <span key={k} className="flex items-center gap-1.5">
                  <span className="h-2 w-4 rounded-full" style={{ backgroundColor: v.color }} />
                  {k}
                </span>
              ))}
            </div>
          </div>

          {isLoading ? (
            <div className="h-[460px] animate-pulse" />
          ) : nodes.length === 0 ? (
            <div className="flex h-[360px] flex-col items-center justify-center p-6 text-center">
              <GitFork className="mb-2 h-8 w-8 text-[var(--text-muted)]" />
              <p className="text-sm font-semibold">Sin activos en la topología</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Creá al menos un Sitio y registrá tus equipos (UPS, Switches, OLTs, Radios, APs) para visualizar el grafo.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto bg-[#060b16] p-2">
              <svg viewBox="0 0 900 480" className="h-[460px] w-full min-w-[680px]">
                <defs>
                  <marker
                    id="arrow-head"
                    markerWidth="8"
                    markerHeight="6"
                    refX="8"
                    refY="3"
                    orient="auto"
                  >
                    <polygon points="0 0, 8 3, 0 6" fill="#64748b" />
                  </marker>
                </defs>

                {/* Subtle grid lines */}
                {[70, 185, 300, 415].map((y, idx) => (
                  <g key={y}>
                    <line x1="20" y1={y} x2="880" y2={y} stroke="#1e293b" strokeDasharray="4 4" />
                    <text x="12" y={y - 12} fill="#475569" fontSize="10" fontFamily="JetBrains Mono">
                      {['ENERGÍA', 'CORE / SWITCH', 'TRANSPORTE / OLT', 'ACCESO / BORDE'][idx]}
                    </text>
                  </g>
                ))}

                {/* Edges */}
                {edges.map((edge: AssetLinkDto) => {
                  const s = positionedNodes.get(edge.sourceAssetId);
                  const t = positionedNodes.get(edge.targetAssetId);
                  if (!s || !t) return null;
                  const style = LINK_TYPE_STYLES[edge.linkType] ?? { color: '#64748b' };
                  const midX = (s.x + t.x) / 2;
                  const midY = (s.y + t.y) / 2;
                  return (
                    <g key={edge.id}>
                      <line
                        x1={s.x}
                        y1={s.y + 22}
                        x2={t.x}
                        y2={t.y - 22}
                        stroke={style.color}
                        strokeWidth={2}
                        strokeOpacity={0.75}
                        markerEnd="url(#arrow-head)"
                      />
                      {(edge.sourcePort || edge.targetPort) && (
                        <text
                          x={midX}
                          y={midY}
                          fill="#94a3b8"
                          fontSize="9"
                          textAnchor="middle"
                          fontFamily="JetBrains Mono"
                        >
                          {edge.sourcePort || ''}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Nodes */}
                {Array.from(positionedNodes.values()).map(({ x, y, node }) => {
                  const isSelected = selectedAsset?.id === node.id;
                  const strokeColor =
                    node.operationalStatus === 'offline'
                      ? '#f43f5e'
                      : node.operationalStatus === 'degraded'
                        ? '#f59e0b'
                        : isSelected
                          ? '#06b6d4'
                          : '#334155';
                  const dotColor =
                    node.operationalStatus === 'offline'
                      ? '#f43f5e'
                      : node.operationalStatus === 'degraded'
                        ? '#f59e0b'
                        : '#10b981';
                  return (
                    <g
                      key={node.id}
                      transform={`translate(${x - 74}, ${y - 24})`}
                      onClick={() => setSelectedAssetId(node.id)}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect
                        width="148"
                        height="48"
                        rx="10"
                        fill={isSelected ? '#162544' : '#0f172a'}
                        stroke={strokeColor}
                        strokeWidth={isSelected ? 2.5 : 1.5}
                      />
                      <circle cx="14" cy="16" r="4.5" fill={dotColor} />
                      <text
                        x="25"
                        y="19"
                        fill="#f1f5f9"
                        fontSize="11"
                        fontWeight="600"
                        fontFamily="Inter, sans-serif"
                      >
                        {node.name.length > 16 ? `${node.name.slice(0, 15)}…` : node.name}
                      </text>
                      <text
                        x="14"
                        y="35"
                        fill="#94a3b8"
                        fontSize="9.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {node.assetType} {node.hostOrIp ? `· ${node.hostOrIp}` : ''}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </Card>

        {/* Selected Asset Inspector + RCA Test Controls */}
        <Card className="p-5">
          {!selectedAsset ? (
            <p className="py-12 text-center text-xs text-[var(--text-muted)]">
              Seleccioná un activo en el grafo para ver sus atributos y vínculos.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[10px] font-mono-tech font-semibold text-cyan-400">
                    {selectedAsset.assetType}
                  </span>
                  <h2 className="mt-1.5 text-base font-bold">{selectedAsset.name}</h2>
                  <p className="text-xs font-mono-tech text-[var(--text-muted)]">
                    {selectedAsset.hostOrIp || 'Sin IP'} · {selectedAsset.siteName}
                  </p>
                </div>
                <StatusPill status={selectedAsset.operationalStatus} />
              </div>

              <div className="radar-elevated grid grid-cols-2 gap-2 rounded-xl p-3 text-xs">
                <div>
                  <span className="text-[10px] text-[var(--text-muted)]">Fabricante</span>
                  <p className="font-medium">{selectedAsset.vendor || '—'}</p>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--text-muted)]">Modelo</span>
                  <p className="font-medium">{selectedAsset.model || '—'}</p>
                </div>
              </div>

              {hasPermission('core.assets.write') && (
                <div className="space-y-2 rounded-xl border border-cyan-500/25 bg-cyan-500/5 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-400">
                    <Zap className="h-3.5 w-3.5" />
                    Control Operativo / Prueba de Causa Raíz (RCA)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant={selectedAsset.operationalStatus === 'online' ? 'primary' : 'secondary'}
                      onClick={() =>
                        statusMut.mutate({ id: selectedAsset.id, status: 'online' })
                      }
                      disabled={statusMut.isPending}
                    >
                      Online
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        statusMut.mutate({ id: selectedAsset.id, status: 'degraded' })
                      }
                      disabled={statusMut.isPending}
                    >
                      Degradado
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() =>
                        statusMut.mutate({ id: selectedAsset.id, status: 'offline' })
                      }
                      disabled={statusMut.isPending}
                    >
                      <Power className="h-3.5 w-3.5" />
                      Simular Caída
                    </Button>
                  </div>
                </div>
              )}

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase text-[var(--text-muted)]">
                  Relaciones AssetLinks ({relatedLinks.length})
                </h3>
                <div className="space-y-2">
                  {relatedLinks.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">Sin vínculos registrados.</p>
                  ) : (
                    relatedLinks.map((lnk) => {
                      const isSource = lnk.sourceAssetId === selectedAsset.id;
                      const other = nodes.find(
                        (n) => n.id === (isSource ? lnk.targetAssetId : lnk.sourceAssetId),
                      );
                      return (
                        <div
                          key={lnk.id}
                          className="radar-elevated flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {isSource ? '→ Provee a: ' : '← Depende de: '}
                              <strong>{other?.name ?? 'Desconocido'}</strong>
                            </p>
                            <p className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                              {lnk.linkType}
                              {lnk.sourcePort ? ` · ${lnk.sourcePort}` : ''}
                            </p>
                          </div>
                          {hasPermission('core.links.write') && (
                            <button
                              type="button"
                              onClick={() => deleteLinkMut.mutate(lnk.id)}
                              className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {hasPermission('core.assets.write') && (
                <div className="border-t border-[var(--border-subtle)] pt-3">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-400 hover:bg-rose-500/10"
                    onClick={() => deleteAssetMut.mutate(selectedAsset.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Eliminar Activo
                  </Button>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Asset Modal */}
      <Modal
        open={assetModalOpen}
        title="Registrar Activo Base (ADN Core)"
        onClose={() => setAssetModalOpen(false)}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createAssetMut.mutate({
              siteId,
              assetType,
              name: name.trim(),
              hostOrIp: hostOrIp.trim() || null,
              vendor: vendor.trim() || null,
              model: model.trim() || null,
              operationalStatus: 'online',
            });
          }}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Sitio / Nodo"
              value={siteId}
              onChange={(e) => setSiteId(e.target.value)}
              required
            >
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </Select>
            <Select
              label="Tipo de Activo"
              value={assetType}
              onChange={(e) => setAssetType(e.target.value)}
            >
              {ASSET_TYPE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Nombre del equipo"
              placeholder="SW-NODO-02"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              label="IP / Hostname"
              placeholder="198.51.100.75"
              value={hostOrIp}
              onChange={(e) => setHostOrIp(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Fabricante"
              placeholder="Cisco / Huawei / Ubiquiti"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
            />
            <Input
              label="Modelo"
              value={model}
              onChange={(e) => setModel(e.target.value)}
            />
          </div>
          {errorMsg && (
            <p className="rounded-lg bg-rose-500/10 p-2.5 text-xs text-rose-400">{errorMsg}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setAssetModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={createAssetMut.isPending}>
              Guardar Activo
            </Button>
          </div>
        </form>
      </Modal>

      {/* AssetLink Modal */}
      <Modal
        open={linkModalOpen}
        title="Crear Relación en AssetLinks"
        onClose={() => setLinkModalOpen(false)}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createLinkMut.mutate({
              sourceAssetId,
              targetAssetId,
              linkType,
              sourcePort: sourcePort.trim() || null,
              targetPort: targetPort.trim() || null,
            });
          }}
          className="space-y-4"
        >
          <Select
            label="Activo Padre / Proveedor (Origen)"
            value={sourceAssetId}
            onChange={(e) => setSourceAssetId(e.target.value)}
            required
          >
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name} ({n.assetType})
              </option>
            ))}
          </Select>
          <Select
            label="Tipo de Relación"
            value={linkType}
            onChange={(e) =>
              setLinkType(e.target.value as 'ConnectedTo' | 'PoweredBy' | 'UplinkVia' | 'HostedOn')
            }
          >
            {Object.entries(LINK_TYPE_STYLES).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
          <Select
            label="Activo Hijo / Dependiente (Destino)"
            value={targetAssetId}
            onChange={(e) => setTargetAssetId(e.target.value)}
            required
          >
            {nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name} ({n.assetType})
              </option>
            ))}
          </Select>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Puerto Origen (opcional)"
              placeholder="Gi1/0/5"
              value={sourcePort}
              onChange={(e) => setSourcePort(e.target.value)}
            />
            <Input
              label="Puerto Destino (opcional)"
              placeholder="PoE-In"
              value={targetPort}
              onChange={(e) => setTargetPort(e.target.value)}
            />
          </div>
          {errorMsg && (
            <p className="rounded-lg bg-rose-500/10 p-2.5 text-xs text-rose-400">{errorMsg}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setLinkModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={createLinkMut.isPending}>
              Crear Vínculo
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
