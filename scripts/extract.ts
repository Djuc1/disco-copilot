import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { basename, join } from "node:path";
import { getDocumentProxy, extractText } from "unpdf";

const rawDir = "data/corpus/raw";
mkdirSync("data/corpus/text", { recursive: true });

for (const file of readdirSync(rawDir).filter((f) => f.endsWith(".pdf"))) {
  const buf = readFileSync(join(rawDir, file));
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  const out = text
    .map((page, i) => `\n\n===== PAGE ${i + 1} / ${totalPages} =====\n\n${page}`)
    .join("");
  const dest = join("data/corpus/text", basename(file, ".pdf") + ".txt");
  writeFileSync(dest, out);
  console.log(file, totalPages, "pages ->", dest);
}
