import { ImageResponse } from "next/og";

export const alt = "DataSentinel: data and ML monitoring";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#f5f7fa", color: "#0f1b2d" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40, fontWeight: 700 }}>
          <div style={{ width: 56, height: 56, borderRadius: 12, background: "#2457d6", color: "white", display: "flex", alignItems: "center", justifyContent: "center" }}>D</div>
          DataSentinel
        </div>
        <div style={{ fontSize: 68, fontWeight: 700, marginTop: 36, lineHeight: 1.1, maxWidth: 980 }}>Know when your data breaks before anyone else does.</div>
        <div style={{ display: "flex", gap: 10, marginTop: 44 }}>
          {[0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0].map((c, i) => (
            <div key={i} style={{ width: 34, height: 54, borderRadius: 6, background: c === 2 ? "#c62f2f" : c === 1 ? "#b7791f" : "#1b8a6b" }} />
          ))}
        </div>
      </div>
    ),
    size,
  );
}
