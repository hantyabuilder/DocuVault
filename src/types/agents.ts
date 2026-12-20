export type AgentId = 'extractor' | 'analyst' | 'writer' | 'auditor';

export type ChatTargetAgent = 'all' | AgentId;

export type AgentStatus = 'idle' | 'running' | 'completed' | 'error';

export interface SourceDocument {
  id: string;
  label: string;
  title: string;
  content: string;
  fileName?: string;
}

export interface ExtractedDocumentItem {
  sourceLabel: string;
  documentTitle: string;
  summary: string;
  keyFacts: string[];
  figuresAndDates: Array<{
    item: string;
    value: string;
  }>;
  decisions: string[];
  entities: string[];
}

export interface ExtractorResult {
  documents: ExtractedDocumentItem[];
  overviewNote: string;
  rawMarkdown: string;
}

export interface CrossReferenceItem {
  topic: string;
  description: string;
  sources: string[];
}

export interface ContradictionItem {
  topic: string;
  severity: 'tinggi' | 'sedang' | 'rendah';
  description: string;
  claimA: {
    source: string;
    statement: string;
  };
  claimB: {
    source: string;
    statement: string;
  };
  recommendation: string;
}

export interface AnalystResult {
  commonThemes: CrossReferenceItem[];
  complementaryInsights: CrossReferenceItem[];
  contradictions: ContradictionItem[];
  executiveNote: string;
  rawMarkdown: string;
}

export interface WriterResult {
  markdown: string;
}

export interface AuditFinding {
  type: 'terverifikasi' | 'dikoreksi' | 'catatan';
  claim: string;
  note: string;
  sourceReference: string;
}

export interface AuditorResult {
  finalMarkdown: string;
  auditStatus: string;
  verificationSummary: string;
  totalClaimsChecked: number;
  verifiedCount: number;
  correctedCount: number;
  findings: AuditFinding[];
}

export interface AgentStepState {
  status: AgentStatus;
  durationMs?: number;
  error?: string;
}

export interface PipelineState {
  extractor: AgentStepState;
  analyst: AgentStepState;
  writer: AgentStepState;
  auditor: AgentStepState;
}

export interface PipelineOutputs {
  extractor: ExtractorResult | null;
  analyst: AnalystResult | null;
  writer: WriterResult | null;
  auditor: AuditorResult | null;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  agent: ChatTargetAgent;
  timestamp: string;
  suggestedRevision?: string | null;
}
