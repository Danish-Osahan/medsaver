import { readFileSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import { parse } from "csv-parse/sync";
import { db } from "../lib/db";
import { drugs, brands, ingestRuns, janAushadhiProducts, medicines } from "../db/schema";
import { resolveCids } from "./pubchem";
import {
  normalizeComposition,
  parsePackSize,
  computeUnitSavings,
} from "../lib/normalizer";

// Real PMBJP (Jan Aushadhi) product list, captured from pmbi.co.in (official).
const PMBJP_PATH = path.join(process.cwd(), "data/sources/janaushadhi.json");
// Curated reference comparisons for popular medicines.
const PRICES_PATH = path.join(process.cwd(), "data/sources/prices.csv");
// Wide Indian branded medicine dataset (~246k active medicines, gzipped CSV).
const BRANDS_GZ_PATH = path.join(process.cwd(), "data/sources/indian_medicines.csv.gz");

type PmbjpProduct = { code: string; product: string; unit: string; mrp: number };

type CuratedRow = {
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

type BrandCsvRow = {
  id: string;
  name: string;
  price: string;
  manufacturer_name: string;
  type: string;
  pack_size_label: string;
  salt_composition: string;
  short_composition1: string;
  short_composition2: string;
};

function parseCuratedCsv(text: string): CuratedRow[] {
  const records = parse(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, string>[];

  return records.map((r) => ({
    slug: r.slug,
    molecule: r.molecule,
    pubchemNames: (r.pubchem_names ?? "").split(";").filter(Boolean),
    pmbjpCode: r.pmbjp_code || null,
    brand: r.brand,
    maker: r.maker,
    price: parseFloat(r.price),
    unit: r.unit,
    unitCount: Math.max(1, parseInt(r.unit_count, 10) || 1),
    kind: r.kind,
    reference: r.reference === "true",
  }));
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}


// Lite profile (SEED_PROFILE=lite): fits Neon's 100 MB unclaimed-database cap.
// Keeps every brand with a Jan Aushadhi match, plus unmatched brands from well-known
// brand families, and drops two columns the app never reads
// (source_id, molecules_key). The full profile is the default.
const LITE_COMMON_BRANDS = [
  "mucaine", "buscopan", "montair", "benadryl", "corex", "tossex", "chericof", "wikoryl",
  "budecort", "pan", "diligan", "calcimax", "calcirol", "evion", "betnovate", "soframycin",
  "quadriderm", "fourderm", "lobate", "nizral", "dermi", "hexidine", "betadine", "lulifin",
  "ciplox", "refresh", "sinus", "otrivin", "nasivion", "forglyn", "crocin", "dolo", "calpol",
  "combiflam", "pantop", "pantocid", "telma", "glycomet", "azithral", "augmentin", "ecosprin",
  "thyronorm", "shelcal", "limcee", "becosules", "zincovit", "saridon", "disprin", "digene",
  "gelusil", "voveran", "brufen", "zerodol", "allegra", "cetzine", "okacet", "ascoril",
  "sinarest", "mox", "clavam", "taxim", "zifi", "monocef", "cifran", "metrogyl", "rantac",
  "omez", "razo", "volini", "candid", "wysolone", "eltroxin", "amaryl", "janumet", "atorva",
  "rosuvas", "storvas", "clopilet", "stamlo", "neurobion", "revital", "supradyn",
];

async function applyLiteProfile(): Promise<void> {
  // Brand prefixes are plain lowercase words; guard anyway before inlining as literals.
  const literals = LITE_COMMON_BRANDS.map((b) => {
    if (!/^[a-z0-9 ]+$/.test(b)) throw new Error(`Bad lite brand prefix: ` + b);
    return `'` + b + `%'`;
  }).join(", ");
  await db.execute(
    sql.raw(
      `DELETE FROM medicines WHERE jan_code IS NULL AND NOT (lower(name) LIKE ANY (ARRAY[${literals}]::text[]))`.replace(
        "${literals}",
        literals
      )
    )
  );
  await db.execute(sql.raw("VACUUM FULL medicines"));
}

async function countMedicines(matchedOnly = false): Promise<number> {
  const rows = (await db.execute(
    matchedOnly
      ? sql.raw("SELECT count(*)::int AS n FROM medicines WHERE jan_code IS NOT NULL")
      : sql.raw("SELECT count(*)::int AS n FROM medicines")
  )) as unknown as { n: number }[];
  return Number(rows[0]?.n ?? 0);
}

export type IngestSummary = {
  runId: number;
  drugs: number;
  brands: number;
  pmbjpProducts: number;
  medicinesIngested: number;
  medicinesMatchedToJan: number;
  realJanPrices: number;
  cidsResolved: number;
  status: "success" | "error";
};

export async function runIngest(opts?: {
  includeWideCatalog?: boolean;
  skipPubchem?: boolean;
  profile?: "full" | "lite";
}): Promise<IngestSummary> {
  const includeWideCatalog = opts?.includeWideCatalog ?? true;
  const skipPubchem = opts?.skipPubchem ?? false;
  const lite =
    (opts?.profile ?? process.env.SEED_PROFILE ?? "full").toLowerCase() === "lite";
  const source = includeWideCatalog
    ? "pmbi.co.in(janaushadhi) + indian-medicine-dataset + curated + pubchem"
    : "pmbi.co.in(janaushadhi) + curated + pubchem";

  const [run] = await db
    .insert(ingestRuns)
    .values({ source, status: "running" })
    .returning({ id: ingestRuns.id });

  try {
    // 1. Upsert the real PMBJP catalog INSIDE a transaction, PRESERVING backfilled CIDs.
    const pmbjp: PmbjpProduct[] = JSON.parse(readFileSync(PMBJP_PATH, "utf8"));
    const janByCompKey = new Map<
      string,
      { code: string; pricePerUnit: number; mrp: number; unitLabel: string }
    >();

    const pmbjpValues = pmbjp.map((p) => {
      const norm = normalizeComposition(p.product, { packLabel: p.unit });
      const { unitCount, unitLabel } = parsePackSize(p.unit, norm.dosageForm);
      const mrp = Number.isFinite(p.mrp) && p.mrp > 0 ? p.mrp : 0;
      const pricePerUnit = mrp > 0 ? mrp / unitCount : 0;

      // Index cheapest valid PMBJP match per canonical compositionKey
      if (
        mrp > 0 &&
        norm.compositionKey &&
        norm.ingredients.length > 0 &&
        norm.ingredients.every((i) => Boolean(i.strength))
      ) {
        const prev = janByCompKey.get(norm.compositionKey);
        if (!prev || pricePerUnit < prev.pricePerUnit) {
          janByCompKey.set(norm.compositionKey, {
            code: p.code,
            pricePerUnit,
            mrp,
            unitLabel,
          });
        }
      }

      return {
        code: p.code,
        product: p.product,
        unit: p.unit,
        unitCount,
        unitLabel,
        mrp,
        pricePerUnit,
        compositionKey: norm.compositionKey,
        dosageForm: norm.dosageForm,
        releaseType: norm.releaseType,
        isNti: norm.isNti,
        updatedAt: new Date(),
      };
    });

    await db.transaction(async (tx) => {
      for (let i = 0; i < pmbjpValues.length; i += 500) {
        const batch = pmbjpValues.slice(i, i + 500);
        await tx
          .insert(janAushadhiProducts)
          .values(batch)
          .onConflictDoUpdate({
            target: janAushadhiProducts.code,
            set: {
              product: sql`excluded.product`,
              unit: sql`excluded.unit`,
              unitCount: sql`excluded.unit_count`,
              unitLabel: sql`excluded.unit_label`,
              mrp: sql`excluded.mrp`,
              pricePerUnit: sql`excluded.price_per_unit`,
              compositionKey: sql`excluded.composition_key`,
              dosageForm: sql`excluded.dosage_form`,
              releaseType: sql`excluded.release_type`,
              isNti: sql`excluded.is_nti`,
              updatedAt: sql`excluded.updated_at`,
              // NOTE: cids is intentionally NOT overwritten so backfilled PubChem CIDs are preserved!
            },
          });
      }
    });

    const pmbjpByCode = new Map(pmbjpValues.map((p) => [p.code, p]));

    // 2. Parse curated price rows (proper CSV parser) & upsert inside a transaction
    const rows = parseCuratedCsv(readFileSync(PRICES_PATH, "utf8"));
    const bySlug = new Map<string, CuratedRow[]>();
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
      const existing = await db.select().from(drugs).where(eq(drugs.slug, slug)).limit(1);
      let cids = existing[0]?.cids ?? [];
      if (cids.length === 0 && !skipPubchem) {
        try {
          cids = await resolveCids(head.pubchemNames);
          cidsResolved += cids.length;
        } catch {
          cids = [];
        }
      }

      const real = head.pmbjpCode ? pmbjpByCode.get(head.pmbjpCode) : undefined;

      await db.transaction(async (tx) => {
        const [drug] = await tx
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

        const values = group.map((r) => {
          if (r.kind === "jan" && real && real.mrp > 0) {
            realJanPrices++;
            return {
              drugId: drug.id,
              name: `${real.product} (Jan Aushadhi)`,
              maker: "PMBJP · official",
              price: real.mrp,
              unit: real.unit,
              unitCount: real.unitCount,
              unitLabel: real.unitLabel,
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
            unitLabel: "tab",
            kind: r.kind,
            reference: r.reference,
          };
        });

        await tx.delete(brands).where(eq(brands.drugId, drug.id));
        await tx.insert(brands).values(values);
        brandCount += values.length;
      });
    }

    // 3. Ingest wide Indian branded medicine catalog (~246k active brands) & auto-match to PMBJP
    let medicinesIngested = 0;
    let medicinesMatchedToJan = 0;

    if (includeWideCatalog && existsSync(BRANDS_GZ_PATH)) {
      const csvText = gunzipSync(readFileSync(BRANDS_GZ_PATH)).toString("utf8");
      const rawBrands = parse(csvText, {
        columns: true,
        skip_empty_lines: true,
        relax_quotes: true,
        relax_column_count: true,
      }) as BrandCsvRow[];

      const usedSlugs = new Set<string>();
      const medValues: (typeof medicines.$inferInsert)[] = [];
      const now = new Date();

      for (const r of rawBrands) {
        const mrp = parseFloat(r.price);
        if (!r.name || !Number.isFinite(mrp) || mrp <= 0) continue;

        const saltComposition =
          (r.salt_composition || "").trim() ||
          [r.short_composition1, r.short_composition2].filter(Boolean).join(" + ").trim();
        if (!saltComposition) continue;

        const norm = normalizeComposition(saltComposition, {
          brandName: r.name,
          packLabel: r.pack_size_label || "",
        });
        const { unitCount, unitLabel } = parsePackSize(
          r.pack_size_label || "",
          norm.dosageForm
        );
        const pricePerUnit = mrp / unitCount;

        // Auto-match against PMBJP by exact compositionKey (requires strengths on all ingredients)
        const hasAllStrengths =
          norm.ingredients.length > 0 && norm.ingredients.every((i) => Boolean(i.strength));
        const janMatch =
          hasAllStrengths && norm.compositionKey
            ? janByCompKey.get(norm.compositionKey)
            : undefined;

        let janCode: string | null = null;
        let janPricePerUnit: number | null = null;
        let savingsPct: number | null = null;

        if (janMatch) {
          janCode = janMatch.code;
          janPricePerUnit = janMatch.pricePerUnit;
          const { pct } = computeUnitSavings(pricePerUnit, janMatch.pricePerUnit);
          savingsPct = pct;
          medicinesMatchedToJan++;
        }

        const baseSlug = slugify(r.name) || `med-${r.id}`;
        let slug = baseSlug;
        if (usedSlugs.has(slug)) {
          slug = `${baseSlug}-${r.id}`;
        }
        usedSlugs.add(slug);

        medValues.push({
          slug,
          name: r.name.trim(),
          manufacturer: (r.manufacturer_name || "Unknown").trim(),
          packSizeLabel: (r.pack_size_label || "1 unit").trim(),
          unitCount,
          unitLabel,
          mrp,
          pricePerUnit,
          saltComposition,
          compositionKey: norm.compositionKey,
          dosageForm: norm.dosageForm,
          releaseType: norm.releaseType,
          isNti: norm.isNti,
          ntiMolecules: norm.ntiMolecules,
          janCode,
          janPricePerUnit,
          savingsPct,
          source: "indian-medicine-dataset",
          updatedAt: now,
        });
      }

      // Batch upsert in chunks of 1000
      for (let i = 0; i < medValues.length; i += 1000) {
        const batch = medValues.slice(i, i + 1000);
        await db
          .insert(medicines)
          .values(batch)
          .onConflictDoUpdate({
            target: medicines.slug,
            set: {
              name: sql`excluded.name`,
              manufacturer: sql`excluded.manufacturer`,
              packSizeLabel: sql`excluded.pack_size_label`,
              unitCount: sql`excluded.unit_count`,
              unitLabel: sql`excluded.unit_label`,
              mrp: sql`excluded.mrp`,
              pricePerUnit: sql`excluded.price_per_unit`,
              saltComposition: sql`excluded.salt_composition`,
              compositionKey: sql`excluded.composition_key`,
              dosageForm: sql`excluded.dosage_form`,
              releaseType: sql`excluded.release_type`,
              isNti: sql`excluded.is_nti`,
              ntiMolecules: sql`excluded.nti_molecules`,
              janCode: sql`excluded.jan_code`,
              janPricePerUnit: sql`excluded.jan_price_per_unit`,
              savingsPct: sql`excluded.savings_pct`,
              updatedAt: sql`excluded.updated_at`,
            },
          });
      }
      medicinesIngested = medValues.length;
    }

    if (lite && includeWideCatalog) {
      await applyLiteProfile();
      medicinesIngested = await countMedicines();
      medicinesMatchedToJan = await countMedicines(true);
    }

    const summary: IngestSummary = {
      runId: run.id,
      drugs: bySlug.size,
      brands: brandCount,
      pmbjpProducts: pmbjp.length,
      medicinesIngested,
      medicinesMatchedToJan,
      realJanPrices,
      cidsResolved,
      status: "success",
    };

    await db
      .update(ingestRuns)
      .set({
        finishedAt: new Date(),
        rows: rows.length + pmbjp.length + medicinesIngested,
        cidsResolved,
        status: "success",
        notes: `${bySlug.size} curated drugs, ${pmbjp.length} PMBJP products, ${medicinesIngested} brands (${medicinesMatchedToJan} matched to Jan Aushadhi)`,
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
