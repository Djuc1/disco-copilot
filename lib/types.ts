export type DocMeta = {
  id: string;
  title: string;
  shortTitle: string;
  issuer: string;
  effective: string;
  url: string;
  note: string;
  /** Ranking weight for retrieval. Primary consumer manual is 1. */
  weight: number;
};

export type Chunk = {
  id: string;
  docId: string;
  docTitle: string;
  docShort: string;
  clause: string;
  label: string;
  chapter?: string;
  chapterTitle?: string;
  section?: string;
  page: number;
  text: string;
  /** Chapter-level ranking weight (1 = neutral). */
  weight: number;
};

export type Citation = {
  chunkId: string;
  docId: string;
  docShort: string;
  docTitle: string;
  clause: string;
  label: string;
  page: number;
  url: string;
  excerpt: string;
};

export type Deadline = {
  text: string;
  clause: string;
  docShort: string;
};

export type CopilotAnswer = {
  status: "answered" | "needs_review" | "not_covered";
  question: string;
  intent: string;
  intentLabel: string;
  answer: string;
  answerHtmlSafe: string;
  summary: string;
  citations: Citation[];
  deadlines: Deadline[];
  actions: string[];
  escalation: string | null;
  suggestedReply: string;
  confidence: "high" | "medium" | "low";
  confidenceScore: number;
  evidence: Array<{
    chunkId: string;
    label: string;
    docShort: string;
    score: number;
    text: string;
  }>;
  retrieval: Array<{ chunkId: string; label: string; docShort: string; score: number }>;
  latencyMs: number;
  engine: "extractive" | "llm";
  warnings: string[];
};

export type TicketStatus = "open" | "drafted" | "escalated" | "resolved";

export type Ticket = {
  id: string;
  consumer: string;
  consumerNo: string;
  disco: string;
  city: string;
  tariff: string;
  sanctionedLoad: string;
  meterType: string;
  category: string;
  subject: string;
  body: string;
  receivedAt: string;
  status: TicketStatus;
  priority: "low" | "normal" | "high" | "urgent";
  channel: "email" | "helpline" | "web" | "walk-in";
  assignedTo: string;
  history: Array<{
    at: string;
    actor: string;
    note: string;
    status?: TicketStatus;
  }>;
};
