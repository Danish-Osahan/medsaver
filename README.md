# MedSaver

**Search a branded medicine, see the same-molecule generics and Jan Aushadhi options, and find out how much you could save.**

MedSaver is a web app for people in India who pay out of pocket for medicine. You search for a branded drug by brand or molecule name. It then shows the same-molecule alternatives (other brands, generics and the Jan Aushadhi product), compares prices per tablet, and calculates the savings. To show that the alternatives contain the same active ingredient, it renders an interactive 3D structure of the molecule from PubChem.

It only shows prices and equivalence. It does not give medical advice.

## Features

- **Search with autocomplete**: a debounced search box on the home page calls `/api/search`, which matches brand names, molecule names and Jan Aushadhi products in Postgres (case-insensitive `ILIKE` matching through Drizzle ORM).
- **Drug comparison page** (`/drug/[slug]`): shows the reference branded drug next to its same-molecule alternatives, with pack MRP and per-tablet price, a "You could save" amount and percentage, and price-comparison bars.
- **Jan Aushadhi product pages** (`/generic/[code]`): details for products from the official PMBJP (Jan Aushadhi) catalog, with matching alternatives.
- **3D molecule viewer**: 3Dmol.js is lazy-loaded in the browser and renders the structure for each PubChem CID. Combination drugs show one viewer per component molecule.
- **Guess the Molecule** (`/play`): a mini-game where you identify molecules. It tracks your streak and best streak (saved in `localStorage`) and lets you share your best streak.
- **Data ingestion pipeline**: reads the official Jan Aushadhi product list (`data/sources/janaushadhi.json`, about 2,400 products) and a curated brand/generic price list (`data/sources/prices.csv`). It resolves molecules to PubChem CIDs, upserts drugs and brands into Postgres, and logs each run in an `ingest_runs` table. You can run it from the command line (`npm run ingest`) or through `/api/cron/ingest`, which is scheduled daily at 02:00 by Vercel Cron (`vercel.json`) and protected by `CRON_SECRET`.
- **UI**: an animated WebGL mesh-gradient hero (`@paper-design/shaders-react`), count-up numbers, a mascot, and dark mode.

## Tech stack

- Next.js 16 (App Router, route handlers, server components) + React 19
- TypeScript
- Tailwind CSS 4
- PostgreSQL (Neon-compatible pooled connections) with Drizzle ORM and Drizzle Kit
- 3Dmol.js for 3D molecule rendering, with structures from the PubChem PUG REST API
- `@paper-design/shaders-react` for the hero background
- Vercel Cron for scheduled ingestion

## Getting started

```bash
npm install
```

Create `.env.local` in the project root (it is git-ignored):

```bash
DATABASE_URL=postgres://user:password@host/dbname
CRON_SECRET=optional_secret_for_the_cron_route
```

Create the tables, load the data, then start the dev server:

```bash
npm run db:push        # create/update tables from src/db/schema.ts
npm run ingest         # load Jan Aushadhi + price data and resolve PubChem CIDs
npm run dev            # http://localhost:3000
```

Other scripts:

```bash
npm run build          # production build
npm run start          # serve the production build
npm run lint           # ESLint
npm run backfill:cids  # resolve missing PubChem CIDs
```

## Project structure

```
src/app/            Pages (home, drug/[slug], generic/[code], play) and API routes (search, cron/ingest)
src/components/     Molecule viewer, shader hero, count-up, mascot
src/db/schema.ts    Drizzle schema: drugs, brands, jan_aushadhi_products, ingest_runs
src/ingest/         Ingestion pipeline, PubChem CID lookup, CLI scripts
src/lib/            Database client, drug queries and savings logic, composition parsing
data/sources/       Jan Aushadhi product list (JSON) and curated price list (CSV)
docs/mockup.html    Early UI mockup
PRD.md              Product requirements document
```

## Data sources

- Jan Aushadhi prices come from the official PMBJP product list.
- Molecule structures come from PubChem.
- Branded and generic MRPs are curated.
