// Loads data/sources/nppa_ceiling_prices.json into the nppa_ceiling_prices table.
// Used by scripts/nppa/load-nppa.ts (manual / monthly refresh).

import fs from "node:fs";
import path from "node:path";
import type { Sql } from "postgres";
import {
  classifyPriceUnit,
  nppaCompositionKey,
  type NppaSourceRow,
} from "./nppa";
import { normalizeComposition } from "./normalizer";

export function readNppaSource(file = path.join(process.cwd(), "data", "sources", "nppa_ceiling_prices.json")): NppaSourceRow[] {
  return JSON.parse(fs.readFileSync(file, "utf8")) as NppaSourceRow[];
}

export function prepareNppaRows(rows: NppaSourceRow[]) {
  return rows.map((r) => {
    const compositionKey = nppaCompositionKey(r);
    const norm = normalizeComposition(r.compositionText, { packLabel: r.dosageAndStrength });
    const strength = norm.ingredients
      .map((i) => (i.strength ? i.molecule + " " + i.strength : i.molecule))
      .join(" + ");
    return {
      source_list: r.sourceList,
      sl_no: r.slNo,
      formulation: r.formulation,
      salts: norm.moleculesKey || r.formulation.toLowerCase(),
      strength,
      dosage_form: r.dosageAndStrength,
      unit: "",
      price_unit: classifyPriceUnit(r.dosageAndStrength, norm.dosageForm),
      ceiling_price: r.ceilingPrice,
      notification_so: r.notificationSo,
      notification_date: r.notificationDate,
      source_url: r.sourceUrl,
      composition_key: compositionKey,
      revised: Boolean(r.revision),
    };
  });
}

export async function ensureNppaTable(sql: Sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS nppa_ceiling_prices (
      id serial PRIMARY KEY,
      source_list text NOT NULL,
      sl_no integer NOT NULL,
      formulation text NOT NULL,
      salts text NOT NULL,
      strength text NOT NULL DEFAULT '',
      dosage_form text NOT NULL DEFAULT '',
      unit text NOT NULL DEFAULT '',
      price_unit text NOT NULL DEFAULT 'other',
      ceiling_price double precision NOT NULL,
      notification_so text NOT NULL,
      notification_date date NOT NULL,
      source_url text NOT NULL,
      composition_key text NOT NULL DEFAULT '',
      revised boolean NOT NULL DEFAULT false
    )`;
  await sql`CREATE INDEX IF NOT EXISTS nppa_comp_key_idx ON nppa_ceiling_prices (composition_key)`;
}

export async function loadNppa(sql: Sql, rows = readNppaSource()) {
  const prepared = prepareNppaRows(rows);
  await ensureNppaTable(sql);
  await sql.begin(async (tx) => {
    await tx`DELETE FROM nppa_ceiling_prices`;
    for (let i = 0; i < prepared.length; i += 200) {
      const chunk = prepared.slice(i, i + 200);
      await tx`INSERT INTO nppa_ceiling_prices ${tx(
        chunk,
        "source_list",
        "sl_no",
        "formulation",
        "salts",
        "strength",
        "dosage_form",
        "unit",
        "price_unit",
        "ceiling_price",
        "notification_so",
        "notification_date",
        "source_url",
        "composition_key",
        "revised"
      )}`;
    }
  });
  return prepared;
}
