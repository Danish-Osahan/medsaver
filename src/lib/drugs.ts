// DB-backed data layer for MedSaver. UI calls getDrug / searchDrugs; these hit Postgres.
import { and, eq, gt, ilike, inArray, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { drugs as drugsTable, brands as brandsTable, janAushadhiProducts } from "@/db/schema";
import { resolveCids } from "@/ingest/pubchem";
import { compositionKey, firstMolecule, moleculeNames, strengthKey } from "@/lib/composition";

export type BrandKind = "branded" | "generic" | "jan";

export type Brand = {
  name: string;
  maker: string;
  price: number; // pack MRP
  unit: string; // pack label, e.g. "15's"
  unitCount: number; // tablets/units per pack
  kind: BrandKind;
  reference: boolean;
};

export const perUnit = (b: Brand) => b.price / (b.unitCount || 1);

export type Drug = {
  slug: string;
  molecule: string;
  pack: string;
  cids: number[];
  brands: Brand[];
};

export type SearchHit = { href: string; label: string; sub: string; tag: string };

export type Savings = {
  reference: Brand;
  cheapest: Brand;
  amount: number; // savings per tablet/unit
  pct: number;
  maxPerUnit: number; // for bar scaling
};

export async function getDrug(slug: string): Promise<Drug | undefined> {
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
      kind: b.kind as BrandKind,
      reference: b.reference,
    })),
  };
}

// Popular Indian brand → generic molecule, so brand searches hit the PMBJP catalog
// (which is named by generic only). ponytail: hand-curated; extend as needed.
const BRAND_ALIASES: Record<string, string> = {
  nicip: "nimesulide", nise: "nimesulide", crocin: "paracetamol", dolo: "paracetamol",
  sinarest: "paracetamol", combiflam: "ibuprofen", brufen: "ibuprofen", zerodol: "aceclofenac",
  hifenac: "aceclofenac", meftal: "mefenamic", volini: "diclofenac", moov: "diclofenac",
  pan: "pantoprazole", pantop: "pantoprazole", pantocid: "pantoprazole", pantosec: "pantoprazole",
  omez: "omeprazole", razo: "rabeprazole", nexpro: "esomeprazole", rantac: "ranitidine",
  cetzine: "cetirizine", alerid: "cetirizine", okacet: "cetirizine", allegra: "fexofenadine",
  montek: "montelukast", azithral: "azithromycin", azee: "azithromycin", augmentin: "amoxicillin",
  clavam: "amoxicillin", zifi: "cefixime", taxim: "cefixime", monocef: "ceftriaxone",
  glycomet: "metformin", amlopres: "amlodipine", amlodac: "amlodipine", telma: "telmisartan",
  losar: "losartan", ecosprin: "aspirin", disprin: "aspirin", storvas: "atorvastatin",
  atorva: "atorvastatin", rosuvas: "rosuvastatin", amaryl: "glimepiride", cyclopam: "dicyclomine",
  shelcal: "calcium", thyronorm: "levothyroxine", januvia: "sitagliptin",
};

/** Search curated drugs (full comparison) AND the real PMBJP catalog, via SQL ILIKE. */
export async function searchDrugs(query: string): Promise<SearchHit[]> {
  const q = query.trim();
  if (!q) return [];
  const like = `%${q}%`;

  // 1. curated drugs — carry a full branded-vs-generic comparison
  const matched = await db
    .selectDistinct({ id: drugsTable.id, slug: drugsTable.slug, molecule: drugsTable.molecule })
    .from(drugsTable)
    .leftJoin(brandsTable, eq(brandsTable.drugId, drugsTable.id))
    .where(or(ilike(drugsTable.molecule, like), ilike(brandsTable.name, like)))
    .limit(6);

  let curated: SearchHit[] = [];
  if (matched.length) {
    const refs = await db
      .select({ drugId: brandsTable.drugId, name: brandsTable.name })
      .from(brandsTable)
      .where(and(inArray(brandsTable.drugId, matched.map((m) => m.id)), eq(brandsTable.reference, true)));
    const refByDrug = new Map(refs.map((r) => [r.drugId, r.name]));
    curated = matched.map((m) => ({
      href: `/drug/${m.slug}`,
      label: refByDrug.get(m.id) ?? m.molecule,
      sub: m.molecule,
      tag: "Compare brands",
    }));
  }

  // 2. real PMBJP generics — search the query plus any brand→generic aliases
  const ql = q.toLowerCase();
  const terms = new Set([ql]);
  for (const [brand, generic] of Object.entries(BRAND_ALIASES)) {
    if (ql.includes(brand) || brand.startsWith(ql)) terms.add(generic);
  }
  const likeClauses = [...terms].map((t) => ilike(janAushadhiProducts.product, `%${t}%`));
  const gens = await db
    .select({ code: janAushadhiProducts.code, product: janAushadhiProducts.product, unit: janAushadhiProducts.unit, mrp: janAushadhiProducts.mrp })
    .from(janAushadhiProducts)
    .where(and(or(...likeClauses), gt(janAushadhiProducts.mrp, 0)))
    .limit(8);
  const generics: SearchHit[] = gens.map((g) => ({
    href: `/generic/${g.code}`,
    label: g.product,
    sub: `Jan Aushadhi · ₹${g.mrp} / ${g.unit}`,
    tag: "Jan Aushadhi",
  }));

  return [...curated, ...generics].slice(0, 12);
}

/** Molecule name from a PMBJP product string, for structure lookup. */
export function extractMolecule(product: string): string {
  const cut = product.split(
    /\s+(?:Tablets?|Capsules?|Injection|Syrup|Gel|Cream|Ointment|Oral|Suspension|Drops?|Solution|Powder|IP|BP|USP|Prolonged|Gastro|Dispersible|Sustained|and|\d)/i
  )[0];
  return (cut || product).trim();
}

export type Alt = {
  label: string;
  sub: string;
  perUnit: number;
  href: string;
  tag: "Jan Aushadhi" | "Branded";
  self: boolean;
};

export type Generic = {
  code: string;
  product: string;
  molecule: string;
  unit: string;
  unitCount: number;
  mrp: number;
  cids: number[];
  alternatives: Alt[];
};

const sortNums = (a: number[]) => [...a].sort((x, y) => x - y);
const cidKey = (a: number[]) => sortNums(a).join(",");

async function curatedAlt(id: number, slug: string): Promise<Alt | null> {
  const bs = await db.select().from(brandsTable).where(eq(brandsTable.drugId, id));
  if (!bs.length) return null;
  const perUnit = (b: (typeof bs)[number]) => b.price / (b.unitCount || 1);
  const cheapest = bs.reduce((a, b) => (perUnit(b) < perUnit(a) ? b : a));
  const ref = bs.find((b) => b.reference) ?? bs[0];
  return {
    label: `${ref.name} + ${bs.length - 1} more brands`,
    sub: "tap for full branded comparison",
    perUnit: perUnit(cheapest),
    href: `/drug/${slug}`,
    tag: "Branded",
    self: false,
  };
}

/** CID-set + strength grouping — PubChem compound identity (spelling-independent) at the same dose. */
async function cidComposition(self: { code: string; product: string; cids: number[] }): Promise<Alt[]> {
  const key = cidKey(self.cids);
  if (!key) return [];
  const sk = strengthKey(self.product);
  const arr = sql.raw(`ARRAY[${sortNums(self.cids).join(",")}]::int[]`); // ints only — safe

  const cands = await db
    .select({ code: janAushadhiProducts.code, product: janAushadhiProducts.product, unit: janAushadhiProducts.unit, unitCount: janAushadhiProducts.unitCount, mrp: janAushadhiProducts.mrp, cids: janAushadhiProducts.cids })
    .from(janAushadhiProducts)
    .where(and(sql`${janAushadhiProducts.cids} && ${arr}`, gt(janAushadhiProducts.mrp, 0)))
    .limit(200);
  const janAlts: Alt[] = cands
    .filter((c) => cidKey(c.cids) === key && strengthKey(c.product) === sk)
    .map((c) => ({ label: c.product, sub: c.unit, perUnit: c.mrp / (c.unitCount || 1), href: `/generic/${c.code}`, tag: "Jan Aushadhi" as const, self: c.code === self.code }));

  const curCands = await db
    .select({ id: drugsTable.id, slug: drugsTable.slug, molecule: drugsTable.molecule, cids: drugsTable.cids })
    .from(drugsTable)
    .where(sql`${drugsTable.cids} && ${arr}`);
  const curAlts: Alt[] = [];
  for (const d of curCands) {
    if (cidKey(d.cids) !== key || strengthKey(d.molecule) !== sk) continue;
    const alt = await curatedAlt(d.id, d.slug);
    if (alt) curAlts.push(alt);
  }
  return [...janAlts, ...curAlts].sort((a, b) => a.perUnit - b.perUnit);
}

/** Name/strength grouping — fallback when CIDs aren't resolved. */
async function nameComposition(self: { code: string; product: string }): Promise<Alt[]> {
  const key = compositionKey(self.product);
  const token = firstMolecule(key);
  if (!key || !token) return [];
  const like = `%${token}%`;
  const cands = await db
    .select({ code: janAushadhiProducts.code, product: janAushadhiProducts.product, unit: janAushadhiProducts.unit, unitCount: janAushadhiProducts.unitCount, mrp: janAushadhiProducts.mrp })
    .from(janAushadhiProducts)
    .where(and(ilike(janAushadhiProducts.product, like), gt(janAushadhiProducts.mrp, 0)))
    .limit(80);
  const janAlts: Alt[] = cands
    .filter((c) => compositionKey(c.product) === key)
    .map((c) => ({ label: c.product, sub: c.unit, perUnit: c.mrp / (c.unitCount || 1), href: `/generic/${c.code}`, tag: "Jan Aushadhi" as const, self: c.code === self.code }));
  const curCands = await db.select({ id: drugsTable.id, slug: drugsTable.slug, molecule: drugsTable.molecule }).from(drugsTable).where(ilike(drugsTable.molecule, like));
  const curAlts: Alt[] = [];
  for (const d of curCands) {
    if (compositionKey(d.molecule) !== key) continue;
    const alt = await curatedAlt(d.id, d.slug);
    if (alt) curAlts.push(alt);
  }
  return [...janAlts, ...curAlts].sort((a, b) => a.perUnit - b.perUnit);
}

/** Prefer CID identity; fall back to name/strength when CIDs are missing. */
async function sameComposition(self: { code: string; product: string; cids: number[] }): Promise<Alt[]> {
  if (self.cids.length) {
    const byCid = await cidComposition(self);
    if (byCid.some((a) => !a.self)) return byCid;
  }
  return nameComposition(self);
}

/** Fetch a PMBJP product; resolve + cache its PubChem CIDs on first view. */
export async function getGeneric(code: string): Promise<Generic | undefined> {
  const [p] = await db.select().from(janAushadhiProducts).where(eq(janAushadhiProducts.code, code)).limit(1);
  if (!p) return undefined;
  const molecule = extractMolecule(p.product);
  let cids = p.cids ?? [];
  if (cids.length === 0) {
    cids = sortNums(await resolveCids(moleculeNames(p.product)));
    if (cids.length) await db.update(janAushadhiProducts).set({ cids }).where(eq(janAushadhiProducts.code, code));
  }
  const alternatives = await sameComposition({ code: p.code, product: p.product, cids });
  return { code: p.code, product: p.product, molecule, unit: p.unit, unitCount: p.unitCount, mrp: p.mrp, cids, alternatives };
}

export async function getAllSlugs(): Promise<string[]> {
  const rows = await db.select({ slug: drugsTable.slug }).from(drugsTable);
  return rows.map((r) => r.slug);
}

export function computeSavings(drug: Drug): Savings {
  const reference = drug.brands.find((b) => b.reference) ?? drug.brands[0];
  const cheapest = drug.brands.reduce((a, b) => (perUnit(b) < perUnit(a) ? b : a));
  const amount = perUnit(reference) - perUnit(cheapest); // per tablet/unit
  const pct = Math.round((amount / perUnit(reference)) * 100);
  const maxPerUnit = Math.max(...drug.brands.map(perUnit));
  return { reference, cheapest, amount, pct, maxPerUnit };
}
