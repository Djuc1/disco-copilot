import { readFileSync } from "node:fs";
import { answerQuestion } from "./answer";
import type { CopilotAnswer } from "./types";

export type EvalType = "single_hop" | "multi_hop" | "out_of_scope" | "false_premise";

export type EvalQuestion = {
  id: string;
  type: EvalType;
  category: string;
  question: string;
  expectedClauses: string[];
  /** Each entry is a fact that must appear; an array entry lists acceptable aliases. */
  expectedFacts: Array<string | string[]>;
  expectedStatus: "answered" | "not_covered";
  notes?: string;
};

export type EvalResult = {
  id: string;
  type: EvalType;
  category: string;
  question: string;
  expectedStatus: EvalQuestion["expectedStatus"];
  status: CopilotAnswer["status"];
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
  confidence: CopilotAnswer["confidence"];
  confidenceScore: number;
  latencyMs: number;
  intent: string;
  answerPreview: string;
  notes?: string;
};

export function loadQuestions(path = "data/eval/questions.json"): EvalQuestion[] {
  return JSON.parse(readFileSync(path, "utf8")) as EvalQuestion[];
}

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2019']/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9%]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitClause(reference: string): { doc: string; clause: string } {
  const [doc, ...rest] = reference.split(":");
  return { doc: doc.trim(), clause: rest.join(":").trim() };
}

function hasSubClause(clause: string): boolean {
  return /\([a-z0-9]+\)$/i.test(clause);
}

/** True when the chunk clause (doc + clause) satisfies the expected reference. */
export function clauseMatches(expected: string, docId: string, actualClause: string): boolean {
  const target = splitClause(expected);
  if (target.doc !== docId) return false;
  const actual = actualClause.trim();
  if (actual === target.clause) return true;

  const actualSub = hasSubClause(actual);
  const expectedSub = hasSubClause(target.clause);

  if (!expectedSub && actualSub) {
    // Expected a whole clause (e.g. 4.3.1); any sub-clause (4.3.1(a)) qualifies.
    return actual.startsWith(`${target.clause}(`);
  }
  if (expectedSub && !actualSub) {
    // Expected a sub-clause (4.3.4(d)); the parent chunk (4.3.4) still counts.
    return target.clause.startsWith(`${actual}(`);
  }
  if (!expectedSub && !actualSub) {
    // Section-level expectation such as 10.3 includes 10.3.1.
    return actual.startsWith(`${target.clause}.`);
  }
  return false;
}

function factHits(answerText: string, fact: string | string[]): boolean {
  const haystack = ` ${normalize(answerText)} `;
  const aliases = Array.isArray(fact) ? fact : [fact];
  return aliases.some((alias) => {
    const needle = normalize(alias);
    return needle.length > 0 && haystack.includes(` ${needle} `);
  });
}

export function evaluateOne(item: EvalQuestion): EvalResult {
  const answer = answerQuestion(item.question);
  const citedClauses = answer.citations.map((citation) => `${citation.docId}:${citation.clause}`);
  const retrievedClauses = answer.retrieval.map((hit) =>
    `${hit.chunkId.split("#")[0]}:${hit.chunkId.split("#")[1] ?? ""}`,
  );

  const clauseHit = item.expectedClauses.some((expected) =>
    answer.citations.some((citation) => clauseMatches(expected, citation.docId, citation.clause)),
  );
  const retrievalHit = item.expectedClauses.some((expected) =>
    answer.evidence.some((evidence) => {
      const [doc, clause] = evidence.chunkId.split("#");
      return clauseMatches(expected, doc, clause ?? "");
    }),
  );

  const expectedFactText = item.expectedFacts.map((fact) => (Array.isArray(fact) ? fact[0] : fact));
  const missingFacts = item.expectedFacts
    .filter((fact) => !factHits(answer.answer, fact))
    .map((fact) => (Array.isArray(fact) ? fact[0] : fact));
  const factsHit = missingFacts.length === 0;

  const statusHit = answer.status === item.expectedStatus;
  const pass =
    statusHit &&
    (item.expectedStatus === "not_covered" || (clauseHit && factsHit));

  return {
    id: item.id,
    type: item.type,
    category: item.category,
    question: item.question,
    expectedStatus: item.expectedStatus,
    status: answer.status,
    statusHit,
    expectedClauses: item.expectedClauses,
    citedClauses: [...new Set(citedClauses)],
    retrievedClauses: [...new Set(retrievedClauses)],
    clauseHit,
    retrievalHit,
    expectedFacts: expectedFactText,
    missingFacts,
    factsHit,
    pass,
    confidence: answer.confidence,
    confidenceScore: answer.confidenceScore,
    latencyMs: answer.latencyMs,
    intent: answer.intent,
    answerPreview: answer.answer.slice(0, 900),
    notes: item.notes,
  };
}

export function evaluateAll(questions: EvalQuestion[]): EvalResult[] {
  return questions.map((question) => {
    try {
      return evaluateOne(question);
    } catch (error) {
      return {
        id: question.id,
        type: question.type,
        category: question.category,
        question: question.question,
        expectedStatus: question.expectedStatus,
        status: "needs_review",
        statusHit: false,
        expectedClauses: question.expectedClauses,
        citedClauses: [],
        retrievedClauses: [],
        clauseHit: false,
        retrievalHit: false,
        expectedFacts: question.expectedFacts.map((fact) =>
          Array.isArray(fact) ? fact[0] : fact,
        ),
        missingFacts: question.expectedFacts.map((fact) =>
          Array.isArray(fact) ? fact[0] : fact,
        ),
        factsHit: false,
        pass: false,
        confidence: "low",
        confidenceScore: 0,
        latencyMs: 0,
        intent: "error",
        answerPreview: `Runner error: ${error instanceof Error ? error.message : String(error)}`,
        notes: question.notes,
      };
    }
  });
}
