import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { getDocumentProxy, extractText } from "unpdf";
import type { Chunk, DocMeta } from "../lib/types.js";

const OUT_DIR = "data/corpus";
const RAW_DIR = `${OUT_DIR}/raw`;

const DOCS: DocMeta[] = [
  {
    id: "csm-2025",
    title: "NEPRA Consumer Service Manual (Revised 2025)",
    shortTitle: "CSM 2025",
    issuer: "National Electric Power Regulatory Authority (NEPRA)",
    effective: "2025-11-26",
    url: "https://nepra.org.pk/Legislation/7-Manuals/2025/CONSUMER%20SERVICE%20MANUAL%20(CSM)%20REVISED%202025.pdf",
    note: "The primary consumer-service code for Pakistan's distribution companies (DISCOs). Chapters 4, 6, 8, 9 and 10 govern metering, billing, disconnection and complaint handling.",
    weight: 1,
  },
  {
    id: "psdr-2005",
    title: "NEPRA Performance Standards (Distribution) Rules, 2005",
    shortTitle: "PSDR 2005",
    issuer: "National Electric Power Regulatory Authority (NEPRA)",
    effective: "2005-01-11",
    url: "https://nepra.org.pk/Legislation/2-Rules/2.6%20NEPRA%20Performance%20Standards%20(Distribution)%20Rules,%202005/NEPRA%20Performance%20Standards%20(Distribution)%20Rules%202005%20along%20with%20amendments.pdf",
    note: "Rules 5 and 6 require complaint registration and finalisation of metering/billing disputes within 21 days, with meter inspection within 5 days.",
    weight: 0.9,
  },
  {
    id: "psdr-2026",
    title: "NEPRA Performance Standards (Distribution) Regulations, 2026",
    shortTitle: "PSDR 2026",
    issuer: "National Electric Power Regulatory Authority (NEPRA)",
    effective: "2026-08-25",
    url: "https://nepra.org.pk/Legislation/3-Reg/3.39%20NEPRA%20Performance%20Standards%20(Distribution)%20Regulations,%202026/SRO%201430(I)-2026%20Dated%2025-08-2026.pdf",
    note: "Newer performance standards and compensation schedule. Defective-meter replacement timelines refer to the applicable distribution service manual (the CSM).",
    weight: 0.85,
  },
];

const CHAPTER_TITLES: Record<string, string> = {
  "1": "PRELIMINARIES",
  "2": "NEW CONNECTION / SHIFTING / CHANGE OF NAME / EXTENSION OR REDUCTION OF LOAD / CHANGE OF TARIFF",
  "3": "RELOCATION OF DISTRIBUTION FACILITY AND TEMPORARY CONNECTION",
  "4": "METERING INSTALLATION",
  "5": "SECURITY DEPOSIT",
  "6": "METER READING AND BILLING",
  "7": "TARIFF",
  "8": "DISCONNECTION AND RECONNECTION",
  "9": "DISHONEST ABSTRACTION, CONSUMPTION OR USE OF ENERGY",
  "10": "CONSUMER COMPLAINTS",
  "11": "DISTRIBUTION AND CONSUMER SUB STATION",
  "12": "SAFETY AND SECURITY",
  "13": "EFFICIENT USE AND CONSERVATION OF ELECTRIC POWER",
  "14": "RIGHTS AND OBLIGATIONS VIS-A-VIS CONSUMER AND DISCO",
  "15": "VIOLATION OF INSTRUCTIONS",
  "16": "PUBLIC ELECTRIC VEHICLE CHARGING STATIONS",
};

function chapterWeight(chapter?: string): number {
  if (!chapter) return 1;
  if (["4", "6", "8", "9", "10", "15"].includes(chapter)) return 1.15;
  if (["5", "7", "14"].includes(chapter)) return 1;
  if (["2", "3"].includes(chapter)) return 0.95;
  return 0.85;
}

function pagesOf(raw: string): Array<{ page: number; lines: string[] }> {
  const parts = raw.split(/===== PAGE (\d+) \/ \d+ =====/);
  const pages: Array<{ page: number; lines: string[] }> = [];
  for (let i = 1; i < parts.length; i += 2) {
    const page = Number(parts[i]);
    const lines = parts[i + 1]
      .split(/\r?\n/)
      .map((line) => line.replace(/\s+$/g, ""))
      .filter((line) => !isNoise(line));
    pages.push({ page, lines });
  }
  return pages;
}

function isNoise(line: string): boolean {
  const t = line.trim();
  if (!t) return false;
  if (/^\d{1,3}$/.test(t)) return true;
  if (/^[A-Za-z<>&$*]{1,2}$/.test(t)) return true;
  if (/^[&$£%*<>{}\[\]=_\-–—.,;:'"`|\\/]+$/.test(t)) return true;
  if (/^page\s+\d+/i.test(t)) return true;
  if (/^nepra$/i.test(t)) return true;
  if (/^national electric power regulatory authority$/i.test(t)) return true;
  if (/^islamic republic of pakistan$/i.test(t)) return true;
  if (/^electric power regulatory authority$/i.test(t)) return true;
  return false;
}

function cleanText(parts: string[]): string {
  return parts
    .join(" ")
    .replace(/\u00a0/g, " ")
    .replace(/<k/gi, "")
    .replace(/\bbumt\b/gi, "burnt")
    .replace(/\bofthe\b/gi, "of the")
    .replace(/\bhe\.\s+(\d)/g, "i.e. $1")
    .replace(/\b0ffice\b/gi, "office")
    .replace(/\bs0\b/gi, "so")
    .replace(/\bDISCOs?1\b/g, (match) => match.replace("1", ""))
    .replace(/\bon\s+In case\b/g, "in case")
    .replace(/\bthe\s+the\b/gi, "the")
    .replace(/\b1st\b/gi, "first")
    .replace(/\b2nd\b/gi, "second")
    .replace(/\b3rd\b/gi, "third")
    .replace(/[ \t]+/g, " ")
    .replace(/\s+([,.;:])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function splitLong(text: string, max = 1700): string[] {
  if (text.length <= max) return [text];

  const markers = [...text.matchAll(/\s\(([a-z])\)\s/g)];
  if (markers.length >= 2) {
    const pieces: string[] = [];
    let last = 0;
    for (const m of markers) {
      const start = m.index ?? 0;
      if (start > last) pieces.push(text.slice(last, start).trim());
      last = start;
    }
    pieces.push(text.slice(last).trim());
    const groups: string[] = [];
    let current = "";
    for (const piece of pieces) {
      if (!current) current = piece;
      else if (current.length + piece.length + 1 <= max) current += ` ${piece}`;
      else {
        groups.push(current);
        current = piece;
      }
    }
    if (current) groups.push(current);
    return groups.filter((g) => g.length > 20);
  }

  const sentences = text.split(/(?<=[.;:])\s+/);
  const groups: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (!current) current = sentence;
    else if (current.length + sentence.length + 1 <= max) current += ` ${sentence}`;
    else {
      groups.push(current);
      current = sentence;
    }
  }
  if (current) groups.push(current);
  return groups.length ? groups : [text.slice(0, max)];
}

function pushChunk(
  out: Chunk[],
  doc: DocMeta,
  base: Omit<Chunk, "id" | "docId" | "docTitle" | "docShort" | "text" | "weight">,
  text: string,
) {
  const parts = splitLong(text);
  parts.forEach((part, index) => {
    const suffix = parts.length > 1 ? `#p${index + 1}` : "";
    out.push({
      ...base,
      id: `${doc.id}#${base.clause}${suffix}`,
      docId: doc.id,
      docTitle: doc.title,
      docShort: doc.shortTitle,
      text: part,
      weight: chapterWeight(base.chapter),
    });
  });
}

// Long enumerated clauses such as CSM 10.3.1(a)-(l) retrieve badly as a single
// blob: a question about one timeline competes with eleven unrelated ones. Split
// each contiguous lettered item into its own chunk and keep the lead-in sentence
// as context, so the chunk can be cited as, for example, "Clause 10.3.1(h)".
function explodeLettered(chunk: Chunk): Chunk[] {
  const text = chunk.text;
  if (text.length < 400) return [chunk];
  const markers = [...text.matchAll(/\s\(([a-z])\)\s/g)];
  if (markers.length < 3) return [chunk];

  const startIndexes: Array<{ letter: string; start: number }> = [];
  for (const marker of markers) {
    const letter = marker[1];
    const code = letter.charCodeAt(0);
    const previous = startIndexes[startIndexes.length - 1];
    if (previous) {
      if (code !== previous.letter.charCodeAt(0) + 1) continue;
    }
    startIndexes.push({ letter, start: marker.index ?? 0 });
  }
  if (startIndexes.length < 3) return [chunk];

  const intro = text.slice(0, startIndexes[0].start).trim();
  return startIndexes.map(({ letter, start }, index) => {
    const end = startIndexes[index + 1]?.start ?? text.length;
    const body = text.slice(start, end).trim();
    return {
      ...chunk,
      id: `${chunk.docId}#${chunk.clause}(${letter})`,
      clause: `${chunk.clause}(${letter})`,
      label: `Clause ${chunk.clause}(${letter})`,
      text: [intro, body].filter(Boolean).join(" "),
    };
  });
}

function parseCsm(raw: string, doc: DocMeta): Chunk[] {
  const out: Chunk[] = [];
  const keptChapters = new Set(["2", "3", "4", "5", "6", "7", "8", "9", "10", "14", "15"]);
  let chapter = "";
  let chapterTitle = "";
  let section: string | undefined;
  let current:
    | { clause: string; page: number; lines: string[] }
    | null = null;
  let pendingSection:
    | { number: string; title: string; page: number; lines: string[] }
    | null = null;

  const flushClause = () => {
    if (!current) return;
    const text = cleanText(current.lines);
    if (text.length >= 50) {
      pushChunk(
        out,
        doc,
        {
          clause: current.clause,
          label: `Clause ${current.clause}`,
          chapter,
          chapterTitle,
          section,
          page: current.page,
        },
        text,
      );
    }
    current = null;
  };

  const flushSection = () => {
    if (!pendingSection) return;
    const text = cleanText(pendingSection.lines);
    if (text.length >= 50) {
      pushChunk(
        out,
        doc,
        {
          clause: pendingSection.number,
          label: `Clause ${pendingSection.number}`,
          chapter,
          chapterTitle,
          section: `${pendingSection.number} ${pendingSection.title}`,
          page: pendingSection.page,
        },
        text,
      );
    }
    pendingSection = null;
  };

  const flush = () => {
    flushClause();
    flushSection();
  };

  for (const { page, lines } of pagesOf(raw)) {
    if (page < 5) continue;
    for (const rawLine of lines) {
      // Two section numbers were lost in the PDF's text layer (they sit in a
      // decorative side column). Restore them so clauses 6.4.3 and 6.5 do not
      // absorb the due-date rule.
      const line =
        rawLine.trim() === "TIME PERIOD FOR PAYMENT OF BILLS"
          ? "6.5 TIME PERIOD FOR PAYMENT OF BILLS"
          : rawLine.trim() === "PROCEDURE FOR BILLS DISTRIBUTION"
            ? "6.6 PROCEDURE FOR BILLS DISTRIBUTION"
            : rawLine.trim();
      if (!line) continue;

      const chapterMatch = line.match(/^CHAPTER\s+(\d+)\s*$/i);
      if (chapterMatch) {
        flush();
        chapter = chapterMatch[1];
        chapterTitle = CHAPTER_TITLES[chapter] ?? "";
        section = undefined;
        continue;
      }

      const sectionMatch = line.match(/^(\d+\.\d+)\s+([A-Z][A-Z0-9 &/().,\-–—]+)$/);
      if (sectionMatch) {
        flush();
        section = `${sectionMatch[1]} ${sectionMatch[2].replace(/\s+/g, " ").trim()}`;
        pendingSection = {
          number: sectionMatch[1],
          title: sectionMatch[2].replace(/\s+/g, " ").trim(),
          page,
          lines: [],
        };
        continue;
      }

      const clauseMatch = line.match(/^(\d+\.\d+(?:\.\d+)*)\.?\s+(.*)$/);
      if (clauseMatch) {
        flushClause();
        if (pendingSection) flushSection();
        current = { clause: clauseMatch[1], page, lines: [clauseMatch[2]] };
        continue;
      }

      if (current) current.lines.push(line);
      else if (pendingSection) pendingSection.lines.push(line);
    }
  }
  flush();

  return out.filter((chunk) => keptChapters.has(chunk.chapter ?? ""));
}

function parseNumberedRules(
  raw: string,
  doc: DocMeta,
  opts: { startPage: number; first: number; last: number; label: string },
): Chunk[] {
  const out: Chunk[] = [];
  let expected = opts.first;
  let current: { n: number; page: number; lines: string[] } | null = null;

  const flush = () => {
    if (!current) return;
    const text = cleanText(current.lines);
    if (text.length >= 40) {
      pushChunk(
        out,
        doc,
        {
          clause: String(current.n),
          label: `${opts.label} ${current.n}`,
          page: current.page,
        },
        text,
      );
    }
    current = null;
  };

  for (const { page, lines } of pagesOf(raw)) {
    if (page < opts.startPage) continue;
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const m = line.match(/^(\d{1,2})\.\s+(.*)$/);
      if (m) {
        const n = Number(m[1]);
        if (n === expected && n >= opts.first && n <= opts.last) {
          flush();
          current = { n, page, lines: [m[2]] };
          expected = n + 1;
          continue;
        }
      }
      if (current) current.lines.push(line);
    }
  }
  flush();
  return out;
}

// The 2026 Schedule I table is visually messy in the PDF. These two rows are
// transcribed from Schedule I (GPS 2) so the copilot can cite the compensation
// and replacement-time provisions without guessing at table structure.
function scheduleChunks(doc: DocMeta): Chunk[] {
  return [
    {
      id: `${doc.id}#Sch.I-GPS2-meters`,
      docId: doc.id,
      docTitle: doc.title,
      docShort: doc.shortTitle,
      clause: "Schedule I, GPS 2",
      label: "Schedule I · GPS 2 (defective meters)",
      page: 28,
      section: "Guaranteed Performance Standards and compensation",
      text: "Defective meters/metering installation including AMI (GPS 2): (a) inspection of a defective meter/metering installation such as slow, fast, creeping, stuck-up and burnt meters is to be carried out as per the DSM (the distribution service manual, i.e. the Consumer Service Manual); (b) replacement of a defective meter/metering installation where the cause is attributable to the licensee is also as per the DSM; (c) where the cause is attributable to the consumer, the licensee must issue a demand notice to deposit the cost of the meter within three (3) days and replace the meter on payment within seven (7) days.",
      weight: 0.85,
      chapter: undefined,
      chapterTitle: undefined,
    },
    {
      id: `${doc.id}#Sch.I-GPS2-reconnection`,
      docId: doc.id,
      docTitle: doc.title,
      docShort: doc.shortTitle,
      clause: "Schedule I, GPS 2",
      label: "Schedule I · GPS 2 (reconnection)",
      page: 28,
      section: "Guaranteed Performance Standards and compensation",
      text: "Reconnection of supply following disconnection due to non-payment of bills (GPS 2): for urban consumers, reconnection is due the same day on which payment is realized (for 400 volts or below) or within three working days for reconnection within one year and seven days for reconnection above one year (for 11 kV and above). For rural consumers, reconnection is due the next day on which payment is realized (400 volts or below), or within three days for reconnection within one year and seven days for reconnection above one year (11 kV and above).",
      weight: 0.85,
      chapter: undefined,
      chapterTitle: undefined,
    },
  ];
}

async function extract(file: string): Promise<string> {
  const buf = readFileSync(`${RAW_DIR}/${file}`);
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: false });
  return text
    .map((page, i) => `\n\n===== PAGE ${i + 1} / ${text.length} =====\n\n${page}`)
    .join("");
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });

  const csm = DOCS.find((d) => d.id === "csm-2025")!;
  const psdr2005 = DOCS.find((d) => d.id === "psdr-2005")!;
  const psdr2026 = DOCS.find((d) => d.id === "psdr-2026")!;

  const chunks: Chunk[] = [
    ...parseCsm(await extract("csm-2025.pdf"), csm),
    ...parseNumberedRules(await extract("psdr-2005.pdf"), psdr2005, {
      startPage: 3,
      first: 3,
      last: 12,
      label: "Rule",
    }),
    ...parseNumberedRules(await extract("psdr-2026.pdf"), psdr2026, {
      startPage: 3,
      first: 3,
      last: 18,
      label: "Regulation",
    }),
    ...scheduleChunks(psdr2026),
  ];

  const deduped = chunks
    .flatMap(explodeLettered)
    .filter((chunk, index, all) => all.findIndex((c) => c.id === chunk.id) === index);

  writeFileSync(`${OUT_DIR}/docs.json`, JSON.stringify(DOCS, null, 2));
  writeFileSync(`${OUT_DIR}/chunks.json`, JSON.stringify(deduped, null, 2));

  const byDoc = new Map<string, number>();
  for (const chunk of deduped) byDoc.set(chunk.docId, (byDoc.get(chunk.docId) ?? 0) + 1);
  console.log("documents:", DOCS.length);
  for (const [id, count] of byDoc) console.log(`  ${id}: ${count} chunks`);
  console.log("total chunks:", deduped.length);

  const sample = deduped.filter((c) => c.docId === "csm-2025" && /^4\.3/.test(c.clause));
  for (const chunk of sample.slice(0, 4)) {
    console.log(`\n[${chunk.label} · p${chunk.page}] ${chunk.text.slice(0, 220)}...`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
