import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, FileText } from 'lucide-react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui';

function SimpleMarkdown({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
      {lines.map((line, i) => {
        if (line.startsWith('# ')) {
          return (
            <h1 key={i} className="pt-2 text-xl font-bold text-[var(--text-primary)]">
              {line.slice(2)}
            </h1>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h2
              key={i}
              className="border-b border-[var(--border-subtle)] pt-4 pb-1 text-base font-bold text-[var(--text-primary)]"
            >
              {line.slice(3)}
            </h2>
          );
        }
        if (line.startsWith('### ')) {
          return (
            <h3 key={i} className="pt-2 text-sm font-semibold text-cyan-400">
              {line.slice(4)}
            </h3>
          );
        }
        if (line.startsWith('> ')) {
          return (
            <blockquote
              key={i}
              className="rounded-r-lg border-l-4 border-cyan-500 bg-cyan-500/10 px-4 py-2 text-xs"
            >
              {line.slice(2)}
            </blockquote>
          );
        }
        if (line.startsWith('- ') || /^\d+\.\s/.test(line)) {
          return (
            <p key={i} className="pl-4">
              • {line.replace(/^(- |\d+\.\s)/, '')}
            </p>
          );
        }
        if (line.trim() === '---') {
          return <hr key={i} className="border-[var(--border-subtle)]" />;
        }
        if (!line.trim()) return <div key={i} className="h-1" />;
        return <p key={i}>{line}</p>;
      })}
    </div>
  );
}

export function HelpCenterPage() {
  const { data: manuals = [], isLoading } = useQuery({
    queryKey: ['help-manuals'],
    queryFn: api.getHelpManuals,
  });

  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedId && manuals.length > 0) {
      setSelectedId(manuals[0].id);
    }
  }, [manuals, selectedId]);

  const { data: manualContent } = useQuery({
    queryKey: ['help-manual-content', selectedId],
    queryFn: () => api.getHelpManualContent(selectedId!),
    enabled: Boolean(selectedId),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Centro de Ayuda Operativo (/ayuda)</h1>
        <p className="text-xs text-[var(--text-muted)]">
          Manuales filtrados automáticamente según los módulos habilitados en la licencia de tu organización.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        <Card className="p-3 space-y-1">
          <p className="px-3 py-1.5 text-[10px] font-semibold uppercase text-[var(--text-muted)]">
            Capítulos Licenciados
          </p>
          {isLoading ? (
            <div className="h-32 animate-pulse" />
          ) : (
            manuals.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedId(m.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                  selectedId === m.id
                    ? 'bg-cyan-500/15 text-cyan-400'
                    : 'text-[var(--text-secondary)] hover:bg-slate-500/10'
                }`}
              >
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{m.title}</span>
              </button>
            ))
          )}
        </Card>

        <Card className="p-6 lg:col-span-3">
          {!manualContent ? (
            <div className="py-12 text-center text-xs text-[var(--text-muted)]">
              <BookOpen className="mx-auto mb-2 h-8 w-8 text-[var(--text-muted)]" />
              Seleccioná un capítulo para leer la guía operativa.
            </div>
          ) : (
            <SimpleMarkdown content={manualContent.content} />
          )}
        </Card>
      </div>
    </div>
  );
}
