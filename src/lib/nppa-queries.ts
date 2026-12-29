import { sql } from "drizzle-orm";
import { db, hasDatabase } from "./db";
import {
  compareToCeiling,
  selectNppaCeiling,
  type NppaCandidate,
  type NppaSelection,
} from "./nppa";

export type NppaCeilingInfo = {
  ceilingPrice: number;
  priceUnit: string;
  formulation: string;
  dosageAndStrength: string;
  notificationSo: string;
  notificationDate: string;
  sourceUrl: string;
  revised: boolean;
  comparable: boolean;
  aboveCeiling: boolean;
  ceilingWithGst: number;
};

type Row = {
  id: number;
  source_list: string;
  sl_no: number;
  formulation: string;
  dosage_form: string;
  price_unit: string;
  ceiling_price: number;
  notification_so: string;
  notification_date: string | Date;
  source_url: string;
  revised: boolean;
};

function isoDate(d: string | Date): string {
  if (d instanceof Date) return d.toISOString().slice(0, 10);
  return String(d).slice(0, 10);
}

export async function getNppaCeilingFor(
  compositionKey: string,
  pricePerUnit: number,
  unitLabel: string,
  nameHint = ""
): Promise<NppaCeilingInfo | null> {
  if (!hasDatabase || !compositionKey) return null;
  let rows: Row[] = [];
  try {
    rows = (await db.execute(sql`
      SELECT id, source_list, sl_no, formulation, dosage_form, price_unit, ceiling_price,
             notification_so, notification_date, source_url, revised
      FROM nppa_ceiling_prices
      WHERE composition_key = ${compositionKey}
    `)) as unknown as Row[];
  } catch {
    // Table not created yet: feature simply stays hidden.
    return null;
  }
  if (!rows || rows.length === 0) return null;

  const candidates: NppaCandidate[] = rows.map((r) => ({
    id: r.id,
    sourceList: r.source_list,
    slNo: r.sl_no,
    formulation: r.formulation,
    dosageAndStrength: r.dosage_form,
    ceilingPrice: Number(r.ceiling_price),
    priceUnit: r.price_unit,
    notificationSo: r.notification_so,
    notificationDate: isoDate(r.notification_date),
    sourceUrl: r.source_url,
  }));
  const sel: NppaSelection = selectNppaCeiling(candidates, unitLabel, nameHint);
  if (sel.status !== "ok") return null;
  const chosen = rows.find((r) => r.id === sel.row.id);
  const cmp = compareToCeiling(pricePerUnit, sel.row.ceilingPrice, sel.row.priceUnit, unitLabel);
  return {
    ceilingPrice: sel.row.ceilingPrice,
    priceUnit: sel.row.priceUnit,
    formulation: sel.row.formulation,
    dosageAndStrength: sel.row.dosageAndStrength,
    notificationSo: sel.row.notificationSo,
    notificationDate: sel.row.notificationDate,
    sourceUrl: sel.row.sourceUrl,
    revised: Boolean(chosen?.revised),
    comparable: cmp.comparable,
    aboveCeiling: cmp.aboveCeiling,
    ceilingWithGst: cmp.ceilingWithGst,
  };
}
