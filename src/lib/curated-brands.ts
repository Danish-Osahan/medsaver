/**
 * Popular brands missing from the 246k catalog.
 * Composition and pack come from public product pages. MRP is left null unless verified.
 * These rows are searched in code so production does not need a database reload.
 */
export type CuratedBrand = {
  slug: string;
  name: string;
  aliases: string[];
  manufacturer: string;
  composition: string;
  pack: string;
  unitLabel: string;
  /** Per-unit MRP in rupees, or null when not verified. */
  mrpPerUnit: number | null;
  source: string;
  sourceUrl: string;
  /** Jan Aushadhi code only when the salt, strength and form match exactly. */
  janCode?: string;
};

export const CURATED_BRANDS: CuratedBrand[] = [
  {
    slug: "listed-disprin",
    name: "Disprin",
    aliases: ["disprin"],
    manufacturer: "Reckitt",
    composition: "Aspirin 325 mg dispersible tablet",
    pack: "dispersible tablet",
    unitLabel: "tab",
    mrpPerUnit: null,
    source: "Disprin product information (aspirin 325 mg)",
    sourceUrl: "https://www.rxreasoner.com/monographs/disprin",
  },
  {
    slug: "listed-digene",
    name: "Digene",
    aliases: ["digene"],
    manufacturer: "Abbott",
    composition: "Antacid: aluminium hydroxide, magnesium hydroxide and simethicone",
    pack: "tablet / gel",
    unitLabel: "unit",
    mrpPerUnit: null,
    source: "Digene product listings (Abbott antacid)",
    sourceUrl: "https://www.mims.com/india/drug/info/digene-gel",
  },
  {
    slug: "listed-dulcolax",
    name: "Dulcolax 5 mg Tablet",
    aliases: ["dulcolax"],
    manufacturer: "Sanofi",
    composition: "Bisacodyl 5 mg",
    pack: "tablet",
    unitLabel: "tab",
    mrpPerUnit: null,
    source: "Practo: Dulcolax 5 mg Tablet",
    sourceUrl: "https://www.practo.com/medicine-info/dulcolax-5-mg-tablet-37013",
    janCode: "180",
  },
  {
    slug: "listed-supradyn",
    name: "Supradyn",
    aliases: ["supradyn"],
    manufacturer: "Bayer",
    composition: "Multivitamin with minerals",
    pack: "tablet",
    unitLabel: "tab",
    mrpPerUnit: null,
    source: "Supradyn Daily multivitamin listings",
    sourceUrl: "https://www.platinumrx.in/otc/supradyn-daily-multivitamin-with-minerals-tablet-15s/1208307",
  },
  {
    slug: "listed-revital",
    name: "Revital H",
    aliases: ["revital", "revital h"],
    manufacturer: "Sun Pharma",
    composition: "Multivitamin, minerals and ginseng capsule",
    pack: "capsule",
    unitLabel: "cap",
    mrpPerUnit: null,
    source: "Revital H capsule listings",
    sourceUrl: "https://www.mims.com/india/drug/info/revital-h",
  },
  {
    slug: "listed-zincovit",
    name: "Zincovit",
    aliases: ["zincovit"],
    manufacturer: "Apex Laboratories",
    composition: "Multivitamin and multimineral with zinc",
    pack: "tablet",
    unitLabel: "tab",
    mrpPerUnit: null,
    source: "Zincovit product listings",
    sourceUrl: "https://www.mims.com/india/drug/info/zincovit",
  },
  {
    slug: "listed-autrin",
    name: "Autrin Capsule",
    aliases: ["autrin"],
    manufacturer: "Wyeth (Pfizer)",
    composition: "Ferrous fumarate 300 mg + vitamin B12 15 mcg + folic acid 1.5 mg",
    pack: "capsule",
    unitLabel: "cap",
    mrpPerUnit: null,
    source: "Medkart: Autrin Capsule composition",
    sourceUrl: "https://www.medkart.in/order-medicine/autrin-capsule-30s",
  },
  {
    slug: "listed-livogen",
    name: "Livogen Captab",
    aliases: ["livogen"],
    manufacturer: "Merck",
    composition: "Ferrous fumarate 152 mg (50 mg elemental iron) + folic acid 1.5 mg",
    pack: "captab",
    unitLabel: "tab",
    mrpPerUnit: null,
    source: "Livogen product information",
    sourceUrl: "https://livogen.in/doctors-corner/product-information",
  },
  {
    slug: "listed-selsun",
    name: "Selsun 2.5% Shampoo",
    aliases: ["selsun"],
    manufacturer: "Abbott",
    composition: "Selenium sulfide 2.5%",
    pack: "shampoo",
    unitLabel: "ml",
    mrpPerUnit: null,
    source: "Selsun 2.5% shampoo listings",
    sourceUrl: "https://www.truemeds.in/otc/selsun-2.5--shampoo-100-ml-tm-shoo1-000083",
    janCode: "1487",
  },
  {
    slug: "listed-serobid",
    name: "Serobid Rotacaps",
    aliases: ["serobid"],
    manufacturer: "Cipla",
    composition: "Salmeterol 50 mcg dry powder for inhalation",
    pack: "rotacaps",
    unitLabel: "cap",
    mrpPerUnit: null,
    source: "CiplaMed: Serobid Rotacaps",
    sourceUrl: "https://www.ciplamed.com/product-index/serobid-rotacaps/",
  },
];

export function getCuratedBrand(slug: string): CuratedBrand | undefined {
  return CURATED_BRANDS.find((b) => b.slug === slug);
}

export function searchCuratedBrands(query: string): CuratedBrand[] {
  const q = query.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  if (q.length < 2) return [];
  return CURATED_BRANDS.filter(
    (b) =>
      b.aliases.some((a) => a.startsWith(q) || q.startsWith(a)) ||
      b.name.toLowerCase().startsWith(q)
  );
}
