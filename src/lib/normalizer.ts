// Canonical salt composition normalizer, pack parser, NTI detector, and matcher
// for Indian branded medicines and PMBJP (Jan Aushadhi) generics.

export type DosageForm =
  | "tablet"
  | "capsule"
  | "syrup"
  | "drops"
  | "injection"
  | "cream"
  | "inhaler"
  | "powder"
  | "other";

export type ReleaseType = "ir" | "sr" | "dr";

export type NormalizedIngredient = {
  molecule: string;
  strength: string | null; // e.g. "500mg", "50mcg", "100mg/5ml", "1.16%", "250iu"
};

export type NormalizedComposition = {
  ingredients: NormalizedIngredient[];
  dosageForm: DosageForm;
  releaseType: ReleaseType;
  compositionKey: string; // e.g. "amoxicillin:500mg+clavulanic acid:125mg|tablet|ir"
  moleculesKey: string; // e.g. "amoxicillin+clavulanic acid"
  isNti: boolean;
  ntiMolecules: string[];
};

export const NTI_MOLECULES = new Set([
  "levothyroxine",
  "warfarin",
  "phenytoin",
  "lithium",
  "carbamazepine",
  "digoxin",
  "tacrolimus",
  "cyclosporine",
  "valproate",
  "divalproex",
  "theophylline",
]);

// Multi-word and single-word molecule synonyms (British/US spellings, Indian conventions).
const MOLECULE_SYNONYMS: Record<string, string> = {
  amoxycillin: "amoxicillin",
  acetaminophen: "paracetamol",
  "acetylsalicylic acid": "aspirin",
  "acetyl salicylic acid": "aspirin",
  "potassium clavulanate": "clavulanic acid",
  "clavulanate potassium": "clavulanic acid",
  clavulanate: "clavulanic acid",
  thyroxine: "levothyroxine",
  "l-thyroxine": "levothyroxine",
  "l thyroxine": "levothyroxine",
  "thyroxine sodium": "levothyroxine",
  "levothyroxine sodium": "levothyroxine",
  "levo-thyroxine": "levothyroxine",
  "levo thyroxine": "levothyroxine",
  "levo-thyroxine sodium": "levothyroxine",
  levocetrizine: "levocetirizine",
  cetrizine: "cetirizine",
  "cefpodoxime proxetil": "cefpodoxime",
  "cefuroxime axetil": "cefuroxime",
  frusemide: "furosemide",
  lignocaine: "lidocaine",
  albuterol: "salbutamol",
  sulphamethoxazole: "sulfamethoxazole",
  cefalexin: "cephalexin",
  cefadroxil: "cefadroxil",
  cephadroxil: "cefadroxil",
  cholecalciferol: "vitamin d3",
  colecalciferol: "vitamin d3",
  "vit d3": "vitamin d3",
  "vitamin d 3": "vitamin d3",
  "ascorbic acid": "vitamin c",
  "vit c": "vitamin c",
  mecobalamin: "methylcobalamin",
  dicycloverine: "dicyclomine",
  serrapeptase: "serratiopeptidase",
  ciclosporin: "cyclosporine",
  "sodium valproate": "valproate",
  "valproic acid": "valproate",
  "valproate sodium": "valproate",
  "divalproex sodium": "divalproex",
  "povidone-iodine": "povidone iodine",
  riboflavine: "riboflavin",
  "folic acid": "folic acid",
  "vitamin b9": "folic acid",
  "calcium carbonate": "calcium",
  "elemental calcium": "calcium",
  "calcium citrate": "calcium",
  "calcium citrate malate": "calcium",
  "ferrous ascorbate": "iron",
  "elemental iron": "iron",
  "betahistine": "betahistine",
  "losartan potassium": "losartan",
  "amlodipine besilate": "amlodipine",
  "amlodipine besylate": "amlodipine",
  "pantoprazole sodium": "pantoprazole",
  "rabeprazole sodium": "rabeprazole",
  "esomeprazole magnesium": "esomeprazole",
  "montelukast sodium": "montelukast",
  "metformin hydrochloride": "metformin",
  "diclofenac sodium": "diclofenac",
  "diclofenac potassium": "diclofenac",
  "diclofenac diethylamine": "diclofenac",
  "atorvastatin calcium": "atorvastatin",
  "rosuvastatin calcium": "rosuvastatin",
  "clopidogrel bisulfate": "clopidogrel",
  "clopidogrel bisulphate": "clopidogrel",
  "cetirizine dihydrochloride": "cetirizine",
  "cetirizine hydrochloride": "cetirizine",
  "levocetirizine dihydrochloride": "levocetirizine",
  "fexofenadine hydrochloride": "fexofenadine",
  "phenylephrine hydrochloride": "phenylephrine",
  "chlorpheniramine maleate": "chlorpheniramine",
  "ranitidine hydrochloride": "ranitidine",
  "ciprofloxacin hydrochloride": "ciprofloxacin",
  "azithromycin dihydrate": "azithromycin",
  "cefixime trihydrate": "cefixime",
  "metoprolol succinate": "metoprolol",
  "metoprolol tartrate": "metoprolol",
  "bisoprolol fumarate": "bisoprolol",
  "propranolol hydrochloride": "propranolol",
  "diltiazem hydrochloride": "diltiazem",
  "verapamil hydrochloride": "verapamil",
  "tamsulosin hydrochloride": "tamsulosin",
  "prazosin hydrochloride": "prazosin",
  "terazosin hydrochloride": "terazosin",
  "olmesartan medoxomil": "olmesartan",
  "candesartan cilexetil": "candesartan",
  "valsartan": "valsartan",
  "sitagliptin phosphate": "sitagliptin",
  "vildagliptin": "vildagliptin",
  "teneligliptin hydrobromide": "teneligliptin",
  "pioglitazone hydrochloride": "pioglitazone",
  "ondansetron hydrochloride": "ondansetron",
  "tramadol hydrochloride": "tramadol",
  "ambroxol hydrochloride": "ambroxol",
  "bromhexine hydrochloride": "bromhexine",
  "dextromethorphan hydrobromide": "dextromethorphan",
  "levosalbutamol sulphate": "levosalbutamol",
  "levosalbutamol sulfate": "levosalbutamol",
  "salbutamol sulphate": "salbutamol",
  "salbutamol sulfate": "salbutamol",
  "doxycycline hyclate": "doxycycline",
  "doxycycline monohydrate": "doxycycline",
  "clindamycin phosphate": "clindamycin",
  "clindamycin hydrochloride": "clindamycin",
  "fluoxetine hydrochloride": "fluoxetine",
  "sertraline hydrochloride": "sertraline",
  "escitalopram oxalate": "escitalopram",
  "amitriptyline hydrochloride": "amitriptyline",
  "nortriptyline hydrochloride": "nortriptyline",
  "duloxetine hydrochloride": "duloxetine",
  "venlafaxine hydrochloride": "venlafaxine",
  "quetiapine fumarate": "quetiapine",
  "olanzapine": "olanzapine",
  "donepezil hydrochloride": "donepezil",
  "memantine hydrochloride": "memantine",
  "betamethasone valerate": "betamethasone",
  "betamethasone dipropionate": "betamethasone",
  "mometasone furoate": "mometasone",
  "fluticasone propionate": "fluticasone",
  "fluticasone furoate": "fluticasone",
  "beclomethasone dipropionate": "beclomethasone",
  "clobetasol propionate": "clobetasol",
  "hydrocortisone acetate": "hydrocortisone",
  "dexamethasone sodium phosphate": "dexamethasone",
  "prednisolone sodium phosphate": "prednisolone",
  "neomycin sulphate": "neomycin",
  "neomycin sulfate": "neomycin",
  "gentamicin sulphate": "gentamicin",
  "gentamicin sulfate": "gentamicin",
  "mupirocin": "mupirocin",
  "ketoconazole": "ketoconazole",
  "clotrimazole": "clotrimazole",
  "terbinafine hydrochloride": "terbinafine",
  "itraconazole": "itraconazole",
  "fluconazole": "fluconazole",
  "albendazole": "albendazole",
  "ivermectin": "ivermectin",
  "hydroxychloroquine sulphate": "hydroxychloroquine",
  "hydroxychloroquine sulfate": "hydroxychloroquine",
  "methotrexate": "methotrexate",
  "allopurinol": "allopurinol",
  "febuxostat": "febuxostat",
  "ursodeoxycholic acid": "ursodeoxycholic acid",
  "ursodiol": "ursodeoxycholic acid",
  "itopride hydrochloride": "itopride",
  "levosulpiride": "levosulpiride",
  "loperamide hydrochloride": "loperamide",
  "mebeverine hydrochloride": "mebeverine",
  "drotaverine hydrochloride": "drotaverine",
  "mefenamic acid": "mefenamic acid",
  "tranexamic acid": "tranexamic acid",
  "gabapentin": "gabapentin",
  "pregabalin": "pregabalin",
  "topiramate": "topiramate",
  "levetiracetam": "levetiracetam",
  "phenytoin sodium": "phenytoin",
  "warfarin sodium": "warfarin",
  "lithium carbonate": "lithium",
  "etophylline": "etofylline",
  "theophylline": "theophylline",
  "doxofylline": "doxofylline",
  "acebrophylline": "acebrophylline",
  "sildenafil citrate": "sildenafil",
  "tadalafil": "tadalafil",
  "finasteride": "finasteride",
  "dutasteride": "dutasteride",
  "alfuzosin hydrochloride": "alfuzosin",
  "silodosin": "silodosin",
  "mirabegron": "mirabegron",
  "solifenacin succinate": "solifenacin",
  "thyroid": "levothyroxine",
};

// Salt suffixes stripped when not the sole word of the molecule name.
const SALT_SUFFIXES = new Set([
  "hydrochloride",
  "hcl",
  "dihydrochloride",
  "hydrobromide",
  "sodium",
  "potassium",
  "besilate",
  "besylate",
  "maleate",
  "tartrate",
  "succinate",
  "fumarate",
  "mesylate",
  "mesilate",
  "citrate",
  "phosphate",
  "sulphate",
  "sulfate",
  "bisulfate",
  "bisulphate",
  "nitrate",
  "acetate",
  "carbonate",
  "gluconate",
  "lactate",
  "oxalate",
  "bromide",
  "chloride",
  "diethylamine",
  "trihydrate",
  "monohydrate",
  "dihydrate",
  "anhydrous",
  "sesquihydrate",
  "hyclate",
  "medoxomil",
  "cilexetil",
  "proxetil",
  "axetil",
  "decanoate",
  "valerate",
  "dipropionate",
  "propionate",
  "furoate",
  "estolate",
  "stearate",
  "palmitate",
  "disodium",
  "monosodium",
  "hemihydrate",
  "malate",
  "tromethamine",
  "meglumine",
  "calcium",
  "magnesium",
  "zinc",
]);

const FORM_NOISE =
  /\b(tablets?|tabs?|capsules?|caps?|caplets?|softgels?|ip|bp|usp|nf|oral|suspension|susp|gastro[-\s]*resistant|enteric[-\s]*coated|prolonged[-\s]*release|sustained[-\s]*release|extended[-\s]*release|controlled[-\s]*release|modified[-\s]*release|delayed[-\s]*release|dispersible|chewable|mouth\s*dissolving|effervescent|film[-\s]*coated|sugar[-\s]*coated|uncoated|injection|inj|infusion|gel|cream|ointment|lotion|drops?|solution|syrup|dry\s*syrup|powder|sachet|granules|inhaler|rotacaps?|respules?|spray|sr|er|xr|cr|mr|pr|dr|dt|md|xl|od|tr|iv|im|tube|vial|ampoule|bottle|strip|pack|of|the|for|with|equivalent|eq|elemental|plain|forte|plus|duo|kid|junior|paediatric|pediatric|ds|w\/w|w\/v|v\/v)\b/gi;

function cleanUnicode(text: string): string {
  return text.replace(/[\u00a0\u200b\u200c\u200d\ufeff]/g, " ");
}

export function detectDosageForm(text: string, packLabel = ""): DosageForm {
  const s = cleanUnicode(`${text} ${packLabel}`).toLowerCase();
  // Check specific forms first
  if (/\b(eye|ear|nasal|ophthalmic|otic)\s*drops?\b|\beye\/ear\b/.test(s)) return "drops";
  if (/\b(injection|inj\.?|infusion|vial|ampoule|prefilled\s*syringe|iv\s*fluid|wfi)\b/.test(s)) return "injection";
  if (/\b(inhaler|rotacap|respule|transcap|nebulis|nasal\s*spray|spray|mdi|dpi)\b/.test(s)) return "inhaler";
  if (/\b(cream|ointment|gel|lotion|liniment|balm|shampoo|soap|face\s*wash|body\s*wash|paste|topical|tube)\b/.test(s))
    return "cream";
  if (/\b(syrup|suspension|susp\.?|elixir|oral\s*solution|oral\s*liquid|expectorant|linctus|mouthwash|gargle)\b/.test(s))
    return "syrup";
  if (/\b(drops?)\b/.test(s)) return "drops";
  if (/\b(capsules?|caps?\.?|softgels?)\b/.test(s)) return "capsule";
  if (/\b(tablets?|tabs?\.?|caplets?|lozenges?|dispersible|chewable)\b/.test(s)) return "tablet";
  if (/\b(powder|sachet|granules|ors)\b/.test(s)) return "powder";
  return "other";
}

export function detectReleaseType(text: string, packLabel = ""): ReleaseType {
  const s = cleanUnicode(`${text} ${packLabel}`).toLowerCase();
  if (
    /\b(sr|er|xr|cr|mr|pr|xl|tr|retard|chrono|sustained[-\s]*release|prolonged[-\s]*release|extended[-\s]*release|controlled[-\s]*release|modified[-\s]*release|slow[-\s]*release|timed[-\s]*release)\b/.test(
      s
    )
  ) {
    return "sr";
  }
  if (/\b(dr|delayed[-\s]*release)\b/.test(s)) {
    return "dr";
  }
  return "ir";
}

function formatNumber(n: number): string {
  // Avoid floating point noise like 0.30000000000000004
  const rounded = Math.round(n * 10000) / 10000;
  return String(rounded);
}

export function normalizeStrength(rawNum: string, rawUnit: string, denomNum?: string, denomUnit?: string): string {
  let val = parseFloat(rawNum);
  let unit = rawUnit.toLowerCase().replace(/µg|ug/g, "mcg").replace(/gms?|gm/g, "g");

  if (!Number.isFinite(val) || val <= 0) return "";

  // Canonicalize mass units when no denominator or numerator-only conversion is safe
  if (!denomUnit) {
    if (unit === "g" && val < 5) {
      val = val * 1000;
      unit = "mg";
    } else if (unit === "mg" && val < 1) {
      val = val * 1000;
      unit = "mcg";
    } else if (unit === "mcg" && val >= 1000 && val % 1000 === 0) {
      val = val / 1000;
      unit = "mg";
    }
    return `${formatNumber(val)}${unit}`;
  }

  const dUnit = denomUnit.toLowerCase().replace(/gms?|gm/g, "g");
  const dVal = denomNum ? parseFloat(denomNum) : 1;
  const dStr = dVal === 1 ? dUnit : `${formatNumber(dVal)}${dUnit}`;
  return `${formatNumber(val)}${unit}/${dStr}`;
}

export function normalizeMoleculeName(raw: string): string {
  let s = cleanUnicode(raw)
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b[wv]\/[wv]\b/gi, " ") // remove parentheticals like (Diclofenac Diethylamine) or (500mg)
    .replace(/(\d+(?:\.\d+)?)\s*(?:%\s*(?:[wv]\/[wv])?|(?:mg|mcg|µg|ug|g|gm|gms|iu|ml|l)\b(?:\s*(?:\/|per)\s*\d*(?:\.\d+)?\s*(?:ml|g|l))?)/gi, " ")
    .replace(FORM_NOISE, " ")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+-\s+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!s) return "";

  // Direct synonym lookup before stripping salts
  if (MOLECULE_SYNONYMS[s]) return MOLECULE_SYNONYMS[s];

  // Strip trailing salt words only if at least one non-salt word remains
  let words = s.split(" ").filter(Boolean);
  while (words.length > 1 && SALT_SUFFIXES.has(words[words.length - 1])) {
    words.pop();
  }
  // Also strip leading "sodium"/"potassium" if e.g. "sodium valproate" wasn't matched
  if (words.length > 1 && (words[0] === "sodium" || words[0] === "potassium")) {
    const candidate = words.slice(1).join(" ");
    if (MOLECULE_SYNONYMS[s]) return MOLECULE_SYNONYMS[s];
    if (MOLECULE_SYNONYMS[candidate]) return MOLECULE_SYNONYMS[candidate];
  }

  s = words.join(" ").trim();
  if (MOLECULE_SYNONYMS[s]) return MOLECULE_SYNONYMS[s];

  // Single-word synonym replacement
  words = s.split(" ").map((w) => MOLECULE_SYNONYMS[w] ?? w);
  s = words.join(" ").trim();
  if (MOLECULE_SYNONYMS[s]) return MOLECULE_SYNONYMS[s];

  // Keep up to 3 words max
  return s.split(" ").slice(0, 3).join(" ");
}

function extractStrengthFromFragment(fragment: string): string | null {
  const s = cleanUnicode(fragment).toLowerCase();
  // Match ratio strength first: e.g. "100mg/5ml", "100 mg per 5 ml", "25mg per ml"
  const ratio = s.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|µg|ug|g|gm|gms|iu)\s*(?:\/|per)\s*(\d+(?:\.\d+)?)?\s*(ml|g|l)\b/i);
  if (ratio) {
    return normalizeStrength(ratio[1], ratio[2], ratio[3], ratio[4]);
  }
  // Match percentage: e.g. "1.16%w/w", "2%"
  const pct = s.match(/(\d+(?:\.\d+)?)\s*%/);
  if (pct) {
    return `${formatNumber(parseFloat(pct[1]))}%`;
  }
  // Match simple strength: e.g. "500mg", "50 mcg", "250 IU", "1g"
  const simple = s.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|µg|ug|g|gm|gms|iu)\b/i);
  if (simple) {
    return normalizeStrength(simple[1], simple[2]);
  }
  return null;
}

/**
 * Parse a salt composition string (from either the Indian brand dataset or PMBJP product name)
 * into a canonical NormalizedComposition.
 */
export function normalizeComposition(
  compositionText: string,
  opts?: { brandName?: string; packLabel?: string }
): NormalizedComposition {
  const cleaned = cleanUnicode(compositionText).trim();
  const contextText = `${opts?.brandName ?? ""} ${cleaned}`;
  const dosageForm = detectDosageForm(contextText, opts?.packLabel ?? "");
  const releaseType = detectReleaseType(contextText, opts?.packLabel ?? "");

  // Handle special PMBJP parenthetical aliases like "Acetylsalicylic Acid (Aspirin) Gastro-resistant Tablets IP 325mg"
  const preprocessed = cleaned
    .replace(/\(aspirin\)/gi, " ")
    .replace(/\(diclofenac\s+diethylamine\)/gi, " ")
    .replace(/\s*\+\s*/g, " | ")
    .replace(/\s*,\s*/g, " | ")
    .replace(/\s+and\s+/gi, " | ")
    .replace(/\s+&\s+/g, " | ");

  const rawFragments = preprocessed
    .split("|")
    .map((f) => f.trim())
    .filter(Boolean);

  const byMolecule = new Map<string, string | null>();
  for (const frag of rawFragments) {
    const strength = extractStrengthFromFragment(frag);
    const molecule = normalizeMoleculeName(frag);
    if (!molecule || molecule.length < 2) continue;
    // If same molecule appears twice, keep the one with a strength
    const prev = byMolecule.get(molecule);
    if (prev === undefined || (!prev && strength)) {
      byMolecule.set(molecule, strength);
    }
  }

  const ingredients: NormalizedIngredient[] = [...byMolecule.entries()]
    .map(([molecule, strength]) => ({ molecule, strength }))
    .sort((a, b) => a.molecule.localeCompare(b.molecule));

  const ingKey = ingredients
    .map((i) => (i.strength ? `${i.molecule}:${i.strength}` : i.molecule))
    .join("+");

  const moleculesKey = ingredients.map((i) => i.molecule).join("+");
  const compositionKey = ingKey ? `${ingKey}|${dosageForm}|${releaseType}` : "";

  const ntiMolecules = ingredients
    .map((i) => i.molecule)
    .filter((m) => NTI_MOLECULES.has(m));

  return {
    ingredients,
    dosageForm,
    releaseType,
    compositionKey,
    moleculesKey,
    isNti: ntiMolecules.length > 0,
    ntiMolecules,
  };
}

/**
 * Parse pack size label from either dataset ("strip of 15 tablets", "bottle of 100 ml Syrup", "10's", "15 g")
 * into unitCount and a human-friendly unitLabel ("tab", "cap", "ml", "g", "vial", "sachet", "unit").
 */
export function parsePackSize(
  packLabel: string,
  dosageForm: DosageForm = "other"
): { unitCount: number; unitLabel: string } {
  const s = cleanUnicode(packLabel).toLowerCase().trim();

  const defaultLabelForForm = (form: DosageForm): string => {
    switch (form) {
      case "tablet":
        return "tab";
      case "capsule":
        return "cap";
      case "syrup":
        return "ml";
      case "drops":
        return "ml";
      case "cream":
        return "g";
      case "injection":
        return "vial";
      case "powder":
        return "sachet";
      default:
        return "unit";
    }
  };

  // PMBJP style: "10's", "15's", "6's"
  const apostrophe = s.match(/^(\d+)\s*'?s\b/);
  if (apostrophe) {
    const n = parseInt(apostrophe[1], 10);
    const label = dosageForm === "capsule" ? "cap" : dosageForm === "tablet" ? "tab" : defaultLabelForForm(dosageForm);
    return { unitCount: n > 0 ? n : 1, unitLabel: label };
  }

  // "strip of 15 tablets", "bottle of 120 tablets", "strip of 10 capsule sr"
  const countTab = s.match(/(\d+)\s*(?:tablets?|tabs?)\b/);
  if (countTab) {
    return { unitCount: Math.max(1, parseInt(countTab[1], 10)), unitLabel: "tab" };
  }
  const countCap = s.match(/(\d+)\s*(?:capsules?|caps?|softgels?|rotacaps?)\b/);
  if (countCap) {
    return { unitCount: Math.max(1, parseInt(countCap[1], 10)), unitLabel: "cap" };
  }
  const countSachet = s.match(/(\d+)\s*(?:sachets?|pouches?)\b/);
  if (countSachet) {
    return { unitCount: Math.max(1, parseInt(countSachet[1], 10)), unitLabel: "sachet" };
  }
  const countMl = s.match(/(\d+(?:\.\d+)?)\s*ml\b/);
  if (countMl) {
    const n = Math.round(parseFloat(countMl[1]));
    return { unitCount: Math.max(1, n), unitLabel: "ml" };
  }
  const countG = s.match(/(\d+(?:\.\d+)?)\s*(?:gm|gms|g)\b/);
  if (countG) {
    const n = Math.round(parseFloat(countG[1]));
    return { unitCount: Math.max(1, n), unitLabel: "g" };
  }
  const countVial = s.match(/(\d+)\s*(?:vials?|ampoules?|syringes?|injections?|pens?)\b/);
  if (countVial) {
    return { unitCount: Math.max(1, parseInt(countVial[1], 10)), unitLabel: "vial" };
  }
  const countUnit = s.match(/(?:of|pack\s*of|box\s*of|strip\s*of)\s*(\d+)\b/);
  if (countUnit) {
    return { unitCount: Math.max(1, parseInt(countUnit[1], 10)), unitLabel: defaultLabelForForm(dosageForm) };
  }

  return { unitCount: 1, unitLabel: defaultLabelForForm(dosageForm) };
}

/**
 * Safe savings calculation with divide-by-zero guard.
 */
export function computeUnitSavings(
  brandPerUnit: number,
  altPerUnit: number
): { amount: number; pct: number } {
  if (!Number.isFinite(brandPerUnit) || !Number.isFinite(altPerUnit) || brandPerUnit <= 0) {
    return { amount: 0, pct: 0 };
  }
  const diff = Math.max(0, brandPerUnit - altPerUnit);
  const pct = Math.round((diff / brandPerUnit) * 100);
  return { amount: diff, pct };
}

/**
 * Check whether a branded medicine and a Jan Aushadhi product are an exact therapeutic match
 * (same molecules, same strengths, compatible dosage form, same release type).
 * Requires every ingredient to have an explicit strength so strengthless entries don't false-match.
 */
export function isExactMatch(a: NormalizedComposition, b: NormalizedComposition): boolean {
  if (!a.compositionKey || !b.compositionKey) return false;
  if (a.ingredients.length === 0 || a.ingredients.length !== b.ingredients.length) return false;
  if (a.ingredients.some((i) => !i.strength) || b.ingredients.some((i) => !i.strength)) return false;
  return a.compositionKey === b.compositionKey;
}
