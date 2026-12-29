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
