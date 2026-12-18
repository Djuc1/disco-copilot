"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Workspace" },
  { href: "/evals", label: "Evaluations" },
  { href: "/knowledge", label: "Knowledge" },
];

export function Nav({ passed, total }: { passed: number; total: number }) {
  const pathname = usePathname();

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 sm:flex-nowrap sm:px-6">
        <Link
          href="/"
          className="flex min-h-11 shrink-0 items-center gap-3"
          aria-label="DISCO Copilot home"
        >
          <span
            aria-hidden="true"
            className="grid h-9 w-9 place-items-center rounded-sm bg-ink font-serif text-[22px] leading-none text-surface"
          >
            §
          </span>
          <span className="leading-none">
            <span className="block font-serif text-[23px] font-medium tracking-[-0.015em] text-ink">
              DISCO Copilot
            </span>
            <span className="mt-1 block text-[12.5px] text-ink-soft">NEPRA complaint desk</span>
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="flex w-full items-center gap-1 sm:ml-auto sm:w-auto sm:gap-2"
        >
          {LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center px-2.5 text-[15px] transition-colors duration-150 ${
                  active
                    ? "font-semibold text-ink underline decoration-accent decoration-2 underline-offset-[10px]"
                    : "text-ink-soft hover:text-ink"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-5 text-[13px] text-ink-soft lg:flex">
          <Link href="/knowledge" className="inline-flex min-h-11 items-center hover:text-ink">
            Public NEPRA corpus
          </Link>
          <Link href="/evals" className="inline-flex min-h-11 items-center hover:text-ink">
            <span className="font-medium text-ink">
              {passed} of {total} pass
            </span>
            <span className="ml-1.5 text-ink-soft">strict eval</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
