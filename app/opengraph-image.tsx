import { ImageResponse } from "next/og";

export const alt =
  "DISCO Copilot. Cited answers for Pakistan's electricity complaints. 92 of 100 answers fully correct on the strict open evaluation.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#e8efee",
          color: "#13262c",
          padding: "64px 72px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 8,
              background: "#13262c",
              color: "#e8efee",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 46,
              fontWeight: 600,
            }}
          >
            §
          </div>
          <div style={{ fontSize: 32, fontWeight: 600, letterSpacing: "-0.01em" }}>
            DISCO Copilot
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
          <div
            style={{
              fontSize: 72,
              fontWeight: 700,
              lineHeight: 1.06,
              letterSpacing: "-0.025em",
              maxWidth: 940,
            }}
          >
            Cited answers for Pakistan&rsquo;s electricity complaints.
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            <div style={{ width: 96, height: 8, background: "#0e5666", borderRadius: 4 }} />
            <div style={{ fontSize: 28, color: "#475f66", maxWidth: 820, lineHeight: 1.35 }}>
              92 of 100 answers fully correct on the strict open evaluation, with every failure
              published.
            </div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 25, color: "#475f66" }}>
          <div>NEPRA Consumer Service Manual 2025, PSDR 2005 and PSDR 2026</div>
          <div style={{ color: "#0e5666", fontWeight: 600 }}>Complaint desk</div>
        </div>
      </div>
    ),
    size,
  );
}
