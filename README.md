# MedSaver — Indian Medicine Price Scanner & Jan Aushadhi Index

[![Live Demo](https://img.shields.io/badge/Live-medsaver.netlify.app-22c55e?style=for-the-badge)](https://medsaver.netlify.app)
[![Next.js 16](https://img.shields.io/badge/Next.js-16_App_Router-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Blender 4.2](https://img.shields.io/badge/Blender_4.2-Cycles_Pipeline-f5792a?style=for-the-badge&logo=blender&logoColor=white)](https://www.blender.org/)

**Live site:** [https://medsaver.netlify.app](https://medsaver.netlify.app)

![MedSaver Desktop Hero](docs/screenshots/v7-hero-desktop-dark.png)

---

## Scroll-Driven Capsule Dissection

As you scroll, a Blender 4.2 Cycles-rendered capsule rotates, splits open to expose the Paracetamol molecule, and drops the branded vs. Jan Aushadhi unit prices side by side — running at 60 FPS with **0 WebGL contexts** on initial load.

![MedSaver Scroll Story](docs/media/scroll-story.gif)

*Prefer crisp HD video? Watch [docs/media/scroll-story.mp4](docs/media/scroll-story.mp4).*

---

## The Problem & Solution

In India, branded medicines with the exact same active pharmaceutical ingredient (salt), strength, and dosage form frequently cost **2× to 5× more** than government-backed **PMBJP Jan Aushadhi** generics — yet patients and families at the chemist counter have no fast way to check the per-tablet equivalent.

**MedSaver** indexes **246,064 Indian branded medicines** against **2,439 official PMBJP Jan Aushadhi SKUs**. Type any brand or salt (even with typos like `paracetmol` or `pan 40`) to see:
- Exact same-molecule per-unit price comparison (e.g. Dolo 650 at ₹2.28/tab vs. Jan Aushadhi #511 at ₹0.94/tab — **59% lower**)
- Cheapest same-composition branded alternatives
- Monthly & yearly family savings in the **My Medicines** calculator, complete with a shareable PNG savings card
- Strict clinical safety guards (release-type matching & narrow-therapeutic-index cautions)

---

## Features

- **Typo-tolerant scanner search:** PostgreSQL `pg_trgm` fuzzy matching + prefix indexing across 246k brands and salt compositions, with sub-second response times.
- **Clinical matching rules:** Matches strictly on normalized salt composition, strength, dosage form, and release type (sustained/extended/controlled release is never matched to immediate release).
- **NTI cautions:** Automatically flags Narrow Therapeutic Index molecules (such as levothyroxine, warfarin, phenytoin, lithium, digoxin) with a prominent doctor-consultation warning.
- **My Medicines calculator:** Track recurring family prescriptions, view monthly/yearly spend and savings, interact with a Blender-modeled 3D weekly pillbox, and export a shareable PNG card (`/api/share-card`).
- **Community price feedback:** Accessible **"Report wrong price"** modal on `/medicine/[slug]` and `/generic/[code]` backed by Postgres, Zod-style validation, honeypot spam protection, IP-hashed rate limiting, and a token-protected `/admin/reports` review queue.
- **Privacy-friendly self-hosted analytics:** Cookie-free `navigator.sendBeacon` tracking into Postgres (`page_views`) with daily-rotating salted hashes (zero raw IPs stored), DNT + bot filtering, Netlify geo country headers, a token-protected `/admin/stats` dashboard with a 30-day SVG chart, and a real weekly counter in the footer.
- **Government ceiling prices (NPPA):** Medicine and Jan Aushadhi pages show the official NPPA ceiling price for price-controlled (scheduled) formulations, e.g. "Govt ceiling price ₹2.05 per tablet (NPPA, 25 Mar 2026)", with a link to the gazette order. If a listing's per-unit price is above the ceiling plus 5% GST, a subtle note says our price data may be outdated and links to "Report wrong price". Data: 911 rows from the March 2026 NPPA orders (NLEM 2022/2015/2011) plus later revisions; refresh with `bash scripts/nppa/refresh-nppa.sh` (monthly, manual — `vercel.json` crons do not run on Netlify).
- **Other medicines in the same class (info only):** On single-salt medicine pages, a clearly warned section lists other salts in the same therapeutic class (curated WHO ATC-style groups such as PPIs, statins, ARBs, NSAIDs/antipyretics, antihistamines, DPP-4 inhibitors, macrolides), each linking to the cheapest Jan Aushadhi product for that salt when one exists. No price or savings comparison is shown, and the section is hidden for NTI and other high-risk groups (anticoagulants, antiepileptics, thyroid, lithium, digoxin, immunosuppressants, insulin) and for combinations.
- **Dark & Light themes:** Night-vision optical scanner dark mode plus a high-contrast light mode for readability at the chemist counter.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework** | Next.js 16 (App Router, Turbopack), React 19, TypeScript 5 |
| **Styling** | Tailwind CSS v4, custom CSS tokens (dark/light themes) |
| **Database & Search** | Neon PostgreSQL, Drizzle ORM, `pg_trgm` GIN fuzzy indexes |
| **3D & Media Pipeline** | Blender 4.2 (Python-scripted Cycles & GLB export), Three.js, ffmpeg |
| **Testing** | Vitest (83 unit/route tests), Playwright live E2E & performance audits |
| **Hosting** | Netlify (Next.js Runtime v5, serverless functions, geo headers) |

---

## Data Pipeline & Matching Rules

1. **Official PMBJP Catalog (2,439 products):** Ingested from the Pharmaceuticals & Medical Devices Bureau of India (PMBI) price list with official codes, pack sizes, and MRPs.
2. **Indian Branded Catalog (246,064 active medicines):** Normalized and bulk-ingested via `src/ingest/run.ts` into PostgreSQL with GIN trigram indexes on brand name and salt composition.
3. **Deterministic Composition Normalizer (`src/lib/normalizer.ts`):**
   - Canonicalizes salt synonyms, strengths, and multi-salt combinations into a deterministic `compositionKey`.
   - Extracts `dosageForm` (tablet, capsule, syrup, injection, cream, drops, etc.) and `releaseType` (`ir`, `sr`, `er`, `cr`, `dr`).
   - Only links a branded medicine to a PMBJP generic when **salt + strength + dosage form + release type** all match exactly.
4. **NTI Detection:** Tags Narrow Therapeutic Index drugs during ingest so caution banners render server-side with zero layout shift.

---

## Blender to Web Pipeline

All 3D pharmaceutical assets are procedurally modeled and shaded in **Blender 4.2** via reproducible Python scripts in `art/blender/`:

- **`art/blender/build_medsaver_assets.py` & `build_pillbox_asset.py`:** Build the split gelatin capsule (deep gold lacquer cap, translucent phosphor-green body with 74 internal granules), tablets, foil blister pack, and weekly pill organizer. Exported as compact glTF/GLB assets (`capsule-hero.glb` 45 KB, `pharma-props.glb` 67 KB, `pillbox-weekly.glb` 34 KB) for interactive Three.js views.
- **`art/blender/render_homepage_media.py`:** Renders Cycles studio lighting with real glass refraction and OpenImageDenoise:
  - **Hero loop:** 96 tightly-framed 768×720 Cycles frames composited onto dark & light radial backgrounds and encoded via `ffmpeg` to **135 KB MP4 / 162 KB WebM** plus a **10 KB WebP LCP poster**.
  - **Scroll story:** 96 Cycles frames (960×600 WebP) scrubbed smoothly on a 2D `<canvas>` as the user scrolls, keeping interactive WebGL one click away behind **"Inspect in 3D"**.

---

## Performance Story

The initial 3D redesign ran multiple live WebGL scenes, a shader background, and real-time glass transmission shaders simultaneously — causing visible lag even on an Apple M3 MacBook. Across two measured optimization passes (`scripts/perf-audit.mjs`):

### Pass 1 (v4 → v5): Managed WebGL & Single-Pass Materials
- Eliminated simultaneous GPU loops (only the visible scene renders; off-screen scenes pause).
- Replaced the animated WebGL shader background with a zero-cost CSS radial gradient and simplified live glass materials.
- **Desktop home idle FPS:** `1.9 FPS` → `60 FPS`
- **Desktop home TBT:** `9,629 ms` → `752 ms`

### Pass 2 (v5 → v6): Pre-Rendered Blender Cycles on the Home Page
Replaced default homepage WebGL with the Blender Cycles video loop and 96-frame scroll canvas (keeping live Three.js lazy-loaded on demand):

| Metric (Desktop `/`, `scripts/perf-audit.mjs`) | Before (v5) | After (v6) | Change |
| --- | ---: | ---: | ---: |
| **WebGL Contexts (default load)** | 3 | **0** | −100% |
| **Total Blocking Time (TBT)** | 1,002 ms | **59 ms** | −94% |
| **JavaScript Transferred** | 379 KB | **181 KB** | −52% |
| **JavaScript Decoded** | 1,525 KB | **642 KB** | −58% |
| **LCP** | 976 ms | **748 ms** | −23% |
| **Max INP** | 56 ms | **16 ms** | −71% |
| **Idle Script Time** | 85 ms | **7 ms** | −92% |
| **JS Heap** | 10.8 MB | **6.4 MB** | −41% |

---

## Screenshots

| Light Mode (Desktop) | Mobile Hero (390px) |
| :---: | :---: |
| ![Light Mode Desktop](docs/screenshots/v7-hero-desktop.png) | ![Mobile Hero](docs/screenshots/v7-hero-mobile.png) |

| Report Wrong Price Modal | Cookie-Free Self-Hosted Analytics (`/admin/stats`) |
| :---: | :---: |
| ![Report Modal](docs/screenshots/v7-report-modal.png) | ![Admin Stats](docs/screenshots/v7-admin-stats.png) |

---

## Local Setup

### Prerequisites
- Node.js 20+
- PostgreSQL 15+ with `pg_trgm` extension enabled

### Steps
```bash
git clone https://github.com/Danish-Osahan/medsaver.git
cd medsaver
npm install

# Configure environment
cp .env.example .env.local
# Set DATABASE_URL and ADMIN_TOKEN in .env.local

# Enable pg_trgm, push Drizzle schema, and ingest datasets
psql "$DATABASE_URL" -c "CREATE EXTENSION IF NOT EXISTS pg_trgm;"
npm run db:push
npm run db:seed

# Run tests, typecheck, and dev server
npm run typecheck
npm test
npm run dev
```

---

## Project Structure

```text
art/blender/          # Reproducible Blender 4.2 Python modeling & Cycles render scripts
data/sources/         # Official PMBJP JSON & compressed Indian medicine CSV
docs/
  DATA_SOURCES.md     # Dataset provenance, licensing & caveats
  media/              # Scroll-story GIF & MP4 for README
  screenshots/        # Verified desktop, mobile, modal & admin screenshots
public/
  media/              # Pre-rendered Cycles hero videos/posters & 96 scroll frames
  models/             # Compact GLB props for interactive Three.js views
scripts/              # Playwright E2E verification & performance audit scripts
src/
  app/                # Next.js 16 App Router pages & API routes (/medicine, /generic, /calculator, /admin)
  components/         # Scanner search, Cycles hero/scroll stages, 3D pill stacks & pillbox, report modal, beacon
  db/schema.ts        # Drizzle PostgreSQL schema (medicines, jan_aushadhi_products, price_reports, page_views)
  ingest/             # Catalog ingestion & PubChem CID backfill pipeline
  lib/                # Composition normalizer, savings math, rate limiter, report validation, analytics hashing
```

---

## Data Sources & Disclaimer

- **Informational only:** MedSaver is not medical advice. Equivalent listings share the same active molecule, strength, dosage form, and release type, but patients should always consult a qualified doctor or pharmacist before switching medications — especially for Narrow Therapeutic Index (NTI) drugs.
- **Dataset provenance & licensing caveat:** Official Jan Aushadhi prices come from PMBI (`janaushadhi.gov.in`). The 246k branded catalog comes from the MIT-licensed community repository `junioralive/Indian-Medicine-Dataset`, whose underlying prices are widely believed to originate from Indian e-pharmacy listings. See [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) for full details and commercial-use guidance.

---

## Author

**Danishpreet Singh** — React & React Native Developer (Amritsar, India)

- Portfolio: [danishosahan.netlify.app](https://danishosahan.netlify.app/)
- LinkedIn: [linkedin.com/in/danishosahan](https://www.linkedin.com/in/danishosahan/)
- GitHub: [github.com/Danish-Osahan](https://github.com/Danish-Osahan)
