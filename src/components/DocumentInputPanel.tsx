import { useRef, type ChangeEvent, type DragEvent, useState } from 'react';
import {
  FileText,
  Plus,
  Trash2,
  Upload,
  BookOpen,
  Play,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import type { SourceDocument } from '../types/agents.ts';

interface DocumentInputPanelProps {
  documents: SourceDocument[];
  focusQuestion: string;
  isRunning: boolean;
  onAddDocument: () => void;
  onUpdateDocument: (id: string, field: 'title' | 'content' | 'label', value: string) => void;
  onRemoveDocument: (id: string) => void;
  onUploadFiles: (files: FileList) => void;
  onFocusQuestionChange: (value: string) => void;
  onLoadSample: () => void;
  onReset: () => void;
  onRunPipeline: () => void;
  errorMessage?: string | null;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function DocumentInputPanel({
  documents,
  focusQuestion,
  isRunning,
  onAddDocument,
  onUpdateDocument,
  onRemoveDocument,
  onUploadFiles,
  onFocusQuestionChange,
  onLoadSample,
  onReset,
  onRunPipeline,
  errorMessage,
}: DocumentInputPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const filledDocCount = documents.filter((d) => d.content.trim().length > 0).length;
  const totalWords = documents.reduce((sum, d) => sum + countWords(d.content), 0);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  return (
    <aside
      id="input-section"
      aria-label="Panel Input Multi-Dokumen"
      className="flex flex-col gap-5"
    >
      {/* Header & quick sample action */}
      <div className="flex flex-col gap-3 pb-4 border-b border-[#DDD5C7]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-medium tracking-tight text-[#0F172A] leading-tight">
              Sumber Dokumen
            </h1>
            <p className="mt-1 text-xs text-[#64748B] tabular-nums">
              {documents.length} kotak dokumen · {filledDocCount} terisi · {totalWords.toLocaleString('id-ID')} kata
            </p>
          </div>
          {documents.some((d) => d.content.trim()) && (
            <button
              type="button"
              onClick={onReset}
              disabled={isRunning}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] rounded"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadSample}
            disabled={isRunning}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1E3A5F] bg-[#EFECE5] hover:bg-[#E5DFD3] border border-[#D8D0C1] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            Muat Contoh 3 Dokumen Rapat & Laporan
          </button>
        </div>
      </div>

      {/* File Upload Dropzone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex items-center justify-between gap-3 px-4 py-3 border border-dashed rounded-md transition-colors ${
          isDragging
            ? 'border-[#1E3A5F] bg-[#1E3A5F]/5'
            : 'border-[#C8BFB0] bg-[#FBF9F5] hover:border-[#94A3B8]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Upload className="w-4 h-4 text-[#64748B] shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#334155] truncate">
              Unggah file .txt, .md, atau .csv
            </p>
            <p className="text-[11px] text-[#64748B] truncate">
              Tarik & lepas file ke sini atau pilih dari perangkat
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isRunning}
          className="px-3 py-1.5 text-xs font-medium text-[#334155] bg-[#EFECE5] hover:bg-[#E5DFD3] rounded transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
        >
          Pilih File
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".txt,.md,.csv,text/plain,text/markdown,text/csv"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Unggah file dokumen teks"
        />
      </div>

      {/* Document Editors List */}
      <div className="flex flex-col divide-y divide-[#DDD5C7] border-t border-b border-[#DDD5C7]">
        {documents.map((doc, idx) => {
          const words = countWords(doc.content);
          return (
            <div key={doc.id} className="py-4 first:pt-4 last:pb-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <FileText className="w-3.5 h-3.5 text-[#1E3A5F] shrink-0" />
                  <input
                    type="text"
                    value={doc.label}
                    onChange={(e) => onUpdateDocument(doc.id, 'label', e.target.value)}
                    disabled={isRunning}
                    aria-label={`Label dokumen ${idx + 1}`}
                    className="w-24 font-mono text-xs font-medium text-[#1E3A5F] bg-transparent border-b border-transparent hover:border-[#C8BFB0] focus:border-[#1E3A5F] focus:outline-none px-0.5 py-0.5 shrink-0"
                  />
                  <span className="text-[#C8BFB0]" aria-hidden="true">·</span>
                  <input
                    type="text"
                    value={doc.title}
                    onChange={(e) => onUpdateDocument(doc.id, 'title', e.target.value)}
                    disabled={isRunning}
                    placeholder={`Judul Dokumen ${idx + 1}`}
                    aria-label={`Judul dokumen ${idx + 1}`}
                    className="flex-1 min-w-0 text-xs font-semibold text-[#0F172A] placeholder:text-[#94A3B8] bg-transparent border-b border-transparent hover:border-[#C8BFB0] focus:border-[#1E3A5F] focus:outline-none px-0.5 py-0.5"
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-[#64748B] tabular-nums whitespace-nowrap">
                    {words} kata
                  </span>
                  {documents.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onRemoveDocument(doc.id)}
                      disabled={isRunning}
                      title={`Hapus ${doc.label}`}
                      aria-label={`Hapus ${doc.label}`}
                      className="p-1 text-[#64748B] hover:text-[#991B1B] transition-colors rounded disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <textarea
                value={doc.content}
                onChange={(e) => onUpdateDocument(doc.id, 'content', e.target.value)}
                disabled={isRunning}
                rows={5}
                placeholder={`Tempelkan isi catatan rapat, laporan keuangan, atau ringkasan teks untuk ${doc.label}...`}
                aria-label={`Isi teks ${doc.label}`}
                className="w-full px-3.5 py-2.5 text-[13px] leading-relaxed text-[#1C1917] placeholder:text-[#94A3B8] bg-[#FBF9F5] border border-[#DDD5C7] rounded-md resize-y focus:outline-none focus:border-[#1E3A5F] focus:ring-1 focus:ring-[#1E3A5F] disabled:opacity-60 transition-colors"
              />
              {doc.fileName && (
                <p className="mt-1 text-[11px] text-[#64748B] truncate">
                  Sumber file: {doc.fileName}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Document Button */}
      <button
        type="button"
        onClick={onAddDocument}
        disabled={isRunning}
        className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 text-xs font-medium text-[#334155] hover:text-[#0F172A] bg-transparent hover:bg-[#EFECE5] border border-[#D8D0C1] rounded-md transition-colors whitespace-nowrap disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
      >
        <Plus className="w-4 h-4 shrink-0" />
        Tambah Dokumen
      </button>

      {/* Optional Focus Question */}
      <div className="pt-1">
        <label
          htmlFor="focus-question-input"
          className="block text-xs font-semibold text-[#334155] mb-1.5"
        >
          Pertanyaan Fokus / Tujuan Sintesis{' '}
          <span className="font-normal text-[#64748B]">(Opsional)</span>
        </label>
        <textarea
          id="focus-question-input"
          value={focusQuestion}
          onChange={(e) => onFocusQuestionChange(e.target.value)}
          disabled={isRunning}
          rows={2}
          placeholder="Contoh: Bandingkan anggaran antar-dokumen, jadwal peluncuran, dan risiko yang perlu diputuskan direksi."
          className="w-full px-3.5 py-2.5 text-[13px] leading-relaxed text-[#1C1917] placeholder:text-[#94A3B8] bg-[#FBF9F5] border border-[#DDD5C7] rounded-md resize-y focus:outline-none focus:border-[#1E3A5F] focus:ring-1 focus:ring-[#1E3A5F] disabled:opacity-60 transition-colors"
        />
      </div>

      {/* Inline validation/error */}
      {errorMessage && (
        <div
          role="alert"
          className="px-3.5 py-2.5 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md"
        >
          {errorMessage}
        </div>
      )}

      {/* Primary CTA */}
      <button
        type="button"
        onClick={onRunPipeline}
        disabled={isRunning || filledDocCount === 0}
        className="inline-flex items-center justify-center gap-2 w-full px-5 py-3 text-sm font-semibold text-[#FBF9F5] bg-[#1E3A5F] hover:bg-[#162C49] rounded-md transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F4EE] focus-visible:ring-[#1E3A5F]"
      >
        {isRunning ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            Memproses 4 Agen Berurutan...
          </>
        ) : (
          <>
            <Play className="w-4 h-4 shrink-0 fill-current" />
            Jalankan Sintesis Multi-Agent
          </>
        )}
      </button>
    </aside>
  );
}
