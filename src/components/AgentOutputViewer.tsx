import { useState } from 'react';
import {
  Copy,
  Check,
  Download,
  AlertTriangle,
  CheckCircle2,
  FileWarning,
  RefreshCw,
  BookOpen,
  Code2,
  Eye,
  Info,
  Loader2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  AgentId,
  PipelineOutputs,
  PipelineState,
} from '../types/agents.ts';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';

interface AgentOutputViewerProps {
  activeTab: AgentId;
  pipeline: PipelineState;
  outputs: PipelineOutputs;
  isRunning: boolean;
  onRetryFromAgent: (agentId: AgentId) => void;
  onLoadSampleAndHint: () => void;
  hasDocuments: boolean;
}

const TAB_META: Record<
  AgentId,
  { number: string; title: string; subtitle: string }
> = {
  extractor: {
    number: '01',
    title: 'Document Fact & Entity Extractor',
    subtitle: 'Ekstraksi fakta kunci, angka, tanggal, keputusan, dan entitas per sumber dokumen.',
  },
  analyst: {
    number: '02',
    title: 'Cross-Reference & Contradiction Analyst',
    subtitle: 'Analisis benang merah, informasi saling melengkapi, dan peringatan kontradiksi antar-dokumen.',
  },
  writer: {
    number: '03',
    title: 'Structured Synthesis Writer',
    subtitle: 'Draf dokumen master sintesis dalam format Markdown lengkap dengan sitasi sumber.',
  },
  auditor: {
    number: '04',
    title: 'Accuracy & Citation Auditor',
    subtitle: 'Dokumen master final yang telah diperiksa ulang terhadap teks mentah asli beserta catatan audit.',
  },
};

function getExportableMarkdown(activeTab: AgentId, outputs: PipelineOutputs): string {
  if (activeTab === 'auditor' && outputs.auditor?.finalMarkdown) {
    return outputs.auditor.finalMarkdown;
  }
  if (activeTab === 'writer' && outputs.writer?.markdown) {
    return outputs.writer.markdown;
  }
  if (activeTab === 'analyst' && outputs.analyst?.rawMarkdown) {
    return outputs.analyst.rawMarkdown;
  }
  if (activeTab === 'extractor' && outputs.extractor?.rawMarkdown) {
    return outputs.extractor.rawMarkdown;
  }
  return outputs.auditor?.finalMarkdown || outputs.writer?.markdown || '';
}

function getSeverityStyle(severity: 'tinggi' | 'sedang' | 'rendah') {
  if (severity === 'tinggi') {
    return {
      text: 'text-[#991B1B]',
      bg: 'bg-[#FEF2F2]',
      border: 'border-[#FECACA]',
      label: 'Prioritas Tinggi',
    };
  }
  if (severity === 'sedang') {
    return {
      text: 'text-[#92400E]',
      bg: 'bg-[#FFFBEB]',
      border: 'border-[#FDE68A]',
      label: 'Prioritas Sedang',
    };
  }
  return {
    text: 'text-[#334155]',
    bg: 'bg-[#F4F0E8]',
    border: 'border-[#DDD5C7]',
    label: 'Prioritas Rendah',
  };
}

export function AgentOutputViewer({
  activeTab,
  pipeline,
  outputs,
  isRunning,
  onRetryFromAgent,
  onLoadSampleAndHint,
  hasDocuments,
}: AgentOutputViewerProps) {
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'preview' | 'raw'>('preview');
  const [showAuditDetails, setShowAuditDetails] = useState(true);

  const meta = TAB_META[activeTab];
  const stepState = pipeline[activeTab];
  const exportMarkdown = getExportableMarkdown(activeTab, outputs);
  const hasCurrentOutput =
    (activeTab === 'extractor' && Boolean(outputs.extractor)) ||
    (activeTab === 'analyst' && Boolean(outputs.analyst)) ||
    (activeTab === 'writer' && Boolean(outputs.writer)) ||
    (activeTab === 'auditor' && Boolean(outputs.auditor));

  const handleCopy = async () => {
    if (!exportMarkdown) return;
    try {
      await navigator.clipboard.writeText(exportMarkdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = exportMarkdown;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    if (!exportMarkdown) return;
    const blob = new Blob([exportMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const slug =
      activeTab === 'auditor'
        ? 'docuvault-sintesis-final.md'
        : `docuvault-agen-${meta.number}.md`;
    link.download = slug;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="output-section"
      aria-label="Hasil Inspeksi Agen dan Sintesis Akhir"
      className="bg-[#FBF9F5] border border-[#DDD5C7] rounded-lg overflow-hidden"
    >
      {/* Paper Header Toolbar */}
      <div className="px-5 sm:px-7 py-4 border-b border-[#E5DFD3] bg-[#F7F4EE]/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-xs font-medium text-[#1E3A5F] tabular-nums">
              Agen {meta.number}
            </span>
            <span className="text-[#C8BFB0]" aria-hidden="true">·</span>
            <h2 className="font-display text-lg font-medium text-[#0F172A] truncate">
              {meta.title}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#64748B]">{meta.subtitle}</p>
        </div>

        {/* Actions */}
        {hasCurrentOutput && exportMarkdown && (
          <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
            <div
              role="group"
              aria-label="Mode tampilan"
              className="inline-flex items-center p-0.5 bg-[#EAE4D9] rounded-md"
            >
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'preview'
                    ? 'bg-[#FBF9F5] text-[#0F172A] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Pratinjau
              </button>
              <button
                type="button"
                onClick={() => setViewMode('raw')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'raw'
                    ? 'bg-[#FBF9F5] text-[#0F172A] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                Markdown
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#334155] bg-[#FBF9F5] hover:bg-[#EFECE5] border border-[#D8D0C1] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#166534]" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Salin Markdown
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#FBF9F5] bg-[#1E3A5F] hover:bg-[#162C49] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Laporan (.md)
            </button>
          </div>
        )}
      </div>

      {/* Paper Body */}
      <div className="px-5 sm:px-8 py-6 sm:py-7 min-h-[380px]">
        {/* Error State */}
        {stepState.status === 'error' && (
          <div className="max-w-xl mx-auto py-8 text-center">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#FEF2F2] text-[#991B1B] mb-3">
              <FileWarning className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-[#0F172A]">
              Agen {meta.number} mengalami kendala
            </h3>
            <p className="mt-2 text-sm text-[#64748B] leading-relaxed">
              {stepState.error || 'Terjadi kesalahan saat memproses permintaan ke Gemini API.'}
            </p>
            <button
              type="button"
              onClick={() => onRetryFromAgent(activeTab)}
              disabled={isRunning}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#FBF9F5] bg-[#1E3A5F] hover:bg-[#162C49] rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Coba Ulang dari Agen {meta.number}
            </button>
          </div>
        )}

        {/* Loading State */}
        {stepState.status === 'running' && (
          <div className="py-6 space-y-5">
            <div className="flex items-center gap-3 text-sm font-medium text-[#1E3A5F]">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>
                Agen {meta.number} ({meta.title}) sedang menganalisis dokumen...
              </span>
            </div>
            <div className="space-y-3 pt-2 animate-pulse">
              <div className="h-6 bg-[#EAE4D9] rounded w-2/5" />
              <div className="h-4 bg-[#EFECE5] rounded w-full" />
              <div className="h-4 bg-[#EFECE5] rounded w-11/12" />
              <div className="h-4 bg-[#EFECE5] rounded w-4/5" />
              <div className="pt-4 h-5 bg-[#EAE4D9] rounded w-1/3" />
              <div className="h-24 bg-[#F4F0E8] border border-[#E5DFD3] rounded-md w-full" />
              <div className="h-4 bg-[#EFECE5] rounded w-5/6" />
              <div className="h-4 bg-[#EFECE5] rounded w-2/3" />
            </div>
          </div>
        )}

        {/* Empty State */}
        {stepState.status !== 'running' &&
          stepState.status !== 'error' &&
          !hasCurrentOutput && (
            <div className="max-w-xl mx-auto py-10 text-center">
              <h3 className="font-display text-2xl font-medium text-[#0F172A] tracking-tight">
                {isRunning
                  ? `Menunggu giliran Agen ${meta.number}`
                  : 'Siap menyintesis beberapa dokumen menjadi satu laporan terverifikasi'}
              </h3>
              <p className="mt-3 text-sm text-[#64748B] leading-relaxed">
                {isRunning
                  ? 'Pipeline berjalan berurutan dari Agen 01 hingga Agen 04. Anda dapat berpindah tab untuk memantau hasil agen yang sudah selesai.'
                  : 'Masukkan atau unggah catatan rapat, laporan keuangan, atau ringkasan teks di panel kiri. Empat agen AI akan mengekstrak fakta, mendeteksi kontradiksi data, menyusun laporan Markdown, lalu mengaudit setiap sitasi.'}
              </p>

              {!isRunning && (
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-left border-t border-b border-[#E5DFD3] py-5 text-xs">
                  <div>
                    <span className="font-mono text-[#1E3A5F] font-medium">01.</span>{' '}
                    <span className="font-semibold text-[#0F172A]">Ekstraktor Fakta</span>
                    <p className="text-[#64748B] mt-0.5 pl-6">
                      Memilah angka, tanggal, keputusan, dan entitas tiap sumber.
                    </p>
                  </div>
                  <div>
                    <span className="font-mono text-[#1E3A5F] font-medium">02.</span>{' '}
                    <span className="font-semibold text-[#0F172A]">Analis Kontradiksi</span>
                    <p className="text-[#64748B] mt-0.5 pl-6">
                      Menemukan benang merah dan konflik data antar-dokumen.
                    </p>
                  </div>
                  <div>
                    <span className="font-mono text-[#1E3A5F] font-medium">03.</span>{' '}
                    <span className="font-semibold text-[#0F172A]">Penulis Sintesis</span>
                    <p className="text-[#64748B] mt-0.5 pl-6">
                      Menyusun laporan eksekutif Markdown lengkap bersitasi.
                    </p>
                  </div>
                  <div>
                    <span className="font-mono text-[#1E3A5F] font-medium">04.</span>{' '}
                    <span className="font-semibold text-[#0F172A]">Auditor Akurasi</span>
                    <p className="text-[#64748B] mt-0.5 pl-6">
                      Memeriksa ulang halusinasi dan ketepatan sitasi sumber.
                    </p>
                  </div>
                </div>
              )}

              {!isRunning && !hasDocuments && (
                <button
                  type="button"
                  onClick={onLoadSampleAndHint}
                  className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#1E3A5F] bg-[#EFECE5] hover:bg-[#E5DFD3] border border-[#D8D0C1] rounded-md transition-colors whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Muat Contoh 3 Dokumen Rapat & Laporan
                </button>
              )}
            </div>
          )}

        {/* Raw Markdown Mode */}
        {hasCurrentOutput &&
          stepState.status !== 'running' &&
          stepState.status !== 'error' &&
          viewMode === 'raw' && (
            <pre className="w-full overflow-x-auto bg-[#1E293B] text-[#F1F5F9] font-mono text-xs leading-relaxed p-5 rounded-md whitespace-pre-wrap">
              {exportMarkdown}
            </pre>
          )}

        {/* Structured Preview Mode */}
        {hasCurrentOutput &&
          stepState.status !== 'running' &&
          stepState.status !== 'error' &&
          viewMode === 'preview' && (
            <>
              {/* AGEN 1: Extractor */}
              {activeTab === 'extractor' && outputs.extractor && (
                <div className="space-y-8">
                  {outputs.extractor.overviewNote && (
                    <p className="text-sm text-[#334155] leading-relaxed pb-5 border-b border-[#E5DFD3]">
                      {outputs.extractor.overviewNote}
                    </p>
                  )}

                  {outputs.extractor.documents.map((doc, idx) => (
                    <article
                      key={`${doc.sourceLabel}-${idx}`}
                      className="pb-8 border-b border-[#E5DFD3] last:border-b-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-baseline gap-2 mb-2">
                        <span className="font-mono text-xs font-semibold text-[#1E3A5F] bg-[#EAE4D9] px-1.5 py-0.5 rounded">
                          [{doc.sourceLabel}]
                        </span>
                        <h3 className="font-display text-xl font-medium text-[#0F172A]">
                          {doc.documentTitle}
                        </h3>
                      </div>
                      <p className="text-sm text-[#475569] leading-relaxed mb-5">
                        {doc.summary}
                      </p>

                      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                        <div className="xl:col-span-7 space-y-5">
                          <div>
                            <h4 className="text-xs font-semibold text-[#0F172A] mb-2">
                              Fakta Kunci
                            </h4>
                            <ul className="space-y-1.5 text-sm text-[#334155] list-disc pl-5">
                              {doc.keyFacts.map((fact, fIdx) => (
                                <li key={fIdx} className="leading-relaxed">
                                  {fact}
                                </li>
                              ))}
                            </ul>
                          </div>

                          {doc.decisions.length > 0 && (
                            <div>
                              <h4 className="text-xs font-semibold text-[#0F172A] mb-2">
                                Keputusan & Tindak Lanjut
                              </h4>
                              <ul className="space-y-1.5 text-sm text-[#334155] list-disc pl-5">
                                {doc.decisions.map((decision, dIdx) => (
                                  <li key={dIdx} className="leading-relaxed">
                                    {decision}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>

                        <div className="xl:col-span-5 space-y-5">
                          {doc.figuresAndDates.length > 0 && (
                            <div>
                              <h4 className="text-xs font-semibold text-[#0F172A] mb-2">
                                Angka & Tanggal Penting
                              </h4>
                              <dl className="divide-y divide-[#E5DFD3] border-t border-b border-[#E5DFD3]">
                                {doc.figuresAndDates.map((pair, pIdx) => (
                                  <div
                                    key={pIdx}
                                    className="py-2 flex items-baseline justify-between gap-4 text-xs"
                                  >
                                    <dt className="text-[#475569]">{pair.item}</dt>
                                    <dd className="font-mono font-medium text-[#0F172A] text-right tabular-nums shrink-0">
                                      {pair.value}
                                    </dd>
                                  </div>
                                ))}
                              </dl>
                            </div>
                          )}

                          {doc.entities.length > 0 && (
                            <div>
                              <h4 className="text-xs font-semibold text-[#0F172A] mb-1.5">
                                Entitas Utama
                              </h4>
                              <p className="text-xs text-[#475569] leading-relaxed">
                                {doc.entities.join(' · ')}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {/* AGEN 2: Analyst */}
              {activeTab === 'analyst' && outputs.analyst && (
                <div className="space-y-8">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-5 border-b border-[#E5DFD3]">
                    <p className="text-sm text-[#334155] leading-relaxed max-w-prose">
                      {outputs.analyst.executiveNote}
                    </p>
                    <p className="text-xs text-[#64748B] tabular-nums shrink-0 whitespace-nowrap">
                      {outputs.analyst.contradictions.length} kontradiksi ·{' '}
                      {outputs.analyst.commonThemes.length} benang merah ·{' '}
                      {outputs.analyst.complementaryInsights.length} saling melengkapi
                    </p>
                  </div>

                  {/* Contradictions */}
                  <div>
                    <div className="flex items-center gap-2 mb-4">
                      <AlertTriangle className="w-4 h-4 text-[#991B1B]" />
                      <h3 className="font-display text-xl font-medium text-[#0F172A]">
                        Peringatan Kontradiksi Data
                      </h3>
                    </div>

                    {outputs.analyst.contradictions.length === 0 ? (
                      <p className="text-sm text-[#166534] bg-[#ECFDF5] border border-[#BBF7D0] px-4 py-3 rounded-md">
                        Tidak ditemukan pertentangan angka atau fakta yang signifikan antar-dokumen.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {outputs.analyst.contradictions.map((c, idx) => {
                          const sev = getSeverityStyle(c.severity);
                          return (
                            <div
                              key={idx}
                              className="border border-[#DDD5C7] rounded-md overflow-hidden bg-[#FBF9F5]"
                            >
                              <div className="px-4 py-3 bg-[#F4F0E8] border-b border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2">
                                <h4 className="text-sm font-semibold text-[#0F172A]">
                                  {c.topic}
                                </h4>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium border rounded ${sev.text} ${sev.bg} ${sev.border}`}
                                >
                                  <AlertTriangle className="w-3 h-3" />
                                  {sev.label}
                                </span>
                              </div>
                              <div className="p-4 space-y-3">
                                <p className="text-xs text-[#475569] leading-relaxed">
                                  {c.description}
                                </p>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  <div className="p-3 bg-[#F7F4EE] border border-[#E5DFD3] rounded">
                                    <span className="font-mono text-[11px] font-semibold text-[#1E3A5F]">
                                      [{c.claimA.source}]
                                    </span>
                                    <p className="mt-1 text-xs text-[#1C1917] leading-relaxed">
                                      {c.claimA.statement}
                                    </p>
                                  </div>
                                  <div className="p-3 bg-[#F7F4EE] border border-[#E5DFD3] rounded">
                                    <span className="font-mono text-[11px] font-semibold text-[#991B1B]">
                                      [{c.claimB.source}]
                                    </span>
                                    <p className="mt-1 text-xs text-[#1C1917] leading-relaxed">
                                      {c.claimB.statement}
                                    </p>
                                  </div>
                                </div>
                                <p className="text-xs text-[#334155] pt-1">
                                  <span className="font-semibold text-[#0F172A]">
                                    Rekomendasi klarifikasi:
                                  </span>{' '}
                                  {c.recommendation}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Common Themes & Complementary */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t border-[#E5DFD3]">
                    <div>
                      <h3 className="font-display text-lg font-medium text-[#0F172A] mb-3">
                        Benang Merah & Kesamaan
                      </h3>
                      <div className="divide-y divide-[#E5DFD3]">
                        {outputs.analyst.commonThemes.map((item, idx) => (
                          <div key={idx} className="py-3 first:pt-0">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <h4 className="text-sm font-semibold text-[#0F172A]">
                                {item.topic}
                              </h4>
                              <span className="font-mono text-[11px] text-[#64748B]">
                                {item.sources.join(', ')}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                              {item.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="font-display text-lg font-medium text-[#0F172A] mb-3">
                        Informasi Saling Melengkapi
                      </h3>
                      <div className="divide-y divide-[#E5DFD3]">
                        {outputs.analyst.complementaryInsights.map((item, idx) => (
                          <div key={idx} className="py-3 first:pt-0">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <h4 className="text-sm font-semibold text-[#0F172A]">
                                {item.topic}
                              </h4>
                              <span className="font-mono text-[11px] text-[#64748B]">
                                {item.sources.join(', ')}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                              {item.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* AGEN 3: Writer */}
              {activeTab === 'writer' && outputs.writer && (
                <div className="max-w-3xl">
                  <MarkdownRenderer content={outputs.writer.markdown} />
                </div>
              )}

              {/* AGEN 4: Auditor (Final Verified Synthesis) */}
              {activeTab === 'auditor' && outputs.auditor && (
                <div className="space-y-7">
                  {/* Compact Audit Summary Bar */}
                  <div className="border border-[#D8D0C1] bg-[#F4F0E8] rounded-md overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowAuditDetails((prev) => !prev)}
                      className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[#ECE7DC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E3A5F]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0" />
                        <span className="text-xs font-semibold text-[#0F172A]">
                          Catatan Audit: {outputs.auditor.auditStatus}
                        </span>
                        <span className="text-[#C8BFB0] hidden sm:inline" aria-hidden="true">·</span>
                        <span className="text-xs text-[#475569] tabular-nums hidden sm:inline">
                          {outputs.auditor.totalClaimsChecked} klaim diperiksa ·{' '}
                          {outputs.auditor.verifiedCount} akurat ·{' '}
                          {outputs.auditor.correctedCount} dikoreksi
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] shrink-0">
                        {showAuditDetails ? 'Sembunyikan' : 'Lihat Rincian'}
                        {showAuditDetails ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </button>

                    {showAuditDetails && (
                      <div className="px-4 pb-4 pt-3 border-t border-[#E5DFD3] bg-[#FBF9F5] space-y-3">
                        <p className="text-xs text-[#334155] leading-relaxed">
                          {outputs.auditor.verificationSummary}
                        </p>
                        {outputs.auditor.findings.length > 0 && (
                          <div className="divide-y divide-[#EAE4D9] border-t border-[#EAE4D9]">
                            {outputs.auditor.findings.map((finding, fIdx) => {
                              const isCorrected = finding.type === 'dikoreksi';
                              const isVerified = finding.type === 'terverifikasi';
                              const Icon = isCorrected
                                ? AlertTriangle
                                : isVerified
                                  ? CheckCircle2
                                  : Info;
                              const labelText = isCorrected
                                ? 'Dikoreksi'
                                : isVerified
                                  ? 'Terverifikasi'
                                  : 'Catatan';
                              const tone = isCorrected
                                ? 'text-[#92400E]'
                                : isVerified
                                  ? 'text-[#166534]'
                                  : 'text-[#334155]';

                              return (
                                <div
                                  key={fIdx}
                                  className="py-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs"
                                >
                                  <div className="flex items-start gap-2 min-w-0">
                                    <Icon className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${tone}`} />
                                    <div className="min-w-0">
                                      <span className={`font-semibold ${tone}`}>
                                        {labelText}
                                      </span>{' '}
                                      <span className="font-medium text-[#0F172A]">
                                        — {finding.claim}
                                      </span>
                                      <p className="text-[#475569] mt-0.5 leading-relaxed">
                                        {finding.note}
                                      </p>
                                    </div>
                                  </div>
                                  <span className="font-mono text-[11px] text-[#64748B] shrink-0 whitespace-nowrap sm:pl-4">
                                    [{finding.sourceReference}]
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Verified Master Document */}
                  <div className="max-w-3xl">
                    <MarkdownRenderer content={outputs.auditor.finalMarkdown} />
                  </div>
                </div>
              )}
            </>
          )}
      </div>
    </section>
  );
}
