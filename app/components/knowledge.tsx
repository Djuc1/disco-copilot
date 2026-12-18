"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Chunk, DocMeta } from "@/lib/types";

export type DocWithStats = DocMeta & {
  chunkCount: number;
  clauseCount: number;
  pageFrom: number;
  pageTo: number;
};

type SearchHit = {
  chunkId: string;
  docId: string;
  docShort: string;
  clause: string;
  label: string;
  page: number;
  text: string;
  score: number;
  url: string;
};

type ChunkView = {
  docId: string;
  docShort: string;
  docTitle?: string;
  clause: string;
  label: string;
  page: number;
  text: string;
  chapterTitle?: string;
  section?: string;
};

const PAGE_SIZE = 24;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day || month < 1 || month > 12) return value;
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

function scrollBehavior(): ScrollBehavior {
  if (typeof window === "undefined") return "auto";
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

export function Knowledge({ docs, chunks }: { docs: DocWithStats[]; chunks: Chunk[] }) {
  const [query, setQuery] = useState("");
  const [docFilter, setDocFilter] = useState("all");
  const [results, setResults] = useState<SearchHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [browseLimit, setBrowseLimit] = useState(PAGE_SIZE);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchPanelRef = useRef<HTMLElement>(null);
  const debounceRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const docFilterLabel =
    docFilter === "all"
      ? "all documents"
      : (docs.find((doc) => doc.id === docFilter)?.shortTitle ?? docFilter);

  const urlById = useMemo(() => new Map(docs.map((doc) => [doc.id, doc.url])), [docs]);

  const filteredChunks = useMemo(
    () => chunks.filter((chunk) => docFilter === "all" || chunk.docId === docFilter),
    [chunks, docFilter],
  );

  const activeQuery = query.trim().length >= 2;

  function cancelScheduled() {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
  }

  function resetSearch() {
    cancelScheduled();
    abortRef.current?.abort();
    abortRef.current = null;
    setResults(null);
    setSearching(false);
    setSearchError(null);
  }

  function runSearch(nextQuery: string, nextDoc: string) {
    cancelScheduled();
    abortRef.current?.abort();
    const trimmed = nextQuery.trim();
    if (trimmed.length < 2) {
      resetSearch();
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setSearching(true);
    setSearchError(null);
    setResults(null);

    void (async () => {
      try {
        const params = new URLSearchParams({ q: trimmed, limit: "40" });
        if (nextDoc !== "all") params.set("doc", nextDoc);
        const response = await fetch(`/api/search?${params.toString()}`, {
          signal: controller.signal,
        });
        const payload = (await response.json()) as { results?: SearchHit[]; error?: string };
        if (!response.ok || !payload.results) {
          throw new Error(payload.error ?? "Could not search the corpus.");
        }
        if (abortRef.current !== controller) return;
        setResults(payload.results);
        setSearching(false);
      } catch (cause) {
        if ((cause as Error).name === "AbortError" || abortRef.current !== controller) return;
        setSearchError(
          cause instanceof Error ? cause.message : "Could not search the corpus.",
        );
        setResults([]);
        setSearching(false);
      }
    })();
  }

  function scheduleSearch(nextQuery: string, nextDoc: string) {
    cancelScheduled();
    debounceRef.current = window.setTimeout(() => {
      debounceRef.current = null;
      runSearch(nextQuery, nextDoc);
    }, 220);
  }

  function handleQueryChange(value: string) {
    setQuery(value);
    if (value.trim().length < 2) {
      resetSearch();
      return;
    }
    scheduleSearch(value, docFilter);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim().length < 2) {
      searchInputRef.current?.focus();
      return;
    }
    runSearch(query, docFilter);
  }

  function clearSearch() {
    setQuery("");
    resetSearch();
    searchInputRef.current?.focus();
  }

  function changeDoc(nextDoc: string) {
    setDocFilter(nextDoc);
    setBrowseLimit(PAGE_SIZE);
    if (query.trim().length >= 2) {
      runSearch(query, nextDoc);
    } else {
      resetSearch();
    }
  }

  function browseDoc(docId: string) {
    cancelScheduled();
    resetSearch();
    setQuery("");
    setDocFilter(docId);
    setBrowseLimit(PAGE_SIZE);
    searchPanelRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  }

  return (
    <div className="mt-10 space-y-10">
      <section aria-labelledby="documents-heading">
        <h2 id="documents-heading" className="text-[29px] leading-tight">
          Documents in the index
        </h2>
        <div className="sheet mt-4 overflow-hidden">
          {docs.map((doc) => {
            const selected = docFilter === doc.id;
            return (
              <article
                key={doc.id}
                className={`grid gap-5 border-t border-line px-5 py-6 first:border-t-0 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start ${
                  selected ? "bg-accent-soft" : ""
                }`}
              >
                <div>
                  <h3 className="text-[24px] leading-tight">{doc.title}</h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-ink-soft">
                    {doc.shortTitle}. Effective {formatDate(doc.effective)}.{" "}
                    {doc.chunkCount} chunks across {doc.clauseCount} clauses, pages {doc.pageFrom}{" "}
                    to {doc.pageTo}. Ranking weight {doc.weight}.
                  </p>
                  <p className="mt-2 max-w-[74ch] text-[15.5px] leading-relaxed text-ink-soft">
                    {doc.note}
                  </p>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-ink-soft">
                    Issued by {doc.issuer}.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 lg:flex-col">
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => browseDoc(doc.id)}
                    className="btn-secondary"
                  >
                    {selected ? "Browsing this document" : "Browse clauses"}
                  </button>
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary"
                  >
                    Source PDF
                    <ExternalIcon />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section
        ref={searchPanelRef}
        aria-labelledby="search-heading"
        className="sheet scroll-mt-24 overflow-hidden"
      >
        <div className="border-b border-line p-5 sm:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <h2 id="search-heading" className="text-[29px] leading-tight">
              Search and browse the indexed clauses
            </h2>
            <p className="shrink-0 text-[14px] text-ink-soft">
              Showing: {docFilterLabel}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 grid gap-4 md:grid-cols-[minmax(0,1fr)_220px_auto] md:items-end">
            <div className="field">
              <label htmlFor="corpus-search" className="field-label">
                Search text
              </label>
              <div className="relative">
                <input
                  ref={searchInputRef}
                  id="corpus-search"
                  type="text"
                  inputMode="search"
                  enterKeyHint="search"
                  value={query}
                  onChange={(event) => handleQueryChange(event.target.value)}
                  placeholder="e.g. defective meter, late payment surcharge"
                  autoComplete="off"
                  className="field-control pr-20"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="absolute right-1 top-1/2 inline-flex min-h-11 -translate-y-1/2 items-center rounded-[3px] px-3 text-[13.5px] font-medium text-ink-soft transition-colors duration-150 hover:bg-surface-deep hover:text-ink"
                  >
                    Clear
                  </button>
                ) : null}
              </div>
            </div>

            <div className="field">
              <label htmlFor="corpus-doc" className="field-label">
                Document
              </label>
              <select
                id="corpus-doc"
                value={docFilter}
                onChange={(event) => changeDoc(event.target.value)}
                className="field-control"
              >
                <option value="all">All documents</option>
                {docs.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.shortTitle}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className="btn-primary">
              Search
            </button>
          </form>
        </div>

        <div className="p-5 sm:p-6">
          {searchError ? (
            <div
              role="alert"
              className="mb-4 rounded-[4px] border border-danger bg-danger-soft px-4 py-3 text-[15px] leading-relaxed text-danger"
            >
              {searchError}
            </div>
          ) : null}

          {activeQuery ? (
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="text-[14.5px] text-ink-soft" aria-live="polite">
                  {searching
                    ? "Searching indexed clauses…"
                    : results
                      ? `${results.length} clause${results.length === 1 ? "" : "s"} for “${query.trim()}” in ${docFilterLabel}`
                      : ""}
                </p>
                {!searching && results ? (
                  <p className="text-[13.5px] text-ink-soft">Ranked locally with BM25</p>
                ) : null}
              </div>

              {searching ? <SearchSkeleton /> : null}

              {!searching && results && results.length === 0 && !searchError ? (
                <div className="mt-4 rounded-[4px] border border-dashed border-line-strong bg-bg px-5 py-8 text-center">
                  <p className="font-serif text-[21px] text-ink">
                    No clauses matched “{query.trim()}”.
                  </p>
                  <p className="mx-auto mt-2 max-w-[56ch] text-[15px] leading-relaxed text-ink-soft">
                    Try fewer or more rule-specific words, for example “defective meter”, “late
                    payment surcharge” or “theft detection”.
                  </p>
                </div>
              ) : null}

              {!searching && results && results.length > 0 ? (
                <ol className="mt-3 border-t border-line">
                  {results.map((hit) => (
                    <ChunkRow key={hit.chunkId} item={hit} url={hit.url} score={hit.score} />
                  ))}
                </ol>
              ) : null}
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="text-[14.5px] text-ink-soft" aria-live="polite">
                  Browsing {docFilterLabel}. Showing {Math.min(browseLimit, filteredChunks.length)}{" "}
                  of {filteredChunks.length} clauses.
                </p>
                <p className="text-[13.5px] text-ink-soft">Index order</p>
              </div>

              {filteredChunks.length > 0 ? (
                <ol className="mt-3 border-t border-line">
                  {filteredChunks.slice(0, browseLimit).map((chunk) => (
                    <ChunkRow
                      key={chunk.id}
                      item={chunk}
                      url={urlById.get(chunk.docId) ?? ""}
                    />
                  ))}
                </ol>
              ) : (
                <p className="mt-4 rounded-[4px] border border-dashed border-line-strong bg-bg px-5 py-8 text-center text-[15px] text-ink-soft">
                  No indexed clauses for this document.
                </p>
              )}

              {filteredChunks.length > browseLimit ? (
                <div className="mt-5 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setBrowseLimit((current) => current + PAGE_SIZE)}
                    className="btn-secondary"
                  >
                    Show {Math.min(PAGE_SIZE, filteredChunks.length - browseLimit)} more clauses
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function ChunkRow({
  item,
  url,
  score,
}: {
  item: ChunkView;
  url: string;
  score?: number;
}) {
  const hasScore = typeof score === "number";
  const context = [item.chapterTitle, item.section].filter(Boolean).join(". ");
  return (
    <li className="border-b border-line py-4 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
        <div className="min-w-0">
          <p className="text-[15.5px] font-medium leading-snug text-ink">
            {item.docShort}, {item.label}
          </p>
          <p className="mt-0.5 text-[13.5px] leading-relaxed text-ink-soft">
            Page {item.page}
            {context ? `. ${context}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-x-4">
          {hasScore ? (
            <span className="tnum text-[13.5px] font-medium text-accent">Score {score}</span>
          ) : null}
          {url ? (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 text-[13.5px] text-ink-soft underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:text-ink hover:decoration-accent"
            >
              Source PDF
              <ExternalIcon />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : null}
        </div>
      </div>

      <p className="mt-1.5 line-clamp-4 whitespace-pre-line text-[15px] leading-relaxed text-ink-soft">
        {item.text}
      </p>

      <details className="mt-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center text-[14px] text-accent">
          Read full clause
        </summary>
        <p className="mt-1 max-w-[78ch] whitespace-pre-line text-[15px] leading-relaxed text-ink">
          {item.text}
        </p>
      </details>
    </li>
  );
}

function SearchSkeleton() {
  return (
    <div className="mt-3 space-y-4 border-t border-line pt-4" role="status" aria-label="Searching indexed clauses">
      <span className="sr-only">Searching indexed clauses</span>
      {[0, 1, 2].map((index) => (
        <div key={index}>
          <div className="skeleton h-4 w-2/5 rounded-[3px] bg-surface-deep" />
          <div className="skeleton mt-2 h-3.5 w-1/4 rounded-[3px] bg-surface-deep" />
          <div className="skeleton mt-2.5 h-3.5 w-full rounded-[3px] bg-surface-deep" />
          <div className="skeleton mt-1.5 h-3.5 w-5/6 rounded-[3px] bg-surface-deep" />
        </div>
      ))}
    </div>
  );
}

function ExternalIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M14 4h6v6M20 4l-8 8M20 14v6H4V4h6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
