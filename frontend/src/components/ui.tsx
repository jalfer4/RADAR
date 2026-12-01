import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { X } from 'lucide-react';

export function cn(...inputs: Array<string | undefined | null | false>) {
  return twMerge(clsx(inputs));
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'radar-surface rounded-xl shadow-sm transition-colors',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-cyan-500/40';
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-sm',
  };
  const variants = {
    primary: 'text-white shadow-sm hover:brightness-110',
    secondary:
      'radar-elevated text-[var(--text-primary)] hover:border-cyan-500/40',
    ghost: 'text-[var(--text-secondary)] hover:bg-slate-500/10',
    danger: 'bg-rose-600 text-white hover:bg-rose-500 shadow-sm',
  };

  return (
    <button
      style={
        variant === 'primary'
          ? { backgroundColor: 'var(--radar-primary)' }
          : undefined
      }
      className={cn(base, sizes[size], variants[variant], className)}
      {...props}
    />
  );
}

export function StatusPill({
  status,
}: {
  status: string;
}) {
  const styles: Record<string, string> = {
    online: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    healthy: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    resolved: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    degraded: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    warning: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    acknowledged: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    offline: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    critical: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    open: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    maintenance: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
    info: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
    unknown: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  };

  const labels: Record<string, string> = {
    online: 'Online',
    healthy: 'Saludable',
    degraded: 'Degradado',
    offline: 'Offline',
    critical: 'Crítico',
    warning: 'Advertencia',
    info: 'Info',
    open: 'Abierta',
    acknowledged: 'Reconocida',
    resolved: 'Resuelta',
    maintenance: 'Mantenimiento',
    unknown: 'Desconocido',
  };

  const dotColor: Record<string, string> = {
    online: 'bg-emerald-400',
    healthy: 'bg-emerald-400',
    resolved: 'bg-emerald-400',
    degraded: 'bg-amber-400',
    warning: 'bg-amber-400',
    acknowledged: 'bg-amber-400',
    offline: 'bg-rose-400 animate-pulse',
    critical: 'bg-rose-400 animate-pulse',
    open: 'bg-rose-400 animate-pulse',
    maintenance: 'bg-indigo-400',
    info: 'bg-cyan-400',
    unknown: 'bg-slate-400',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        styles[status] ?? styles.unknown,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', dotColor[status] ?? dotColor.unknown)} />
      {labels[status] ?? status}
    </span>
  );
}

export function Input({
  label,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="block text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </span>
      )}
      <input
        className={cn(
          'w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20',
          className,
        )}
        {...props}
      />
    </label>
  );
}

export function Select({
  label,
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="block text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </span>
      )}
      <select
        className={cn(
          'w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20',
          className,
        )}
        {...props}
      >
        {children}
      </select>
    </label>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="radar-surface w-full max-w-lg rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <h3 className="text-base font-semibold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-slate-500/10 hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
