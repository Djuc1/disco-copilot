import { mkdirSync, writeFileSync } from "node:fs";
import { evaluateAll, loadQuestions, type EvalResult } from "../lib/eval.js";

function count<T extends string>(items: T[]): Map<T, number> {
  const map = new Map<T, number>();
  for (const item of items) map.set(item, (map.get(item) ?? 0) + 1);
  return map;
}

function group(results: EvalResult[], key: "category" | "type") {
  const groups = new Map<string, EvalResult[]>();
  for (const result of results) {
    const bucket = groups.get(result[key]) ?? [];
    bucket.push(result);
    groups.set(result[key], bucket);
  }
  return [...groups].sort((a, b) => a[0].localeCompare(b[0]));
}

function main() {
  const questions = loadQuestions();
  const results = evaluateAll(questions);
  const total = results.length;
  const passed = results.filter((result) => result.pass).length;
  const failures = results.filter((result) => !result.pass);

  const metrics = {
    total,
    passed,
    failed: total - passed,
    accuracy: Number(((passed / total) * 100).toFixed(1)),
    statusAccuracy: Number(
      ((results.filter((result) => result.statusHit).length / total) * 100).toFixed(1),
    ),
    citationAccuracy: Number(
      ((results.filter((result) => result.clauseHit).length / total) * 100).toFixed(1),
    ),
    factAccuracy: Number(
      ((results.filter((result) => result.factsHit).length / total) * 100).toFixed(1),
    ),
    retrievalRecall: Number(
      ((results.filter((result) => result.retrievalHit).length / total) * 100).toFixed(1),
    ),
    answeredTotal: results.filter((result) => result.expectedStatus === "answered").length,
    outOfScopeTotal: results.filter((result) => result.expectedStatus === "not_covered").length,
    avgLatencyMs: Math.round(
      results.reduce((sum, result) => sum + result.latencyMs, 0) / Math.max(1, total),
    ),
  };

  const byCategory = group(results, "category").map(([category, items]) => ({
    category,
    total: items.length,
    passed: items.filter((item) => item.pass).length,
    accuracy: Number(
      ((items.filter((item) => item.pass).length / items.length) * 100).toFixed(1),
    ),
  }));

  const byType = group(results, "type").map(([type, items]) => ({
    type,
    total: items.length,
    passed: items.filter((item) => item.pass).length,
    accuracy: Number(
      ((items.filter((item) => item.pass).length / items.length) * 100).toFixed(1),
    ),
  }));

  const intentCounts = [...count(results.map((result) => result.intent))].sort(
    (a, b) => b[1] - a[1],
  );

  const report = {
    generatedAt: new Date().toISOString(),
    corpus: [
      "NEPRA Consumer Service Manual (Revised 2025)",
      "NEPRA Performance Standards (Distribution) Rules 2005",
      "NEPRA Performance Standards (Distribution) Regulations 2026",
    ],
    methodology: {
      pass:
        "A question passes only when the answer status matches the expected status, a correct clause is cited, and every expected fact appears in the answer text. Out-of-scope questions pass only when the copilot abstains.",
      caveat:
        "Ground truth is derived from the indexed clause text, not from model output. Facts not asserted in the corpus are not scored.",
    },
    metrics,
    byCategory,
    byType,
    intents: intentCounts.map(([intent, n]) => ({ intent, count: n })),
    failures,
    results,
  };

  mkdirSync("data/eval", { recursive: true });
  mkdirSync("reports", { recursive: true });
  writeFileSync("data/eval/results.json", JSON.stringify(report, null, 2));

  const lines: string[] = [];
  lines.push("# DISCO Copilot — evaluation report");
  lines.push("");
  lines.push(`Generated: ${report.generatedAt.replace("T", " ").slice(0, 19)} UTC`);
  lines.push("");
  lines.push("## Corpus");
  for (const doc of report.corpus) lines.push(`- ${doc}`);
  lines.push("");
  lines.push("## Headline");
  lines.push("");
  lines.push("| Metric | Result |");
  lines.push("| --- | --- |");
  lines.push(`| **Answers fully correct** | **${passed} / ${total} (${metrics.accuracy}%)** |`);
  lines.push(`| Status correct (answer vs abstain) | ${metrics.statusAccuracy}% |`);
  lines.push(`| Correct clause cited | ${metrics.citationAccuracy}% |`);
  lines.push(`| All expected facts present | ${metrics.factAccuracy}% |`);
  lines.push(`| Correct clause retrieved (top evidence) | ${metrics.retrievalRecall}% |`);
  lines.push(`| Average latency | ${metrics.avgLatencyMs} ms |`);
  lines.push("");
  lines.push(
    `The set has ${metrics.answeredTotal} answerable questions and ${metrics.outOfScopeTotal} abstention questions.`,
  );
  lines.push("");
  lines.push("A pass requires the right status, the right clause in the citations, and every expected fact in the answer. Out-of-scope questions pass only when the copilot abstains. This is deliberately strict: a plausible answer that cites the wrong clause counts as a failure.");
  lines.push("");
  lines.push("## By category");
  lines.push("");
  lines.push("| Category | Pass | Accuracy |");
  lines.push("| --- | --- | --- |");
  for (const row of byCategory) {
    lines.push(`| ${row.category} | ${row.passed} / ${row.total} | ${row.accuracy}% |`);
  }
  lines.push("");
  lines.push("## By question type");
  lines.push("");
  lines.push("| Type | Pass | Accuracy |");
  lines.push("| --- | --- | --- |");
  for (const row of byType) {
    lines.push(`| ${row.type} | ${row.passed} / ${row.total} | ${row.accuracy}% |`);
  }
  lines.push("");
  lines.push("## Failures");
  lines.push("");
  lines.push(`${failures.length} of ${total} questions fail under the strict definition. They are listed in full below, including the retrieved clause, the cited clause, and the missing facts.`);
  lines.push("");

  for (const failure of failures) {
    lines.push(`### ${failure.id} · ${failure.category} · ${failure.type}`);
    lines.push("");
    lines.push(`**Q:** ${failure.question}`);
    lines.push("");
    lines.push(
      `**Expected:** ${failure.expectedClauses.join(", ") || "abstain"} · ${failure.expectedStatus}`,
    );
    lines.push(
      `**Got:** ${failure.status} (${failure.confidence}, score ${failure.confidenceScore}) · intent \`${failure.intent}\``,
    );
    lines.push(
      `**Cited:** ${failure.citedClauses.join(", ") || "none"}`,
    );
    lines.push(
      `**Missing facts:** ${failure.missingFacts.join(", ") || "none"}`,
    );
    if (failure.notes) lines.push(`**Ground truth note:** ${failure.notes}`);
    lines.push("");
    lines.push("> " + failure.answerPreview.replace(/\n+/g, " ").slice(0, 600));
    lines.push("");
  }

  lines.push("## Known limitations (read before trusting the score)");
  lines.push("");
  lines.push("- Answers are extractive: they quote the retrieved clause rather than rewriting it, so some answers are long or contain PDF text-layer artifacts.");
  lines.push("- Retrieval is local BM25 with query expansion and intent anchors. It has no embeddings, so paraphrases that avoid the corpus vocabulary can miss.");
  lines.push("- The corpus is three NEPRA instruments. Tariff schedules, the live consumer ledger, draft rules and other regulators are intentionally out of scope.");
  lines.push("- The expected facts were written from the clause text. A failure means the pipeline did not surface that clause text in the final answer, not that the model disagreed with the ground truth.");
  lines.push("");

  writeFileSync("reports/eval-report.md", lines.join("\n"));

  console.log(`questions: ${total}`);
  console.log(`passed: ${passed} (${metrics.accuracy}%)`);
  console.log(`status: ${metrics.statusAccuracy}%  citation: ${metrics.citationAccuracy}%  facts: ${metrics.factAccuracy}%  retrieval: ${metrics.retrievalRecall}%`);
  console.log(`failures: ${failures.length}`);
  for (const failure of failures) {
    console.log(`  ${failure.id} [${failure.category}] ${failure.question} -> ${failure.status}/${failure.intent}; missing: ${failure.missingFacts.join("; ") || "none"}; cited: ${failure.citedClauses.join(", ") || "none"}`);
  }
}

main();
