import {
  pgTable,
  serial,
  text,
  integer,
  doublePrecision,
  boolean,
  timestamp,
  date,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// A drug = one curated molecule+strength group (e.g. "Paracetamol 650"), addressed by slug.
export const drugs = pgTable(
  "drugs",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    molecule: text("molecule").notNull(),
    pack: text("pack").notNull(),
    cids: integer("cids").array().notNull().default([]),
    pmbjpCode: text("pmbjp_code"),
  },
  (t) => [
    index("drugs_cids_gin_idx").using("gin", t.cids),
    index("drugs_molecule_trgm_idx").using("gin", sql`${t.molecule} gin_trgm_ops`),
  ]
);

// A curated brand/product for a drug: branded, generic, or Jan Aushadhi.
export const brands = pgTable(
  "brands",
  {
    id: serial("id").primaryKey(),
    drugId: integer("drug_id")
      .notNull()
      .references(() => drugs.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    maker: text("maker").notNull(),
    price: doublePrecision("price").notNull(),
    unit: text("unit").notNull().default(""),
    unitCount: integer("unit_count").notNull().default(1),
    unitLabel: text("unit_label").notNull().default("tab"),
    kind: text("kind").notNull(), // 'branded' | 'generic' | 'jan'
    reference: boolean("reference").notNull().default(false),
  },
  (t) => [
    index("brands_drug_id_idx").on(t.drugId),
    index("brands_name_trgm_idx").using("gin", sql`${t.name} gin_trgm_ops`),
  ]
);

// Real PMBJP (Jan Aushadhi) product catalog — bulk-ingested from the official list.
export const janAushadhiProducts = pgTable(
  "jan_aushadhi_products",
  {
    code: text("code").primaryKey(),
    product: text("product").notNull(),
    unit: text("unit").notNull(),
    unitCount: integer("unit_count").notNull().default(1),
    unitLabel: text("unit_label").notNull().default("tab"),
    mrp: doublePrecision("mrp").notNull(),
    pricePerUnit: doublePrecision("price_per_unit").notNull().default(0),
    cids: integer("cids").array().notNull().default([]),
    compositionKey: text("composition_key").notNull().default(""),
    moleculesKey: text("molecules_key").notNull().default(""),
    dosageForm: text("dosage_form").notNull().default("other"),
    releaseType: text("release_type").notNull().default("ir"),
    isNti: boolean("is_nti").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("jan_comp_key_idx").on(t.compositionKey),
    index("jan_cids_gin_idx").using("gin", t.cids),
    index("jan_product_trgm_idx").using("gin", sql`${t.product} gin_trgm_ops`),
  ]
);

// Wide Indian branded medicine catalog (~246k active medicines) auto-matched to PMBJP by normalized composition.
export const medicines = pgTable(
  "medicines",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    manufacturer: text("manufacturer").notNull(),
    packSizeLabel: text("pack_size_label").notNull(),
    unitCount: integer("unit_count").notNull().default(1),
    unitLabel: text("unit_label").notNull().default("unit"),
    mrp: doublePrecision("mrp").notNull(),
    pricePerUnit: doublePrecision("price_per_unit").notNull(),
    saltComposition: text("salt_composition").notNull(),
    compositionKey: text("composition_key").notNull(),
    dosageForm: text("dosage_form").notNull(),
    releaseType: text("release_type").notNull(),
    isNti: boolean("is_nti").notNull().default(false),
    ntiMolecules: text("nti_molecules").array().notNull().default([]),
    janCode: text("jan_code"),
    janPricePerUnit: doublePrecision("jan_price_per_unit"),
    savingsPct: integer("savings_pct"),
    source: text("source").notNull().default("indian-medicine-dataset"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("medicines_comp_key_idx").on(t.compositionKey),
    index("medicines_jan_code_idx").on(t.janCode),
    index("medicines_name_trgm_idx").using("gin", sql`${t.name} gin_trgm_ops`),
    index("medicines_salt_trgm_idx").using("gin", sql`${t.saltComposition} gin_trgm_ops`),
    index("medicines_name_lower_idx").on(sql`lower(${t.name}) text_pattern_ops`),
  ]
);

// One row per ingest run — pipeline observability.
export const ingestRuns = pgTable("ingest_runs", {
  id: serial("id").primaryKey(),
  source: text("source").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  rows: integer("rows").notNull().default(0),
  cidsResolved: integer("cids_resolved").notNull().default(0),
  status: text("status").notNull(), // 'running' | 'success' | 'error'
  notes: text("notes"),
});

// User-submitted wrong-price / wrong-match / discontinued reports.
export const priceReports = pgTable(
  "price_reports",
  {
    id: serial("id").primaryKey(),
    targetType: text("target_type").notNull().default("medicine"), // 'medicine' | 'generic'
    medicineSlug: text("medicine_slug").notNull(),
    medicineName: text("medicine_name").notNull(),
    issueType: text("issue_type").notNull(), // 'wrong_mrp' | 'wrong_generic_match' | 'discontinued' | 'other'
    reportedPrice: doublePrecision("reported_price"),
    note: text("note"),
    email: text("email"),
    ipHash: text("ip_hash").notNull(),
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("price_reports_created_at_idx").on(t.createdAt),
    index("price_reports_slug_idx").on(t.medicineSlug),
    index("price_reports_ip_hash_idx").on(t.ipHash),
  ]
);

// Privacy-friendly, cookie-free self-hosted page views.
export const pageViews = pgTable(
  "page_views",
  {
    id: serial("id").primaryKey(),
    path: text("path").notNull(),
    referrerHost: text("referrer_host"),
    country: text("country"),
    deviceClass: text("device_class").notNull(), // 'mobile' | 'tablet' | 'desktop'
    visitorHash: text("visitor_hash").notNull(), // daily-rotating salted hash of IP + UA
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("page_views_created_at_idx").on(t.createdAt),
    index("page_views_path_idx").on(t.path),
    index("page_views_visitor_hash_idx").on(t.visitorHash),
  ]
);

// NPPA ceiling prices for scheduled formulations (DPCO 2013 / NLEM), one row per notified list entry.
export const nppaCeilingPrices = pgTable(
  "nppa_ceiling_prices",
  {
    id: serial("id").primaryKey(),
    sourceList: text("source_list").notNull(), // 'nlem2022' | 'nlem2015' | 'nlem2011'
    slNo: integer("sl_no").notNull(),
    formulation: text("formulation").notNull(),
    salts: text("salts").notNull(),
    strength: text("strength").notNull().default(""),
    dosageForm: text("dosage_form").notNull().default(""),
    unit: text("unit").notNull().default(""),
    priceUnit: text("price_unit").notNull().default("other"),
    ceilingPrice: doublePrecision("ceiling_price").notNull(),
    notificationSo: text("notification_so").notNull(),
    notificationDate: date("notification_date").notNull(),
    sourceUrl: text("source_url").notNull(),
    compositionKey: text("composition_key").notNull().default(""),
    revised: boolean("revised").notNull().default(false),
  },
  (t) => [index("nppa_comp_key_idx").on(t.compositionKey)]
);
