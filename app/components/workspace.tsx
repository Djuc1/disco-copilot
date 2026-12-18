"use client";

import { useMemo, useState } from "react";
import type { CopilotAnswer, Ticket, TicketStatus } from "@/lib/types";

type WorkspaceProps = {
  initialTickets: Ticket[];
  stats: {
    accuracy: number;
    citationAccuracy: number;
    factAccuracy: number;
    avgLatencyMs: number;
    chunks: number;
  };
};

const STATUS_LABEL: Record<TicketStatus, string> = {
  open: "Open",
  drafted: "Drafted",
  escalated: "Escalated",
  resolved: "Resolved",
};

const STATUS_STYLE: Record<TicketStatus, string> = {
  open: "bg-good-soft text-good",
  drafted: "bg-warn-soft text-warn",
  escalated: "bg-danger-soft text-danger",
  resolved: "bg-surface-deep text-ink-soft",
};

const QUICK_QUESTIONS = [
  "How quickly must DISCO replace a defective meter?",
  "What happens when a bill is delivered with fewer than seven clear days?",
  "How much must a consumer pay before reconnection after defaulting on installments?",
  "What evidence must DISCO record in a theft case?",
];

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-PK", { day: "numeric", month: "short" });
}

function answerStatus(status: CopilotAnswer["status"]): { label: string; className: string } {
  if (status === "answered") {
    return { label: "Answered", className: "bg-good-soft text-good" };
  }
  if (status === "needs_review") {
    return { label: "Needs review", className: "bg-warn-soft text-warn" };
  }
  return { label: "Not covered", className: "bg-danger-soft text-danger" };
}

function engineNote(answer: CopilotAnswer | null): string {
  if (!answer) return "Extractive answers, no model call";
  return `${answer.retrieval.length} clauses retrieved in ${answer.latencyMs} ms`;
}

function CitedText({ text }: { text: string }) {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <p className="answer-copy max-w-[68ch] text-ink">
      {parts.map((part, index) => {
        const match = /^\[(\d+)\]$/.exec(part);
        if (!match) return <span key={index}>{part}</span>;
        return (
          <sup key={index} className="citation-ref" title={`Citation ${match[1]}`}>
            {match[1]}
          </sup>
        );
      })}
    </p>
  );
}

export function Workspace({ initialTickets, stats }: WorkspaceProps) {
  const [tickets, setTickets] = useState(initialTickets);
  const [selectedId, setSelectedId] = useState(initialTickets[0]?.id ?? "");
  const [question, setQuestion] = useState(initialTickets[0]?.subject ?? "");
  const [answer, setAnswer] = useState<CopilotAnswer | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "live" | "urgent">("all");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const selected = tickets.find((ticket) => ticket.id === selectedId) ?? null;

  const visibleTickets = useMemo(() => {
    if (filter === "live") return tickets.filter((ticket) => ticket.status !== "resolved");
    if (filter === "urgent") {
      return tickets.filter((ticket) => ticket.priority === "urgent" || ticket.priority === "high");
    }
    return tickets;
  }, [filter, tickets]);

  const liveCount = tickets.filter((ticket) => ticket.status !== "resolved").length;
  const urgentCount = tickets.filter(
    (ticket) => ticket.priority === "urgent" || ticket.priority === "high",
  ).length;

  function selectTicket(ticket: Ticket) {
    setSelectedId(ticket.id);
    setQuestion(ticket.subject);
    setAnswer(null);
    setError(null);
    setCopyStatus("idle");
  }

  async function ask() {
    const trimmed = question.trim();
    if (trimmed.length < 3 || loading) return;
    setLoading(true);
    setError(null);
    setAnswer(null);
    setCopyStatus("idle");
    try {
      const response = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          ticket: selected
            ? {
                disco: selected.disco,
                consumer: selected.consumer,
                consumerNo: selected.consumerNo,
                subject: selected.subject,
              }
            : undefined,
        }),
      });
      const payload = (await response.json()) as CopilotAnswer | { error: string };
      if (!response.ok || "error" in payload) {
        throw new Error("error" in payload ? payload.error : "The copilot could not answer.");
      }
      setAnswer(payload);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The copilot could not answer.");
    } finally {
      setLoading(false);
    }
  }

  async function updateStatus(status: TicketStatus) {
    if (!selected || updatingStatus) return;
    setUpdatingStatus(true);
    try {
      const response = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selected.id,
          status,
          note: `Status set to ${status} from the workspace.`,
        }),
      });
      const payload = (await response.json()) as { ticket?: Ticket; error?: string };
      if (!response.ok || !payload.ticket) throw new Error(payload.error ?? "Could not update.");
      const updated = payload.ticket;
      setTickets((current) =>
        current.map((ticket) => (ticket.id === updated.id ? updated : ticket)),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the ticket.");
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function copyReply() {
    if (!answer) return;
    try {
      await navigator.clipboard.writeText(answer.suggestedReply);
      setCopyStatus("copied");
      window.setTimeout(() => setCopyStatus("idle"), 2200);
    } catch {
      setCopyStatus("failed");
    }
  }

  const status = answer ? answerStatus(answer.status) : null;

  return (
    <main id="main" className="mx-auto w-full max-w-[1440px] px-4 pb-12 pt-6 sm:px-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[62ch]">
          <h1 className="text-[34px] leading-[1.05] sm:text-[42px]">Complaint desk</h1>
          <p className="mt-3 text-[17px] leading-relaxed text-ink-soft">
            Draft a reply from the indexed NEPRA rules. Each answer carries the clause, page and
            verbatim excerpt behind it.
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4 lg:shrink-0">
          <LedgerStat label="Live tickets" value={String(liveCount)} />
          <LedgerStat label="Chunks indexed" value={String(stats.chunks)} />
          <LedgerStat label="Strict eval" value={`${stats.accuracy}%`} accent />
          <LedgerStat label="Average draft" value={`${stats.avgLatencyMs} ms`} />
        </dl>
      </div>

      <div className="mt-6 grid gap-4 xl:h-[calc(100vh-13.5rem)] xl:min-h-[640px] xl:grid-cols-[300px_minmax(0,1fr)_340px]">
        <aside aria-label="Ticket inbox" className="sheet flex min-h-0 flex-col overflow-hidden">
          <div className="px-4 pb-3 pt-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-[21px]">Inbox</h2>
              <span className="tnum text-[13.5px] text-ink-soft">
                {visibleTickets.length} shown
              </span>
            </div>
            <div
              role="group"
              aria-label="Filter tickets"
              className="mt-3 grid grid-cols-3 overflow-hidden rounded-[4px] border border-line-strong"
            >
              {(
                [
                  ["all", "All"],
                  ["live", "Live"],
                  ["urgent", "Priority"],
                ] as const
              ).map(([value, label]) => {
                const active = filter === value;
                const count =
                  value === "all" ? tickets.length : value === "live" ? liveCount : urgentCount;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(value)}
                    className={`tnum inline-flex min-h-11 items-center justify-center gap-1.5 border-r border-line-strong text-[13.5px] font-medium transition-colors duration-150 last:border-r-0 ${
                      active
                        ? "bg-ink text-surface"
                        : "bg-surface text-ink-soft hover:bg-surface-deep hover:text-ink"
                    }`}
                  >
                    {label}
                    <span className={active ? "text-surface" : "text-ink-soft"}>{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="scroll-thin max-h-[380px] min-h-0 flex-1 overflow-y-auto border-t border-line xl:max-h-none">
            {visibleTickets.length === 0 ? (
              <p className="px-4 py-8 text-[14.5px] leading-relaxed text-ink-soft">
                No tickets match this filter. Choose All to see the full inbox.
              </p>
            ) : null}
            {visibleTickets.map((ticket) => {
              const active = ticket.id === selectedId;
              const priorityFlag = ticket.priority === "urgent" || ticket.priority === "high";
              return (
                <button
                  key={ticket.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectTicket(ticket)}
                  className={`block w-full border-b border-line px-4 py-3 text-left transition-colors duration-150 last:border-b-0 ${
                    active ? "bg-accent-soft" : "hover:bg-surface-deep/60"
                  }`}
                >
                  <span className="flex items-center gap-2 text-[13px] text-ink-soft">
                    <span className="tnum font-medium text-ink">{ticket.id}</span>
                    <span>{formatDate(ticket.receivedAt)}</span>
                    {priorityFlag ? (
                      <span className="ml-auto font-medium text-danger">High priority</span>
                    ) : null}
                  </span>
                  <span className="mt-1.5 block text-[15px] font-medium leading-snug text-ink">
                    {ticket.subject}
                  </span>
                  <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                    <span
                      className={`rounded-[3px] px-1.5 py-0.5 text-[12px] font-medium ${
                        STATUS_STYLE[ticket.status]
                      }`}
                    >
                      {STATUS_LABEL[ticket.status]}
                    </span>
                    <span className="text-ink-soft">{ticket.disco}</span>
                    <span className="ml-auto text-ink-soft">{ticket.channel}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        <section aria-label="Draft answer" className="sheet flex min-h-0 flex-col overflow-hidden">
          {selected ? (
            <div className="border-b border-line bg-surface-deep/45 px-4 py-4 sm:px-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[14px] text-ink-soft">
                    <span className="tnum font-medium text-ink">{selected.id}</span>
                    {", "}
                    <span className="capitalize">{selected.category} complaint</span>
                  </p>
                  <h2 className="mt-1 text-[22px] leading-tight">{selected.consumer}</h2>
                  <p className="mt-1 text-[14px] leading-relaxed text-ink-soft">
                    {selected.consumerNo}, {selected.tariff}, {selected.sanctionedLoad},{" "}
                    {selected.city}
                  </p>
                </div>
                <div className="field shrink-0">
                  <label htmlFor="ticket-status" className="field-label">
                    Ticket status
                  </label>
                  <select
                    id="ticket-status"
                    value={selected.status}
                    disabled={updatingStatus}
                    onChange={(event) => void updateStatus(event.target.value as TicketStatus)}
                    className="field-control w-auto min-w-[148px]"
                  >
                    {Object.entries(STATUS_LABEL).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="mt-3 max-w-[72ch] text-[15px] leading-relaxed text-ink-soft">
                {selected.body}
              </p>
              {updatingStatus ? (
                <p className="mt-2 text-[13.5px] text-ink-soft" role="status">
                  Saving ticket status…
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="border-b border-line px-4 py-4 sm:px-5">
            <div className="field">
              <label htmlFor="question" className="field-label text-[15px]">
                Question for the rulebook
              </label>
              <textarea
                id="question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                    event.preventDefault();
                    void ask();
                  }
                }}
                rows={3}
                placeholder="Describe the billing, metering or disconnection question"
                className="field-control"
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void ask()}
                disabled={loading || question.trim().length < 3}
                className="btn-primary"
              >
                {loading ? "Retrieving cited answer…" : "Draft cited answer"}
              </button>
              <button
                type="button"
                onClick={() => setQuestion(selected?.subject ?? "")}
                disabled={loading}
                className="btn-secondary"
              >
                Reset to ticket
              </button>
              <span className="ml-auto hidden text-[13.5px] text-ink-soft sm:block">
                {engineNote(answer)}
              </span>
            </div>

            {!answer && !loading ? (
              <div className="mt-4">
                <h3 className="text-[14px] font-medium text-ink-soft">
                  Or start from a worked question
                </h3>
                <ul className="mt-1 max-w-[72ch]">
                  {QUICK_QUESTIONS.map((prompt) => (
                    <li key={prompt}>
                      <button
                        type="button"
                        onClick={() => setQuestion(prompt)}
                        className="min-h-11 py-2 text-left text-[14.5px] leading-snug text-accent underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:decoration-accent"
                      >
                        {prompt}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="scroll-thin min-h-0 flex-1 px-4 py-5 sm:px-5 xl:overflow-y-auto">
            {error ? (
              <div
                role="alert"
                className="mb-4 max-w-[68ch] rounded-[4px] border border-danger bg-danger-soft px-4 py-3 text-[15px] leading-relaxed text-danger"
              >
                {error}
              </div>
            ) : null}

            {loading ? <AnswerSkeleton /> : null}

            {!loading && !answer && !error ? <EmptyAnswer selected={selected} /> : null}

            {answer ? (
              <article key={`${answer.question}-${answer.latencyMs}`} className="rise">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  {status ? (
                    <span
                      className={`rounded-[3px] px-2 py-1 text-[13px] font-medium ${status.className}`}
                    >
                      {status.label}
                    </span>
                  ) : null}
                  <span className="text-[14px] text-ink-soft">{answer.intentLabel}</span>
                  <span className="tnum ml-auto text-[13.5px] text-ink-soft">
                    {answer.confidence} confidence, score {answer.confidenceScore},{" "}
                    {answer.latencyMs} ms
                  </span>
                </div>

                <h3 className="mt-3 max-w-[56ch] text-[24px] leading-[1.2] tracking-[-0.015em] sm:text-[27px]">
                  {answer.summary}
                </h3>

                <div className="mt-4">
                  <CitedText text={answer.answer} />
                </div>

                {answer.actions.length ? (
                  <section className="mt-6 max-w-[68ch]">
                    <h4 className="text-[19px]">What to do</h4>
                    <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink marker:text-ink-soft">
                      {answer.actions.map((action) => (
                        <li key={action}>{action}</li>
                      ))}
                    </ol>
                  </section>
                ) : null}

                {answer.escalation ? (
                  <p className="mt-4 max-w-[68ch] text-[15px] leading-relaxed text-ink-soft">
                    <span className="font-medium text-ink">Escalation.</span> {answer.escalation}
                  </p>
                ) : null}

                <section className="mt-6">
                  <div className="flex items-baseline justify-between gap-3">
                    <h4 className="text-[19px]">Citations</h4>
                    <span className="tnum text-[13.5px] text-ink-soft">
                      {answer.citations.length} clause
                      {answer.citations.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  {answer.citations.length ? (
                    <ol className="mt-2 border-t border-line">
                      {answer.citations.map((citation, index) => (
                        <li key={citation.chunkId} className="border-b border-line py-3.5">
                          <div className="flex items-start gap-3">
                            <span className="tnum mt-0.5 w-5 shrink-0 font-serif text-[19px] leading-none text-accent">
                              {index + 1}.
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[15px] font-medium leading-snug text-ink">
                                {citation.docShort}, {citation.label}
                              </p>
                              <p className="mt-0.5 text-[13.5px] leading-relaxed text-ink-soft">
                                Page {citation.page}. {citation.docTitle}
                              </p>
                              <details className="group mt-1">
                                <summary className="flex min-h-11 cursor-pointer list-none items-center text-[14px] text-accent">
                                  Read the indexed excerpt
                                </summary>
                                <blockquote className="quote mt-1">
                                  {citation.excerpt}
                                </blockquote>
                              </details>
                            </div>
                            <a
                              href={citation.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 px-1 text-[13.5px] text-ink-soft underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:text-ink hover:decoration-accent"
                            >
                              Source PDF
                              <ExternalIcon />
                            </a>
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
                      No clause was cited for this question.
                    </p>
                  )}
                </section>

                <details className="mt-6 border-t border-line">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 text-[15px] font-medium text-ink">
                    <span>Suggested consumer reply</span>
                    <span className="text-[13.5px] font-normal text-ink-soft">
                      {copyStatus === "copied" ? "Copied to clipboard" : "Open reply"}
                    </span>
                  </summary>
                  <pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap rounded-[4px] border border-line bg-bg p-4 font-sans text-[14.5px] leading-relaxed text-ink">
                    {answer.suggestedReply}
                  </pre>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void copyReply()}
                      className="btn-secondary"
                    >
                      {copyStatus === "copied" ? <CheckIcon /> : <CopyIcon />}
                      {copyStatus === "copied" ? "Copied to clipboard" : "Copy reply"}
                    </button>
                    {copyStatus === "failed" ? (
                      <span className="text-[14px] text-danger" role="status">
                        Could not copy automatically. Select the reply text and copy it manually.
                      </span>
                    ) : null}
                  </div>
                </details>
              </article>
            ) : null}
          </div>
        </section>

        <aside aria-label="Evidence" className="sheet flex min-h-0 flex-col overflow-hidden">
          <div className="px-4 pb-3 pt-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-[21px]">Evidence</h2>
              <span className="tnum text-[13.5px] text-ink-soft">
                {answer ? `${answer.evidence.length} chunks` : "retrieval trace"}
              </span>
            </div>
            <p className="mt-1.5 text-[14px] leading-relaxed text-ink-soft">
              What the engine retrieved, why the answer earned its confidence, and what it could
              not verify.
            </p>
          </div>

          <div className="scroll-thin min-h-0 flex-1 border-t border-line px-4 py-4 xl:overflow-y-auto">
            {!answer ? (
              <div className="space-y-5">
                <section>
                  <h3 className="text-[18px]">How an answer is built</h3>
                  <ol className="mt-2 list-decimal space-y-2 pl-5 text-[14.5px] leading-relaxed text-ink-soft marker:text-ink-soft">
                    <li>
                      <span className="font-medium text-ink">Route.</span> The question maps to a
                      complaint intent and an anchor clause family.
                    </li>
                    <li>
                      <span className="font-medium text-ink">Retrieve.</span> Local BM25 with query
                      expansion and document hints ranks the indexed chunks.
                    </li>
                    <li>
                      <span className="font-medium text-ink">Ground.</span> Only retrieved sentences
                      are quoted; each citation number maps to one chunk.
                    </li>
                    <li>
                      <span className="font-medium text-ink">Abstain.</span> Account facts, tariff
                      rates and other jurisdictions are refused.
                    </li>
                  </ol>
                </section>
                <p className="text-[14px] leading-relaxed text-ink-soft">
                  <span className="font-medium text-ink">Indexed:</span> CSM 2025, PSDR 2005 and
                  PSDR 2026. No live consumer ledger and no external model call.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <section>
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-[18px]">Confidence</h3>
                    <span className="tnum text-[13.5px] text-ink-soft">
                      {answer.confidenceScore} / 60
                    </span>
                  </div>
                  <div
                    role="img"
                    aria-label={`Confidence ${answer.confidence}, score ${answer.confidenceScore} of 60`}
                    className="mt-2 h-2 overflow-hidden rounded-full bg-surface-deep"
                  >
                    <div
                      className={`h-full rounded-full ${
                        answer.confidence === "high"
                          ? "bg-good"
                          : answer.confidence === "medium"
                            ? "bg-warn"
                            : "bg-danger"
                      }`}
                      style={{
                        width: `${Math.min(100, Math.max(0, (answer.confidenceScore / 55) * 100))}%`,
                      }}
                    />
                  </div>
                  <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
                    {answer.confidence === "high"
                      ? "Anchor clause retrieved and multiple citations attached."
                      : answer.confidence === "medium"
                        ? "Relevant evidence found. Verify the clause before sending."
                        : "Weak margin. Treat this as a lead, not a determination."}
                  </p>
                </section>

                {answer.deadlines.length ? (
                  <section>
                    <h3 className="text-[18px]">Deadlines found</h3>
                    <ul className="mt-2 space-y-2.5">
                      {answer.deadlines.map((deadline) => (
                        <li key={`${deadline.clause}-${deadline.text}`}>
                          <p className="tnum text-[13.5px] font-medium text-accent">
                            {deadline.docShort}, {deadline.clause}
                          </p>
                          <p className="mt-0.5 text-[14.5px] leading-relaxed text-ink-soft">
                            {deadline.text}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                <section>
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-[18px]">Selected evidence</h3>
                    <span className="tnum text-[13.5px] text-ink-soft">
                      {answer.evidence.length} chunks
                    </span>
                  </div>
                  <div className="mt-2 border-t border-line">
                    {answer.evidence.map((item, index) => (
                      <details key={item.chunkId} className="group border-b border-line">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 py-2">
                          <span className="tnum w-5 shrink-0 text-[13.5px] text-ink-soft">
                            {index + 1}.
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[14.5px] font-medium text-ink">
                            {item.docShort}, {item.label}
                          </span>
                          <span className="tnum shrink-0 text-[13.5px] text-accent">
                            {item.score}
                          </span>
                        </summary>
                        <div className="pb-3 pl-7">
                          <div className="h-1.5 overflow-hidden rounded-full bg-surface-deep">
                            <div
                              className="h-full rounded-full bg-accent"
                              style={{
                                width: `${Math.min(
                                  100,
                                  (item.score /
                                    Math.max(1, answer.evidence[0]?.score ?? 1)) *
                                    100,
                                )}%`,
                              }}
                            />
                          </div>
                          <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
                            {item.text}
                          </p>
                        </div>
                      </details>
                    ))}
                  </div>
                </section>

                {answer.warnings.length ? (
                  <section className="rounded-[4px] border border-warn bg-warn-soft px-3.5 py-3 text-warn">
                    <h3 className="text-[17px] text-warn">Verify before sending</h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[14px] leading-relaxed marker:text-warn">
                      {answer.warnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                <details>
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-medium text-ink">
                    <span>Raw retrieval trace</span>
                    <span className="tnum text-[13.5px] font-normal text-ink-soft">
                      {answer.retrieval.length} ranked
                    </span>
                  </summary>
                  <ol className="mt-1 space-y-1 border-t border-line pt-2">
                    {answer.retrieval.map((item, index) => (
                      <li
                        key={item.chunkId}
                        className="flex items-baseline gap-2 text-[13.5px] leading-relaxed"
                      >
                        <span className="tnum w-5 shrink-0 text-ink-soft">{index + 1}.</span>
                        <span className="min-w-0 flex-1 truncate text-ink">
                          {item.docShort}, {item.label}
                        </span>
                        <span className="tnum shrink-0 text-ink-soft">{item.score}</span>
                      </li>
                    ))}
                  </ol>
                </details>
              </div>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}

function LedgerStat({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div>
      <dt className="text-[13.5px] leading-snug text-ink-soft">{label}</dt>
      <dd
        className={`tnum mt-1 font-serif text-[28px] font-medium leading-none ${
          accent ? "text-accent" : "text-ink"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function EmptyAnswer({ selected }: { selected: Ticket | null }) {
  return (
    <div className="max-w-[68ch]">
      <h3 className="text-[24px] leading-tight">No answer yet. Ask the rulebook.</h3>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
        The draft is built from retrieved clause text, not from a free-form model. A wrong clause
        counts as a failure in this system, which is why the evaluation is strict.
      </p>
      <div className="mt-5 border-t border-line pt-4">
        <h4 className="text-[18px]">Current ticket</h4>
        {selected ? (
          <>
            <p className="mt-1.5 text-[15px] font-medium leading-snug text-ink">
              {selected.subject}
            </p>
            <p className="mt-1 text-[14px] leading-relaxed text-ink-soft">
              {selected.disco}, {selected.category} complaint, assigned to {selected.assignedTo}
            </p>
          </>
        ) : (
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-soft">
            Select a ticket in the inbox to attach its context.
          </p>
        )}
      </div>
    </div>
  );
}

function AnswerSkeleton() {
  return (
    <div role="status" aria-label="Retrieving cited answer" className="max-w-[68ch] space-y-3">
      <span className="sr-only">Retrieving cited answer</span>
      <div className="skeleton h-4 w-24 rounded-[3px] bg-surface-deep" />
      <div className="skeleton h-7 w-4/5 rounded-[3px] bg-surface-deep" />
      <div className="skeleton h-3.5 w-full rounded-[3px] bg-surface-deep" />
      <div className="skeleton h-3.5 w-11/12 rounded-[3px] bg-surface-deep" />
      <div className="skeleton h-3.5 w-3/4 rounded-[3px] bg-surface-deep" />
      <div className="grid gap-3 pt-3 sm:grid-cols-2">
        <div className="skeleton h-24 rounded-[4px] bg-surface-deep" />
        <div className="skeleton h-24 rounded-[4px] bg-surface-deep" />
      </div>
    </div>
  );
}

function ExternalIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M14 4h6v6M20 4l-8 8M20 14v6H4V4h6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="2" />
      <path d="M5 15V5a2 2 0 0 1 2-2h8" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m5 12 4.5 4.5L19 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
