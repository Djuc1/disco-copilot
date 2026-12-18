import { readFileSync } from "node:fs";
import path from "node:path";

export async function GET() {
  try {
    const report = readFileSync(
      path.join(process.cwd(), "reports", "eval-report.md"),
      "utf8",
    );
    return new Response(report, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": 'attachment; filename="disco-copilot-eval-report.md"',
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json(
      { error: "Evaluation report is not available. Run npm run eval first." },
      { status: 404 },
    );
  }
}
