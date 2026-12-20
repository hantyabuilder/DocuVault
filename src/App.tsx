import { useState, useCallback } from 'react';
import { Play, Loader2 } from 'lucide-react';
import type {
  AgentId,
  AnalystResult,
  AuditorResult,
  ChatMessage,
  ChatTargetAgent,
  ExtractorResult,
  PipelineOutputs,
  PipelineState,
  SourceDocument,
  WriterResult,
} from './types/agents.ts';
import {
  SAMPLE_DOCUMENTS,
  SAMPLE_FOCUS_QUESTION,
} from './data/sampleDocuments.ts';
import { PipelineBar } from './components/PipelineBar.tsx';
import { DocumentInputPanel } from './components/DocumentInputPanel.tsx';
import { AgentOutputViewer } from './components/AgentOutputViewer.tsx';
import { AgentChatbox } from './components/AgentChatbox.tsx';

function createEmptyPipelineState(): PipelineState {
  return {
    extractor: { status: 'idle' },
    analyst: { status: 'idle' },
    writer: { status: 'idle' },
    auditor: { status: 'idle' },
  };
}

function createEmptyOutputs(): PipelineOutputs {
  return {
    extractor: null,
    analyst: null,
    writer: null,
    auditor: null,
  };
}

function createInitialDocuments(): SourceDocument[] {
  return [
    {
      id: 'doc-init-1',
      label: 'Dokumen A',
      title: 'Dokumen 1',
      content: '',
    },
    {
      id: 'doc-init-2',
      label: 'Dokumen B',
      title: 'Dokumen 2',
      content: '',
    },
  ];
}

function indexToLetter(index: number): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (index < letters.length) return letters[index];
  return `${index + 1}`;
}

function formatTimeNow(): string {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : `Permintaan gagal (status ${res.status}).`
    );
  }
  return data as T;
}

export default function App() {
  const [documents, setDocuments] = useState<SourceDocument[]>(createInitialDocuments);
  const [focusQuestion, setFocusQuestion] = useState('');
  const [pipeline, setPipeline] = useState<PipelineState>(createEmptyPipelineState);
  const [outputs, setOutputs] = useState<PipelineOutputs>(createEmptyOutputs);
  const [activeTab, setActiveTab] = useState<AgentId>('auditor');
  const [isRunning, setIsRunning] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);

  // Interactive chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [targetAgent, setTargetAgent] = useState<ChatTargetAgent>('all');
  const [isChatSending, setIsChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const filledDocuments = documents.filter((d) => d.content.trim().length > 0);
  const hasAnyOutput = Boolean(
    outputs.extractor || outputs.analyst || outputs.writer || outputs.auditor
  );
  const hasSynthesis = Boolean(outputs.auditor || outputs.writer);

  const handleAddDocument = useCallback(() => {
    setDocuments((prev) => [
      ...prev,
      {
        id: `doc-${Date.now()}-${prev.length + 1}`,
        label: `Dokumen ${indexToLetter(prev.length)}`,
        title: `Dokumen ${prev.length + 1}`,
        content: '',
      },
    ]);
  }, []);

  const handleUpdateDocument = useCallback(
    (id: string, field: 'title' | 'content' | 'label', value: string) => {
      setInputError(null);
      setDocuments((prev) =>
        prev.map((doc) => (doc.id === id ? { ...doc, [field]: value } : doc))
      );
    },
    []
  );

  const handleRemoveDocument = useCallback((id: string) => {
    setDocuments((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((doc) => doc.id !== id);
    });
  }, []);

  const handleUploadFiles = useCallback(async (fileList: FileList) => {
    const files = Array.from(fileList);
    const allowedExt = /\.(txt|md|csv)$/i;
    const validFiles = files.filter((f) => allowedExt.test(f.name) || f.type.startsWith('text/'));

    if (validFiles.length === 0) {
      setInputError('Hanya file teks berformat .txt, .md, atau .csv yang didukung.');
      return;
    }

    setInputError(null);
    const readPromises = validFiles.map(
      (file) =>
        new Promise<{ name: string; content: string }>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve({ name: file.name, content: String(reader.result ?? '') });
          reader.onerror = () => reject(new Error(`Gagal membaca ${file.name}`));
          reader.readAsText(file);
        })
    );

    try {
      const results = await Promise.all(readPromises);
      setDocuments((prev) => {
        // Keep only non-empty initial boxes so uploaded files replace blank placeholders cleanly
        const existing = prev.filter((d) => d.content.trim().length > 0);
        const newDocs: SourceDocument[] = results.map((res, idx) => ({
          id: `doc-file-${Date.now()}-${idx}`,
          label: `Dokumen ${indexToLetter(existing.length + idx)}`,
          title: res.name.replace(/\.(txt|md|csv)$/i, ''),
          content: res.content.trim(),
          fileName: res.name,
        }));
        return [...existing, ...newDocs];
      });
    } catch (err) {
      setInputError(err instanceof Error ? err.message : 'Gagal membaca file unggahan.');
    }
  }, []);

  const handleLoadSample = useCallback(() => {
    setInputError(null);
    setDocuments(SAMPLE_DOCUMENTS.map((d) => ({ ...d })));
    setFocusQuestion(SAMPLE_FOCUS_QUESTION);
    setPipeline(createEmptyPipelineState());
    setOutputs(createEmptyOutputs());
    setChatMessages([]);
    setChatError(null);
    setActiveTab('extractor');
  }, []);

  const handleReset = useCallback(() => {
    setDocuments(createInitialDocuments());
    setFocusQuestion('');
    setPipeline(createEmptyPipelineState());
    setOutputs(createEmptyOutputs());
    setChatMessages([]);
    setChatError(null);
    setInputError(null);
    setActiveTab('auditor');
  }, []);

  const runPipelineFrom = useCallback(
    async (startAgent: AgentId = 'extractor') => {
      const activeDocs = documents.filter((d) => d.content.trim().length > 0);
      if (activeDocs.length === 0) {
        setInputError('Masukkan atau unggah minimal satu dokumen berisi teks terlebih dahulu.');
        return;
      }

      setInputError(null);
      setIsRunning(true);

      const order: AgentId[] = ['extractor', 'analyst', 'writer', 'auditor'];
      const startIdx = order.indexOf(startAgent);

      let currentExtractor = outputs.extractor;
      let currentAnalyst = outputs.analyst;
      let currentWriter = outputs.writer;

      if (startIdx === 0) {
        currentExtractor = null;
        currentAnalyst = null;
        currentWriter = null;
        setOutputs(createEmptyOutputs());
        setPipeline(createEmptyPipelineState());
      } else {
        setPipeline((prev) => {
          const next = { ...prev };
          for (let i = startIdx; i < order.length; i++) {
            next[order[i]] = { status: 'idle' };
          }
          return next;
        });
      }

      try {
        // Agen 1: Extract
        if (startIdx <= 0) {
          setActiveTab('extractor');
          setPipeline((prev) => ({
            ...prev,
            extractor: { status: 'running' },
          }));
          try {
            const res = await postJson<{
              result: ExtractorResult;
              durationMs: number;
            }>('/api/agents/extract', {
              documents: activeDocs,
              focusQuestion,
            });
            currentExtractor = res.result;
            setOutputs((prev) => ({ ...prev, extractor: res.result }));
            setPipeline((prev) => ({
              ...prev,
              extractor: { status: 'completed', durationMs: res.durationMs },
            }));
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Gagal menjalankan Agen 1.';
            setPipeline((prev) => ({
              ...prev,
              extractor: { status: 'error', error: msg },
            }));
            setActiveTab('extractor');
            return;
          }
        }

        // Agen 2: Analyze
        if (startIdx <= 1 && currentExtractor) {
          setActiveTab('analyst');
          setPipeline((prev) => ({
            ...prev,
            analyst: { status: 'running' },
          }));
          try {
            const res = await postJson<{
              result: AnalystResult;
              durationMs: number;
            }>('/api/agents/analyze', {
              documents: activeDocs,
              extracted: currentExtractor,
              focusQuestion,
            });
            currentAnalyst = res.result;
            setOutputs((prev) => ({ ...prev, analyst: res.result }));
            setPipeline((prev) => ({
              ...prev,
              analyst: { status: 'completed', durationMs: res.durationMs },
            }));
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Gagal menjalankan Agen 2.';
            setPipeline((prev) => ({
              ...prev,
              analyst: { status: 'error', error: msg },
            }));
            setActiveTab('analyst');
            return;
          }
        }

        // Agen 3: Synthesize
        if (startIdx <= 2 && currentExtractor && currentAnalyst) {
          setActiveTab('writer');
          setPipeline((prev) => ({
            ...prev,
            writer: { status: 'running' },
          }));
          try {
            const res = await postJson<{
              result: WriterResult;
              durationMs: number;
            }>('/api/agents/synthesize', {
              documents: activeDocs,
              extracted: currentExtractor,
              analysis: currentAnalyst,
              focusQuestion,
            });
            currentWriter = res.result;
            setOutputs((prev) => ({ ...prev, writer: res.result }));
            setPipeline((prev) => ({
              ...prev,
              writer: { status: 'completed', durationMs: res.durationMs },
            }));
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Gagal menjalankan Agen 3.';
            setPipeline((prev) => ({
              ...prev,
              writer: { status: 'error', error: msg },
            }));
            setActiveTab('writer');
            return;
          }
        }

        // Agen 4: Audit
        if (startIdx <= 3 && currentWriter) {
          setActiveTab('auditor');
          setPipeline((prev) => ({
            ...prev,
            auditor: { status: 'running' },
          }));
          try {
            const res = await postJson<{
              result: AuditorResult;
              durationMs: number;
            }>('/api/agents/audit', {
              documents: activeDocs,
              draftMarkdown: currentWriter.markdown,
              analysis: currentAnalyst,
            });
            setOutputs((prev) => ({ ...prev, auditor: res.result }));
            setPipeline((prev) => ({
              ...prev,
              auditor: { status: 'completed', durationMs: res.durationMs },
            }));
            setActiveTab('auditor');
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Gagal menjalankan Agen 4.';
            setPipeline((prev) => ({
              ...prev,
              auditor: { status: 'error', error: msg },
            }));
            setActiveTab('auditor');
            return;
          }
        }
      } finally {
        setIsRunning(false);
      }
    },
    [documents, focusQuestion, outputs]
  );

  const handleSendChat = useCallback(
    async (message: string) => {
      const activeDocs = documents.filter((d) => d.content.trim().length > 0);
      if (activeDocs.length === 0) {
        setChatError('Tambahkan dokumen sumber terlebih dahulu sebelum bertanya.');
        return;
      }

      setChatError(null);
      const userMsg: ChatMessage = {
        id: `msg-u-${Date.now()}`,
        role: 'user',
        content: message,
        agent: targetAgent,
        timestamp: formatTimeNow(),
      };
      setChatMessages((prev) => [...prev, userMsg]);
      setIsChatSending(true);

      try {
        const res = await postJson<{
          agentId: ChatTargetAgent;
          reply: string;
          suggestedRevision?: string | null;
        }>('/api/agents/chat', {
          targetAgent,
          message,
          history: chatMessages.map((m) => ({
            role: m.role,
            content: m.content,
            agent: m.agent,
          })),
          documents: activeDocs,
          focusQuestion,
          pipelineResults: outputs,
        });

        const assistantMsg: ChatMessage = {
          id: `msg-a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          agent: res.agentId,
          timestamp: formatTimeNow(),
          suggestedRevision: res.suggestedRevision ?? null,
        };
        setChatMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        setChatError(
          err instanceof Error
            ? err.message
            : 'Gagal memperoleh jawaban dari agen AI.'
        );
      } finally {
        setIsChatSending(false);
      }
    },
    [chatMessages, documents, focusQuestion, outputs, targetAgent]
  );

  const handleApplyRevision = useCallback((revisedMarkdown: string) => {
    setOutputs((prev) => {
      if (prev.auditor) {
        return {
          ...prev,
          auditor: {
            ...prev.auditor,
            finalMarkdown: revisedMarkdown,
            auditStatus: 'Diperbarui dari Diskusi',
          },
        };
      }
      return {
        ...prev,
        writer: { markdown: revisedMarkdown },
      };
    });
    setActiveTab(outputs.auditor ? 'auditor' : 'writer');
  }, [outputs.auditor]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F4EE] text-[#1C1917]">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-20 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#DDD5C7]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark only */}
          <a
            href="#top"
            className="font-display text-xl font-semibold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            DocuVault
          </a>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            aria-label="Navigasi ruang kerja"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]"
          >
            <a
              href="#input-section"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Sumber Dokumen
            </a>
            <a
              href="#pipeline-section"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Alur 4 Agen
            </a>
            <a
              href="#output-section"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Sintesis Akhir
            </a>
            <a
              href="#chat-section"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Diskusi Agen
            </a>
          </nav>

          {/* Zone 3: Single primary action */}
          <button
            type="button"
            onClick={() => runPipelineFrom('extractor')}
            disabled={isRunning || filledDocuments.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#FBF9F5] bg-[#1E3A5F] hover:bg-[#162C49] rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                Memproses...
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                Jalankan Sintesis
              </>
            )}
          </button>
        </div>
      </header>

      {/* Top Section: 4-Agent Pipeline Visualization & Inspection Tabs */}
      <PipelineBar
        pipeline={pipeline}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        hasAnyOutput={hasAnyOutput}
      />

      {/* Main Split Workspace */}
      <main
        id="top"
        className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 lg:py-8"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Panel: Multi-Document Input */}
          <div className="lg:col-span-5 xl:col-span-4">
            <DocumentInputPanel
              documents={documents}
              focusQuestion={focusQuestion}
              isRunning={isRunning}
              onAddDocument={handleAddDocument}
              onUpdateDocument={handleUpdateDocument}
              onRemoveDocument={handleRemoveDocument}
              onUploadFiles={handleUploadFiles}
              onFocusQuestionChange={setFocusQuestion}
              onLoadSample={handleLoadSample}
              onReset={handleReset}
              onRunPipeline={() => runPipelineFrom('extractor')}
              errorMessage={inputError}
            />
          </div>

          {/* Right Panel: Synthesis Output + Interactive Chatbox */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-6 min-w-0">
            <AgentOutputViewer
              activeTab={activeTab}
              pipeline={pipeline}
              outputs={outputs}
              isRunning={isRunning}
              onRetryFromAgent={(agentId) => runPipelineFrom(agentId)}
              onLoadSampleAndHint={handleLoadSample}
              hasDocuments={filledDocuments.length > 0}
            />

            <AgentChatbox
              messages={chatMessages}
              targetAgent={targetAgent}
              isSending={isChatSending}
              disabled={filledDocuments.length === 0}
              hasSynthesis={hasSynthesis}
              onTargetAgentChange={setTargetAgent}
              onSendMessage={handleSendChat}
              onClearChat={() => setChatMessages([])}
              onApplyRevision={handleApplyRevision}
              errorMessage={chatError}
            />
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5DFD3] bg-[#F7F4EE]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>DocuVault Multi-Agent Knowledge Synthesizer</span>
          <span>Ringkasan & verifikasi berbasis dokumen sumber pengguna</span>
        </div>
      </footer>
    </div>
  );
}
