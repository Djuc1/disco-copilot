import { readFileSync } from "node:fs";
import { stemmer } from "stemmer";
import type { Chunk, DocMeta } from "./types";

const STOPWORDS = new Set(
  `a an and are as at be been being but by can could did do does doing for from had has have having he her here hers him his how i if in into is it its itself may me might more most must my no nor not of on or our ours out over own same she should so some such than that the their theirs them then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours also any each other than about within without per rule rules clause clauses section sections under after before during between`
    .split(/\s+/)
    .filter(Boolean),
);

const EXPANSIONS: Array<{ match: RegExp; add: string[] }> = [
  {
    match: /defect|fault|burnt|burned|dead|stopped|not working|display wash|creep|creeping|stuck|slow|fast|faulty/i,
    add: ["defective", "meter", "replace", "billing", "average"],
  },
  { match: /average|estimated|provisional|guess/i, add: ["average", "basis", "consumption", "month"] },
  { match: /late payment|surcharge|\blps\b|late fee/i, add: ["late", "payment", "surcharge", "lps"] },
  {
    match: /detection bill|theft bill|penalty bill|detection/i,
    add: ["detection", "bill", "theft", "illegal", "abstraction"],
  },
  {
    match: /overbill|over bill|over-billing|excess bill|inflated|high bill|wrong bill|bill error/i,
    add: ["bill", "error", "wrong", "reading", "charges"],
  },
  {
    match: /due date|extension|installment|instalment|more time|pay in parts/i,
    add: ["due", "date", "extension", "installment", "lps"],
  },
  {
    match: /refund|credit|adjust|adjustment|excess units/i,
    add: ["credit", "adjustment", "excess", "units", "refund"],
  },
  {
    match: /disconnect|reconnect|restore|supply.*cut|default|unpaid|non-payment/i,
    add: ["disconnection", "reconnection", "supply", "notice", "outstanding", "default"],
  },
  {
    match: /new connection|first bill|energi[sz]e|connection.*apply/i,
    add: ["connection", "first", "bill", "energization"],
  },
  { match: /shift|shifting|relocat/i, add: ["shifting", "meter", "premises", "charges"] },
  {
    match: /meter.*(?:slow|fast|creeping)|(?:slow|fast|creeping).*meter/i,
    add: ["fast", "slow", "credit", "units", "excess", "previous", "billing", "cycles"],
  },
  {
    match: /retrospect|backdate|previous period|past period|earlier bill|earlier period|previous charge/i,
    add: ["previous", "billing", "cycles", "charge", "credit", "units"],
  },
  {
    match: /unoccupied|vacant|not occupied|non[- ]occupancy|empty premises/i,
    add: ["occupancy", "premises", "minimum", "charges", "consumer"],
  },
  {
    match: /check meter|challenge|accuracy|test(?:ing)? (?:the )?meter|meter.*(?:slow|fast)/i,
    add: ["check", "meter", "accuracy", "challenge", "fee"],
  },
  { match: /security deposit|deposit/i, add: ["security", "deposit"] },
  { match: /tariff|slab|protected|lifeline|category|rate/i, add: ["tariff", "slab", "category", "rate"] },
  { match: /net metering|net billing|export|solar/i, add: ["net", "metering", "export", "units"] },
  {
    match: /escalat|nepra|poi|provincial|ombudsman|unresolved|appeal/i,
    add: ["complaint", "nepra", "poi", "inspection", "authority"],
  },
  { match: /compensation|penalty|fine|delay.*pay|pay.*delay/i, add: ["compensation", "penalty", "fine"] },
  { match: /load|extension of load|sanctioned load/i, add: ["load", "extension", "sanctioned"] },
  { match: /theft|tamper|bypass|hook/i, add: ["theft", "tamper", "illegal", "abstraction"] },
  {
    match: /bill delivery|not received|late bill|seven days|clear days/i,
    add: ["bill", "delivery", "seven", "days"],
  },
  { match: /duplicate bill|copy of bill/i, add: ["duplicate", "bill"] },
  {
    match: /paid|payment not adjusted|receipt|deposited/i,
    add: ["paid", "amount", "adjust", "bill"],
  },
  { match: /arithmetic|calculation|math/i, add: ["arithmetic", "calculation", "error"] },
  {
    match: /voltage deviation|nominal voltage|voltage range|voltage level/i,
    add: ["voltage", "nominal", "percent", "5%"],
  },
  {
    match: /meter test(?:ing)?|testing (?:a |the )?meter|test (?:a |the )?meter/i,
    add: ["meter", "testing", "challenge", "fee", "accuracy"],
  },
  {
    match: /timeline|deadline|time limit|how long|how quickly|within how many/i,
    add: ["within", "days", "complaint", "time"],
  },
  {
    match: /consumer.*(?:damage|damaged|fault)|damage.*meter/i,
    add: ["consumer", "cost", "meter", "replace", "demand", "notice"],
  },
];

export type Retrieved = {
  chunk: Chunk;
  score: number;
  rawScore: number;
  matchedTerms: string[];
};

type IndexedChunk = {
  chunk: Chunk;
  tokens: string[];
  tf: Map<string, number>;
  length: number;
  headingTokens: Set<string>;
};

type Index = {
  chunks: Chunk[];
  docs: Map<string, DocMeta>;
  entries: IndexedChunk[];
  df: Map<string, number>;
  avgdl: number;
};

let cached: Index | null = null;

export function loadCorpus(): { chunks: Chunk[]; docs: DocMeta[] } {
  const chunks = JSON.parse(readFileSync("data/corpus/chunks.json", "utf8")) as Chunk[];
  const docs = JSON.parse(readFileSync("data/corpus/docs.json", "utf8")) as DocMeta[];
  return { chunks, docs };
}

export function getIndex(): Index {
  if (cached) return cached;
  const { chunks, docs } = loadCorpus();
  const entries: IndexedChunk[] = chunks.map((chunk) => {
    const tokens = tokenize(`${chunk.section ?? ""} ${chunk.chapterTitle ?? ""} ${chunk.text}`);
    const tf = new Map<string, number>();
    for (const token of tokens) tf.set(token, (tf.get(token) ?? 0) + 1);
    const headingTokens = new Set(tokenize(`${chunk.section ?? ""} ${chunk.chapterTitle ?? ""}`));
    return { chunk, tokens, tf, length: tokens.length, headingTokens };
  });
  const df = new Map<string, number>();
  for (const entry of entries) {
    for (const term of new Set(entry.tokens)) df.set(term, (df.get(term) ?? 0) + 1);
  }
  const avgdl = entries.reduce((sum, entry) => sum + entry.length, 0) / Math.max(1, entries.length);
  cached = {
    chunks,
    docs: new Map(docs.map((doc) => [doc.id, doc])),
    entries,
    df,
    avgdl,
  };
  return cached;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’'`]/g, "")
    .split(/[^a-z0-9%.]+/)
    .filter((token) => token.length > 0 && !STOPWORDS.has(token))
    .map((token) => (token.length > 2 ? stemmer(token) : token));
}

function idf(index: Index, term: string): number {
  const df = index.df.get(term) ?? 0;
  return Math.log(1 + (index.entries.length - df + 0.5) / (df + 0.5));
}

export function buildQueryTerms(question: string): Array<{ term: string; weight: number }> {
  const tokens = tokenize(question);
  const counts = new Map<string, number>();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  const terms = new Map<string, number>();
  for (const [term, count] of counts) terms.set(term, 1 + Math.min(1.5, (count - 1) * 0.5));
  for (const expansion of EXPANSIONS) {
    if (!expansion.match.test(question)) continue;
    for (const raw of expansion.add) {
      for (const term of tokenize(raw)) {
        if (!terms.has(term)) terms.set(term, 0.55);
      }
    }
  }
  return [...terms].map(([term, weight]) => ({ term, weight }));
}

function phraseBonus(question: string, text: string): number {
  const q = ` ${question.toLowerCase().replace(/[^a-z0-9. ]+/g, " ").replace(/\s+/g, " ").trim()} `;
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9. ]+/g, " ").replace(/\s+/g, " ").trim()} `;
  const words = q.trim().split(" ").filter((w) => w.length > 2 && !STOPWORDS.has(w));
  let bonus = 0;
  for (let i = 0; i < words.length - 1; i += 1) {
    const bigram = `${words[i]} ${words[i + 1]}`;
    if (t.includes(` ${bigram} `)) bonus += 1.2;
  }
  for (const phrase of ["two billing cycles", "seven days", "fifteen days", "twenty one days", "clear seven days", "late payment surcharge", "average basis", "check meter", "security deposit", "first bill"]) {
    if (q.includes(` ${phrase} `) && t.includes(` ${phrase} `)) bonus += 4;
  }
  return bonus;
}

export function documentHint(question: string): { doc: string | null; family: "psdr" | null } {
  const q = question.toLowerCase();
  if (/\b2005\b|rules[, ]+2005|distribution\) rules/.test(q)) return { doc: "psdr-2005", family: null };
  if (/\b2026\b|regulations[, ]+2026/.test(q)) return { doc: "psdr-2026", family: null };
  if (/\bcsm\b|consumer service manual/.test(q)) return { doc: "csm-2025", family: null };
  if (/performance standards/.test(q)) return { doc: null, family: "psdr" };
  return { doc: null, family: null };
}

export function retrieve(
  question: string,
  options: {
    limit?: number;
    intentAnchors?: string[];
    intentBoost?: boolean;
  } = {},
): Retrieved[] {
  const { limit = 8, intentAnchors = [], intentBoost = true } = options;
  const index = getIndex();
  const terms = buildQueryTerms(question);
  if (!terms.length) return [];

  const queryClauses = [...question.matchAll(/\b(\d+\.\d+(?:\.\d+)*)\b/g)].map((m) => m[1]);
  const clauseAnchors = new Set(intentAnchors.map((a) => a.replace(/\.$/, "")));
  const timelineQuery = /\btimeline|deadline|time limit|how long|how quickly|within how many\b/i.test(
    question,
  );
  const hint = documentHint(question);

  const results: Retrieved[] = [];
  for (const entry of index.entries) {
    const { chunk } = entry;
    let score = 0;
    const matched = new Set<string>();
    for (const { term, weight } of terms) {
      const tf = entry.tf.get(term);
      if (!tf) continue;
      matched.add(term);
      const denom = tf + 1.4 * (1 - 0.72 + (0.72 * entry.length) / Math.max(1, index.avgdl));
      score += weight * idf(index, term) * ((tf * 2.4) / denom);
      if (entry.headingTokens.has(term)) score += 1.4 * idf(index, term);
    }
    if (score <= 0) continue;
    score += phraseBonus(question, `${chunk.section ?? ""} ${chunk.text}`);

    for (const clause of queryClauses) {
      if (chunk.clause === clause) score += 18;
      else if (chunk.clause.startsWith(`${clause}.`) || chunk.clause.startsWith(`${clause}(`)) score += 8;
    }

    if (intentBoost && clauseAnchors.size && (!hint.doc || chunk.docId === hint.doc)) {
      // Earlier anchors are the intent's primary clauses, so weight them more.
      for (let i = 0; i < intentAnchors.length; i += 1) {
        const anchor = intentAnchors[i].replace(/\.$/, "");
        const bonus = i === 0 ? 1.28 : i === 1 ? 1.2 : 1.14;
        if (chunk.clause === anchor) {
          score *= bonus;
          break;
        }
        if (chunk.clause.startsWith(`${anchor}.`) || chunk.clause.startsWith(`${anchor}(`)) {
          score *= 1 + (bonus - 1) * 0.7;
          break;
        }
      }
    }

    if (timelineQuery && chunk.clause.startsWith("10.3.1")) score *= 1.35;

    const docWeight = index.docs.get(chunk.docId)?.weight ?? 1;
    let docMultiplier = 1;
    if (hint.doc) docMultiplier = chunk.docId === hint.doc ? 1.8 : 0.78;
    else if (hint.family === "psdr") docMultiplier = chunk.docId.startsWith("psdr") ? 1.45 : 0.85;

    const rawScore = score;
    score *= docWeight * (chunk.weight ?? 1) * docMultiplier;

    results.push({ chunk, score, rawScore, matchedTerms: [...matched] });
  }

  results.sort((a, b) => b.score - a.score || a.chunk.id.localeCompare(b.chunk.id));

  // Lexical retrieval can bury an authoritative clause below the cut-off
  // (e.g. the PSDR 2026 meter-cost rule behind several CSM chapters). When the
  // intent declares anchors, reserve the four anchor clauses whose own text
  // best matches the question. Selecting by anchor order alone would always
  // keep the same early clauses and lose the one this question is about.
  if (intentBoost && intentAnchors.length) {
    const window = results.slice(0, limit);
    const reserved = new Set<string>();
    const inFamily = (clause: string, anchor: string) =>
      clause === anchor || clause.startsWith(`${anchor}.`) || clause.startsWith(`${anchor}(`);
    const bodyOf = (text: string) => {
      const match = [...text.matchAll(/\([a-z]\)\s/g)][0];
      if (!match || match.index === undefined || match.index <= 0 || match.index >= text.length * 0.65) {
        return text;
      }
      const prefix = text.slice(0, match.index).trim();
      if (prefix.length > 240 || !/:\s*$/.test(prefix)) return text;
      return text.slice(match.index);
    };
    const asksTime = /\b(?:how (?:quickly|long|soon|often)|within (?:what|how)|time limit|deadline|when)\b/i.test(
      question,
    );
    const asksAmount =
      /\b(?:how much|what (?:is|are) the (?:fee|charge|amount|rate|limit)|fee|charge|amount|rate|limit|percentage|cost|rs|rupees|paid)\b/i.test(
        question,
      );
    const candidates: Array<{ item: Retrieved; focus: number }> = [];
    for (const anchor of intentAnchors) {
      const family = results.filter((item) => inFamily(item.chunk.clause, anchor));
      if (!family.length) continue;
      const best = family
        .map((item) => {
          const body = bodyOf(item.chunk.text);
          const bodyTerms = new Set(tokenize(body));
          let focus = 0;
          for (const { term, weight } of terms) if (bodyTerms.has(term)) focus += weight;
          if (/(?:net metering|exported units|solar)/i.test(body) && !/(?:net metering|export|solar)/i.test(question)) {
            focus -= 1.5;
          }
          if (/display wash/i.test(body) && !/display/i.test(question)) focus -= 1.2;
          if (
            asksTime &&
            /\b(?:within|days?|months?|hours?|years?|immediately|same day|not later than)\b/i.test(body)
          ) {
            focus += 1.3;
          }
          if (asksAmount && /(?:\d+\s*%|Rs\.?\s*[\d,]+|\b\d+\b)/.test(body)) focus += 0.6;
          return { item, focus: focus / Math.log2(bodyTerms.size + 2) };
        })
        .sort((a, b) => b.focus - a.focus || b.item.score - a.item.score)[0];
      if (candidates.some((candidate) => candidate.item.chunk.id === best.item.chunk.id)) continue;
      candidates.push(best);
    }
    candidates.sort((a, b) => b.focus - a.focus || b.item.score - a.item.score);
    const hint = documentHint(question);
    const picks = candidates
      .filter((candidate) => !hint.doc || candidate.item.chunk.docId === hint.doc)
      .slice(0, 4);
    for (const pick of picks) {
      if (window.some((item) => item.chunk.id === pick.item.chunk.id)) continue;
      let replaceIndex = -1;
      for (let i = window.length - 1; i >= 0; i -= 1) {
        if (!reserved.has(window[i].chunk.id)) {
          replaceIndex = i;
          break;
        }
      }
      if (replaceIndex === -1) break;
      window[replaceIndex] = pick.item;
      reserved.add(pick.item.chunk.id);
    }
    window.sort((a, b) => b.score - a.score || a.chunk.id.localeCompare(b.chunk.id));
    return window;
  }
  return results.slice(0, limit);
}

export function searchChunks(query: string, limit = 20): Retrieved[] {
  return retrieve(query, { limit, intentBoost: false });
}
