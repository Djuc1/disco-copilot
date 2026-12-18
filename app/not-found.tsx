import type { Metadata } from "next";
import Link from "next/link";
import { ProofMark } from "./components/proof-mark";

export const metadata: Metadata = {
  title: "Page not found | DISCO Copilot",
  description: "The requested page is not part of the DISCO Copilot workspace.",
};

export default function NotFound() {
  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-[1440px] items-center px-4 py-16 sm:px-6 sm:py-24"
    >
      <div className="max-w-[62ch]">
        <h1 className="text-[44px] leading-[1.04] tracking-[-0.02em] sm:text-[62px]">
          This page is <ProofMark>not in the file.</ProofMark>
        </h1>
        <p className="mt-5 max-w-[54ch] text-[17px] leading-relaxed text-ink-soft">
          The address may be mistyped or the page may have moved. The complaint desk, the published
          evaluation and the corpus browser are each one step away.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="btn-primary">
            Open the complaint desk
          </Link>
          <Link href="/knowledge" className="btn-secondary">
            Browse the corpus
          </Link>
          <Link href="/evals" className="btn-secondary">
            Read the evaluation
          </Link>
        </div>
      </div>
    </main>
  );
}
