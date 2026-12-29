// Normalize a drug/product name to a canonical composition key so products with the
// same active ingredient(s) + strength group together.
//   "Amlodipine Tablets IP 5mg"                  -> "amlodipine:5mg"
//   "Amlodipine 5mg and Atenolol 50mg Tablets IP"-> "amlodipine:5mg+atenolol:50mg"
//   "Pantoprazole Gastro Resistant Tablets 40mg" -> "pantoprazole:40mg"
// ponytail: heuristic, text-based. Cross-source spelling differences
// (Amoxicillin vs Amoxycillin) won't group — CID-based grouping is the v2 fix.

const NOISE =
  /\b(tablets?|capsules?|caps?|ip|bp|usp|oral|suspension|susp|gastro|resistant|prolonged|sustained|release|dispersible|injection|inj|gel|cream|ointment|drops?|solution|syrup|powder|film|coated|er|sr|xr|dt|md|per|ml|tube|vial|of|the)\b/g;

function fragmentKey(fragment: string): string | null {
  const strength = fragment.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|g|iu|%)/);
  let name = fragment
    .replace(/(\d+(?:\.\d+)?)\s*(mg|mcg|g|iu|%|w\/w|w\/v)/g, " ")
    .replace(NOISE, " ")
    .replace(/[^a-z\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!name) return null;
  // keep it to the leading 1-3 words of the molecule name
  name = name.split(" ").slice(0, 3).join(" ");
  return strength ? `${name}:${strength[1]}${strength[2]}` : name;
}

export function compositionKey(text: string): string {
  const s = text.toLowerCase().replace(/\+/g, " and ").replace(/,/g, " and ");
  const parts = s
    .split(/\band\b/)
    .map(fragmentKey)
    .filter((x): x is string => !!x);
  return [...new Set(parts)].sort().join("+");
}

/** First molecule word of a key — cheap SQL prefilter before exact key match. */
export function firstMolecule(key: string): string {
  return key.split("+")[0].split(":")[0].trim().split(" ")[0];
}

/** Sorted strength signature, e.g. "125mg+500mg". CID gives molecule identity but not dose. */
export function strengthKey(text: string): string {
  const m = text.toLowerCase().match(/(\d+(?:\.\d+)?)\s*(mg|mcg|g|iu|%)/g) || [];
  return m.map((s) => s.replace(/\s+/g, "")).sort().join("+");
}

/** Extract the distinct active-ingredient names from a product string (for CID lookup). */
export function moleculeNames(text: string): string[] {
  const s = text.toLowerCase().replace(/\+/g, " and ").replace(/,/g, " and ");
  const names = s
    .split(/\band\b/)
    .map((f) =>
      f
        .replace(/(\d+(?:\.\d+)?)\s*(mg|mcg|g|iu|%|w\/w|w\/v)/g, " ")
        .replace(NOISE, " ")
        .replace(/[^a-z\s-]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .split(" ")
        .slice(0, 3)
        .join(" ")
    )
    .filter(Boolean);
  return [...new Set(names)];
}
