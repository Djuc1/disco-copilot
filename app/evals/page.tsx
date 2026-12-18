import type { Metadata } from "next";
import type { ReactNode } from "react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ProofMark } from "../components/proof-mark";

export const metadata: Metadata = {
  title: "Evaluations | DISCO Copilot",
  description:
    "Strict evaluation of the DISCO Copilot on 100 NEPRA billing, metering and complaint questions, including every failure.",
};

type Metrics = {
  total: number;
  passed: number;
  failed: number;
  accuracy: number;
  statusAccuracy: number;
  citationAccuracy: number;
  factAccuracy: number;
  retrievalRecall: number;
  answeredTotal: number;
  outOfScopeTotal: number;
  avgLatencyMs: number;
};

type CategoryRow = {
  category: string;
  total: number;
  passed: number;
  accuracy: number;
};

type TypeRow = {
  type: string;
  total: number;
  passed: number;
  accuracy: number;
};

type EvalResult = {
  id: string;
  type: string;
  category: string;
  question: string;
  expectedStatus: "answered" | "not_covered";
  status: string;
  statusHit: boolean;
  expectedClauses: string[];
  citedClauses: string[];
  retrievedClauses: string[];
  clauseHit: boolean;
  retrievalHit: boolean;
  expectedFacts: string[];
  missingFacts: string[];
  factsHit: boolean;
  pass: boolean;
  confidence: "high" | "medium" | "low";
  confidenceScore: number;
  latencyMs: number;
  intent: string;
  answerPreview: string;
  notes?: string;
};

type EvalReport = {
  generatedAt: string;
  corpus: string[];
  methodology: { pass: string; caveat: string };
  metrics: Metrics;
  byCategory: CategoryRow[];
  byType: TypeRow[];
  intents: Array<{ intent: string; count: number }>;
  failures: EvalResult[];
  results: EvalResult[];
};

function loadReport(): EvalReport | null {
  try {
    return JSON.parse(
      readFileSync(path.join(process.cwd(), "data", "eval", "results.json"), "utf8"),
    ) as EvalReport;
  } catch {
    return null;
  }
}

function formatGenerated(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const iso = date.toISOString();
  return `${iso.slice(0, 10)} at ${iso.slice(11, 16)} UTC`;
}

function humanize(value: string): string {
  const spaced = value.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function barTone(accuracy: number): { bar: string; text: string } {
  if (accuracy >= 90) return { bar: "bg-good", text: "text-good" };
  if (accuracy >= 80) return { bar: "bg-accent", text: "text-accent" };
  return { bar: "bg-danger", text: "text-danger" };
}

export default function EvalsPage() {
  const report = loadReport();

  if (!report) {
    return (
      <main id="main" className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-8 sm:px-6">
        <h1 className="text-[40px] leading-[1.05] sm:text-[52px]">Evaluations</h1>
        <div className="sheet mt-6 max-w-[62ch] p-6">
          <h2 className="text-[23px]">No evaluation results found</h2>
          <p className="mt-2 text-[16px] leading-relaxed text-ink-soft">
            Run{" "}
            <code className="tnum rounded-[3px] border border-line bg-bg px-1.5 py-0.5 text-[14px]">
              npm run eval
            </code>{" "}
            to generate <code className="tnum text-[14px]">data/eval/results.json</code> and the
            Markdown report.
          </p>
        </div>
      </main>
    );
  }

  const { metrics, methodology, byCategory, byType, failures, results } = report;
  const falsePremise = byType.find((row) => row.type === "false_premise");

  return (
    <main id="main" className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-8 sm:px-6">
      <header className="grid gap-7 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-end lg:gap-10">
        <h1 className="max-w-[680px] text-[40px] leading-[1.04] tracking-[-0.02em] sm:text-[54px] lg:text-[64px]">
          {metrics.passed} of {metrics.total} answers{" "}
          <ProofMark>fully correct.</ProofMark>
        </h1>
        <div className="max-w-[480px] lg:justify-self-end lg:pb-1">
          <p className="text-[17px] leading-relaxed text-ink-soft">
            A strict, reproducible test over 100 billing, metering, disconnection, complaint and
            out-of-scope questions. It publishes every failure and its cause. Ground truth is
            written from the indexed NEPRA clause text. The copilot is extractive and makes no
            model call.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a href="/api/eval/report" className="btn-primary">
              Download report
              <span className="text-[13px] font-normal">Markdown</span>
            </a>
            <a href="/api/eval" target="_blank" rel="noreferrer" className="btn-secondary">
              Raw results
              <span className="text-[13px] font-normal text-ink-soft">JSON</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        </div>
      </header>

      <dl className="sheet mt-9 grid grid-cols-2 gap-px overflow-hidden bg-line md:grid-cols-3 xl:grid-cols-6">
        <Metric
          label="Overall accuracy"
          value={`${metrics.accuracy}%`}
          detail={`${metrics.passed} of ${metrics.total} passed`}
          accent
        />
        <Metric
          label="Status match"
          value={`${metrics.statusAccuracy}%`}
          detail={`${metrics.answeredTotal} answered, ${metrics.outOfScopeTotal} abstained`}
        />
        <Metric
          label="Correct clause cited"
          value={`${metrics.citationAccuracy}%`}
          detail="Expected clause in the citations"
        />
        <Metric
          label="Facts present"
          value={`${metrics.factAccuracy}%`}
          detail="Every expected fact in the answer"
        />
        <Metric
          label="Clause retrieved"
          value={`${metrics.retrievalRecall}%`}
          detail="Expected clause in the top evidence"
        />
        <Metric
          label="Average latency"
          value={`${metrics.avgLatencyMs} ms`}
          detail="In-process, no network call"
        />
      </dl>

      <div className="mt-12 grid gap-x-12 gap-y-9 lg:grid-cols-[1.1fr_0.9fr]">
        <section>
          <h2 className="text-[30px] leading-tight">A pass is strict by design</h2>
          <p className="mt-2 max-w-[68ch] text-[16px] leading-relaxed text-ink-soft">
            {methodology.pass}
          </p>
          <ul className="mt-4 max-w-[68ch] space-y-2.5 text-[15.5px] leading-relaxed">
            <li>
              <span className="font-medium text-ink">Right status.</span>{" "}
              <span className="text-ink-soft">
                Answered when the question is in scope. Abstained only for out-of-scope questions.
              </span>
            </li>
            <li>
              <span className="font-medium text-ink">Right clause.</span>{" "}
              <span className="text-ink-soft">
                At least one expected clause appears in the citations attached to the answer.
              </span>
            </li>
            <li>
              <span className="font-medium text-ink">Every fact.</span>{" "}
              <span className="text-ink-soft">
                Each expected fact appears in the answer text after normalization.
              </span>
            </li>
            <li>
              <span className="font-medium text-ink">Clean abstention.</span>{" "}
              <span className="text-ink-soft">
                Out-of-scope questions pass only when the copilot refuses to answer.
              </span>
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-[30px] leading-tight">Read this before trusting the number</h2>
          <p className="mt-2 max-w-[64ch] text-[16px] leading-relaxed text-ink-soft">
            {methodology.caveat}
          </p>
          <h3 className="mt-5 text-[18px]">Corpus evaluated</h3>
          <ul className="mt-2 max-w-[64ch] list-disc space-y-1 pl-5 text-[15px] leading-relaxed text-ink-soft">
            {report.corpus.map((doc) => (
              <li key={doc}>{doc}</li>
            ))}
          </ul>
          <p className="mt-4 text-[14px] text-ink-soft">
            Generated {formatGenerated(report.generatedAt)}.
          </p>
        </section>
      </div>

      <div className="sheet mt-12 grid lg:grid-cols-2">
        <section className="p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[27px] leading-tight">By category</h2>
            <span className="tnum text-[13.5px] text-ink-soft">
              {byCategory.length} categories
            </span>
          </div>
          <div className="mt-5 space-y-4">
            {byCategory.map((row) => (
              <GroupBar
                key={row.category}
                label={humanize(row.category)}
                total={row.total}
                passed={row.passed}
                accuracy={row.accuracy}
              />
            ))}
          </div>
        </section>

        <section className="border-t border-line p-5 sm:p-6 lg:border-l lg:border-t-0">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[27px] leading-tight">By question type</h2>
            <span className="tnum text-[13.5px] text-ink-soft">{byType.length} types</span>
          </div>
          <div className="mt-5 space-y-4">
            {byType.map((row) => (
              <GroupBar
                key={row.type}
                label={humanize(row.type)}
                total={row.total}
                passed={row.passed}
                accuracy={row.accuracy}
              />
            ))}
          </div>
          <p className="mt-6 max-w-[62ch] text-[15px] leading-relaxed text-ink-soft">
            Single-hop questions dominate the set. The false-premise slice is the weakest at{" "}
            <span className="tnum font-medium text-ink">{falsePremise?.accuracy ?? 0}%</span>: the
            copilot answers with a relevant clause, but sometimes cites a neighbouring sub-clause
            or drops the numeric cap the premise denies.
          </p>
        </section>
      </div>

      <section className="mt-14">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-[66ch]">
            <h2 className="text-[34px] leading-tight sm:text-[40px]">Where the copilot fails</h2>
            <p className="mt-2 text-[16px] leading-relaxed text-ink-soft">
              All {failures.length} failing questions are shown verbatim with the clause expected,
              the clauses cited instead, any missing fact, and the answer the pipeline produced.
              They are published as limitations, not averaged away.
            </p>
          </div>
          <p className="tnum shrink-0 text-[15px] font-medium text-danger">
            {failures.length} of {metrics.total} failed
          </p>
        </div>

        <div className="sheet mt-6 overflow-hidden">
          {failures.map((failure) => (
            <FailureEntry key={failure.id} failure={failure} />
          ))}
        </div>
      </section>

      <section className="mt-14">
        <div className="max-w-[66ch]">
          <h2 className="text-[34px] leading-tight sm:text-[40px]">All 100 questions</h2>
          <p className="mt-2 text-[16px] leading-relaxed text-ink-soft">
            Every question with its status, expected clause, fact check and result, passes as well
            as failures. Open the table to inspect the full set.
          </p>
        </div>
        <details className="sheet mt-5 overflow-hidden">
          <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-5 py-4 text-[15.5px] font-medium text-ink transition-colors duration-150 hover:bg-surface-deep/60">
            <span>Show the full {results.length}-question results table</span>
            <span className="tnum text-[13.5px] font-normal text-ink-soft">
              {metrics.passed} pass, {metrics.failed} fail
            </span>
          </summary>
          <div className="scroll-thin max-h-[680px] overflow-auto border-t border-line">
            <table className="w-full min-w-[1040px] border-collapse text-left text-[13.5px]">
              <thead className="sticky top-0 z-10 bg-surface-deep text-ink-soft">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    ID
                  </th>
                  <th scope="col" className="px-3 py-3 font-medium">
                    Question
                  </th>
                  <th scope="col" className="px-3 py-3 font-medium">
                    Category
                  </th>
                  <th scope="col" className="px-3 py-3 font-medium">
                    Type
                  </th>
                  <th scope="col" className="px-3 py-3 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-3 py-3 font-medium">
                    Expected clause
                  </th>
                  <th scope="col" className="px-3 py-3 font-medium">
                    Facts
                  </th>
                  <th scope="col" className="px-3 py-3 font-medium">
                    Result
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    ms
                  </th>
                </tr>
              </thead>
              <tbody>
                {results.map((result) => (
                  <tr
                    key={result.id}
                    className={`border-t border-line ${result.pass ? "" : "bg-danger-soft/40"}`}
                  >
                    <td className="tnum whitespace-nowrap px-4 py-3 text-ink-soft">{result.id}</td>
                    <td className="max-w-[360px] px-3 py-3 leading-snug text-ink">
                      {result.question}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-ink-soft">
                      {humanize(result.category)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-ink-soft">
                      {humanize(result.type)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span className={result.statusHit ? "text-good" : "font-medium text-danger"}>
                        {humanize(result.status)}
                        {result.statusHit ? "" : ` (expected ${humanize(result.expectedStatus)})`}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      {result.expectedClauses.length ? (
                        <span className={result.clauseHit ? "text-good" : "font-medium text-danger"}>
                          <span className="tnum">{result.expectedClauses.join(", ")}</span>
                          {", "}
                          {result.clauseHit ? "cited" : "missed"}
                        </span>
                      ) : (
                        <span className="text-ink-soft">None</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {result.expectedFacts.length ? (
                        <span className={result.factsHit ? "text-good" : "font-medium text-danger"}>
                          {result.factsHit
                            ? `All ${result.expectedFacts.length} present`
                            : `Missing: ${result.missingFacts.join(", ")}`}
                        </span>
                      ) : (
                        <span className="text-ink-soft">None</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={`font-medium ${result.pass ? "text-good" : "text-danger"}`}
                      >
                        {result.pass ? "Pass" : "Fail"}
                      </span>
                    </td>
                    <td className="tnum whitespace-nowrap px-4 py-3 text-right text-ink-soft">
                      {result.latencyMs}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
    </main>
  );
}

function Metric({
  label,
  value,
  detail,
  accent = false,
}: {
  label: string;
  value: string;
  detail: string;
  accent?: boolean;
}) {
  return (
    <div className="bg-surface px-5 py-4">
      <dt className="text-[13.5px] leading-snug text-ink-soft">{label}</dt>
      <dd
        className={`tnum mt-1.5 font-serif text-[32px] font-medium leading-none ${
          accent ? "text-accent" : "text-ink"
        }`}
      >
        {value}
      </dd>
      <dd className="mt-2 text-[13px] leading-snug text-ink-soft">{detail}</dd>
    </div>
  );
}

function GroupBar({
  label,
  total,
  passed,
  accuracy,
}: {
  label: string;
  total: number;
  passed: number;
  accuracy: number;
}) {
  const tone = barTone(accuracy);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[15px] font-medium text-ink">{label}</span>
        <span className="tnum text-[13.5px] text-ink-soft">
          {passed} of {total},{" "}
          <span className={`font-medium ${tone.text}`}>{accuracy}%</span>
        </span>
      </div>
      <div
        role="img"
        aria-label={`${label}: ${passed} of ${total} passed, ${accuracy}%`}
        className="mt-2 h-2 overflow-hidden rounded-full bg-surface-deep"
      >
        <div
          className={`h-full rounded-full ${tone.bar}`}
          style={{ width: `${Math.min(100, Math.max(0, accuracy))}%` }}
        />
      </div>
    </div>
  );
}

function FailureEntry({ failure }: { failure: EvalResult }) {
  return (
    <article className="border-t border-line px-5 py-6 first:border-t-0 sm:px-7">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13.5px] text-ink-soft">
        <span className="tnum font-medium text-danger">{failure.id}</span>
        <span>{humanize(failure.category)}</span>
        <span>{humanize(failure.type)}</span>
        <span>{humanize(failure.intent)} intent</span>
        <span className="tnum ml-auto">
          {failure.confidence} confidence, score {failure.confidenceScore}, {failure.latencyMs} ms
        </span>
      </div>

      <h3 className="mt-2 max-w-[62ch] text-[25px] leading-[1.2]">{failure.question}</h3>

      <div className="mt-4 grid gap-x-10 gap-y-3 md:grid-cols-2">
        <div>
          <h4 className="text-[14px] font-medium text-ink-soft">Expected clause</h4>
          <p className="mt-1 text-[15px] leading-relaxed text-ink">
            {failure.expectedClauses.length
              ? failure.expectedClauses.join(", ")
              : "Abstain from answering"}
          </p>
        </div>
        <div>
          <h4 className="text-[14px] font-medium text-ink-soft">Clauses cited instead</h4>
          <p className="mt-1 text-[15px] leading-relaxed text-ink">
            {failure.citedClauses.length ? failure.citedClauses.join(", ") : "No clause cited"}
          </p>
        </div>
      </div>

      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1.5 text-[14px]">
        <CheckItem ok={failure.statusHit}>
          Status {failure.statusHit ? "matched" : `wrong, expected ${humanize(failure.expectedStatus)}`}
        </CheckItem>
        <CheckItem ok={failure.clauseHit}>Clause {failure.clauseHit ? "cited" : "missed"}</CheckItem>
        <CheckItem ok={failure.factsHit}>
          Facts {failure.factsHit ? "all present" : "missing"}
        </CheckItem>
        <CheckItem ok={failure.retrievalHit}>
          Retrieval {failure.retrievalHit ? "hit" : "missed"}
        </CheckItem>
      </ul>

      {failure.missingFacts.length ? (
        <p className="mt-4 max-w-[80ch] rounded-[4px] border border-danger bg-danger-soft px-3.5 py-2.5 text-[14.5px] leading-relaxed text-danger">
          <span className="font-medium">Missing expected facts:</span>{" "}
          {failure.missingFacts.join(", ")}
        </p>
      ) : (
        <p className="mt-4 text-[14.5px] leading-relaxed text-ink-soft">
          All expected facts appear in the answer.
        </p>
      )}

      {failure.notes ? (
        <p className="mt-2 max-w-[80ch] text-[14.5px] leading-relaxed text-ink-soft">
          <span className="font-medium text-ink">Ground truth note.</span> {failure.notes}
        </p>
      ) : null}

      <details className="mt-3">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-medium text-ink">
          <span>Answer the copilot produced</span>
          <span className="text-[13.5px] font-normal text-ink-soft">Show excerpt</span>
        </summary>
        <div className="mt-1 rounded-[4px] border border-line bg-bg p-4">
          <p className="max-w-[86ch] whitespace-pre-wrap text-[14px] leading-relaxed text-ink-soft">
            {failure.answerPreview}
          </p>
          <p className="tnum mt-3 border-t border-line pt-2.5 text-[13px] leading-relaxed text-ink-soft">
            First 900 characters. Retrieved clauses:{" "}
            {failure.retrievedClauses.join(", ") || "none"}.
          </p>
        </div>
      </details>
    </article>
  );
}

function CheckItem({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className={ok ? "text-good" : "font-medium text-danger"}>
      <span aria-hidden="true" className="mr-1.5 font-medium">
        {ok ? "✓" : "×"}
      </span>
      {children}
    </li>
  );
}
