import { retrieve } from "../lib/retrieve.js";
import { detectIntents } from "../lib/intents.js";

for (const q of process.argv.slice(2)) {
  console.log(`\n=== ${q}`);
  const intents = detectIntents(q);
  console.log("intents:", intents.map((i) => i.id).join(", "));
  const anchors = intents.flatMap((i) => i.anchors);
  const results = retrieve(q, { limit: 10, intentAnchors: anchors, intentBoost: true });
  for (const [i, r] of results.entries()) {
    console.log(
      `${i + 1}. ${r.score.toFixed(1)} (raw ${r.rawScore.toFixed(1)}) ${r.chunk.docShort} ${r.chunk.label} p${r.chunk.page} :: ${r.chunk.text.slice(0, 110)}`,
    );
  }
}
