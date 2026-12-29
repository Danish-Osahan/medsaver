# MedSaver — Product Requirements Document

**Owner:** Danishpreet Singh
**Status:** Draft v1
**Last updated:** 2026-07-22
**Type:** Portfolio / side project (2-week MVP)

---

## 1. Summary

MedSaver is a web app that stops Indians from overpaying for medicine. A user searches any branded drug; MedSaver shows its official government ceiling price, the identical generic alternatives (same molecule), the Jan Aushadhi option, and exactly how much money they save by switching.

To make the "it's literally the same drug" point undeniable, MedSaver renders the actual molecular structure of the active ingredient — the branded pill and the ₹8 generic share the same molecule, shown on screen.

It is **descriptive, not advisory** — it shows prices and equivalence, never prescribes or recommends treatment.

**One-line pitch:** "Search a branded medicine, see the same-molecule generic and how much you save."

---

## 2. Problem

Indians routinely pay 2–10× more for branded medicines when a chemically identical generic exists at a government-capped price. The information exists in public datasets (NPPA ceiling prices, Jan Aushadhi product lists) but is not searchable in a way a normal person can use at the pharmacy counter.

Concrete pains:
- No easy "is there a cheaper identical version of this exact drug?" lookup.
- People don't trust that a generic is truly the same — no proof shown.
- Government ceiling prices are buried in PDFs/spreadsheets.
- Doctors/pharmacists often default to branded.

**Why now:** Jan Aushadhi network is expanding, generic-substitution policy is active, and health costs are rising — but consumer-facing tooling is near zero.

---

## 3. Goals & non-goals

### Goals (MVP)
- Search a branded drug and instantly see its molecule, ceiling price, and cheaper same-molecule alternatives.
- Show a clear, honest savings number.
- Prove equivalence visually by rendering the active molecule (2D always, 3D on demand).
- Let a user track a drug and get alerted when a cheaper option/price appears.
- Ship a live, shareable URL with production-quality UX.

### Non-goals (out of scope for MVP)
- Buying/ordering medicine or pharmacy integration.
- Medical advice, dosage guidance, or treatment recommendations.
- Prescription upload/OCR.
- Doctor/pharmacy accounts or B2B features.
- Non-Indian markets.
- Native mobile app (web is responsive/PWA-capable; native later).

---

## 4. Target users

| Persona | Description | Primary need |
|---|---|---|
| **Cost-conscious patient (primary)** | Anyone with a prescription paying out of pocket | "Is there a cheaper identical version, and how much do I save?" |
| **Caregiver** | Buying regular meds for family/elders | Track recurring meds + price alerts |
| **Recruiter (demo audience)** | Evaluating Danish's full-stack ownership | Credible, live, data + pipeline-driven product in 2 min |

---

## 5. Key user stories

1. As a user, I search a branded drug by name (with autocomplete).
2. As a user, I see the drug's active molecule, its NPPA ceiling price, and manufacturer.
3. As a user, I see same-molecule generics + the Jan Aushadhi option, each with price and savings.
4. As a user, I see the rendered molecular structure and understand branded == generic.
5. As a user, I open an interactive 3D view of the molecule.
6. As a user, I sign in and track a drug to get alerted when a cheaper option/price appears.
7. As a user, I share a read-only comparison link.

---

## 6. Functional requirements

### 6.1 Search & catalog
- Autocomplete search over brand names and molecules.
- Postgres full-text / trigram search; debounced API.
- Result resolves brand → molecule(s) → all brands/generics sharing that molecule.

### 6.2 Drug detail / comparison
- Header: brand name, molecule(s), manufacturer, ceiling price, pack unit.
- Savings block: max savings amount + %.
- Same-molecule alternatives list (generic + Jan Aushadhi), each with price and savings.
- Price-comparison bars (branded vs alternatives).
- Handle combination drugs: list each component molecule.

### 6.3 Molecule visualization
- **2D structure** (always, fast): PubChem 2D image or RDKit-JS render for each active molecule.
- **3D interactive** (on demand, lazy-loaded): 3Dmol.js ball-and-stick from PubChem 3D SDF/CID.
- Same molecule rendered for branded and generic to demonstrate equivalence.
- Graceful fallback: if PubChem has no structure, show molecule name only.

### 6.4 Data ingestion pipeline (backend core)
- Scheduled job (Vercel Cron) ingests:
  - NPPA ceiling-price dataset (source files → parse → normalize).
  - Jan Aushadhi product list.
- Resolve each molecule to a PubChem CID (cached) for structure rendering.
- Normalize into brand / molecule / price graph. Idempotent upserts.
- Defensive parsing; log ingestion runs; flag stale/missing records.

### 6.5 Auth
- Email magic-link (passwordless). Protected routes for tracking/alerts.

### 6.6 Alerts
- User tracks a drug; daily cron checks for cheaper alternative or ceiling-price change; email via Resend.
- Alert history visible.

### 6.7 Shareable comparison
- Read-only public link of a comparison (no PII). Revocable.

---

## 7. Data sources

| Source | Use | Access | Notes |
|---|---|---|---|
| **NPPA ceiling prices** | Official max price per scheduled drug | Free / open (data.gov.in + NPPA site) | Files need parsing/normalizing |
| **Jan Aushadhi product list** | Generic product + MRP | Free / open (PMBJP) | Generic equivalents + price |
| **PubChem PUG REST** | Molecule → CID, 2D image, 3D SDF | Free, no auth | Structure rendering + equivalence |

All real, free, legal. No scraping of pharmacy/e-commerce portals.

---

## 8. Tech architecture

- **Framework:** Next.js (App Router) + TypeScript
- **Styling:** Tailwind CSS + shadcn/ui
- **Auth:** Auth.js (email magic-link)
- **DB:** Postgres (Neon or Supabase) + Drizzle ORM
- **Jobs:** Vercel Cron (NPPA/JanAushadhi ingest, alert eval, CID resolution)
- **Email:** Resend
- **Charts:** lightweight bars (dataviz specs) / Recharts
- **Molecule:** PubChem PUG REST + 3Dmol.js (3D, dynamic import) + 2D image fallback
- **Motion:** anime.js (micro-interactions, count-up, stagger) + `@paper-design/shaders-react` (hero)
- **Hosting:** Vercel

### Data model (initial)

```
users        (id, email, created_at)
molecules    (id, name, composition, pubchem_cid nullable, updated_at)
brands       (id, name, manufacturer, is_generic bool, is_jan_aushadhi bool)
brand_molecules (brand_id FK, molecule_id FK)          -- combos = many rows
prices       (id, brand_id FK, ceiling_price, mrp, pack_unit, source, effective_date)
tracks       (id, user_id FK, brand_id FK, created_at)
alert_events (id, track_id FK, triggered_at, detail)
ingest_runs  (id, source, started_at, rows, status, notes)   -- pipeline observability
snapshots    (id, comparison_key, token, created_at, revoked)
```

---

## 9. Success metrics (portfolio-appropriate)

- Live URL loads < 2s; end-to-end demo in under 2 min.
- Search returns correct same-molecule set for the seeded drug list.
- Ingestion pipeline runs unattended for a week, `ingest_runs` shows green.
- Molecule renders (2D + at least one 3D) for top drugs.
- At least one price/alternative alert fires correctly.

---

## 10. Risks & mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| brand→molecule mapping is messy (combos, salts) | Wrong equivalence | Seed a curated high-value drug list first; combos render per-component; manual review table |
| NPPA file format quirks / updates | Ingest breaks | Defensive parser; `ingest_runs` logging; fail soft, keep last-good data |
| PubChem CID mismatch | Wrong/blank molecule | Cache verified CIDs; name-only fallback |
| 3D lib bundle weight | Slow page | Dynamic import, 3D only on user action; 2D default |
| Scope creep (ordering, advice) | Blows budget + liability | Hard non-goals; descriptive-only |
| Animation overload | Looks AI-generated / cheap | Motion budget: hero + savings + molecule reveal only |

---

## 11. Compliance / boundaries

- No medical advice, dosage, or treatment recommendation — price/equivalence information only.
- Clear disclaimer: consult a doctor/pharmacist; substitution is a medical decision.
- No purchasing, no PII beyond email; shareable links carry no personal data.
- Data attributed to NPPA / Jan Aushadhi / PubChem.

---

## 12. Milestones (2-week MVP)

| Day | Deliverable |
|---|---|
| 1 | Scaffold Next.js/TS/Tailwind + shadcn; Postgres schema (Drizzle); deploy skeleton to Vercel |
| 2 | Seed curated drug/molecule/price data; search API + autocomplete |
| 3 | Drug detail/comparison page: prices, alternatives, savings, bars |
| 4 | NPPA + Jan Aushadhi ingest pipeline (cron) + `ingest_runs` logging |
| 5 | Molecule viz: 2D always + PubChem CID resolution; 3Dmol.js 3D on demand |
| 6 | Magic-link auth; track a drug; UI polish (shader hero, anime.js motion) |
| 7 | Alert engine (cron + Resend); shareable snapshot; empty/error states; README |
| 8–14 | Buffer: mapping cleanup, more drugs, PWA, demo video (HyperFrames), edge cases |

---

## 13. Open questions

- Seed scope: how many curated drugs for MVP (suggest top ~50 high-spend molecules)?
- 3D molecule in MVP or v2? (Lean: 2D in MVP core, 3D as day-5 polish if time.)
- Alert trigger: price change only, or also "new cheaper generic appeared"? (Lean: both, simple thresholds.)
- Jan Aushadhi store locator (map) — MVP or v2? (Lean: v2.)
