# Data Sources & Licence Status

MedSaver combines two primary datasets plus PubChem chemical structure data.

## 1. PMBJP (Jan Aushadhi) Official Product List
- **File:** `data/sources/janaushadhi.json` (2,439 products)
- **Source:** Pharmaceuticals & Medical Devices Bureau of India (PMBI) — [pmbi.co.in](https://janaushadhi.gov.in/)
- **Licence / Status:** Public Indian government price list published by PMBI (Department of Pharmaceuticals, Government of India) for consumer awareness.
- **Usage:** Official Jan Aushadhi product names, PMBJP codes, pack sizes, and MRPs.

## 2. Indian Branded Medicine Catalog
- **File:** `data/sources/indian_medicines.csv.gz` (246,064 active branded medicines, trimmed of prose columns and gzipped to ~5.9 MB; reproducible via `scripts/download-dataset.sh`)
- **Source:** [junioralive/Indian-Medicine-Dataset](https://github.com/junioralive/Indian-Medicine-Dataset) (`DATA/updated_indian_medicine_data.csv`)
- **GitHub Repository Licence:** MIT License (as declared in the upstream GitHub repository).
- **Provenance & Caveat (for review before commercial launch):** While the GitHub repository is published under the MIT License, the underlying brand prices and descriptions in community "A–Z Indian Medicine" datasets are widely believed to have been originally scraped from Indian e-pharmacy listings (such as Tata 1mg). Before any commercial or high-traffic public deployment, review whether to keep this dataset for informational reference or replace/augment it with an officially licensed pharmacy catalog or NPPA ceiling-price feed.

## 3. Curated Reference Comparisons
- **File:** `data/sources/prices.csv` (7 popular reference comparisons)
- **Usage:** Curated comparison rows for legacy `/drug/[slug]` pages; Jan Aushadhi rows are automatically overridden with official PMBJP MRPs during ingest.

## 4. Molecular Structures (2D & 3D)
- **Source:** [PubChem](https://pubchem.ncbi.nlm.nih.gov/) (NCBI / US National Library of Medicine — public domain).
- **Usage:** 2D PNG structures loaded lazily by default; 3D SDF conformers fetched on user tap via 3Dmol.js.

## 5. NPPA Ceiling Prices (Scheduled Formulations, DPCO 2013 / NLEM)
- **File:** `data/sources/nppa_ceiling_prices.json` (911 rows) and `data/sources/nppa_revisions.json` (later revisions). Loaded into the `nppa_ceiling_prices` table (~400 kB including index).
- **Source:** National Pharmaceutical Pricing Authority, [nppa.gov.in](https://nppa.gov.in/) (the old nppaindia.nic.in domain no longer responds). Orders are listed at [Circulars / Orders](https://nppa.gov.in/en/view_more).
  - NLEM 2022, 767 formulations, S.O. 1575(E), 25 Mar 2026, effective 1 Apr 2026: [PDF](https://nppa.gov.in/storage/uploads/tender/0fd8be342c35d5a46a13b281cadc5e4f.pdf)
  - NLEM 2015, 138 formulations, S.O. 1581(E), 25 Mar 2026: [PDF](https://nppa.gov.in/storage/uploads/tender/0d883ca9b600c8a13cec452376176fc4.pdf)
  - NLEM 2011, 6 formulations, S.O. 1582(E), 25 Mar 2026: [PDF](https://nppa.gov.in/storage/uploads/tender/99a121ab98c1267e155d9cdbac87a654.pdf)
  - Later revisions applied (10 rows): S.O. 2681(E) 27 May 2026 (Benzathine benzylpenicillin 6 lac units), S.O. 3004(E), 3005(E), 3006(E) 11 Jun 2026 (Carboplatin, Cisplatin, Anti-tetanus immunoglobulin, BCG / Measles / Measles-Rubella vaccines), S.O. 3715(E) 8 Jul 2026 (Anti-rabies immunoglobulin 300 IU/ml), S.O. 6001(E) 2 Nov 2026 (Oxaliplatin 5 mg/ml, 10 ml vial).
- **Licence / Status:** Official Government of India gazette notifications, published for public information.
- **Fields:** formulation, salts (normalized), strength, dosage form and strength text, unit, price unit (tablet/capsule/ml/g/vial/dose/pack), ceiling price per unit excluding GST, S.O. number and date, source URL, computed `composition_key`.
- **Matching:** Each row is converted to the same canonical `composition_key` (salt + strength + dosage form + release type) used for Jan Aushadhi matching, with a small list of NPPA spelling fixes (e.g. "Acetylsalicylic acid" → aspirin, "5-aminosalicylic acid" → mesalazine, "Tazobactam" → tazobactum). A ceiling is shown only when the key matches exactly. If several NPPA rows share a key with different prices (pack-specific injection prices, MDI vs DPI inhalers), nothing is shown rather than a possibly wrong price. Prices are compared only when the notified unit matches the catalog unit (per tablet, capsule, ml, g, vial).
- **Coverage (Dec 2026):** 626 of 841 distinct NPPA keys occur in the brand catalog. 49,513 of 246,064 branded medicines (20.1%) show a ceiling price; 378 more share a key with ambiguous prices and show nothing. 300 of 2,439 Jan Aushadhi products show one. Of 48,552 comparable branded listings, 16,286 (33.5%) are priced above the ceiling plus 5% GST; the median brand price is 0.97× the ceiling.
- **Caveats:** Ceiling prices exclude GST, while MRPs include it, so the "above ceiling" note compares against ceiling + 5% GST. Brand prices come from the community dataset and may be outdated; the note says so and links to "Report wrong price". Manufacturer-specific "separate ceiling price" orders (e.g. special IV packs, dual-chamber bags) are not included.
- **Refresh (monthly, manual):** `bash scripts/nppa/refresh-nppa.sh` downloads the PDFs, parses them with poppler-utils, rebuilds the JSON, applies `nppa_revisions.json`, and loads the local DB (`--both` also loads Neon; `--json-only` skips loading). `npx tsx scripts/nppa/load-nppa.ts` loads the committed JSON only. Every April NPPA publishes new WPI-revised orders: update the URLs in the script, then check the orders page for later revisions. Note: the cron in `vercel.json` does not run on Netlify, so there is no automatic schedule; run the script monthly (or after new NPPA orders).

## 6. Therapeutic Class Map (curated)
- **File:** `src/lib/drug-classes.ts`. A curated salt → class map for common outpatient classes, following WHO ATC pharmacological subgroups (ATC codes stored for reference). Used only for the info-only "Other medicines in the same class" section. High-risk groups (anticoagulants, antiepileptics, thyroid drugs, lithium, digoxin, immunosuppressants, insulin, opioids) and any NTI-flagged medicine never show this section.
