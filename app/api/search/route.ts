import { getIndex, searchChunks } from "@/lib/retrieve";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") ?? "").trim();
  const doc = params.get("doc");
  const limit = Math.min(60, Math.max(1, Number(params.get("limit") ?? 30)));

  if (query.length < 2) {
    return Response.json({ error: "Provide at least two characters to search." }, { status: 400 });
  }

  const index = getIndex();
  const results = searchChunks(query, 60)
    .filter((hit) => !doc || hit.chunk.docId === doc)
    .slice(0, limit)
    .map((hit) => ({
      chunkId: hit.chunk.id,
      docId: hit.chunk.docId,
      docShort: hit.chunk.docShort,
      docTitle: hit.chunk.docTitle,
      clause: hit.chunk.clause,
      label: hit.chunk.label,
      page: hit.chunk.page,
      text: hit.chunk.text,
      score: Math.round(hit.score * 10) / 10,
      url: index.docs.get(hit.chunk.docId)?.url ?? "",
    }));

  return Response.json(
    { query, count: results.length, results },
    { headers: { "Cache-Control": "no-store" } },
  );
}
