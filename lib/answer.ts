import { detectIntents, detectOutOfScope, type Intent } from "./intents";
import { getIndex, retrieve, tokenize, documentHint, type Retrieved } from "./retrieve";
import type { Citation, CopilotAnswer, Deadline } from "./types";

export type TicketContext = {
  disco?: string;
  consumer?: string;
  consumerNo?: string;
  subject?: string;
};

const ABSTAIN_SCORE = 2.6;
const MIN_CITATION_SCORE = 1.8;

const INTENT_PRIORITY = [
  "meter_accuracy_check",
  "meter_damage",
  "defective_meter",
  "average_billing",
  "detection_bill",
  "escalation",
  "complaint_registration",
  "performance_standard",
  "disconnection",
  "lps",
  "due_date",
  "billing_error",
  "meter_shifting",
  "net_metering",
  "meter_reading",
  "tariff",
  "new_connection",
  "security_deposit",
];

function chooseIntents(question: string): { primary: Intent | null; secondary: Intent | null } {
  const matched = detectIntents(question);
  if (!matched.length) return { primary: null, secondary: null };
  const ranked = [...matched].sort(
    (a, b) =>
      (INTENT_PRIORITY.indexOf(a.id) === -1 ? 99 : INTENT_PRIORITY.indexOf(a.id)) -
      (INTENT_PRIORITY.indexOf(b.id) === -1 ? 99 : INTENT_PRIORITY.indexOf(b.id)),
  );
  return { primary: ranked[0] ?? null, secondary: ranked[1] ?? null };
}

function splitSentences(text: string): string[] {
  const protectedText = text
    .replace(/\b(i\.e|e\.g|etc|Rs|No|Ref|p)\./gi, (match) => match.replace(/\./g, "§"))
    .replace(/\s+/g, " ")
    // The PDF text layer often loses sentence breaks between enumerated items
    // and paragraphs. Treat these as sentence starts so answers do not become
    // one 900-character blob.
    .replace(/\s(?=\([a-z]\)\s)/g, ". ")
    .replace(/\s(?=\([ivx]+\)\s)/g, ". ")
    .replace(/\s(?=Where (?:any|a) consumer)/g, ". ")
    .replace(/\s(?=Further, )/g, ". ");
  return protectedText
    .split(/(?<=[.!?])\s+(?=[A-Z(])/g)
    .map((sentence) => sentence.replace(/§/g, ".").trim())
    .filter((sentence) => sentence.length >= 20 && !/^(?:table|note|figure|annexure)\b/i.test(sentence));
}

function anchorMatch(clause: string, anchors: string[]): boolean {
  return anchors.some(
    (anchor) => clause === anchor || clause.startsWith(`${anchor}.`) || clause.startsWith(`${anchor}(`),
  );
}

/**
 * Exploded lettered clauses share the parent lead-in ("DISCO shall: ...").
 * For focus scoring, compare the question with the unique item text only,
 * otherwise every sub-clause looks equally relevant.
 */
function clauseBody(text: string): string {
  const markers = [...text.matchAll(/\([a-z]\)\s/g)];
  const first = markers[0];
  if (first?.index !== undefined && first.index > 0 && first.index < text.length * 0.65) {
    const prefix = text.slice(0, first.index).trim();
    // Only drop a genuine clause lead-in ("... DISCO shall:" / "... below:").
    // Some rules have substantive paragraphs before the first lettered item;
    // those paragraphs are part of the rule and must stay in the comparison.
    if (prefix.length <= 240 && /:\s*$/.test(prefix)) return text.slice(first.index);
  }
  return text;
}

/**
 * Rank a candidate clause by how much of its unique body overlaps the
 * question, normalised for length. A concise clause that mentions the
 * asked-about subject should outrank a long clause that only shares the
 * lead-in boilerplate.
 */
function focusScore(question: string, text: string): number {
  const questionTokens = new Set(tokenize(question));
  const body = clauseBody(text);
  const bodyTokens = tokenize(body);
  if (!bodyTokens.length) return 0;
  let hits = 0;
  for (const token of new Set(bodyTokens)) if (questionTokens.has(token)) hits += 1;
  // Do not let a specialist sub-clause win just because it shares boilerplate
  // with the general clause. "Net metering" and "display wash" items only
  // answer questions that actually raise those facts.
  if (/(?:net metering|exported units|solar)/i.test(body) && !/(?:net metering|export|solar)/i.test(question)) {
    hits -= 1.5;
  }
  if (/display wash/i.test(body) && !/display/i.test(question)) hits -= 1.2;
  const asksTime = /\b(?:how (?:quickly|long|soon|often)|within (?:what|how)|time limit|deadline|when)\b/i.test(
    question,
  );
  const asksAmount =
    /\b(?:how much|what (?:is|are) the (?:fee|charge|amount|rate|limit)|fee|charge|amount|rate|limit|percentage|cost|rs|rupees|paid)\b/i.test(
      question,
    );
  if (
    asksTime &&
    /\b(?:within|days?|billing cycles?|months?|hours?|years?|maximum|immediately|same day|not later than)\b|\d+\s*(?:\([0-9]+\)\s*)?(?:days?|months?|years?|hours?)/i.test(
      body,
    )
  ) {
    hits += 1.3;
  }
  if (asksAmount && /(?:\d+\s*%|Rs\.?\s*[\d,]+|\b\d+\b)/.test(body)) hits += 0.6;
  return hits / Math.log2(bodyTokens.length + 2);
}

function isLeadIn(sentence: string): boolean {
  const trimmed = sentence.trim();
  if (!trimmed) return true;
  // A clause lead-in that stops at a colon states no rule of its own, unless
  // it already carries a concrete duration/value.
  return /:\s*\.?$/.test(trimmed) && !/(?:\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|sixty|ninety)\s*(?:days?|months?|years?|hours?|billing cycles?))/i.test(trimmed);
}

function sentenceScore(
  sentence: string,
  questionTokens: Set<string>,
  intent: Intent | null,
  question: string,
): number {
  const tokens = new Set(tokenize(sentence));
  let score = 0;
  for (const token of tokens) if (questionTokens.has(token)) score += 1.2;
  const asksTime = /\b(?:how (?:quickly|long|soon|often)|within (?:what|how)|time limit|deadline|when)\b/i.test(
    question,
  );
  const asksAmount =
    /\b(?:how much|what (?:is|are) the (?:fee|charge|amount|rate|limit|percentage)|fee|charge|amount|rate|limit|percentage|cost|rs|rupees|paid)\b/i.test(
      question,
    );
  if (
    asksTime &&
    /\b(?:within|days?|billing cycles?|months?|hours?|years?|maximum|immediately|same day|not later than)\b/i.test(
      sentence,
    )
  ) {
    score += 3.2;
  }
  if (asksAmount && /\d+\s*%|\b\d+\b|Rs\.?\s*[\d,]+/.test(sentence)) score += 1.1;
  // The operative remedy is often a separate sentence from the condition that
  // matched the question ("... payment. In such cases the officer can extend
  // the due date without LPS."). Give that sentence a chance to surface.
  if (/\b(?:extend|waive|refund|credit|adjust|replac|restor|reconnect)\b|\bshall not\b|\bno previous\b|\bwithout lps\b/i.test(sentence)) {
    score += 1.8;
  }
  if (/^(?:[a-z]|[ivx]+)\.\s*$/i.test(sentence.trim())) score -= 3;
  if (intent) {
    const intentTokens = tokenize(`${intent.label} ${intent.summary}`);
    for (const token of new Set(intentTokens)) if (tokens.has(token)) score += 0.45;
  }
  if (/^(?:provided that|explanation|note)\b/i.test(sentence)) score -= 0.4;
  if (/\b(?:annexure|form|table|slab rate table)\b/i.test(sentence)) score -= 1.5;
  return score;
}

function selectSentences(
  evidence: Retrieved[],
  question: string,
  intent: Intent | null,
  anchors: string[],
  hintDoc: string | null,
  max = 5,
): Array<{ sentence: string; retrieved: Retrieved }> {
  // Only restrict the pool to the intent's anchor family when those anchors are
  // compatible with an explicit document hint. Asking about the 2026
  // regulations should not be forced back into CSM anchor clauses.
  const anchorFiltered = anchors.length
    ? evidence.filter(
        (item) => anchorMatch(item.chunk.clause, anchors) && (!hintDoc || item.chunk.docId === hintDoc),
      )
    : [];
  const pool = anchorFiltered.length ? anchorFiltered : evidence;
  const questionTokens = new Set(tokenize(question));
  const candidates: Array<{ sentence: string; retrieved: Retrieved; score: number; order: number }> = [];
  let order = 0;
  for (const retrieved of pool) {
    for (const sentence of splitSentences(retrieved.chunk.text)) {
      if (isLeadIn(sentence)) continue;
      candidates.push({
        sentence,
        retrieved,
        score: sentenceScore(sentence, questionTokens, intent, question),
        order,
      });
      order += 1;
    }
  }
  if (!candidates.length) return [];
  const best = Math.max(...candidates.map((candidate) => candidate.score));
  const floor = Math.max(1.6, best * 0.4);
  candidates.sort((a, b) => b.score - a.score || a.order - b.order);

  const chosen: typeof candidates = [];
  const seen = new Set<string>();
  const take = (candidate: (typeof candidates)[number]) => {
    const key = candidate.sentence.toLowerCase().slice(0, 90);
    if (seen.has(key)) return false;
    seen.add(key);
    chosen.push(candidate);
    return chosen.length >= max;
  };

  // Reserve the strongest sentence from each of the top anchor chunks, so a
  // clause deliberately pulled in by intent routing actually reaches the
  // citations. The first anchor gets two slots because its condition and its
  // remedy are often separate sentences.
  const anchorChunks: Retrieved[] = [];
  for (const item of evidence) {
    if (!anchorMatch(item.chunk.clause, anchors)) continue;
    if (!anchorChunks.some((chunk) => chunk.chunk.id === item.chunk.id)) anchorChunks.push(item);
  }
  for (const [index, chunk] of anchorChunks.slice(0, 3).entries()) {
    const own = candidates.filter(
      (candidate) => candidate.retrieved.chunk.id === chunk.chunk.id && candidate.score >= 1,
    );
    const quota = index === 0 ? 2 : 1;
    for (const candidate of own.slice(0, quota)) {
      if (take(candidate)) break;
    }
    if (chosen.length >= max) break;
  }

  // Fill the remaining slots with the best sentences overall, at most one
  // extra sentence per chunk.
  for (const candidate of candidates) {
    if (chosen.length >= max) break;
    if (candidate.score < floor) continue;
    const used = chosen.filter((c) => c.retrieved.chunk.id === candidate.retrieved.chunk.id).length;
    if (used >= 2) continue;
    take(candidate);
  }

  chosen.sort((a, b) => a.order - b.order);
  return chosen.map(({ sentence, retrieved }) => ({ sentence, retrieved }));
}

const DEADLINE_PATTERNS = [
  /(?:within|not later than|no later than|maximum(?: period)? of|up to|for a maximum of|for up to)\s+(?:a period of\s+)?(?:[a-z]+\s+){0,3}?(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|sixty|ninety)\s*(?:\(\d+\)\s*)?(working\s+|business\s+|clear\s+)?(days?|billing cycles?|months?|hours?|years?)/gi,
  /(?:clear\s+)?(?:one|two|three|four|five|six|seven|fifteen|thirty|forty[- ]five|sixty|ninety|\d+)\s*(?:\(\d+\)\s*)?(?:clear\s+)?(?:days?|billing cycles?|months?)/gi,
  /(?:immediately|same day|forthwith)/gi,
  /Rs\.?\s*[\d,]+(?:\/-)?/gi,
];

function extractDeadlines(sentences: Array<{ sentence: string; retrieved: Retrieved }>): Deadline[] {
  const out: Deadline[] = [];
  const seen = new Set<string>();
  const check = (sentence: string, retrieved: Retrieved) => {
    let matches = false;
    for (const pattern of DEADLINE_PATTERNS) {
      pattern.lastIndex = 0;
      if (pattern.test(sentence)) {
        matches = true;
        break;
      }
    }
    if (!matches) return;
    const key = `${retrieved.chunk.id}:${sentence.toLowerCase().slice(0, 120)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      text: sentence.length > 280 ? `${sentence.slice(0, 277).trim()}…` : sentence,
      clause: retrieved.chunk.clause,
      docShort: retrieved.chunk.docShort,
    });
  };
  for (const item of sentences) check(item.sentence, item.retrieved);
  return out.slice(0, 4);
}

function citationFor(chunkId: string, excerptLength = 460): Citation | null {
  const index = getIndex();
  const entry = index.entries.find((item) => item.chunk.id === chunkId);
  if (!entry) return null;
  const doc = index.docs.get(entry.chunk.docId);
  if (!doc) return null;
  return {
    chunkId: entry.chunk.id,
    docId: entry.chunk.docId,
    docShort: entry.chunk.docShort,
    docTitle: entry.chunk.docTitle,
    clause: entry.chunk.clause,
    label: entry.chunk.label,
    page: entry.chunk.page,
    url: doc.url,
    excerpt:
      entry.chunk.text.length > excerptLength
        ? `${entry.chunk.text.slice(0, excerptLength - 1).trim()}…`
        : entry.chunk.text,
  };
}

function formatAnswer(
  summary: string,
  sentences: Array<{ sentence: string; retrieved: Retrieved }>,
  actions: string[],
  citationIndex: Map<string, number>,
): string {
  const facts = sentences
    .map(({ sentence, retrieved }) => {
      const n = citationIndex.get(retrieved.chunk.id);
      return n ? `${sentence} [${n}]` : sentence;
    })
    .join(" ");

  const parts = [summary];
  if (facts) parts.push(`What the rules say: ${facts}`);
  if (actions.length) {
    parts.push(`What to do:\n${actions.map((action, i) => `${i + 1}. ${action}`).join("\n")}`);
  }
  return parts.join("\n\n");
}

function suggestedReply(
  intent: Intent | null,
  summary: string,
  sentences: Array<{ sentence: string; retrieved: Retrieved }>,
  ticket: TicketContext | undefined,
): string {
  const who = ticket?.consumer ? ticket.consumer : "the consumer";
  const disco = ticket?.disco ?? "the DISCO";
  const subject = ticket?.subject ? ` regarding "${ticket.subject}"` : "";
  const fact = sentences[0]?.sentence ?? summary;
  const action = intent?.actions[0] ?? "Verify the complaint against the consumer's account and the applicable NEPRA rule.";
  return [
    `Dear ${who},`,
    "",
    `Thank you for contacting ${disco}${subject}. We have reviewed your complaint against the NEPRA Consumer Service Manual (CSM 2025).`,
    "",
    `In short: ${summary}`,
    "",
    `What we will do: ${action}`,
    "",
    `The relevant rule says: "${fact}"`,
    "",
    "We will keep you updated using the complaint/reference number on this ticket. If you do not receive a response within the applicable timeline, you may ask for the written reasons for the delay and, if still unsatisfied, approach the Provincial Office of Inspection or NEPRA under CSM 15.1.",
    "",
    "Regards,",
    "Customer Support",
    disco,
    ticket?.consumerNo ? `Consumer no: ${ticket.consumerNo}` : "",
  ]
    .filter((line) => line !== undefined)
    .join("\n");
}

export function answerQuestion(question: string, ticket?: TicketContext): CopilotAnswer {
  const started = Date.now();
  const q = question.trim();
  const { primary, secondary } = chooseIntents(q);
  const outOfScope = detectOutOfScope(q);

  const anchors = [...(primary?.anchors ?? []), ...(secondary?.anchors ?? [])];
  const hint = documentHint(q);
  const boosted = retrieve(q, { limit: 12, intentAnchors: anchors, intentBoost: true });
  const raw = retrieve(q, { limit: 12, intentBoost: false });

  const merged = [...boosted];
  for (const item of raw) {
    if (!merged.some((existing) => existing.chunk.id === item.chunk.id)) merged.push(item);
  }
  merged.sort((a, b) => b.score - a.score);

  const topScore = merged[0]?.score ?? 0;

  const rankedEvidence = merged
    .filter((item) => item.score >= MIN_CITATION_SCORE)
    .filter((item, index, all) => all.findIndex((other) => other.chunk.id === item.chunk.id) === index);

  // Reserve evidence slots for the intent's anchor clauses. Lexical retrieval
  // often surfaces a closely-worded but wrong chapter (e.g. complaint timelines
  // instead of the escalation route), so the answer should still see the clause
  // family the intent says is authoritative.
  //
  // Inside an anchor family, choose the sub-clause whose own text best matches
  // the question. This is what makes "replace a defective meter" select
  // 4.3.1(a) rather than the net-metering item 4.3.1(d), which shares the same
  // lead-in and therefore the same bag-of-words score.
  const anchorEvidence: Retrieved[] = [];
  if (primary) {
    const picks: Array<{ item: Retrieved; focus: number }> = [];
    for (const anchor of primary.anchors) {
      const family = rankedEvidence.filter(
        (item) =>
          anchorMatch(item.chunk.clause, [anchor]) && (!hint.doc || item.chunk.docId === hint.doc),
      );
      if (!family.length) continue;
      const best = family
        .map((item) => ({ item, focus: focusScore(q, item.chunk.text) }))
        .sort((a, b) => b.focus - a.focus || b.item.score - a.item.score)[0];
      if (!picks.some((pick) => pick.item.chunk.id === best.item.chunk.id)) picks.push(best);
    }
    picks.sort((a, b) => b.focus - a.focus || b.item.score - a.item.score);
    // Reserve at most four clauses so the evidence window still has room for
    // the strongest lexical passages outside the anchor families.
    anchorEvidence.push(...picks.slice(0, 4).map((pick) => pick.item));
  }
  const evidence = [
    ...anchorEvidence,
    ...rankedEvidence.filter((item) => !anchorEvidence.some((anchor) => anchor.chunk.id === item.chunk.id)),
  ].slice(0, 6);

  const anchorHit = Boolean(
    primary &&
      (evidence.some((item) => anchorMatch(item.chunk.clause, primary.anchors)) ||
        merged.slice(0, 8).some((item) => anchorMatch(item.chunk.clause, primary.anchors))),
  );

  const baseWarnings: string[] = [];
  if (!anchorHit && primary) {
    baseWarnings.push(
      `The retrieved passages do not include the usual anchor clause (${primary.anchors.slice(0, 3).join(", ")}); verify manually.`,
    );
  }
  if (boosted[0] && raw[0] && boosted[0].chunk.id !== raw[0].chunk.id) {
    baseWarnings.push("The top answer passage was promoted by intent routing rather than raw lexical retrieval.");
  }

  if (outOfScope) {
    const answer = [
      `I can't answer that from the indexed rules alone. ${outOfScope.reason}`,
      "I can still explain the general NEPRA/DISCO rule and the complaint route if you rephrase the question without account-specific facts.",
    ].join("\n\n");
    return {
      status: "not_covered",
      question: q,
      intent: outOfScope.id,
      intentLabel: "Outside the indexed corpus",
      answer,
      answerHtmlSafe: answer,
      summary: outOfScope.reason,
      citations: [],
      deadlines: [],
      actions: [],
      escalation:
        "General escalation route: ask DISCO in writing for a decision, then approach the Provincial Office of Inspection (s.38) or NEPRA (s.35-A/39). See CSM 15.1.",
      suggestedReply: [
        `Dear ${ticket?.consumer ?? "the consumer"},`,
        "",
        "Thank you for your message. This particular request needs the live account/billing record or a legal assessment, which the support copilot cannot access.",
        "",
        "We have logged the request. A support officer will review the account and respond with the applicable NEPRA rule and the next step.",
        "",
        "Regards,",
        "Customer Support",
      ].join("\n"),
      confidence: "low",
      confidenceScore: 0,
      evidence: evidence.map((item) => ({
        chunkId: item.chunk.id,
        label: item.chunk.label,
        docShort: item.chunk.docShort,
        score: Math.round(item.score * 10) / 10,
        text: item.chunk.text,
      })),
      retrieval: raw.slice(0, 8).map((item) => ({
        chunkId: item.chunk.id,
        label: item.chunk.label,
        docShort: item.chunk.docShort,
        score: Math.round(item.score * 10) / 10,
      })),
      latencyMs: Date.now() - started,
      engine: "extractive",
      warnings: baseWarnings,
    };
  }

  if (!merged.length || topScore < ABSTAIN_SCORE) {
    const answer = [
      "I couldn't find a provision in the indexed NEPRA corpus that answers this question confidently.",
      "The corpus covers the NEPRA Consumer Service Manual (Revised 2025), the Performance Standards (Distribution) Rules 2005 and Regulations 2026. If the question is about a tariff rate, an individual account, or another regulator, it is outside that scope.",
      "Rephrase the question around a billing, metering, disconnection or complaint-handling rule, or route it to a human reviewer.",
    ].join("\n\n");
    return {
      status: "not_covered",
      question: q,
      intent: primary?.id ?? "unknown",
      intentLabel: primary?.label ?? "Not covered",
      answer,
      answerHtmlSafe: answer,
      summary: "No sufficiently relevant provision was retrieved.",
      citations: evidence
        .map((item) => citationFor(item.chunk.id))
        .filter((item): item is Citation => Boolean(item)),
      deadlines: [],
      actions: primary?.actions ?? [],
      escalation:
        "Ask the consumer to put the request in writing to DISCO; if unresolved, the Provincial Office of Inspection (s.38) or NEPRA (s.35-A/39) route in CSM 15.1 applies.",
      suggestedReply: suggestedReply(primary, "We need to verify this against the applicable rule before responding.", [], ticket),
      confidence: "low",
      confidenceScore: Math.round(topScore * 10) / 10,
      evidence: evidence.map((item) => ({
        chunkId: item.chunk.id,
        label: item.chunk.label,
        docShort: item.chunk.docShort,
        score: Math.round(item.score * 10) / 10,
        text: item.chunk.text,
      })),
      retrieval: raw.slice(0, 8).map((item) => ({
        chunkId: item.chunk.id,
        label: item.chunk.label,
        docShort: item.chunk.docShort,
        score: Math.round(item.score * 10) / 10,
      })),
      latencyMs: Date.now() - started,
      engine: "extractive",
      warnings: baseWarnings,
    };
  }

  const sentences = selectSentences(evidence, q, primary, anchors, hint.doc);
  const usedChunkIds = new Set(sentences.map((item) => item.retrieved.chunk.id));
  const citationSources = usedChunkIds.size
    ? evidence.filter((item) => usedChunkIds.has(item.chunk.id))
    : evidence.slice(0, 1);
  const citationIndex = new Map<string, number>();
  const citations: Citation[] = [];
  for (const retrieved of citationSources) {
    const citation = citationFor(retrieved.chunk.id);
    if (!citation) continue;
    citationIndex.set(retrieved.chunk.id, citations.length + 1);
    citations.push(citation);
  }

  const actions = [
    ...(primary?.actions ?? []),
    ...(secondary?.actions ?? []).filter(
      (action) => !(primary?.actions ?? []).some((existing) => existing.toLowerCase() === action.toLowerCase()),
    ),
  ].slice(0, 5);

  const summary =
    primary?.summary ??
    (sentences[0]?.sentence
      ? sentences[0].sentence.slice(0, 320)
      : "The retrieved provisions are relevant, but they do not give a single clear rule.");
  const answer = formatAnswer(summary, sentences, actions, citationIndex);

  let confidence: CopilotAnswer["confidence"] = "low";
  if (topScore >= 8 && anchorHit && citations.length >= 2) confidence = "high";
  else if (topScore >= 4.2 || (anchorHit && citations.length >= 1)) confidence = "medium";

  const warnings = [...baseWarnings];
  if (topScore < 4.2) warnings.push("Low retrieval margin: treat the answer as a lead, not a final determination.");
  if (!citations.length) warnings.push("No citation could be attached to the generated answer.");

  return {
    status: confidence === "low" ? "needs_review" : "answered",
    question: q,
    intent: primary?.id ?? "unknown",
    intentLabel: primary?.label ?? "General billing / metering",
    answer,
    answerHtmlSafe: answer,
    summary,
    citations,
    deadlines: extractDeadlines(sentences),
    actions,
    escalation:
      "If the consumer is not satisfied or DISCO does not reply within the applicable timeline: written request to DISCO first, then the Provincial Office of Inspection for metering/billing/tariff issues (s.38), with an appeal to NEPRA within 30 days, or a NEPRA complaint under s.35-A/39 (CSM 15.1). PSDR 2005 Rule 6 requires a metering/billing dispute decision within 21 days and meter inspection within 5 days.",
    suggestedReply: suggestedReply(primary, summary, sentences, ticket),
    confidence,
    confidenceScore: Math.round(topScore * 10) / 10,
    evidence: evidence.map((item) => ({
      chunkId: item.chunk.id,
      label: item.chunk.label,
      docShort: item.chunk.docShort,
      score: Math.round(item.score * 10) / 10,
      text: item.chunk.text,
    })),
    retrieval: raw.slice(0, 8).map((item) => ({
      chunkId: item.chunk.id,
      label: item.chunk.label,
      docShort: item.chunk.docShort,
      score: Math.round(item.score * 10) / 10,
    })),
    latencyMs: Date.now() - started,
    engine: "extractive",
    warnings,
  };
}
