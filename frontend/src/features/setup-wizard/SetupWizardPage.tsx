import React, { useState } from 'react';
import { Activity, Check, ChevronRight, Layers, Palette, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/app/AuthContext';
import { Button, Card, Input, Select } from '@/components/ui';

const OPTIONAL_MODULES = [
  { code: 'wifi', name: 'WiFi & Cloud APs', desc: 'Meraki, Aruba, UniFi, GeoWiFi' },
  { code: 'ftth', name: 'FTTH / OLTs Multimarca', desc: 'Huawei, Nokia, ZTE, Furukawa + Auditoría' },
  { code: 'switching', name: 'Switching & Topología', desc: 'SNMP, CDP/LLDP/ARP, RMA Swap' },
  { code: 'radios', name: 'Radios & Backhaul', desc: 'Radioenlaces PtP/PtMP entre Nodos' },
  { code: 'portals', name: 'Portales Cautivos', desc: 'RADIUS, DNS, sesiones y políticas' },
  { code: 'ups', name: 'UPS & Energía', desc: 'SNMP RFC 1628, baterías y cortes' },
  { code: 'cameras', name: 'Cámaras IP & IoT', desc: 'Monitoreo ICMP/HTTP/RTSP/ONVIF' },
  { code: 'external-plant', name: 'Planta Externa / GIS', desc: 'Fibras, Pelos, ODF, Mapas KML' },
  { code: 'reports', name: 'Reportes & BI', desc: 'Exportaciones programadas Excel/PDF' },
];

const COLOR_PRESETS = [
  { name: 'Cyan NOC', primary: '#06b6d4', accent: '#6366f1' },
  { name: 'Emerald Ops', primary: '#10b981', accent: '#0ea5e9' },
  { name: 'Indigo Enterprise', primary: '#6366f1', accent: '#06b6d4' },
  { name: 'Amber Telecom', primary: '#f59e0b', accent: '#ef4444' },
];

export function SetupWizardPage() {
  const { refreshBoot } = useAuth();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [organizationName, setOrganizationName] = useState('Mi Empresa Telecom');
  const [commercialName, setCommercialName] = useState('RADAR NOC');
  const [slug, setSlug] = useState('mi-empresa');
  const [primaryColor, setPrimaryColor] = useState('#06b6d4');
  const [accentColor, setAccentColor] = useState('#6366f1');
  const [language, setLanguage] = useState<'es' | 'en' | 'pt'>('es');
  const [timezone, setTimezone] = useState('America/Argentina/Buenos_Aires');

  const [enabledModules, setEnabledModules] = useState<string[]>([
    'wifi',
    'ftth',
    'switching',
    'radios',
    'ups',
  ]);

  const [adminFullName, setAdminFullName] = useState('Administrador Principal');
  const [adminUsername, setAdminUsername] = useState('admin');
  const [adminEmail, setAdminEmail] = useState('admin@empresa.local');
  const [adminPassword, setAdminPassword] = useState('');
  const [seedSampleTopology, setSeedSampleTopology] = useState(true);

  const toggleModule = (code: string) => {
    setEnabledModules((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.initializeSetup({
        organizationName,
        commercialName,
        slug: slug.toLowerCase().trim(),
        primaryColor,
        accentColor,
        timezone,
        language,
        enabledModules: ['core', ...enabledModules],
        adminFullName,
        adminUsername: adminUsername.trim(),
        adminEmail: adminEmail.trim(),
        adminPassword,
        seedSampleTopology,
      });
      await refreshBoot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al inicializar RADAR');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
      <div className="w-full max-w-3xl space-y-6">
        {/* Header */}
        <div className="flex flex-col items-center text-center">
          <div
            className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-xl"
            style={{ backgroundColor: primaryColor }}
          >
            <Activity className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            Asistente de Instalación Inicial · {commercialName || 'RADAR'}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Configurá tu instancia autónoma de RADAR en menos de 2 minutos. Sin editar archivos ni código.
          </p>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { n: 1, label: 'Marca Blanca', icon: Palette },
            { n: 2, label: 'Módulos & Licencia', icon: Layers },
            { n: 3, label: 'SuperAdmin', icon: ShieldCheck },
          ].map((s) => {
            const Icon = s.icon;
            const active = step === s.n;
            const done = step > s.n;
            return (
              <div
                key={s.n}
                className={`radar-surface flex items-center gap-2.5 rounded-xl px-4 py-3 text-xs font-medium ${
                  active ? 'ring-2 ring-cyan-500/60' : ''
                }`}
              >
                <div
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
                  style={{ backgroundColor: active || done ? primaryColor : '#334155' }}
                >
                  {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </div>
                <span className="truncate">{s.label}</span>
              </div>
            );
          })}
        </div>

        <Card className="p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            {step === 1 && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Nombre de la Organización / ISP"
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    required
                  />
                  <Input
                    label="Nombre Comercial (Marca Blanca)"
                    value={commercialName}
                    onChange={(e) => setCommercialName(e.target.value)}
                    required
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <Input
                    label="Identificador (Slug)"
                    value={slug}
                    onChange={(e) =>
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
                    }
                    placeholder="mi-isp"
                    required
                  />
                  <Select
                    label="Idioma por defecto"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as 'es' | 'en' | 'pt')}
                  >
                    <option value="es">Español</option>
                    <option value="en">English</option>
                    <option value="pt">Português</option>
                  </Select>
                  <Input
                    label="Zona horaria"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <span className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
                    Paleta de Marca Blanca (vista previa en vivo)
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          setPrimaryColor(preset.primary);
                          setAccentColor(preset.accent);
                        }}
                        className="radar-elevated flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs hover:border-cyan-500/40 cursor-pointer"
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: preset.primary }}
                        />
                        {preset.name}
                      </button>
                    ))}
                    <label className="radar-elevated flex items-center gap-2 rounded-lg px-3 py-1 text-xs cursor-pointer">
                      <span>Primario</span>
                      <input
                        type="color"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="h-5 w-6 cursor-pointer bg-transparent"
                      />
                    </label>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="button" onClick={() => setStep(2)}>
                    Siguiente: Módulos
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <p className="text-xs text-[var(--text-muted)]">
                  <strong>RADAR Core</strong> viene siempre habilitado. Seleccioná los módulos adicionales que quieras activar en la licencia inicial (podés cambiarlos en cualquier momento desde Administración):
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {OPTIONAL_MODULES.map((m) => {
                    const active = enabledModules.includes(m.code);
                    return (
                      <button
                        key={m.code}
                        type="button"
                        onClick={() => toggleModule(m.code)}
                        className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-cyan-500/60 bg-cyan-500/10'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-slate-500'
                        }`}
                      >
                        <div
                          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border text-white"
                          style={
                            active
                              ? { backgroundColor: primaryColor, borderColor: primaryColor }
                              : { borderColor: '#475569' }
                          }
                        >
                          {active && <Check className="h-3.5 w-3.5" />}
                        </div>
                        <div>
                          <p className="text-xs font-semibold">{m.name}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">{m.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-between pt-2">
                  <Button type="button" variant="secondary" onClick={() => setStep(1)}>
                    Volver
                  </Button>
                  <Button type="button" onClick={() => setStep(3)}>
                    Siguiente: SuperAdmin
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Nombre completo"
                    value={adminFullName}
                    onChange={(e) => setAdminFullName(e.target.value)}
                    required
                  />
                  <Input
                    label="Usuario administrador"
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Correo electrónico"
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    required
                  />
                  <Input
                    label="Contraseña (mínimo 10 caracteres)"
                    type="password"
                    minLength={10}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Ej: RadarSeguro2026!"
                    required
                  />
                </div>

                <label className="radar-elevated flex items-start gap-3 rounded-xl p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={seedSampleTopology}
                    onChange={(e) => setSeedSampleTopology(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-cyan-500"
                  />
                  <div>
                    <p className="text-xs font-semibold">
                      Precargar topología genérica de demostración (recomendado para evaluación)
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Crea 2 Nodos genéricos con UPS, Switches, OLT, Radioenlace PtP, AP WiFi y Cámara IP enlazados por <code className="font-mono-tech">AssetLinks</code> (usando IPs RFC 5737) para probar el motor de Causa Raíz de inmediato.
                    </p>
                  </div>
                </label>

                {error && (
                  <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
                    {error}
                  </div>
                )}

                <div className="flex justify-between pt-2">
                  <Button type="button" variant="secondary" onClick={() => setStep(2)}>
                    Volver
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? 'Inicializando RADAR...' : 'Finalizar Instalación'}
                  </Button>
                </div>
              </div>
            )}
          </form>
        </Card>
      </div>
    </div>
  );
}
