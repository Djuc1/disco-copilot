import { readFileSync } from "node:fs";
import { getDocumentProxy, extractText } from "unpdf";

const buf = readFileSync(process.argv[2]);
const pdf = await getDocumentProxy(new Uint8Array(buf));
const { totalPages, text } = await extractText(pdf, { mergePages: false });
console.log("pages:", totalPages);
console.log("page chars:", text.map((t) => t.length).slice(0, 10));
console.log("--- first page ---");
console.log(text[0].slice(0, 1500));
console.log("--- page 10 ---");
console.log(text[9]?.slice(0, 1500));
