import { useState, useRef, useEffect, type KeyboardEvent } from 'react';
import {
  Send,
  Loader2,
  Copy,
  Check,
  MessageSquareText,
  FileCheck2,
  Trash2,
} from 'lucide-react';
import type {
  ChatMessage,
  ChatTargetAgent,
} from '../types/agents.ts';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';

interface AgentChatboxProps {
  messages: ChatMessage[];
  targetAgent: ChatTargetAgent;
  isSending: boolean;
  disabled: boolean;
  hasSynthesis: boolean;
  onTargetAgentChange: (agent: ChatTargetAgent) => void;
  onSendMessage: (message: string) => void;
  onClearChat: () => void;
  onApplyRevision: (markdown: string) => void;
  errorMessage?: string | null;
}

const AGENT_OPTIONS: Array<{ id: ChatTargetAgent; label: string }> = [
  { id: 'all', label: 'Semua Agen' },
  { id: 'extractor', label: 'Agen 1 · Ekstraktor' },
  { id: 'analyst', label: 'Agen 2 · Analis' },
  { id: 'writer', label: 'Agen 3 · Penulis' },
  { id: 'auditor', label: 'Agen 4 · Auditor' },
];

const AGENT_DISPLAY_NAME: Record<ChatTargetAgent, string> = {
  all: 'Koordinator Multi-Agent',
  extractor: 'Agen 1 · Pengekstrak Fakta',
  analyst: 'Agen 2 · Analis Kontradiksi',
  writer: 'Agen 3 · Penulis Sintesis',
  auditor: 'Agen 4 · Auditor Akurasi',
};

export function AgentChatbox({
  messages,
  targetAgent,
  isSending,
  disabled,
  hasSynthesis,
  onTargetAgentChange,
  onSendMessage,
  onClearChat,
  onApplyRevision,
  errorMessage,
}: AgentChatboxProps) {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, isSending]);

  const quickPrompts = hasSynthesis
    ? [
        'Rangkum seluruh kontradiksi angka & jadwal dalam bentuk tabel keputusan.',
        'Revisi bagian Ringkasan Eksekutif menjadi lebih singkat untuk presentasi direksi.',
        'Cek apakah ada klaim penting yang masih belum memiliki bukti kuat di dokumen sumber.',
      ]
    : [
        'Apa perbedaan angka dan tanggal paling mencolok di antara dokumen ini?',
        'Sebutkan seluruh keputusan penting beserta penanggung jawabnya.',
        'Informasi apa yang saling melengkapi antar-dokumen yang saya masukkan?',
      ];

  const handleSubmit = () => {
    const trimmed = input.trim();
    if (!trimmed || isSending || disabled) return;
    onSendMessage(trimmed);
    setInput('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleApply = (id: string, markdown: string) => {
    onApplyRevision(markdown);
    setAppliedId(id);
    setTimeout(() => setAppliedId(null), 2200);
  };

  return (
    <section
      id="chat-section"
      aria-label="Diskusi Interaktif dengan Agen AI"
      className="bg-[#FBF9F5] border border-[#DDD5C7] rounded-lg overflow-hidden"
    >
      {/* Header & Agent Target Selector */}
      <div className="px-5 sm:px-7 py-4 border-b border-[#E5DFD3] bg-[#F7F4EE]/60 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquareText className="w-4 h-4 text-[#1E3A5F]" />
            <h2 className="font-display text-lg font-medium text-[#0F172A]">
              Diskusi & Revisi Multi-Agent
            </h2>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#991B1B] transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Bersihkan Percakapan
            </button>
          )}
        </div>

        {/* Agent Selector Segmented Control */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="text-xs text-[#64748B] shrink-0 mr-1">Target agen:</span>
          <div
            role="group"
            aria-label="Pilih target agen AI"
            className="inline-flex items-center gap-1 p-0.5 bg-[#EAE4D9] rounded-md"
          >
            {AGENT_OPTIONS.map((opt) => {
              const active = targetAgent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onTargetAgentChange(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] ${
                    active
                      ? 'bg-[#FBF9F5] text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3 Quick Prompt Buttons */}
      <div className="px-5 sm:px-7 py-3 border-b border-[#EAE4D9] bg-[#F7F4EE]/30">
        <p className="text-[11px] font-medium text-[#64748B] mb-2">
          Pertanyaan cepat
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {quickPrompts.map((promptText, idx) => (
            <button
              key={idx}
              type="button"
              disabled={disabled || isSending}
              onClick={() => onSendMessage(promptText)}
              className="text-left px-3 py-2 text-xs text-[#334155] leading-snug bg-[#FBF9F5] hover:bg-[#EFECE5] border border-[#DDD5C7] rounded-md transition-colors disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
            >
              {promptText}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation History */}
      <div className="px-5 sm:px-7 py-4 max-h-[420px] overflow-y-auto space-y-4">
        {messages.length === 0 ? (
          <p className="text-xs text-[#64748B] py-4 text-center">
            {disabled
              ? 'Masukkan minimal satu dokumen di panel kiri untuk memulai tanya-jawab dengan agen.'
              : 'Tanyakan detail isi dokumen, verifikasi suatu angka, atau minta Agen 3 menulis ulang bagian tertentu dari sintesis.'}
          </p>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-2 mb-1 text-[11px] text-[#64748B]">
                  <span className="font-medium text-[#334155]">
                    {isUser ? 'Anda' : AGENT_DISPLAY_NAME[msg.agent]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{msg.timestamp}</span>
                </div>

                <div
                  className={`max-w-[92%] sm:max-w-[85%] rounded-md px-4 py-3 ${
                    isUser
                      ? 'bg-[#1E3A5F] text-[#FBF9F5] text-sm leading-relaxed'
                      : 'bg-[#F4F0E8] border border-[#E5DFD3] text-[#1C1917]'
                  }`}
                >
                  {isUser ? (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <MarkdownRenderer content={msg.content} compact />
                  )}
                </div>

                {!isUser && (
                  <div className="mt-1.5 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleCopy(msg.id, msg.content)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] hover:text-[#0F172A] transition-colors"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="w-3 h-3 text-[#166534]" />
                          Disalin
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Salin jawaban
                        </>
                      )}
                    </button>

                    {msg.suggestedRevision && (
                      <button
                        type="button"
                        onClick={() => handleApply(msg.id, msg.suggestedRevision!)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A5F] hover:text-[#0F172A] transition-colors"
                      >
                        {appliedId === msg.id ? (
                          <>
                            <Check className="w-3 h-3 text-[#166534]" />
                            Diterapkan ke Dokumen Master
                          </>
                        ) : (
                          <>
                            <FileCheck2 className="w-3 h-3" />
                            Terapkan sebagai Revisi Dokumen
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}

        {isSending && (
          <div className="flex items-center gap-2 text-xs text-[#1E3A5F] py-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>{AGENT_DISPLAY_NAME[targetAgent]} sedang menyusun jawaban...</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Chat Error */}
      {errorMessage && (
        <div className="mx-5 sm:mx-7 mb-3 px-3.5 py-2 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
          {errorMessage}
        </div>
      )}

      {/* Input Area */}
      <div className="px-5 sm:px-7 py-4 border-t border-[#E5DFD3] bg-[#F7F4EE]/50">
        <div className="flex items-end gap-2.5">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled || isSending}
            rows={2}
            placeholder={
              disabled
                ? 'Tambahkan dokumen sumber terlebih dahulu...'
                : `Kirim pertanyaan atau instruksi revisi ke ${AGENT_DISPLAY_NAME[targetAgent]}...`
            }
            aria-label="Pesan untuk agen AI"
            className="flex-1 min-w-0 px-3.5 py-2.5 text-sm leading-relaxed text-[#1C1917] placeholder:text-[#94A3B8] bg-[#FBF9F5] border border-[#D8D0C1] rounded-md resize-none focus:outline-none focus:border-[#1E3A5F] focus:ring-1 focus:ring-[#1E3A5F] disabled:opacity-60"
          />
          <button
            type="button"
            onClick={handleSubmit}
            disabled={disabled || isSending || !input.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 h-[42px] text-xs font-semibold text-[#FBF9F5] bg-[#1E3A5F] hover:bg-[#162C49] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <Send className="w-3.5 h-3.5" />
            Kirim
          </button>
        </div>
        <p className="mt-1.5 text-[11px] text-[#64748B]">
          Tekan Enter untuk mengirim, Shift + Enter untuk baris baru.
        </p>
      </div>
    </section>
  );
}
