import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { readFileSync } from "node:fs";
import path from "node:path";
import "./globals.css";
import { Nav } from "./components/nav";

const newsreader = localFont({
  src: [
    {
      path: "./fonts/newsreader-latin-normal.woff2",
      weight: "200 800",
      style: "normal",
    },
    {
      path: "./fonts/newsreader-latin-italic.woff2",
      weight: "200 800",
      style: "italic",
    },
  ],
  variable: "--font-newsreader",
  display: "swap",
  preload: true,
  fallback: ["Georgia", "serif"],
});

const barlow = localFont({
  src: [
    { path: "./fonts/barlow-latin-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/barlow-latin-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/barlow-latin-600.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-barlow",
  display: "swap",
  preload: true,
  fallback: ["system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: "DISCO Copilot | NEPRA complaint desk",
  description:
    "A citation-grounded support copilot for Pakistan electricity distribution billing and metering complaints, built on NEPRA rules.",
  openGraph: {
    title: "DISCO Copilot | NEPRA complaint desk",
    description:
      "Cited answers for Pakistan’s electricity complaints, with a strict open evaluation that publishes every failure.",
    type: "website",
    siteName: "DISCO Copilot",
  },
  twitter: {
    card: "summary_large_image",
    title: "DISCO Copilot | NEPRA complaint desk",
    description:
      "Cited answers for Pakistan’s electricity complaints, with a strict open evaluation that publishes every failure.",
  },
};

export const viewport: Viewport = {
  themeColor: "#e8efee",
};

type EvalMetrics = { accuracy: number; citationAccuracy: number; passed: number; total: number };

function getEvalMetrics(): EvalMetrics {
  try {
    const report = JSON.parse(
      readFileSync(path.join(process.cwd(), "data", "eval", "results.json"), "utf8"),
    ) as { metrics: EvalMetrics };
    return report.metrics;
  } catch {
    return { accuracy: 0, citationAccuracy: 0, passed: 0, total: 0 };
  }
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const metrics = getEvalMetrics();

  return (
    <html lang="en" className={`${newsreader.variable} ${barlow.variable}`}>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Nav passed={metrics.passed} total={metrics.total} />
        {children}
        <footer className="bg-footer text-footer-ink">
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 py-8 sm:flex-row sm:items-end sm:justify-between sm:px-6">
            <div>
              <p className="font-serif text-[24px] leading-none">DISCO Copilot</p>
              <p className="mt-2 max-w-[58ch] text-[14px] leading-relaxed text-footer-muted">
                Public NEPRA instruments only. No consumer ledger, tariff schedule or legal advice.
              </p>
            </div>
            <p className="max-w-[42ch] text-[13.5px] leading-relaxed text-footer-muted">
              Extractive answers from indexed clauses. No external model call.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
