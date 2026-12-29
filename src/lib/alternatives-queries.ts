import { sql } from "drizzle-orm";
import { db, hasDatabase } from "./db";
import { lookupDrugClass } from "./drug-classes";

export type ClassAlternative = {
  salt: string;
  jan: {
    code: string;
    product: string;
    unit: string;
    pricePerUnit: number;
    unitLabel: string;
  } | null;
};

export type ClassAlternatives = {
  classLabel: string;
  atc: string;
  salt: string;
  items: ClassAlternative[];
};

/**
 * Info-only list of other salts in the same therapeutic class.
 * Each salt links to the cheapest Jan Aushadhi product for that salt (same dosage form
 * preferred), if one exists. No prices or savings are returned on purpose.
 */
export async function getClassAlternatives(
  compositionKey: string,
  isNti: boolean,
  ntiMolecules: string[],
  dosageForm: string
): Promise<ClassAlternatives | null> {
  const look = lookupDrugClass(compositionKey, isNti, ntiMolecules);
  if (!look.show || !hasDatabase) return null;

  const peers = look.peers;
  let rows: {
    molecules_key: string;
    code: string;
    product: string;
    unit: string;
    dosage_form: string;
    price_per_unit: number;
    unit_label: string;
  }[] = [];
  try {
    rows = (await db.execute(sql`
      SELECT DISTINCT ON (molecules_key) molecules_key, code, product, unit, dosage_form, price_per_unit, unit_label
      FROM jan_aushadhi_products
      WHERE molecules_key IN (${sql.join(peers.map((p) => sql`${p}`), sql`, `)})
        AND mrp > 0
      ORDER BY molecules_key, (dosage_form = ${dosageForm}) DESC, price_per_unit ASC
    `)) as unknown as typeof rows;
  } catch {
    rows = [];
  }
  const byMol = new Map(rows.map((r) => [r.molecules_key, r]));
  return {
    classLabel: look.drugClass.label,
    atc: look.drugClass.atc,
    salt: look.salt,
    items: peers.map((salt) => {
      const j = byMol.get(salt);
      return {
        salt,
        jan: j
          ? {
              code: j.code,
              product: j.product,
              unit: j.unit,
              pricePerUnit: Number(j.price_per_unit),
              unitLabel: j.unit_label || "unit",
            }
          : null,
      };
    }),
  };
}

