// Curated salt -> therapeutic class map for the info-only "other medicines in the
// same class" section. Class definitions follow WHO ATC pharmacological subgroups
// (level 3/4), simplified to common Indian outpatient classes.
// High-risk groups are listed separately and never show alternatives.

export type DrugClass = {
  id: string;
  /** Human label, e.g. "Proton pump inhibitors" */
  label: string;
  /** WHO ATC code for the subgroup, for reference. */
  atc: string;
  salts: string[];
};

export const DRUG_CLASSES: DrugClass[] = [
  { id: "ppi", label: "Proton pump inhibitors", atc: "A02BC", salts: ["omeprazole", "pantoprazole", "rabeprazole", "esomeprazole", "lansoprazole", "dexlansoprazole", "ilaprazole"] },
  { id: "h2", label: "H2-receptor blockers", atc: "A02BA", salts: ["ranitidine", "famotidine", "nizatidine", "roxatidine"] },
  { id: "antiemetic", label: "Anti-sickness medicines (5-HT3 antagonists and prokinetics)", atc: "A04A / A03F", salts: ["ondansetron", "granisetron", "domperidone"] },
  { id: "antidiarrhoeal", label: "Antidiarrhoeals", atc: "A07D", salts: ["loperamide", "racecadotril"] },
  { id: "laxative", label: "Laxatives", atc: "A06A", salts: ["lactulose", "bisacodyl", "ispaghula", "polyethylene glycol"] },
  { id: "sulfonylurea", label: "Sulfonylureas (diabetes)", atc: "A10BB", salts: ["glimepiride", "gliclazide", "glipizide", "glibenclamide"] },
  { id: "dpp4", label: "DPP-4 inhibitors (diabetes)", atc: "A10BH", salts: ["sitagliptin", "vildagliptin", "linagliptin", "teneligliptin", "saxagliptin"] },
  { id: "sglt2", label: "SGLT2 inhibitors (diabetes)", atc: "A10BK", salts: ["dapagliflozin", "empagliflozin", "canagliflozin", "remogliflozin"] },
  { id: "vitamin-d", label: "Vitamin D", atc: "A11CC", salts: ["vitamin d3", "alfacalcidol", "calcitriol"] },
  { id: "statin", label: "Statins (cholesterol)", atc: "C10AA", salts: ["atorvastatin", "rosuvastatin", "simvastatin", "pravastatin", "pitavastatin", "lovastatin", "fluvastatin"] },
  { id: "fibrate", label: "Fibrates (triglycerides)", atc: "C10AB", salts: ["fenofibrate", "gemfibrozil", "bezafibrate"] },
  { id: "dhp-ccb", label: "Calcium channel blockers (dihydropyridines)", atc: "C08CA", salts: ["amlodipine", "cilnidipine", "nifedipine", "felodipine", "clinidipine", "benidipine", "lercanidipine", "lacidipine", "nitrendipine"] },
  { id: "ace", label: "ACE inhibitors (blood pressure)", atc: "C09AA", salts: ["ramipril", "enalapril", "lisinopril", "perindopril", "captopril", "fosinopril", "quinapril", "benazepril"] },
  { id: "arb", label: "Angiotensin receptor blockers (blood pressure)", atc: "C09CA", salts: ["telmisartan", "losartan", "olmesartan", "valsartan", "irbesartan", "candesartan", "azilsartan", "eprosartan"] },
  { id: "beta-blocker", label: "Beta blockers", atc: "C07AB", salts: ["metoprolol", "atenolol", "bisoprolol", "nebivolol", "propranolol", "carvedilol", "labetalol"] },
  { id: "thiazide", label: "Thiazide-type diuretics", atc: "C03A / C03BA", salts: ["hydrochlorothiazide", "chlorthalidone", "indapamide", "metolazone"] },
  { id: "nsaid", label: "Pain and fever medicines (paracetamol and NSAIDs)", atc: "N02BE / M01A", salts: ["paracetamol", "ibuprofen", "diclofenac", "aceclofenac", "nimesulide", "naproxen", "etoricoxib", "mefenamic acid", "ketorolac", "piroxicam", "indomethacin", "celecoxib", "etodolac", "loxoprofen"] },
  { id: "antifungal-azole", label: "Azole antifungals", atc: "J02AC / D01AC", salts: ["fluconazole", "itraconazole", "ketoconazole", "voriconazole", "clotrimazole"] },
  { id: "penicillin", label: "Penicillins", atc: "J01CA", salts: ["amoxicillin", "ampicillin", "cloxacillin"] },
  { id: "cephalosporin", label: "Cephalosporins", atc: "J01D", salts: ["cefixime", "cefpodoxime", "cefuroxime", "cephalexin", "cefadroxil", "cefaclor", "cefdinir", "ceftriaxone"] },
  { id: "macrolide", label: "Macrolide antibiotics", atc: "J01FA", salts: ["azithromycin", "clarithromycin", "erythromycin", "roxithromycin"] },
  { id: "fluoroquinolone", label: "Fluoroquinolone antibiotics", atc: "J01MA", salts: ["ciprofloxacin", "levofloxacin", "ofloxacin", "norfloxacin", "moxifloxacin", "prulifloxacin"] },
  { id: "antihistamine", label: "Antihistamines (allergy)", atc: "R06A", salts: ["cetirizine", "levocetirizine", "fexofenadine", "loratadine", "desloratadine", "chlorpheniramine", "hydroxyzine", "bilastine", "ebastine", "rupatadine", "pheniramine", "diphenhydramine"] },
  { id: "ltra", label: "Leukotriene receptor antagonists", atc: "R03DC", salts: ["montelukast", "zafirlukast"] },
  { id: "nasal-steroid", label: "Nasal corticosteroid sprays", atc: "R01AD", salts: ["fluticasone", "mometasone", "budesonide", "ciclesonide"] },
  { id: "alpha-blocker-bph", label: "Alpha blockers (prostate)", atc: "G04CA", salts: ["tamsulosin", "alfuzosin", "silodosin"] },
  { id: "bph-5ari", label: "5-alpha reductase inhibitors (prostate)", atc: "G04CB", salts: ["finasteride", "dutasteride"] },
  { id: "pde5", label: "PDE5 inhibitors", atc: "G04BE", salts: ["sildenafil", "tadalafil"] },
  { id: "antiglaucoma", label: "Glaucoma eye drops", atc: "S01ED / S01EE", salts: ["timolol", "latanoprost", "bimatoprost", "brimonidine", "dorzolamide", "travoprost"] },
  { id: "muscle-relaxant", label: "Muscle relaxants", atc: "M03BX", salts: ["chlorzoxazone", "tizanidine", "thiocolchicoside", "tolperisone", "methocarbamol"] },
  { id: "gout", label: "Uric-acid-lowering medicines (gout)", atc: "M04AA", salts: ["allopurinol", "febuxostat"] },
  { id: "ssri", label: "SSRI antidepressants", atc: "N06AB", salts: ["escitalopram", "sertraline", "fluoxetine", "paroxetine", "fluvoxamine", "citalopram"] },
  { id: "triptan", label: "Triptans (migraine)", atc: "N02CC", salts: ["sumatriptan", "rizatriptan", "naratriptan", "zolmitriptan"] },
  { id: "vertigo", label: "Medicines used for vertigo", atc: "N07CA", salts: ["betahistine", "cinnarizine", "flunarizine", "prochlorperazine"] },
];

/**
 * High-risk groups where alternatives are never shown: anticoagulants, antiepileptics,
 * thyroid medicines, lithium, digoxin, immunosuppressants, plus other narrow
 * therapeutic index or high-risk drugs.
 */
export const HIGH_RISK_SALTS = new Set<string>([
  // anticoagulants / antithrombotics
  "warfarin", "acenocoumarol", "nicoumalone", "heparin", "enoxaparin", "dalteparin", "dabigatran", "dabigatran etexilate",
  "rivaroxaban", "apixaban", "fondaparinux", "streptokinase",
  // antiepileptics
  "phenytoin", "fosphenytoin", "carbamazepine", "oxcarbazepine", "valproate", "divalproex", "levetiracetam", "lamotrigine",
  "phenobarbitone", "phenobarbital", "lacosamide", "clobazam", "topiramate", "zonisamide", "brivaracetam", "vigabatrin",
  "ethosuximide", "primidone",
  // thyroid
  "levothyroxine", "carbimazole", "methimazole", "propylthiouracil", "liothyronine",
  // lithium, digoxin, theophylline
  "lithium", "digoxin", "theophylline",
  // immunosuppressants
  "tacrolimus", "cyclosporine", "mycophenolate", "mycophenolate mofetil", "azathioprine", "sirolimus", "everolimus", "methotrexate",
  // other high-risk: insulin, opioids, antipsychotics, clozapine
  "insulin", "clozapine", "morphine", "fentanyl", "tramadol", "buprenorphine",
]);

const SALT_TO_CLASS = new Map<string, DrugClass>();
for (const c of DRUG_CLASSES) for (const s of c.salts) SALT_TO_CLASS.set(s, c);

/** Molecules from a composition key like "atorvastatin:10mg|tablet|ir". */
export function moleculesFromCompositionKey(key: string): string[] {
  const ing = key.split("|")[0] ?? "";
  if (!ing) return [];
  return ing
    .split("+")
    .map((p) => p.split(":")[0].trim())
    .filter(Boolean);
}

export type ClassLookup =
  | { show: false; reason: "combination" | "high-risk" | "nti" | "unclassified" | "no-peers" }
  | { show: true; drugClass: DrugClass; salt: string; peers: string[] };

/**
 * Decide whether the alternatives section applies to a medicine.
 * Only single-salt medicines in a curated class qualify, and never NTI / high-risk ones.
 */
export function lookupDrugClass(compositionKey: string, isNti: boolean, ntiMolecules: string[] = []): ClassLookup {
  const mols = moleculesFromCompositionKey(compositionKey);
  if (isNti || ntiMolecules.length > 0) return { show: false, reason: "nti" };
  if (mols.some((m) => HIGH_RISK_SALTS.has(m) || m.startsWith("insulin"))) return { show: false, reason: "high-risk" };
  if (mols.length !== 1) return { show: false, reason: "combination" };
  const salt = mols[0];
  const drugClass = SALT_TO_CLASS.get(salt);
  if (!drugClass) return { show: false, reason: "unclassified" };
  const peers = drugClass.salts.filter((s) => s !== salt);
  if (peers.length === 0) return { show: false, reason: "no-peers" };
  return { show: true, drugClass, salt, peers };
}
