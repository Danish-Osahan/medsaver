import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { formatInrWhole, parseShareCardParams } from "@/lib/savings";
import { getMedicine } from "@/lib/drugs";
import { getCuratedBrand } from "@/lib/curated-brands";

const inr = (n: number) => "₹" + n.toFixed(2);

function medicineCard(opts: {
  name: string;
  salt: string;
  brandPrice: number | null;
  unitLabel: string;
  janPrice: number | null;
  janName: string | null;
  pct: number | null;
}) {
  const hasBrand = opts.brandPrice != null && opts.brandPrice > 0;
  const hasJan = opts.janPrice != null && opts.janPrice > 0;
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
          padding: "52px 64px",
          fontFamily: "sans-serif",
          backgroundImage:
            "radial-gradient(circle at 85% 18%, rgba(107, 255, 142, 0.16), transparent 46%), radial-gradient(circle at 10% 90%, rgba(255, 181, 71, 0.12), transparent 42%)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 20, height: 20, backgroundColor: "#6bff8e", borderRadius: 3 }} />
            <span style={{ fontSize: 28, fontWeight: 800, letterSpacing: "0.04em" }}>MEDSAVER</span>
          </div>
          <span style={{ fontSize: 18, color: "#769282", letterSpacing: "0.12em" }}>SAME SALT · JAN AUSHADHI PRICE</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: opts.name.length > 28 ? 54 : 68, fontWeight: 800, lineHeight: 1.02, letterSpacing: "-0.02em" }}>
            {opts.name}
          </div>
          <div style={{ marginTop: 12, fontSize: 24, color: "#9bb5a5" }}>{opts.salt}</div>
        </div>

        <div style={{ display: "flex", gap: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, border: "1px solid rgba(255,181,71,0.45)", padding: "22px 26px", backgroundColor: "#0d1511" }}>
            <span style={{ fontSize: 18, color: "#ffb547", fontWeight: 700, letterSpacing: "0.1em" }}>BRANDED PRICE</span>
            <span style={{ marginTop: 8, fontSize: 52, fontWeight: 800, color: "#ffb547" }}>
              {hasBrand ? inr(opts.brandPrice as number) : "Not listed"}
              {hasBrand ? <span style={{ fontSize: 22, color: "#9bb5a5", marginLeft: 8 }}>{" /" + opts.unitLabel}</span> : null}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, border: "1px solid rgba(107,255,142,0.5)", padding: "22px 26px", backgroundColor: "#0d1511" }}>
            <span style={{ fontSize: 18, color: "#6bff8e", fontWeight: 700, letterSpacing: "0.1em" }}>JAN AUSHADHI</span>
            <span style={{ marginTop: 8, fontSize: 52, fontWeight: 800, color: "#6bff8e" }}>
              {hasJan ? inr(opts.janPrice as number) : "No match"}
              {hasJan ? <span style={{ fontSize: 22, color: "#9bb5a5", marginLeft: 8 }}>{" /" + opts.unitLabel}</span> : null}
            </span>
          </div>
          {opts.pct != null && opts.pct > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", border: "1px solid rgba(107,255,142,0.5)", padding: "22px 26px", backgroundColor: "rgba(107,255,142,0.1)" }}>
              <span style={{ fontSize: 56, fontWeight: 800, color: "#6bff8e" }}>{opts.pct + "%"}</span>
              <span style={{ fontSize: 18, color: "#6bff8e", letterSpacing: "0.1em" }}>LOWER</span>
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 18, color: "#769282" }}>
          <span>Reference MRPs · Informational only, not medical advice</span>
          <span style={{ color: "#edf5ef", fontWeight: 700 }}>medsaver.netlify.app</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } }
  );
}

export async function GET(request: NextRequest) {
  const medicineSlug = request.nextUrl.searchParams.get("medicine");
  if (medicineSlug) {
    const curated = getCuratedBrand(medicineSlug);
    if (curated) {
      return medicineCard({
        name: curated.name,
        salt: curated.composition,
        brandPrice: curated.mrpPerUnit,
        unitLabel: curated.unitLabel,
        janPrice: null,
        janName: null,
        pct: null,
      });
    }
    const med = await getMedicine(medicineSlug);
    if (!med) {
      return medicineCard({
        name: "MedSaver",
        salt: "Same salt. Different price.",
        brandPrice: null,
        unitLabel: "unit",
        janPrice: null,
        janName: null,
        pct: null,
      });
    }
    const jan = med.janMatches[0];
    const pct =
      jan && med.pricePerUnit > 0 && jan.pricePerUnit < med.pricePerUnit
        ? Math.round(((med.pricePerUnit - jan.pricePerUnit) / med.pricePerUnit) * 100)
        : null;
    return medicineCard({
      name: med.name,
      salt: med.saltComposition,
      brandPrice: med.pricePerUnit,
      unitLabel: med.unitLabel,
      janPrice: jan ? jan.pricePerUnit : null,
      janName: jan ? jan.product : null,
      pct,
    });
  }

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
