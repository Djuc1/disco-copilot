import { answerQuestion } from "../lib/answer.js";

const question = process.argv.slice(2).join(" ").trim();
if (!question) {
  console.error('Usage: npm run ask -- "How quickly must a defective meter be replaced?"');
  process.exit(1);
}

const answer = answerQuestion(question);
console.log(`\nQ: ${answer.question}`);
console.log(`status=${answer.status} confidence=${answer.confidence} (${answer.confidenceScore}) intent=${answer.intent} latency=${answer.latencyMs}ms`);
console.log(`\n${answer.answer}\n`);
console.log("CITATIONS");
for (const [i, citation] of answer.citations.entries()) {
  console.log(`  [${i + 1}] ${citation.docShort} ${citation.label}, p.${citation.page}`);
}
console.log("\nDEADLINES");
for (const deadline of answer.deadlines) console.log(`  - (${deadline.docShort} ${deadline.clause}) ${deadline.text}`);
console.log("\nWARNINGS");
for (const warning of answer.warnings) console.log(`  - ${warning}`);
