import { AlertCircle, CheckCircle2, Loader2, CircleDashed } from 'lucide-react';
import type { AgentId, PipelineState } from '../types/agents.ts';

interface PipelineBarProps {
  pipeline: PipelineState;
  activeTab: AgentId;
  onSelectTab: (tab: AgentId) => void;
  hasAnyOutput: boolean;
}

const AGENT_STEPS: Array<{
  id: AgentId;
  number: string;
  shortTitle: string;
  role: string;
}> = [
  {
    id: 'extractor',
    number: '01',
    shortTitle: 'Pengekstrak Fakta',
    role: 'Fakta, angka, tanggal & entitas',
  },
  {
    id: 'analyst',
    number: '02',
    shortTitle: 'Analis Kontradiksi',
    role: 'Benang merah & konflik data',
  },
  {
    id: 'writer',
    number: '03',
    shortTitle: 'Penulis Sintesis',
    role: 'Draf master terstruktur',
  },
  {
    id: 'auditor',
    number: '04',
    shortTitle: 'Auditor Akurasi',
    role: 'Verifikasi fakta & sitasi',
  },
];

function formatDuration(ms?: number): string {
  if (!ms || ms < 0) return '';
  return `${(ms / 1000).toFixed(1)} dtk`;
}

export function PipelineBar({
  pipeline,
  activeTab,
  onSelectTab,
  hasAnyOutput,
}: PipelineBarProps) {
  return (
    <section
      id="pipeline-section"
      aria-label="Alur Kerja Pipeline 4 Agen AI"
      className="bg-[#FBF9F5] border-b border-[#E5DFD3]"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#EAE4D9]">
          {AGENT_STEPS.map((step) => {
            const state = pipeline[step.id];
            const isActive = activeTab === step.id;
            const isRunning = state.status === 'running';
            const isCompleted = state.status === 'completed';
            const isError = state.status === 'error';

            let statusText = 'Menunggu';
            let statusColor = 'text-[#64748B]';
            let StatusIcon = CircleDashed;

            if (isRunning) {
              statusText = 'Sedang bekerja...';
              statusColor = 'text-[#1E3A5F]';
              StatusIcon = Loader2;
            } else if (isCompleted) {
              statusText = state.durationMs
                ? `Selesai · ${formatDuration(state.durationMs)}`
                : 'Selesai';
              statusColor = 'text-[#166534]';
              StatusIcon = CheckCircle2;
            } else if (isError) {
              statusText = 'Perlu ditinjau';
              statusColor = 'text-[#991B1B]';
              StatusIcon = AlertCircle;
            } else if (hasAnyOutput) {
              statusText = 'Siap';
            }

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onSelectTab(step.id)}
                className={`group relative w-full text-left px-4 py-4 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E3A5F] ${
                  isActive
                    ? 'bg-[#F2EDE3]'
                    : 'bg-transparent hover:bg-[#F5F1E9]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          isActive ? 'text-[#1E3A5F] font-medium' : 'text-[#64748B]'
                        }`}
                      >
                        {step.number}.
                      </span>
                      <span
                        className={`text-sm font-semibold truncate ${
                          isActive ? 'text-[#0F172A]' : 'text-[#334155] group-hover:text-[#0F172A]'
                        }`}
                      >
                        {step.shortTitle}
                      </span>
                    </div>
                    <p className="mt-0.5 pl-6 text-xs text-[#64748B] truncate">
                      {step.role}
                    </p>
                  </div>
                </div>

                <div
                  className={`mt-2.5 pl-6 flex items-center gap-1.5 text-xs font-medium tabular-nums ${statusColor}`}
                >
                  <StatusIcon
                    className={`w-3.5 h-3.5 shrink-0 ${isRunning ? 'animate-spin' : ''}`}
                  />
                  <span className="truncate">{statusText}</span>
                </div>

                {/* Hairline active indicator */}
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-0 right-0 h-[2px] transition-opacity duration-150 ${
                    isActive
                      ? 'bg-[#1E3A5F] opacity-100'
                      : isRunning
                        ? 'bg-[#1E3A5F]/50 opacity-100'
                        : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
