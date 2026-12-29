import { pgTable, serial, text, integer, doublePrecision, boolean, timestamp } from "drizzle-orm/pg-core";

// A drug = one molecule+strength group (e.g. "Paracetamol 650"), addressed by slug.
export const drugs = pgTable("drugs", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  molecule: text("molecule").notNull(),
  pack: text("pack").notNull(),
  cids: integer("cids").array().notNull().default([]), // PubChem CIDs (one per component molecule)
  pmbjpCode: text("pmbjp_code"), // matched Jan Aushadhi product code, if any
});

// A brand/product for a drug: branded, generic, or Jan Aushadhi.
export const brands = pgTable("brands", {
  id: serial("id").primaryKey(),
  drugId: integer("drug_id")
    .notNull()
    .references(() => drugs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  maker: text("maker").notNull(),
  price: doublePrecision("price").notNull(), // pack MRP
  unit: text("unit").notNull().default(""), // pack label, e.g. "15's"
  unitCount: integer("unit_count").notNull().default(1), // tablets/units per pack (for ₹/unit compare)
  kind: text("kind").notNull(), // 'branded' | 'generic' | 'jan'
  reference: boolean("reference").notNull().default(false), // the well-known branded drug
});

// Real PMBJP (Jan Aushadhi) product catalog — bulk-ingested from the official list.
export const janAushadhiProducts = pgTable("jan_aushadhi_products", {
  code: text("code").primaryKey(),
  product: text("product").notNull(),
  unit: text("unit").notNull(),
  unitCount: integer("unit_count").notNull().default(1),
  mrp: doublePrecision("mrp").notNull(),
  cids: integer("cids").array().notNull().default([]), // PubChem CIDs (identity for grouping)
});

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
