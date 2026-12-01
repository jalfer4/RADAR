import React, { useState } from 'react';
import { Activity, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/app/AuthContext';
import { Button, Card, Input } from '@/components/ui';

export function LoginPage() {
  const { tenant, login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const brandName = tenant?.commercialName || 'RADAR';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-[var(--bg-canvas)] lg:grid-cols-2">
      {/* Left Hero Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-[var(--border-subtle)] bg-[#050a14] p-12 text-slate-100 lg:flex">
        <div
          className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full opacity-20 blur-3xl"
          style={{ backgroundColor: 'var(--radar-primary)' }}
        />
        <div
          className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full opacity-15 blur-3xl"
          style={{ backgroundColor: 'var(--radar-accent)' }}
        />

        <div className="relative flex items-center gap-3">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-lg"
            style={{ backgroundColor: 'var(--radar-primary)' }}
          >
            <Activity className="h-6 w-6" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">{brandName}</p>
            <p className="text-xs text-slate-400">
              Real-time Asset Discovery, Alerting &amp; Response
            </p>
          </div>
        </div>

        <div className="relative space-y-4">
          <h2 className="text-3xl leading-tight font-bold">
            Control unificado de tu red e infraestructura crítica en tiempo real.
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-slate-400">
            Topología transversal con correlación automática de Causa Raíz (RCA), aislamiento Multi-Tenant Zero Trust y arquitectura modular lista para escalar.
          </p>
          <div className="grid max-w-md grid-cols-2 gap-3 pt-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
              <p className="text-xs font-semibold text-cyan-400">Zero Trust Auth</p>
              <p className="mt-1 text-[11px] text-slate-400">
                JWT en memoria + Refresh Cookie HttpOnly rotativo y auditoría inmutable.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
              <p className="text-xs font-semibold text-indigo-400">Topología + RCA</p>
              <p className="mt-1 text-[11px] text-slate-400">
                Grafo universal Site → Asset → AssetLinks con alertas inteligentes.
              </p>
            </div>
          </div>
        </div>

        <div className="relative flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span>Sesión protegida · Cifrado AES-256-GCM en reposo</span>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-3 lg:hidden">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: 'var(--radar-primary)' }}
            >
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <p className="font-bold">{brandName}</p>
              <p className="text-xs text-[var(--text-muted)]">RADAR Platform</p>
            </div>
          </div>

          <Card className="p-7">
            <div className="mb-6">
              <h1 className="text-xl font-bold">Iniciar sesión</h1>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Ingresá tus credenciales de operador o administrador.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Usuario"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                autoComplete="username"
                required
              />
              <Input
                label="Contraseña"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
                autoComplete="current-password"
                required
              />

              {error && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                <Lock className="h-4 w-4" />
                {loading ? 'Validando acceso...' : 'Entrar a la Consola'}
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
