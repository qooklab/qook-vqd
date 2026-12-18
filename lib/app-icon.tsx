import { ImageResponse } from "next/og";

/** The "q." mark on the site's dark ink. `padded` keeps the mark inside the safe zone of maskable icons. */
export function appIcon(size: number, padded = false) {
  const mark = size * (padded ? 0.46 : 0.62);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#191919", color: "#f4f3ef", fontSize: mark, fontWeight: 700, letterSpacing: -mark * 0.06, lineHeight: 1 }}>
        <span style={{ marginTop: -mark * 0.16 }}>q</span>
        <span style={{ marginTop: -mark * 0.16, color: "#c82e25" }}>.</span>
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
