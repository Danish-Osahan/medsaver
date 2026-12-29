# MedSaver

**Live:** https://medsaver.netlify.app (Netlify + Neon Postgres)

Compare Indian branded medicines with same-molecule **Jan Aushadhi (PMBJP)** generic equivalents and calculate your family's monthly and yearly savings.

## Features

- **Wide Indian Medicine Coverage:** 246,000+ active Indian branded medicines auto-matched against 2,439 official PMBJP Jan Aushadhi products by normalized active molecule(s), exact strength, dosage form, and release type (SR/ER/XR/PR never matched to IR).
- **Forgiving, Typo-Tolerant Search:** Powered by PostgreSQL `pg_trgm` GIN indexes with spelling-variant handling (`paracetmol`, `Dolo-650`, `amoxycillin`/`amoxicillin`, `dolo 650 tablet`), ranked exact brand > prefix > salt > fuzzy, accessible keyboard-navigable combobox, and API rate limiting.
- **My Medicines Savings Calculator (`/calculator`):** Add 1–10 regular medicines with daily doses to see monthly and yearly branded spend vs Jan Aushadhi spend and total savings. Saved locally in `localStorage` (no login).
- **Safety & Clinical Guardrails:** Narrow Therapeutic Index (NTI) cautions for sensitive molecules (levothyroxine, warfarin, phenytoin, lithium, carbamazepine, digoxin, tacrolimus, cyclosporine, valproate, theophylline), descriptive language only, source attribution, and last-updated dates.
- **Lightweight Molecule Viewer:** Defaults to fast 2D PubChem PNGs and loads interactive 3D structures (3Dmol.js) only on tap.

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4
- **Database:** PostgreSQL 17 (Neon-compatible) + Drizzle ORM + `pg_trgm`
- **Testing & CI:** Vitest + GitHub Actions (`typecheck`, `lint`, `test`, `build`)

## Quick Start (Local Development)

1. **Prerequisites:** Node.js 20+ and PostgreSQL 15+ with the `pg_trgm` extension.

2. **Configure environment:**
   ```bash
   cp .env.example .env.local
   # Edit DATABASE_URL and CRON_SECRET in .env.local
   ```

3. **Create the database & enable `pg_trgm`:**
   ```bash
   createdb medsaver
   psql -d medsaver -c "CREATE EXTENSION IF NOT EXISTS pg_trgm;"
   ```

4. **Install dependencies, push schema, and seed the full database in one go:**
   ```bash
   npm install
   npm run db:push
   npm run db:seed
   ```
   `npm run db:seed` ingests all 2,439 PMBJP products, curated comparisons, and 246,064 active branded medicines from `data/sources/` (~45 seconds locally).

5. **Run the app:**
   ```bash
   npm run dev
   ```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build (works without a live DB) |
| `npm run lint` | ESLint check |
| `npm run typecheck` | TypeScript strict check (`tsc --noEmit`) |
| `npm test` | Run Vitest unit tests |
| `npm run db:push` | Push Drizzle schema & GIN indexes to Postgres |
| `npm run db:seed` | Ingest PMBJP + 246k brands and auto-match |
| `SEED_PROFILE=lite npm run db:seed` | Same, then trim to ~142k brands (every Jan Aushadhi match + well-known unmatched brands) so the DB fits under Neon's 100 MB unclaimed cap (~82 MB) |

## Data Sources & Licences

See [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md) for full dataset details, licences, and provenance notes.

## Disclaimer

MedSaver is **informational only**. It compares medicines that list the same active ingredient, strength, dosage form, and release profile. Prices are reference MRPs and may vary. This is not medical advice — always consult a qualified doctor or pharmacist before changing any medicine.
