import { readFileSync } from "node:fs";
import path from "node:path";

export async function GET() {
  try {
    const payload = readFileSync(
      path.join(process.cwd(), "data", "eval", "results.json"),
      "utf8",
    );
    return new Response(payload, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json(
      { error: "Evaluation results are not available. Run npm run eval first." },
      { status: 404 },
    );
  }
}
