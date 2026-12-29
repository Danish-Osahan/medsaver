CREATE TABLE "brands" (
	"id" serial PRIMARY KEY NOT NULL,
	"drug_id" integer NOT NULL,
	"name" text NOT NULL,
	"maker" text NOT NULL,
	"price" double precision NOT NULL,
	"unit" text DEFAULT '' NOT NULL,
	"unit_count" integer DEFAULT 1 NOT NULL,
	"unit_label" text DEFAULT 'tab' NOT NULL,
	"kind" text NOT NULL,
	"reference" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "drugs" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"molecule" text NOT NULL,
	"pack" text NOT NULL,
	"cids" integer[] DEFAULT '{}' NOT NULL,
	"pmbjp_code" text,
	CONSTRAINT "drugs_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "ingest_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"rows" integer DEFAULT 0 NOT NULL,
	"cids_resolved" integer DEFAULT 0 NOT NULL,
	"status" text NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "jan_aushadhi_products" (
	"code" text PRIMARY KEY NOT NULL,
	"product" text NOT NULL,
	"unit" text NOT NULL,
	"unit_count" integer DEFAULT 1 NOT NULL,
	"unit_label" text DEFAULT 'tab' NOT NULL,
	"mrp" double precision NOT NULL,
	"price_per_unit" double precision DEFAULT 0 NOT NULL,
	"cids" integer[] DEFAULT '{}' NOT NULL,
	"composition_key" text DEFAULT '' NOT NULL,
	"molecules_key" text DEFAULT '' NOT NULL,
	"dosage_form" text DEFAULT 'other' NOT NULL,
	"release_type" text DEFAULT 'ir' NOT NULL,
	"is_nti" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medicines" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_id" text NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"manufacturer" text NOT NULL,
	"pack_size_label" text NOT NULL,
	"unit_count" integer DEFAULT 1 NOT NULL,
	"unit_label" text DEFAULT 'unit' NOT NULL,
	"mrp" double precision NOT NULL,
	"price_per_unit" double precision NOT NULL,
	"salt_composition" text NOT NULL,
	"composition_key" text NOT NULL,
	"molecules_key" text NOT NULL,
	"dosage_form" text NOT NULL,
	"release_type" text NOT NULL,
	"is_nti" boolean DEFAULT false NOT NULL,
	"nti_molecules" text[] DEFAULT '{}' NOT NULL,
	"jan_code" text,
	"jan_price_per_unit" double precision,
	"savings_pct" integer,
	"source" text DEFAULT 'indian-medicine-dataset' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "medicines_source_id_unique" UNIQUE("source_id"),
	CONSTRAINT "medicines_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "brands" ADD CONSTRAINT "brands_drug_id_drugs_id_fk" FOREIGN KEY ("drug_id") REFERENCES "public"."drugs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "brands_drug_id_idx" ON "brands" USING btree ("drug_id");--> statement-breakpoint
CREATE INDEX "brands_name_trgm_idx" ON "brands" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "drugs_cids_gin_idx" ON "drugs" USING gin ("cids");--> statement-breakpoint
CREATE INDEX "drugs_molecule_trgm_idx" ON "drugs" USING gin ("molecule" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "jan_comp_key_idx" ON "jan_aushadhi_products" USING btree ("composition_key");--> statement-breakpoint
CREATE INDEX "jan_cids_gin_idx" ON "jan_aushadhi_products" USING gin ("cids");--> statement-breakpoint
CREATE INDEX "jan_product_trgm_idx" ON "jan_aushadhi_products" USING gin ("product" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "medicines_comp_key_idx" ON "medicines" USING btree ("composition_key");--> statement-breakpoint
CREATE INDEX "medicines_jan_code_idx" ON "medicines" USING btree ("jan_code");--> statement-breakpoint
CREATE INDEX "medicines_name_trgm_idx" ON "medicines" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "medicines_salt_trgm_idx" ON "medicines" USING gin ("salt_composition" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "medicines_name_lower_idx" ON "medicines" USING btree (lower("name") text_pattern_ops);