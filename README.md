# DataSentry — Intelligent Data Quality & Anomaly Detection Platform

> **Turning Messy Data into Reliable Intelligence.**

DataSentry is a **Vercel-ready Next.js + TypeScript** web application that audits CSV and Excel (`.xlsx`) datasets directly in the browser. It combines automated profiling, rule-based quality checks, a customizable 0–100 Data Quality Score, statistical & ML anomaly detection, distribution drift monitoring, actionable recommendations, and multi-format downloadable reports.

---

## Why Next.js + TypeScript (instead of Streamlit) for Vercel?

Vercel is a **serverless** platform designed for web frontends and short-lived serverless functions.
- **Streamlit** requires a persistent WebSocket Python server process, which Vercel does not host natively.
- Bundling `pandas`, `numpy`, `scipy`, `scikit-learn`, and `openpyxl` into Python serverless functions easily runs into Vercel's serverless bundle size limits.

To deploy cleanly and reliably on **Vercel** with zero cold starts, zero backend limits, and 100% privacy (uploaded files never leave the user's browser), all DataSentry algorithms are implemented cleanly in TypeScript inside `src/lib/datasentry/` and visualized with **Plotly.js**.

---

## Modules & Algorithms Included

| Module | File | Details |
|---|---|---|
| Dataset Upload (`.csv`, `.xlsx`) | `src/lib/datasentry/parser.ts` | PapaParse for CSV, ExcelJS (lazy-loaded) for Excel |
| Automated Data Profiling | `src/lib/datasentry/profiling.ts` | Type inference, missing/unique counts, mean/median/std/quartiles/skewness, histograms |
| Data Quality Assessment | `src/lib/datasentry/quality.ts` | Missing cells, exact duplicate row groups, strict date/numeric/boolean format validation |
| Data Quality Scoring | `src/lib/datasentry/scoring.ts` | Customizable weighted 0–100 score (`Completeness`, `Uniqueness`, `Validity`, `Anomaly-Free Rate`) |
| Anomaly Detection | `src/lib/datasentry/anomaly.ts` | **Z-score** (ddof=1), **IQR fences** (linear interpolation), and seeded **Isolation Forest** (Liu et al. 2008) |
| Data Drift Detection | `src/lib/datasentry/drift.ts` | **PSI** (1e-6 smoothing), **Two-Sample KS Test** (Stephens p-value), **Jensen-Shannon Divergence** (base-2) & JS Distance |
| Intelligent Recommendations | `src/lib/datasentry/recommendations.ts` | Rule-based prioritized suggestions (`Critical`, `Warning`, `Info`), including Z-score masking alerts |
| Interactive Dashboard | `src/components/*.tsx` | Responsive UI with Plotly.js charts & live threshold/weight sliders |
| Downloadable Reports | `src/lib/datasentry/reports.ts` | Styled Excel (`.xlsx`), standalone printable HTML, Flagged Rows CSV, and full JSON |

---

## Project Structure

```text
datasentry/
├── vercel.json                       # Vercel build & security header config
├── next.config.ts                    # Next.js config
├── tailwind.config.ts                # Tailwind CSS config
├── package.json                      # Dependencies & scripts
├── scripts/
│   └── verify-engines.mjs            # Automated math verification checks
└── src/
    ├── app/
    │   ├── layout.tsx                # Fonts & SEO metadata
    │   ├── globals.css               # Tailwind & scrollbar styles
    │   └── page.tsx                  # Main DataSentry workspace
    ├── components/
    │   ├── PlotlyChart.tsx           # SSR-safe Plotly.js wrapper
    │   ├── UploadPanel.tsx           # Drag-and-drop uploader & demo triggers
    │   ├── ScoreOverviewTab.tsx      # Score gauge, KPIs, weights, preview table
    │   ├── ProfilingTab.tsx          # Column profile table & distribution charts
    │   ├── QualityTab.tsx            # Missing, duplicates, invalid formats
    │   ├── AnomaliesTab.tsx          # Z-score vs IQR vs Isolation Forest
    │   ├── DriftTab.tsx              # PSI, KS test, JSD & overlay charts
    │   └── RecommendationsExportTab.tsx
    ├── lib/datasentry/               # Core modular analysis engines
    │   ├── types.ts
    │   ├── parser.ts
    │   ├── profiling.ts
    │   ├── quality.ts
    │   ├── scoring.ts
    │   ├── anomaly.ts
    │   ├── drift.ts
    │   ├── recommendations.ts
    │   ├── reports.ts
    │   ├── sampleData.ts
    │   └── pipeline.ts
    └── types/
        └── plotly.d.ts
```

---

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. Click **Employee Sample (10 rows)** or **E-commerce Drift Pair (140+ rows)** to test instantly, or upload your own `.csv` / `.xlsx` file.

---

## Deploy to Vercel (2 Ways)

### Option 1: GitHub + Vercel Dashboard (Recommended)
1. Push this folder to a new GitHub repository:
   ```bash
   git init
   git add .
   git commit -m "Initial DataSentry Vercel-ready release"
   git branch -M main
   git remote add origin https://github.com/<your-username>/datasentry.git
   git push -u origin main
   ```
2. Go to [vercel.com/new](https://vercel.com/new) and sign in with GitHub.
3. Import your `datasentry` repository. Vercel automatically detects Next.js and reads `vercel.json`.
4. Click **Deploy** — your live URL (`https://<project>.vercel.app`) will be ready in ~1 minute.

### Option 2: Vercel CLI
```bash
npm install -g vercel
vercel
# Follow the prompts, then deploy to production:
vercel --prod
```

---

## Verification

```bash
npm run typecheck
npm run test
npm run build
```
