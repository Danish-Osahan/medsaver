import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { formatInrWhole, parseShareCardParams } from "@/lib/savings";

export async function GET(request: NextRequest) {
  const { saved, pct, count, brandYearly, genericYearly } = parseShareCardParams(
    request.nextUrl.searchParams
  );

  const genericBarPct =
    brandYearly > 0 ? Math.max(8, Math.min(100, Math.round((genericYearly / brandYearly) * 100))) : 41;

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#070b09",
          color: "#edf5ef",
          padding: "56px 64px",
          fontFamily: "system-ui, -apple-system, sans-serif",
          backgroundImage:
            "radial-gradient(circle at 82% 20%, rgba(107, 255, 142, 0.16), transparent 46%), radial-gradient(circle at 14% 85%, rgba(255, 181, 71, 0.12), transparent 42%)",
          border: "2px solid rgba(107, 255, 142, 0.25)",
        }}
      >
        {/* Top instrument strip */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "1px solid rgba(107, 255, 142, 0.22)",
            paddingBottom: "20px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "18px",
                height: "18px",
                backgroundColor: "#6bff8e",
                borderRadius: "2px",
              }}
            />
            <span
              style={{
                fontSize: "26px",
                fontWeight: 800,
                letterSpacing: "0.04em",
                textTransform: "uppercase",
              }}
            >
              MEDSAVER
            </span>
            <span
              style={{
                fontSize: "16px",
                color: "#769282",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                marginLeft: "8px",
              }}
            >
              IN-PHARMA · PMBJP INDEX
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              border: "1px solid rgba(107, 255, 142, 0.45)",
              backgroundColor: "rgba(107, 255, 142, 0.1)",
              padding: "8px 16px",
              fontSize: "16px",
              fontWeight: 700,
              color: "#6bff8e",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
            }}
          >
            {count === 1 ? "1 MEDICINE ESTIMATE" : `${count} MEDICINES ESTIMATE`}
          </div>
        </div>

        {/* Main headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "20px",
              fontWeight: 700,
              color: "#6bff8e",
              letterSpacing: "0.16em",
              textTransform: "uppercase",
            }}
          >
            SAME ACTIVE SALT · SAME STRENGTH · SAME RELEASE TYPE
          </div>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: "-0.02em",
              display: "flex",
              flexWrap: "wrap",
            }}
          >
            <span>I&apos;d save </span>
            <span style={{ color: "#6bff8e", marginLeft: "18px", marginRight: "18px" }}>
              {formatInrWhole(saved)}
            </span>
            <span>a year with Jan Aushadhi</span>
          </div>
        </div>

        {/* Cost comparison visual bars */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "14px",
            backgroundColor: "#0d1511",
            border: "1px solid rgba(107, 255, 142, 0.22)",
            padding: "24px 28px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "18px", color: "#ffb547", fontWeight: 700 }}>
              BRANDED MRP / YEAR: {formatInrWhole(brandYearly)}
            </span>
            <span style={{ fontSize: "22px", color: "#6bff8e", fontWeight: 800 }}>
              {pct}% LOWER
            </span>
          </div>
          <div
            style={{
              width: "100%",
              height: "18px",
              backgroundColor: "rgba(255, 181, 71, 0.28)",
              display: "flex",
            }}
          >
            <div
              style={{
                width: "100%",
                height: "100%",
                backgroundColor: "#ffb547",
              }}
            />
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "6px" }}>
            <span style={{ fontSize: "18px", color: "#6bff8e", fontWeight: 700 }}>
              JAN AUSHADHI (PMBJP) / YEAR: {formatInrWhole(genericYearly)}
            </span>
            <span style={{ fontSize: "16px", color: "#9bb5a5" }}>
              est. {formatInrWhole(saved / 12)}/month saved
            </span>
          </div>
          <div
            style={{
              width: "100%",
              height: "18px",
              backgroundColor: "rgba(107, 255, 142, 0.14)",
              display: "flex",
            }}
          >
            <div
              style={{
                width: `${genericBarPct}%`,
                height: "100%",
                backgroundColor: "#6bff8e",
              }}
            />
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "16px",
            color: "#769282",
          }}
        >
          <span>Informational estimate from PMBJP reference MRPs · Consult your doctor before switching</span>
          <span style={{ color: "#edf5ef", fontWeight: 700 }}>medsaver.netlify.app</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
      },
    }
  );
}
