import { answerQuestion } from "../lib/answer.js";

const questions = [
  "What is the meter challenge fee?",
  "How can a consumer escalate an unresolved billing complaint to NEPRA?",
  "What is the deadline to resolve a billing complaint about a wrong reading?",
  "What is the current LPS rate?",
  "Can you calculate my bill?",
  "How long does DISCO have to settle a detection bill complaint?",
  "What is the deadline for the first bill of a new connection?",
  "What are the meter shifting charges?",
  "Is NERC applicable to a Pakistani DISCO?",
  "Can a meter that was fast be charged retrospectively?",
];

for (const question of questions) {
  const answer = answerQuestion(question);
  console.log(`\n=== ${question}`);
  console.log(`status=${answer.status} conf=${answer.confidence} (${answer.confidenceScore}) intent=${answer.intent}`);
  console.log(answer.answer.slice(0, 550).replace(/\n/g, " | "));
  console.log(`citations: ${answer.citations.map((c) => `${c.docShort} ${c.clause}`).join(", ") || "none"}`);
  console.log(`deadlines: ${answer.deadlines.map((d) => d.text.slice(0, 80)).join(" || ") || "none"}`);
}
