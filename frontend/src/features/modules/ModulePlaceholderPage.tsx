import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Layers, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api';
import { Button, Card, StatusPill } from '@/components/ui';

const MODULE_META: Record<
  string,
  { title: string; stage: string; assetType: string; description: string }
> = {
  wifi: {
    title: 'WiFi & Cloud APs (Meraki / Aruba / UniFi)',
    stage: 'Etapa 2',
    assetType: 'WifiAp',
    description:
      'Gestión de APs, Cisco Meraki Dashboard API, clientes conectados/bloqueados y mapa GeoWiFi.',
  },
  ftth: {
    title: 'FTTH / OLTs Multimarca & Auditoría Comercial',
    stage: 'Etapa 3',
    assetType: 'Olt',
    description:
      'Drivers Huawei, Nokia, ZTE, Furukawa, Zhone, VSOL, telemetría óptica y Auditoría de Discrepancias.',
  },
  switching: {
    title: 'Switching, Interfaces & Topología CDP/LLDP',
    stage: 'Etapa 4',
    assetType: 'Switch',
    description:
      'Monitoreo SNMP v2c/v3, detección de flapping, auto-descubrimiento y RMA Swap.',
  },
  radios: {
    title: 'Radios & Backhaul Inalámbrico (PtP / PtMP)',
    stage: 'Etapa 5',
    assetType: 'RadioLink',
    description:
      'Señal RSSI/CINR, modulación, capacidad Tx/Rx y enlaces Nodo A ↔ Nodo B en AssetLinks.',
  },
  ups: {
    title: 'UPS & Monitoreo de Energía',
    stage: 'Etapa 6',
    assetType: 'Ups',
    description: 'SNMP RFC 1628, autonomía de baterías y cortes de red eléctrica con RCA.',
  },
  cameras: {
    title: 'Cámaras IP & Periféricos IoT',
    stage: 'Etapa 6',
    assetType: 'Camera',
    description: 'Disponibilidad ICMP/HTTP/RTSP/ONVIF estrictamente separada de Switching.',
  },
};

export function ModulePlaceholderPage() {
  const { moduleCode = 'wifi' } = useParams();
  const meta = MODULE_META[moduleCode] ?? MODULE_META.wifi;

  const { data: assets = [] } = useQuery({
    queryKey: ['assets-by-module', meta.assetType],
    queryFn: api.getAssets,
  });

  const matchingAssets = assets.filter((a) => a.assetType === meta.assetType);

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-400">
              <Layers className="h-3.5 w-3.5" />
              Módulo Licenciado · Planificado para {meta.stage}
            </span>
            <h1 className="text-xl font-bold">{meta.title}</h1>
            <p className="max-w-2xl text-sm text-[var(--text-muted)]">{meta.description}</p>
          </div>
          <Link to="/topology">
            <Button size="sm" variant="secondary">
              Gestionar en Topología Core
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold">
          Activos `{meta.assetType}` ya registrados en RADAR Core ({matchingAssets.length})
        </h2>
        {matchingAssets.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Todavía no hay equipos de este tipo cargados en el inventario base. Podés registrarlos desde Topología &amp; Activos.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {matchingAssets.map((a) => (
              <div
                key={a.id}
                className="radar-elevated flex items-center justify-between rounded-xl px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold">{a.name}</p>
                  <p className="text-xs font-mono-tech text-[var(--text-muted)]">
                    {a.hostOrIp || 'Sin IP'} · {a.siteName}
                  </p>
                </div>
                <StatusPill status={a.operationalStatus} />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
