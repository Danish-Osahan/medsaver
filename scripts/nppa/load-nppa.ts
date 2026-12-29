// Load NPPA ceiling prices into a database.
//   npx tsx scripts/nppa/load-nppa.ts                 -> local DB from .env.local
//   DATABASE_URL=... npx tsx scripts/nppa/load-nppa.ts -> any DB (e.g. Neon)
//   npx tsx scripts/nppa/load-nppa.ts --both          -> local + Neon (pooled URL from /tmp/neonnew_probe.json)
import { config } from "dotenv";
import fs from "node:fs";
import postgres from "postgres";
import { loadNppa, readNppaSource, prepareNppaRows } from "../../src/lib/nppa-load";

config({ path: ".env.local" });

async function loadInto(url: string, label: string) {
  const sql = postgres(url, { prepare: false, max: 2 });
  try {
    const prepared = await loadNppa(sql, readNppaSource());
    const [{ n }] = await sql`select count(*)::int as n from nppa_ceiling_prices`;
    const [{ k }] = await sql`select count(distinct composition_key)::int as k from nppa_ceiling_prices`;
    const [{ m }] = await sql`select count(*)::int as m from medicines where composition_key in (select composition_key from nppa_ceiling_prices)`;
    const [{ keyed }] = await sql`select count(*)::int as keyed from nppa_ceiling_prices where composition_key <> ''`;
    console.log(`[${label}] loaded ${n} rows (${prepared.length} prepared), ${keyed} with a composition key, ${k} distinct keys; medicines matching a key: ${m}`);
  } finally {
    await sql.end();
  }
}

async function main() {
  const both = process.argv.includes("--both");
  if (process.argv.includes("--dry")) {
    const p = prepareNppaRows(readNppaSource());
    console.log(p.length, "rows");
    for (const r of p.slice(0, 15)) console.log(r.source_list, r.sl_no, r.formulation, "|", r.dosage_form, "|", r.price_unit, "|", r.composition_key);
  } else if (both) {
    const local = process.env.DATABASE_URL!;
    const neon = JSON.parse(fs.readFileSync("/tmp/neonnew_probe.json", "utf8")).connection_string as string;
    await loadInto(local, "local");
    await loadInto(neon, "neon");
  } else {
    await loadInto(process.env.DATABASE_URL!, "db");
  }

}
main().catch((e) => { console.error(e); process.exit(1); });
