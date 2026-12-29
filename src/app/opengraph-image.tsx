import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const alt = "MedSaver — Same salt. Different price. Dolo 650 ₹2.28 vs Jan Aushadhi ₹0.94";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const poster = await readFile(path.join(process.cwd(), "public/media/og-capsule.png"));
  const src = "data:image/png;base64," + poster.toString("base64");

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          position: "relative",
          backgroundColor: "#070B09",
          color: "#EDF5EF",
          fontFamily: "sans-serif",
        }}
      >
        <img alt=""
          src={src}
          width={630}
          height={630}
          style={{ position: "absolute", right: 0, top: 0, width: 630, height: 630, objectFit: "cover" }}
        />
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 760,
            height: 630,
            backgroundImage: "linear-gradient(90deg, #070B09 62%, rgba(7,11,9,0) 100%)",
          }}
        />
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "52px 64px",
            width: 760,
            height: 630,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 22, height: 22, backgroundColor: "#6BFF8E", borderRadius: 3 }} />
            <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: "0.04em" }}>MEDSAVER</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 78, fontWeight: 800, lineHeight: 0.95, letterSpacing: "-0.03em" }}>Same salt.</div>
            <div style={{ fontSize: 78, fontWeight: 800, lineHeight: 0.95, letterSpacing: "-0.03em", color: "#6BFF8E" }}>
              Different price.
            </div>
            <div style={{ marginTop: 28, display: "flex", alignItems: "baseline", gap: 16, fontSize: 30 }}>
              <span style={{ color: "#FFB547", fontWeight: 700 }}>Dolo 650 ₹2.28</span>
              <span style={{ color: "#9BB5A5" }}>vs</span>
              <span style={{ color: "#6BFF8E", fontWeight: 700 }}>Jan Aushadhi ₹0.94</span>
            </div>
            <div style={{ marginTop: 8, fontSize: 22, color: "#9BB5A5" }}>per tablet · 59% lower</div>
          </div>

          <div style={{ fontSize: 20, color: "#769282", letterSpacing: "0.08em" }}>medsaver.netlify.app</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
