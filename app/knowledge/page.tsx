import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Chunk, DocMeta } from "@/lib/types";
import { Knowledge, type DocWithStats } from "../components/knowledge";
import { ProofMark } from "../components/proof-mark";

export const metadata: Metadata = {
  title: "Knowledge | DISCO Copilot",
  description:
    "Search and browse the indexed NEPRA corpus: Consumer Service Manual 2025, PSDR 2005 and PSDR 2026.",
};

function loadKnowledge(): { docs: DocWithStats[]; chunks: Chunk[] } | null {
  try {
    const docs = JSON.parse(
      readFileSync(path.join(process.cwd(), "data", "corpus", "docs.json"), "utf8"),
    ) as DocMeta[];
    const chunks = JSON.parse(
      readFileSync(path.join(process.cwd(), "data", "corpus", "chunks.json"), "utf8"),
    ) as Chunk[];
    const withStats: DocWithStats[] = docs.map((doc) => {
      const own = chunks.filter((chunk) => chunk.docId === doc.id);
      const pages = own.map((chunk) => chunk.page);
      return {
        ...doc,
        chunkCount: own.length,
        clauseCount: new Set(own.map((chunk) => chunk.clause)).size,
        pageFrom: pages.length ? Math.min(...pages) : 0,
        pageTo: pages.length ? Math.max(...pages) : 0,
      };
    });
    return { docs: withStats, chunks };
  } catch {
    return null;
  }
}

function LedgerStat({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div>
      <dt className="text-[13.5px] leading-snug text-ink-soft">{label}</dt>
      <dd
        className={`tnum mt-1 font-serif text-[28px] font-medium leading-none ${
          accent ? "text-accent" : "text-ink"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

export default function KnowledgePage() {
  const knowledge = loadKnowledge();

  if (!knowledge) {
    return (
      <main id="main" className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-8 sm:px-6">
        <h1 className="text-[40px] leading-[1.05] sm:text-[52px]">Indexed corpus</h1>
        <div className="sheet mt-6 max-w-[62ch] p-6">
          <h2 className="text-[23px]">No indexed corpus found</h2>
          <p className="mt-2 text-[16px] leading-relaxed text-ink-soft">
            Run{" "}
            <code className="tnum rounded-[3px] border border-line bg-bg px-1.5 py-0.5 text-[14px]">
              npm run ingest
            </code>{" "}
            to rebuild <code className="tnum text-[14px]">data/corpus/chunks.json</code> from the
            NEPRA PDFs.
          </p>
        </div>
      </main>
    );
  }

  const { docs, chunks } = knowledge;
  const clauseTotal = new Set(chunks.map((chunk) => `${chunk.docId}#${chunk.clause}`)).size;

  return (
    <main id="main" className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-8 sm:px-6">
      <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[60ch]">
          <h1 className="text-[40px] leading-[1.04] tracking-[-0.02em] sm:text-[54px]">
            The indexed <ProofMark>NEPRA corpus.</ProofMark>
          </h1>
          <p className="mt-3 text-[17px] leading-relaxed text-ink-soft">
            Search and browse the {chunks.length} indexed chunks used to draft cited answers. Every
            chunk keeps its source clause, page number and verbatim text. Retrieval is local BM25
            with query expansion and intent anchors, with no embeddings and no external model call.
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4 lg:shrink-0">
          <LedgerStat label="Indexed chunks" value={String(chunks.length)} accent />
          <LedgerStat label="Instruments" value={String(docs.length)} />
          <LedgerStat label="Unique clauses" value={String(clauseTotal)} />
          <LedgerStat label="External calls" value="0" />
        </dl>
      </div>

      <Knowledge docs={docs} chunks={chunks} />
    </main>
  );
}
