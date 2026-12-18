import type { ReactNode } from "react";

/** A hand-drawn proofreader's mark, used once per page on the key phrase. */
export function ProofMark({ children }: { children: ReactNode }) {
  return (
    <span className="proof-mark">
      {children}
      <svg
        className="proof-mark-stroke"
        viewBox="0 0 220 14"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M4 10.2C28 6.4 50 11.2 74 8.8 102 6 124 11 151 7.8 174 5.1 198 9.8 216 6.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
