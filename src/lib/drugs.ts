// DB-backed data layer for MedSaver: wide brand catalog (246k+), PMBJP generics, and curated drugs.
import { searchCuratedBrands, getCuratedBrand } from "@/lib/curated-brands";
import { and, asc, desc, eq, gt, ne, sql } from "drizzle-orm";
import { db, hasDatabase } from "@/lib/db";
import {
  drugs as drugsTable,
  brands as brandsTable,
  janAushadhiProducts,
  medicines as medicinesTable,
} from "@/db/schema";
import { resolveCids } from "@/ingest/pubchem";
import { computeUnitSavings, normalizeComposition } from "@/lib/normalizer";

export type BrandKind = "branded" | "generic" | "jan";

export type Brand = {
  name: string;
  maker: string;
  price: number;
  unit: string;
  unitCount: number;
  unitLabel: string;
  kind: BrandKind;
  reference: boolean;
};

export const perUnit = (b: { price: number; unitCount: number }) =>
  b.price / (b.unitCount > 0 ? b.unitCount : 1);

export type Drug = {
  slug: string;
  molecule: string;
  pack: string;
  cids: number[];
  brands: Brand[];
};

export type SearchHit = {
  href: string;
  slug: string;
  label: string;
  sub: string;
  tag: string;
  pricePerUnit?: number;
  unitLabel?: string;
  janPricePerUnit?: number | null;
  janProduct?: string | null;
  savingsPct?: number | null;
  isNti?: boolean;
  ntiMolecules?: string[];
  saltComposition?: string;
  packSizeLabel?: string;
  mrp?: number;
};

export type Savings = {
  reference: Brand;
  cheapest: Brand;
  amount: number;
  pct: number;
  maxPerUnit: number;
};

export type MedicineDetail = {
  id: number;
  slug: string;
  name: string;
  manufacturer: string;
  packSizeLabel: string;
  unitCount: number;
  unitLabel: string;
  mrp: number;
  pricePerUnit: number;
  saltComposition: string;
  compositionKey: string;
  dosageForm: string;
  releaseType: string;
  isNti: boolean;
  ntiMolecules: string[];
  source: string;
  updatedAt: string;
  cids: number[];
  janMatches: {
    code: string;
    product: string;
    unit: string;
    unitCount: number;
    unitLabel: string;
    mrp: number;
    pricePerUnit: number;
    savingsPerUnit: number;
    savingsPct: number;
    updatedAt: string;
  }[];
  cheaperBrands: {
    slug: string;
    name: string;
    manufacturer: string;
    packSizeLabel: string;
    unitCount: number;
    unitLabel: string;
    mrp: number;
    pricePerUnit: number;
    savingsPerUnit: number;
    savingsPct: number;
  }[];
};

// Common typo / spelling variant normalization for search queries
const QUERY_SPELLING_FIXES: [RegExp, string][] = [
  [/\bparacetmol\b/gi, "paracetamol"],
  [/\bparacetemol\b/gi, "paracetamol"],
  [/\bacetaminophen\b/gi, "paracetamol"],
  [/\bamoxycillin\b/gi, "amoxicillin"],
  [/\bamoxycilin\b/gi, "amoxicillin"],
  [/\bamoxicilin\b/gi, "amoxicillin"],
  [/\bcetrizine\b/gi, "cetirizine"],
  [/\blevocetrizine\b/gi, "levocetirizine"],
  [/\bazithromicin\b/gi, "azithromycin"],
  [/\bpantoprazol\b/gi, "pantoprazole"],
  [/\btelmisarton\b/gi, "telmisartan"],
  [/\batorvastin\b/gi, "atorvastatin"],
  [/\brosuvastin\b/gi, "rosuvastatin"],
  [/\blevothyroxine\b/gi, "thyroxine"],
  [/\bthyorox\b/gi, "thyrox"],
  [/\btiopova\b/gi, "tiova"],
  [/\bsalinose\b/gi, "saline nasal"],
];

function cleanSearchQuery(raw: string): { normalized: string; core: string } {
  let s = raw
    .trim()
    .slice(0, 80)
    .replace(/[-_]+/g, " ")
    .replace(/[^a-zA-Z0-9\s.+%]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (const [re, rep] of QUERY_SPELLING_FIXES) {
    s = s.replace(re, rep);
  }

  // Strip trailing dosage form words ("dolo 650 tablet" -> "dolo 650") for broader prefix matching
  const core = s
    .replace(/\b(tablets?|tabs?|capsules?|caps?|syrup|suspension|strip|medicine|drug)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  return { normalized: s, core: core || s };
}

export async function getDrug(slug: string): Promise<Drug | undefined> {
  if (!hasDatabase) return undefined;
  const [d] = await db.select().from(drugsTable).where(eq(drugsTable.slug, slug)).limit(1);
  if (!d) return undefined;
  const bs = await db.select().from(brandsTable).where(eq(brandsTable.drugId, d.id));
  return {
    slug: d.slug,
    molecule: d.molecule,
    pack: d.pack,
    cids: d.cids,
    brands: bs.map((b) => ({
      name: b.name,
      maker: b.maker,
      price: b.price,
      unit: b.unit,
      unitCount: b.unitCount,
      unitLabel: b.unitLabel || "tab",
      kind: b.kind as BrandKind,
      reference: b.reference,
    })),
  };
}

export async function getAllSlugs(): Promise<string[]> {
  if (!hasDatabase) return [];
  try {
    const rows = await db.select({ slug: drugsTable.slug }).from(drugsTable);
    return rows.map((r) => r.slug);
  } catch {
    return [];
  }
}

export async function getMedicine(slug: string): Promise<MedicineDetail | undefined> {
  const curated = getCuratedBrand(slug);
  if (curated) return curatedMedicine(curated);
  if (!hasDatabase) return undefined;
  const [med] = await db
    .select()
    .from(medicinesTable)
    .where(eq(medicinesTable.slug, slug))
    .limit(1);
  if (!med) return undefined;

  const [janRows, altRows] = await Promise.all([
    med.compositionKey
      ? db
          .select()
          .from(janAushadhiProducts)
          .where(
            and(
              eq(janAushadhiProducts.compositionKey, med.compositionKey),
              gt(janAushadhiProducts.mrp, 0)
            )
          )
          .orderBy(asc(janAushadhiProducts.pricePerUnit))
          .limit(6)
      : Promise.resolve([]),
    med.compositionKey
      ? db
          .select()
          .from(medicinesTable)
          .where(
            and(
              eq(medicinesTable.compositionKey, med.compositionKey),
              ne(medicinesTable.id, med.id),
              gt(medicinesTable.pricePerUnit, 0)
            )
          )
          .orderBy(asc(medicinesTable.pricePerUnit))
          .limit(8)
      : Promise.resolve([]),
  ]);

  // Resolve PubChem CIDs from matched Jan Aushadhi row or curated drugs (non-blocking best-effort)
  let cids: number[] = janRows.find((j) => j.cids.length > 0)?.cids ?? [];
  if (cids.length === 0) {
    const norm = normalizeComposition(med.saltComposition, {
      brandName: med.name,
      packLabel: med.packSizeLabel,
    });
    const names = norm.ingredients.map((i) => i.molecule).slice(0, 3);
    if (names.length > 0) {
      try {
        cids = await resolveCids(names);
        if (cids.length > 0 && janRows[0]) {
          await db
            .update(janAushadhiProducts)
            .set({ cids })
            .where(eq(janAushadhiProducts.code, janRows[0].code));
        }
      } catch {
        cids = [];
      }
    }
  }

  return {
    id: med.id,
    slug: med.slug,
    name: med.name,
    manufacturer: med.manufacturer,
    packSizeLabel: med.packSizeLabel,
    unitCount: med.unitCount,
    unitLabel: med.unitLabel,
    mrp: med.mrp,
    pricePerUnit: med.pricePerUnit,
    saltComposition: med.saltComposition,
    compositionKey: med.compositionKey,
    dosageForm: med.dosageForm,
    releaseType: med.releaseType,
    isNti: med.isNti,
    ntiMolecules: med.ntiMolecules,
    source: med.source,
    updatedAt: med.updatedAt.toISOString(),
    cids,
    janMatches: janRows.map((j) => {
      const { amount, pct } = computeUnitSavings(med.pricePerUnit, j.pricePerUnit);
      return {
        code: j.code,
        product: j.product,
        unit: j.unit,
        unitCount: j.unitCount,
        unitLabel: j.unitLabel,
        mrp: j.mrp,
        pricePerUnit: j.pricePerUnit,
        savingsPerUnit: amount,
        savingsPct: pct,
        updatedAt: j.updatedAt.toISOString(),
      };
    }),
    cheaperBrands: altRows.map((a) => {
      const { amount, pct } = computeUnitSavings(med.pricePerUnit, a.pricePerUnit);
      return {
        slug: a.slug,
        name: a.name,
        manufacturer: a.manufacturer,
        packSizeLabel: a.packSizeLabel,
        unitCount: a.unitCount,
        unitLabel: a.unitLabel,
        mrp: a.mrp,
        pricePerUnit: a.pricePerUnit,
        savingsPerUnit: amount,
        savingsPct: pct,
      };
    }),
  };
}

/**
 * Forgiving, typo-tolerant search across 246k+ Indian branded medicines and 2,439 Jan Aushadhi products.
 * Ranking: exact brand > brand prefix > salt/composition > pg_trgm fuzzy.
 */
export async function searchDrugs(query: string): Promise<SearchHit[]> {
  if (!hasDatabase) return [];
  const { normalized, core } = cleanSearchQuery(query);
  if (!normalized || normalized.length < 2) return [];

  const lowerNorm = normalized.toLowerCase();
  const lowerCore = core.toLowerCase();
  const prefixNorm = `${lowerNorm}%`;
  const prefixCore = `${lowerCore}%`;
  const containsCore = `%${lowerCore}%`;

  // 1. Fast indexed exact + prefix brand lookup (uses B-tree lower(name) text_pattern_ops)
  const OTC_ALIASES: Record<string, string> = {
    shelcal: "calcium 500mg and vitamin d3",
    limcee: "vitamin c",
    becosules: "vitamin b",
    neurobion: "methylcobalamin",
    evion: "vitamin e",
    calcirol: "cholecalciferol",
  };
  const aliasTarget = OTC_ALIASES[lowerCore.split(" ")[0]];

  const prefixRows = await db
    .select({
      slug: medicinesTable.slug,
      name: medicinesTable.name,
      manufacturer: medicinesTable.manufacturer,
      saltComposition: medicinesTable.saltComposition,
      packSizeLabel: medicinesTable.packSizeLabel,
      pricePerUnit: medicinesTable.pricePerUnit,
      unitLabel: medicinesTable.unitLabel,
      janCode: medicinesTable.janCode,
      janPricePerUnit: medicinesTable.janPricePerUnit,
      savingsPct: medicinesTable.savingsPct,
      isNti: medicinesTable.isNti,
      ntiMolecules: medicinesTable.ntiMolecules,
    })
    .from(medicinesTable)
    .where(
      sql`lower(${medicinesTable.name}) LIKE ${prefixNorm} OR lower(${medicinesTable.name}) LIKE ${prefixCore}`
    )
    .orderBy(
      sql`CASE WHEN lower(${medicinesTable.name}) = ${lowerNorm} OR lower(${medicinesTable.name}) = ${lowerCore} THEN 0 WHEN lower(${medicinesTable.name}) LIKE ${lowerCore + " %"} THEN 1 ELSE 2 END`,
      sql`CASE WHEN ${medicinesTable.janCode} IS NOT NULL THEN 0 ELSE 1 END`,
      sql`length(${medicinesTable.name})`,
      asc(medicinesTable.name)
    )
    .limit(12);

  type Candidate = SearchHit & { rank: number; score: number };
  const candidates: Candidate[] = [];
  const seen = new Set<string>();

  const pushMed = (
    r: (typeof prefixRows)[number],
    rank: number,
    score: number
  ) => {
    const href = `/medicine/${r.slug}`;
    if (seen.has(href)) return;
    seen.add(href);
    const hasJan = Boolean(r.janCode && r.janPricePerUnit != null);
    const tag =
      hasJan && (r.savingsPct ?? 0) > 0
        ? `Save ${r.savingsPct}%`
        : hasJan
          ? "Jan Aushadhi match"
          : `₹${r.pricePerUnit.toFixed(2)}/${r.unitLabel}`;
    candidates.push({
      href,
      slug: r.slug,
      label: r.name,
      sub: `${r.saltComposition} · ${r.manufacturer}`,
      tag,
      pricePerUnit: r.pricePerUnit,
      unitLabel: r.unitLabel,
      janPricePerUnit: r.janPricePerUnit,
      savingsPct: r.savingsPct,
      isNti: r.isNti,
      ntiMolecules: r.ntiMolecules,
      saltComposition: r.saltComposition,
      packSizeLabel: r.packSizeLabel,
      rank,
      score,
    });
  };

  for (const r of prefixRows) {
    const ln = r.name.toLowerCase();
    const isExact = ln === lowerNorm || ln === lowerCore || ln.startsWith(`${lowerCore} tablet`) || ln.startsWith(`${lowerCore} capsule`);
    pushMed(r, isExact ? 0 : 1, isExact ? 1.0 : 0.9);
  }

  // 2. If fewer than 8 prefix hits, also search by salt composition + pg_trgm fuzzy on brand name & salt
  if (candidates.length < 8) {
    const janQuery = aliasTarget || core;
    const janContains = `%${janQuery.toLowerCase()}%`;
    const [saltRows, fuzzyRows, janRows] = await Promise.all([
      db
        .select({
          slug: medicinesTable.slug,
          name: medicinesTable.name,
          manufacturer: medicinesTable.manufacturer,
          saltComposition: medicinesTable.saltComposition,
          packSizeLabel: medicinesTable.packSizeLabel,
          pricePerUnit: medicinesTable.pricePerUnit,
          unitLabel: medicinesTable.unitLabel,
          janCode: medicinesTable.janCode,
          janPricePerUnit: medicinesTable.janPricePerUnit,
          savingsPct: medicinesTable.savingsPct,
          isNti: medicinesTable.isNti,
          ntiMolecules: medicinesTable.ntiMolecules,
        })
        .from(medicinesTable)
        .where(sql`${medicinesTable.saltComposition} ILIKE ${containsCore}`)
        .orderBy(
          sql`CASE WHEN ${medicinesTable.janCode} IS NOT NULL THEN 0 ELSE 1 END`,
          desc(medicinesTable.savingsPct),
          sql`length(${medicinesTable.name})`
        )
        .limit(8),
      db
        .select({
          slug: medicinesTable.slug,
          name: medicinesTable.name,
          manufacturer: medicinesTable.manufacturer,
          saltComposition: medicinesTable.saltComposition,
          packSizeLabel: medicinesTable.packSizeLabel,
          pricePerUnit: medicinesTable.pricePerUnit,
          unitLabel: medicinesTable.unitLabel,
          janCode: medicinesTable.janCode,
          janPricePerUnit: medicinesTable.janPricePerUnit,
          savingsPct: medicinesTable.savingsPct,
          isNti: medicinesTable.isNti,
          ntiMolecules: medicinesTable.ntiMolecules,
          sim: sql<number>`similarity(${medicinesTable.name}, ${core})`,
        })
        .from(medicinesTable)
        .where(sql`${medicinesTable.name} % ${core}`)
        .orderBy(
          sql`similarity(${medicinesTable.name}, ${core}) DESC`,
          sql`CASE WHEN ${medicinesTable.janCode} IS NOT NULL THEN 0 ELSE 1 END`
        )
        .limit(8),
      db
        .select({
          code: janAushadhiProducts.code,
          product: janAushadhiProducts.product,
          unit: janAushadhiProducts.unit,
          unitLabel: janAushadhiProducts.unitLabel,
          mrp: janAushadhiProducts.mrp,
          pricePerUnit: janAushadhiProducts.pricePerUnit,
          isNti: janAushadhiProducts.isNti,
          sim: sql<number>`similarity(${janAushadhiProducts.product}, ${core})`,
        })
        .from(janAushadhiProducts)
        .where(
          and(
            gt(janAushadhiProducts.mrp, 0),
            sql`${janAushadhiProducts.product} ILIKE ${janContains} OR ${janAushadhiProducts.product} % ${janQuery}`
          )
        )
        .orderBy(sql`similarity(${janAushadhiProducts.product}, ${core}) DESC`)
        .limit(4),
    ]);

    for (const r of saltRows) {
      pushMed(r, 2, 0.75);
    }
    for (const r of fuzzyRows) {
      pushMed(r, 3, Number(r.sim) || 0.3);
    }
    for (const j of janRows) {
      const href = `/generic/${j.code}`;
      if (seen.has(href)) continue;
      seen.add(href);
      candidates.push({
        href,
        slug: `jan-${j.code}`,
        label: j.product,
        sub: `Jan Aushadhi · ${j.unit}`,
        tag: `₹${j.pricePerUnit.toFixed(2)}/${j.unitLabel}`,
        pricePerUnit: j.pricePerUnit,
        unitLabel: j.unitLabel,
        janPricePerUnit: j.pricePerUnit,
        savingsPct: 0,
        isNti: j.isNti,
        rank: 2.5,
        score: Number(j.sim) || 0.5,
      });
    }
  }

  for (const b of searchCuratedBrands(core)) {
    const href = "/medicine/" + b.slug;
    if (seen.has(href)) continue;
    seen.add(href);
    candidates.push({
      href,
      slug: b.slug,
      label: b.name,
      sub: b.composition + " · " + b.manufacturer,
      tag: b.mrpPerUnit == null ? "MRP not listed" : "₹" + b.mrpPerUnit.toFixed(2) + "/" + b.unitLabel,
      pricePerUnit: b.mrpPerUnit ?? undefined,
      unitLabel: b.unitLabel,
      saltComposition: b.composition,
      packSizeLabel: b.pack,
      rank: 0.5,
      score: 1,
    });
  }

  candidates.sort((a, b) => a.rank - b.rank || b.score - a.score);
  return candidates.slice(0, 12).map((c) => {
    const hit: SearchHit = {
      href: c.href,
      slug: c.slug,
      label: c.label,
      sub: c.sub,
      tag: c.tag,
      pricePerUnit: c.pricePerUnit,
      unitLabel: c.unitLabel,
      janPricePerUnit: c.janPricePerUnit,
      janProduct: c.janProduct,
      savingsPct: c.savingsPct,
      isNti: c.isNti,
      ntiMolecules: c.ntiMolecules,
      saltComposition: c.saltComposition,
      packSizeLabel: c.packSizeLabel,
    };
    return hit;
  });
}

export type GenericProduct = {
  code: string;
  product: string;
  compositionKey: string;
  dosageForm: string;
  unit: string;
  unitCount: number;
  unitLabel: string;
  mrp: number;
  cids: number[];
  isNti: boolean;
  updatedAt: string;
  siblings: {
    code: string;
    product: string;
    unit: string;
    unitCount: number;
    unitLabel: string;
    mrp: number;
  }[];
};

export async function getGeneric(code: string): Promise<GenericProduct | undefined> {
  if (!hasDatabase) return undefined;
  const [p] = await db
    .select()
    .from(janAushadhiProducts)
    .where(eq(janAushadhiProducts.code, code))
    .limit(1);
  if (!p) return undefined;

  let cids = p.cids;
  if (cids.length === 0) {
    const norm = normalizeComposition(p.product, { packLabel: p.unit });
    const names = norm.ingredients.map((i) => i.molecule).slice(0, 3);
    if (names.length > 0) {
      try {
        cids = await resolveCids(names);
        if (cids.length > 0) {
          await db
            .update(janAushadhiProducts)
            .set({ cids })
            .where(eq(janAushadhiProducts.code, code));
        }
      } catch {
        cids = [];
      }
    }
  }

  const siblingRows = p.compositionKey
    ? await db
        .select()
        .from(janAushadhiProducts)
        .where(
          and(
            eq(janAushadhiProducts.compositionKey, p.compositionKey),
            gt(janAushadhiProducts.mrp, 0)
          )
        )
        .orderBy(asc(janAushadhiProducts.pricePerUnit))
        .limit(8)
    : [];

  return {
    code: p.code,
    product: p.product,
    compositionKey: p.compositionKey,
    dosageForm: p.dosageForm,
    unit: p.unit,
    unitCount: p.unitCount,
    unitLabel: p.unitLabel || "tab",
    mrp: p.mrp,
    cids,
    isNti: p.isNti,
    updatedAt: p.updatedAt.toISOString(),
    siblings: siblingRows
      .filter((s) => s.code !== p.code)
      .map((s) => ({
        code: s.code,
        product: s.product,
        unit: s.unit,
        unitCount: s.unitCount,
        unitLabel: s.unitLabel || "tab",
        mrp: s.mrp,
      })),
  };
}

export async function getAllGenericCodes(): Promise<string[]> {
  if (!hasDatabase) return [];
  try {
    const rows = await db
      .select({ code: janAushadhiProducts.code })
      .from(janAushadhiProducts)
      .limit(50);
    return rows.map((r) => r.code);
  } catch {
    return [];
  }
}

export function computeSavings(drug: Drug): Savings {
  const reference = drug.brands.find((b) => b.reference) ?? drug.brands[0];
  const cheapest = drug.brands.reduce((a, b) => (perUnit(b) < perUnit(a) ? b : a));
  const refPu = perUnit(reference);
  const cheapPu = perUnit(cheapest);
  const { amount, pct } = computeUnitSavings(refPu, cheapPu);
  const maxPerUnit = Math.max(0.01, ...drug.brands.map(perUnit));
  return { reference, cheapest, amount, pct, maxPerUnit };
}

async function curatedMedicine(curated: NonNullable<ReturnType<typeof getCuratedBrand>>): Promise<MedicineDetail> {
  let janMatches: MedicineDetail["janMatches"] = [];
  if (curated.janCode && hasDatabase) {
    const rows = await db
      .select()
      .from(janAushadhiProducts)
      .where(eq(janAushadhiProducts.code, curated.janCode))
      .limit(1);
    janMatches = rows.map((j) => ({
      code: j.code,
      product: j.product,
      unit: j.unit,
      unitCount: j.unitCount,
      unitLabel: j.unitLabel,
      mrp: j.mrp,
      pricePerUnit: j.pricePerUnit,
      savingsPerUnit: 0,
      savingsPct: 0,
      updatedAt: j.updatedAt.toISOString(),
    }));
  }
  return {
    id: 0,
    slug: curated.slug,
    name: curated.name,
    manufacturer: curated.manufacturer,
    packSizeLabel: curated.pack,
    unitCount: 1,
    unitLabel: curated.unitLabel,
    mrp: 0,
    pricePerUnit: curated.mrpPerUnit ?? 0,
    saltComposition: curated.composition,
    compositionKey: "",
    dosageForm: "other",
    releaseType: "ir",
    isNti: false,
    ntiMolecules: [],
    source: "curated",
    updatedAt: new Date().toISOString(),
    cids: [],
    janMatches,
    cheaperBrands: [],
  };
}
