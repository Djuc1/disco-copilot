# DISCO Support Copilot

A citation-grounded support copilot for Pakistan electricity distribution company (DISCO) billing and metering complaints, built on public NEPRA rules.

It takes a consumer complaint or desk question, retrieves the governing clause from the indexed NEPRA corpus, drafts an extractive answer with numbered citations (document, clause, page, verbatim excerpt), and lists deadlines, next actions and a suggested consumer reply. It never calls an external model or touches a live consumer ledger.

**Headline result: 92 / 100 questions fully correct under a strict citation-and-fact pass rule. All 8 failures are published, with the answer produced and the reason it failed.** See the [`/evals`](app/evals/page.tsx) page, [`data/eval/results.json`](data/eval/results.json) or [`reports/eval-report.md`](reports/eval-report.md).

---

## Scope note: NEPRA, not NERC

The brief said "NERC rules". The domain context — DISCO, billing and metering complaints, Pakistani electricity distribution — points to Pakistan's **National Electric Power Regulatory Authority (NEPRA)**, not the North American Electric Reliability Corporation (NERC). This build therefore uses NEPRA instruments and assumes NEPRA was intended. If another regulator was meant, the pipeline is regulator-agnostic: replace the PDFs in `data/corpus/raw`, update `DOCS` in `scripts/ingest.ts`, and rewrite `data/eval/questions.json` from the new corpus.

## What this proves

- **RAG without a hosted model:** local BM25 retrieval with stemming, query expansion, document hints, complaint-intent routing and anchor-clause reservation over 399 chunks from three public NEPRA instruments.
- **Grounded answering:** every statement in an answer comes from a retrieved sentence; citation numbers map to the exact chunk, clause, page and PDF.
- **Honest evaluation:** 100 hand-written questions with ground truth derived from clause text, a strict pass definition, and every failure published rather than averaged away.
- **Domain thinking:** the eval mixes single-hop, multi-hop, false-premise and out-of-scope questions (live account data, tariff schedules, other regulators, legal advice) and tests that the copilot abstains when it should.

## Results at a glance

| Metric | Result |
| --- | --- |
| Answers fully correct (strict pass) | **92 / 100 (92%)** |
| Status correct (answer vs abstain) | 100% |
| Expected clause cited | 86% |
| All expected facts present in answer | 95% |
| Expected clause in retrieved evidence | 89% |
| Average pipeline latency | 24 ms |

Pass rule: the answer status must match the expected status, at least one expected clause must appear in the citations, and every expected fact must appear in the answer text. Out-of-scope questions pass only when the copilot abstains. A plausible answer that cites the wrong clause is a failure.

### By category

| Category | Pass | Accuracy |
| --- | --- | --- |
| complaints | 12 / 12 | 100% |
| out_of_scope | 8 / 8 | 100% |
| performance | 8 / 8 | 100% |
| billing | 14 / 15 | 93.3% |
| connection | 11 / 12 | 91.7% |
| detection | 10 / 11 | 90.9% |
| metering | 19 / 21 | 90.5% |
| disconnection | 10 / 13 | 76.9% |

### By question type

| Type | Pass | Accuracy |
| --- | --- | --- |
| single_hop | 80 / 86 | 93% |
| out_of_scope | 8 / 8 | 100% |
| multi_hop | 1 / 1 | 100% |
| false_premise | 3 / 5 | 60% |

## Where it fails (8 of 100)

These are the real remaining failures under the strict definition. Full answers and retrieved/cited clause lists are on `/evals` and in `reports/eval-report.md`.

| ID | Question | Expected | What happened |
| --- | --- | --- | --- |
| q003 | How is average consumption calculated for a defective meter? | CSM 4.3.1(b) | Facts present, but cited the net-metering neighbour 4.3.1(d) instead of the average-billing sub-clause 4.3.1(b). |
| q020 | What happens if the bill due date falls on a holiday? | CSM 6.4.1 | The holiday sentence sits inside a long bill-contents table chunk; retrieval missed it and the answer only gave the generic 15-day / seven-clear-day rules. Missing fact: "next working day". |
| q041 | How long after disconnection can a consumer apply for reconnection? | CSM 8.5 | The ten-year limit is in the chapeau of 8.5; retrieval ranked 8.5.3 sub-clauses and the answer discussed three years / seven days instead. Missing fact: "ten years". |
| q042 | What is the reconnection fee where arrears are up to Rs 5,000? | CSM 8.5.3(a) | Rs 500 is present, but 8.5.3(a), (b) and (c) all repeat the same fee table lead-in, so sub-clause focus picked the wrong letter label. |
| q044 | What charge applies if the consumer asks DISCO to remove material on temporary disconnection? | CSM 8.3.5 | Clause 8.3.5 was cited, but the sentence selection picked the custody / four-working-day sentences instead of the 10% material-cost sentence. Missing fact: "10%". |
| q070 | Within how many days must DISCO decide a change of tariff application? | CSM 7.4.5 | "30 days" also appears in 7.4.3 (apply 30 days in advance) and 10.3.1(b) (resolve within 30 days); those crowded out 7.4.5, so the fact was right but the citation was wrong. |
| q098 | Meter testing is free for consumers, isn't it? | CSM 4.3.4(a) | The fee rule (Rs 500 single-phase / Rs 1,000 three-phase) was retrieved but not cited; answer focused on check-meter procedure and omitted "1000". |
| q099 | A detection bill can cover an unlimited past period, correct? | CSM 9.1.3 | The 12-month unregistered / 6-month registered cap was retrieved but not cited; procedure clauses 9.2.5 / 9.2.3 won and the answer omitted "twelve months". |

**Pattern:** the failures are not hallucinated rules. They cluster into (1) near-duplicate numeric or sub-clause text crowding out the right sub-clause, (2) rules buried in long table chunks or clause chapeaus that sentence selection skips, and (3) table rows exploded into multiple chunks that share the same lead-in. Fixing them properly needs sub-clause-aware chunk boundaries and better sentence-level ranking, not more keyword patches.

## Corpus

Source PDFs live in `data/corpus/raw`; extracted text is in `data/corpus/text`; indexed chunks are in `data/corpus/chunks.json`.

| ID | Instrument | Chunks | Pages used | Why it is included |
| --- | --- | --- | --- | --- |
| `csm-2025` | NEPRA Consumer Service Manual (Revised 2025) | 302 | 13+ | Primary consumer-service code. Chapters 4, 6, 8, 9 and 10 cover metering, billing, disconnection and complaint handling. |
| `psdr-2005` | NEPRA Performance Standards (Distribution) Rules, 2005 | 35 | 3+ | Complaint registration and resolution timelines, including Rules 5 and 6. |
| `psdr-2026` | NEPRA Performance Standards (Distribution) Regulations, 2026 | 62 | 3+ | Newer performance standards, compensation schedule and the Schedule I GPS 2 defective-meter and reconnection provisions. |

The scanned Complaint Handling Rules 2015 PDF was dropped because it has no usable text layer. Escalation guidance comes from CSM 15.1 and PSDR 2005 Rule 6 instead. Two Schedule I, GPS 2 rows from PSDR 2026 were transcribed into dedicated chunks (`#Sch.I-GPS2-meters` and `#Sch.I-GPS2-reconnection`) because the table is visually messy in the PDF text layer; the chunk label disambiguates them.

Not in scope: tariff schedules and current rates, the live consumer ledger, draft rules, other regulators, and legal advice. Questions on these abstain with `not_covered`.

## How it works

1. **Ingest** (`scripts/ingest.ts`, `npm run ingest`): unpdf extracts text page by page, cleans PDF artifacts, splits CSM clauses and numbered PSDR rules into chunks, explodes contiguous lettered lists such as CSM 10.3.1(a)–(l) into separately citable sub-clauses, and writes `chunks.json` / `docs.json`. Long clauses are split into `#p1`, `#p2` parts with page anchors.
2. **Route** (`lib/intents.ts`): the question is matched to a complaint intent (`defective_meter`, `disconnection`, `tariff`, `detection_bill`, `performance_standard`, …) with anchor clauses and out-of-scope rules. Account-specific, tariff-rate, other-regulator, forecast and legal-advice questions are sent to abstention.
3. **Retrieve** (`lib/retrieve.ts`): local BM25 scoring (with `stemmer`) over chunks, weighted headings, query expansions, phrase bonuses, document hints and primary-clause anchor boosts. Anchor clauses whose own text best matches the question are reserved into the candidate window so lexical scoring cannot bury them.
4. **Answer** (`lib/answer.ts`): builds an extractive answer from retrieved sentences, attaches numbered citations (clause, label, page, excerpt, source PDF), extracts deadlines and actions, computes a confidence score, and writes a suggested consumer reply. No model call and no network call.
5. **Evaluate** (`lib/eval.ts`, `scripts/eval.ts`, `npm run eval`): runs `answerQuestion` over `data/eval/questions.json`, applies the strict pass rule, and writes `data/eval/results.json` and `reports/eval-report.md`.
6. **Use it** through the Next.js app: workspace desk, evals dashboard, knowledge browser, and JSON API routes.

## Quick start

Requires Node.js 20.9+ (developed on Node 24) and npm.

```bash
npm install
npm run dev
# open http://localhost:3000
```

The indexed corpus and eval results are checked into `data/`, so the app works immediately. To rebuild the corpus from the PDFs in `data/corpus/raw` (the raw PDFs are git-ignored by default; download them from the NEPRA URLs in `scripts/ingest.ts` if they are missing):

```bash
npm run ingest   # rebuild data/corpus/chunks.json and docs.json
npm run eval     # rerun the 100-question eval and rewrite results + report
```

Other commands:

```bash
npm run ask -- "How quickly must DISCO replace a defective meter?"
npm run build
npm run lint
```

## App surface

| Route | What it does |
| --- | --- |
| `/` | Complaint desk workspace: seeded ticket inbox, question box, cited answer, deadlines/actions, suggested reply, evidence rail with retrieval scores and raw trace, ticket status updates. |
| `/evals` | Published evaluation: ledger metrics, pass definition, category/type bars, all 8 failure entries with expected vs cited clauses and answer excerpts, and the full 100-question results table. |
| `/knowledge` | Corpus browser: document catalogue with stats and source PDFs, browse by document, and local search with ranked, scored clause rows. |
| `POST /api/copilot` | Body `{ question, ticket? }` → validated with zod, returns a `CopilotAnswer`. |
| `GET /api/tickets`, `PATCH /api/tickets` | Read seeded tickets or update a ticket status/history. Writes to `data/tickets.json` locally. |
| `GET /api/search?q=&doc=&limit=` | Search indexed chunks (minimum 2 characters). |
| `GET /api/eval` | Raw `data/eval/results.json`. |
| `GET /api/eval/report` | Download `reports/eval-report.md` as Markdown. |

The workspace ships with 9 seeded tickets in `data/tickets.json` across metering, billing, disconnection, connection, detection and complaint categories. Ticket status changes performed in the UI persist to that file, so restore it if you want the original seed back.

## Design notes

**Quality, in one line:** a trustworthy answer is one a support officer can send without re-opening the rulebook, so the interface is calm, fast to scan under desk pressure, and honest when it cannot answer.

The visual direction is a **public utility bench file**: cool paper, editorial serif findings, clearly ruled evidence and nothing decorative that competes with the clause. The proofreader's mark is used once per page on the key phrase, and citations appear as small superscript numbers tied to the evidence list.

### Self-hosted fonts

Both families are stored locally in `app/fonts/` (with their licences) and loaded through `next/font/local`; the app makes no Google Fonts or CDN request. `display: swap` and system fallbacks keep text readable while the files load.

| Family | Role | Why |
| --- | --- | --- |
| **Newsreader** (variable, roman + italic) | Headings, findings, lede metrics | An editorial serif with a gazette voice that makes findings feel reported and accountable, not dashboard-generated. |
| **Barlow** (400 / 500 / 600) | Body copy, controls, labels | A low-contrast grotesque with transit-signage clarity; holds up at small sizes and in dense evidence lists without looking like a generic SaaS template. |

### Colour tokens and contrast

The palette is deliberately cool — no warm paper ground, amber/terracotta accent, gradients or shadows. Key pairs were checked against WCAG 2.1 AA (4.5:1 for normal text, 3:1 for large text and UI boundaries):

| Pair | Ratio | Use |
| --- | --- | --- |
| `ink #13262c` on `bg #e8efee` | 13.43:1 | Body and headings |
| `ink-soft #475f66` on `bg #e8efee` | 5.82:1 | Secondary copy |
| `ink-soft #475f66` on `surface #f7faf9` | 6.46:1 | Sheet secondary copy |
| `surface #f7faf9` on `accent #0e5666` | 7.87:1 | Primary button text |
| `accent #0e5666` on `bg #e8efee` | 7.09:1 | Links and numerals |
| `accent #0e5666` on `accent-soft #d3e8e5` | 6.47:1 | Selected rows, inline accent |
| `good #1d6b4f` on `good-soft #d9ece2` | 5.22:1 | Pass and answered tags |
| `danger #9d2f3f` on `danger-soft #f2dfe2` | 5.64:1 | Failures and escalated tags |
| `warn #7a5a12` on `warn-soft #f3ebd3` | 5.35:1 | Needs-review warnings |
| `footer-ink #e8efee` on `footer #13262c` | 13.43:1 | Footer copy |
| `footer-muted #b7ceca` on `footer #13262c` | 9.46:1 | Footer secondary copy |

### Finish checklist

- Custom 404 (`app/not-found.tsx`, returns HTTP 404), SVG favicon (`app/icon.svg`), mobile theme colour (`#e8efee`) and generated Open Graph / Twitter share images (`/opengraph-image`, `/twitter-image`, 1200×630). Set `NEXT_PUBLIC_SITE_URL` to the deployed origin so the share image URLs resolve there rather than to `http://localhost:3000`.
- Visible labels for every field, 44 px minimum tap targets on checked pages, keyboard focus outlines, and hover / pressed / disabled states for buttons and controls.
- No horizontal document scroll at 390 px; the 100-question eval table scrolls inside its own container. Motion is limited to a short rise on answers and a skeleton shimmer, both disabled under `prefers-reduced-motion`.
- Removed the previous template signals: pill chip rows, uppercase letter-spaced eyebrow labels, thick left borders, ornamental 01/02/03 numbering, gradients, warm grounds and the unused Space Grotesk / IBM Plex Mono packages.

## Project layout

```
app/
  page.tsx                 workspace page
  evals/page.tsx           evaluation dashboard
  knowledge/page.tsx       corpus page
  components/              nav, workspace, knowledge client components
  api/                     copilot, tickets, search, eval, eval/report routes
lib/
  types.ts                 shared domain types
  intents.ts               intent patterns, anchors, out-of-scope rules
  retrieve.ts              BM25 index, query expansion, intent routing
  answer.ts                extractive answer assembly, citations, confidence
  eval.ts                  strict evaluation logic
  tickets.ts               JSON file ticket store
scripts/
  extract.ts, ingest.ts    PDF extraction and chunking
  eval.ts                  eval runner and markdown report
  ask.ts                   CLI question
data/
  corpus/                  raw PDFs, extracted text, chunks.json, docs.json
  eval/questions.json      100 questions with ground truth
  eval/results.json        per-question results and failures
  tickets.json             seeded support tickets
reports/eval-report.md     published evaluation report
```

## Limitations

- **Extractive answers.** Answers quote retrieved sentences rather than rewriting them, so some are long and retain PDF text-layer artifacts. There is no LLM polish by design; adding one would require re-running evals on the polished output.
- **Lexical retrieval only.** BM25 plus hand-written query expansions and anchors has no embeddings, so paraphrases that avoid corpus vocabulary can miss, and near-duplicate sub-clauses can be confused (see q042/q070).
- **Table and chapeau rules are brittle.** Rules inside long bill-information tables (q020), clause introductions (q041) or long clauses (q044) are not reliably selected into the final answer, even when the clause is retrieved.
- **Ground truth comes from the clause text.** Facts not asserted in the indexed corpus are not scored. The expected clauses and facts were authored against these three instruments, so the 92% is accuracy on this published set, not a guarantee on arbitrary complaints.
- **No live data.** The copilot cannot see a consumer's bill, meter readings, payment history or DISCO records, and it does not provide tariff rates or legal advice.
- **Local persistence only.** Tickets are stored in a JSON file, not a database; this is a demo workspace, not a production complaint-management system.
