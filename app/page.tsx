import { readFileSync } from "node:fs";
import path from "node:path";
import { Workspace } from "./components/workspace";
import { loadTickets } from "@/lib/tickets";

type EvalReport = {
  metrics: {
    accuracy: number;
    citationAccuracy: number;
    factAccuracy: number;
    avgLatencyMs: number;
  };
};

function readStats() {
  try {
    const report = JSON.parse(
      readFileSync(path.join(process.cwd(), "data", "eval", "results.json"), "utf8"),
    ) as EvalReport;
    const chunks = JSON.parse(
      readFileSync(path.join(process.cwd(), "data", "corpus", "chunks.json"), "utf8"),
    ) as unknown[];
    return {
      accuracy: report.metrics.accuracy,
      citationAccuracy: report.metrics.citationAccuracy,
      factAccuracy: report.metrics.factAccuracy,
      avgLatencyMs: report.metrics.avgLatencyMs,
      chunks: chunks.length,
    };
  } catch {
    return {
      accuracy: 0,
      citationAccuracy: 0,
      factAccuracy: 0,
      avgLatencyMs: 0,
      chunks: 0,
    };
  }
}

export default function Page() {
  const tickets = loadTickets();
  return <Workspace initialTickets={tickets} stats={readStats()} />;
}
