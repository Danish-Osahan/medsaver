import { readFileSync } from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db } from "../lib/db";
import { drugs, brands, ingestRuns, janAushadhiProducts } from "../db/schema";
import { resolveCids } from "./pubchem";

// Real PMBJP (Jan Aushadhi) product list, captured from pmbi.co.in (official).
const PMBJP_PATH = path.join(process.cwd(), "data/sources/janaushadhi.json");
// ponytail: branded/generic MRPs are curated (no free per-brand feed exists in India);
// the Jan Aushadhi price below is overridden with the REAL PMBJP MRP when a code matches.
const PRICES_PATH = path.join(process.cwd(), "data/sources/prices.csv");

type PmbjpProduct = { code: string; product: string; unit: string; mrp: number };
type Row = {
  slug: string;
  molecule: string;
  pubchemNames: string[];
  pmbjpCode: string | null;
  brand: string;
  maker: string;
  price: number;
  unit: string;
  unitCount: number;
  kind: string;
  reference: boolean;
};

/** "10's" -> 10, "15's" -> 15, else 1. */
function unitCountOf(unit: string): number {
  const m = unit.match(/^(\d+)\s*'?s/i);
  return m ? parseInt(m[1], 10) : 1;
}

function parseCsv(text: string): Row[] {
  const lines = text.trim().split(/\r?\n/);
  const header = lines[0].split(",");
  const at = (c: string[], k: string) => c[header.indexOf(k)];
  return lines.slice(1).map((line) => {
    const c = line.split(",");
    return {
      slug: at(c, "slug"),
      molecule: at(c, "molecule"),
      pubchemNames: at(c, "pubchem_names").split(";").filter(Boolean),
      pmbjpCode: at(c, "pmbjp_code") || null,
      brand: at(c, "brand"),
      maker: at(c, "maker"),
      price: parseFloat(at(c, "price")),
      unit: at(c, "unit"),
      unitCount: parseInt(at(c, "unit_count"), 10),
      kind: at(c, "kind"),
      reference: at(c, "reference") === "true",
    };
  });
}

export type IngestSummary = {
  runId: number;
  drugs: number;
  brands: number;
  pmbjpProducts: number;
  realJanPrices: number;
  cidsResolved: number;
  status: "success" | "error";
};

export async function runIngest(): Promise<IngestSummary> {
  const source = "pmbi.co.in(janaushadhi) + curated(nppa-shape) + pubchem";
  const [run] = await db
    .insert(ingestRuns)
    .values({ source, status: "running" })
    .returning({ id: ingestRuns.id });

  try {
    // 1. bulk-ingest the real PMBJP catalog
    const pmbjp: PmbjpProduct[] = JSON.parse(readFileSync(PMBJP_PATH, "utf8"));
    await db.delete(janAushadhiProducts);
    for (let i = 0; i < pmbjp.length; i += 500) {
      await db.insert(janAushadhiProducts).values(
        pmbjp.slice(i, i + 500).map((p) => ({
          code: p.code,
          product: p.product,
          unit: p.unit,
          unitCount: unitCountOf(p.unit),
          mrp: p.mrp,
        }))
      );
    }
    const pmbjpByCode = new Map(pmbjp.map((p) => [p.code, p]));

    // 2. parse curated price rows, group by drug
    const rows = parseCsv(readFileSync(PRICES_PATH, "utf8"));
    const bySlug = new Map<string, Row[]>();
    for (const r of rows) {
      const g = bySlug.get(r.slug) ?? [];
      g.push(r);
      bySlug.set(r.slug, g);
    }

    let brandCount = 0;
    let cidsResolved = 0;
    let realJanPrices = 0;

    for (const [slug, group] of bySlug) {
      const head = group[0];

      // reuse cached CIDs; else resolve live from PubChem
      const existing = await db.select().from(drugs).where(eq(drugs.slug, slug)).limit(1);
      let cids = existing[0]?.cids ?? [];
      if (cids.length === 0) {
        cids = await resolveCids(head.pubchemNames);
        cidsResolved += cids.length;
      }

      const [drug] = await db
        .insert(drugs)
        .values({
          slug,
          molecule: head.molecule,
          pack: head.unit,
          cids,
          pmbjpCode: head.pmbjpCode,
        })
        .onConflictDoUpdate({
          target: drugs.slug,
          set: { molecule: head.molecule, pack: head.unit, cids, pmbjpCode: head.pmbjpCode },
        })
        .returning({ id: drugs.id });

      // override the Jan Aushadhi row with the REAL PMBJP price when matched
      const real = head.pmbjpCode ? pmbjpByCode.get(head.pmbjpCode) : undefined;
      const values = group.map((r) => {
        if (r.kind === "jan" && real && real.mrp > 0) {
          realJanPrices++;
          return {
            drugId: drug.id,
            name: `${real.product} (Jan Aushadhi)`,
            maker: "PMBJP · official",
            price: real.mrp,
            unit: real.unit,
            unitCount: unitCountOf(real.unit),
            kind: r.kind,
            reference: r.reference,
          };
        }
        return {
          drugId: drug.id,
          name: r.brand,
          maker: r.maker,
          price: r.price,
          unit: r.unit,
          unitCount: r.unitCount,
          kind: r.kind,
          reference: r.reference,
        };
      });

      await db.delete(brands).where(eq(brands.drugId, drug.id));
      await db.insert(brands).values(values);
      brandCount += values.length;
    }

    const summary = {
      runId: run.id,
      drugs: bySlug.size,
      brands: brandCount,
      pmbjpProducts: pmbjp.length,
      realJanPrices,
      cidsResolved,
      status: "success" as const,
    };

    await db
      .update(ingestRuns)
      .set({
        finishedAt: new Date(),
        rows: rows.length + pmbjp.length,
        cidsResolved,
        status: "success",
        notes: `${bySlug.size} drugs, ${brandCount} brands, ${pmbjp.length} PMBJP products, ${realJanPrices} real Jan Aushadhi prices`,
      })
      .where(eq(ingestRuns.id, run.id));

    return summary;
  } catch (e) {
    await db
      .update(ingestRuns)
      .set({ finishedAt: new Date(), status: "error", notes: String(e) })
      .where(eq(ingestRuns.id, run.id));
    throw e;
  }
}
