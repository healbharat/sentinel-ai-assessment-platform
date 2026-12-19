# 06. Sentinel AI — Performance Benchmark Report

**Build Tooling:** Vite `6.4.1`, `@tailwindcss/vite` `4.3.5`, `React.lazy` route splitting, `manualChunks` (`vite.config.ts`)

---

## 1. Frontend Bundle Optimization (Observed `npm run build` Metrics)
| Asset Metric | Pre-Phase-4 (`main`) | Release Candidate (`dist/`) | Improvement |
| :--- | :---: | :---: | :---: |
| **Initial Entry JS** | `3,204.68 kB` (`825.13 kB` gzip) | `491.59 kB` (`146.74 kB` gzip) | **-84.7% raw / -82.2% gzip** |
| **Runtime CSS Delivery** | `1.29 kB` + external `cdn.tailwindcss.com` | `98.44 kB` (`15.41 kB` gzip) compiled CSS | **Zero external CDN/importmap** |
| **Vendor Chunking** | Monolithic bundle | `vendor-react` (`49.12 kB`), `vendor-firebase` (`640.40 kB`), `vendor-charts` (`390.23 kB`), `vendor-pdf` (`419.98 kB`) | **Long-term browser caching** |
| **Route Lazy Chunks** | Eagerly bundled | `LandingPage` (`51.91 kB`), `Dashboard` (`18.93 kB`), `ExamInterface` (`61.84 kB`), `CandidateDashboardPage` (`86.98 kB`), `PlatformAdminDashboard` (`146.59 kB`) | **On-demand route loading** |

## 2. Backend & Sandbox Concurrency Limits
* **Global & Auth Rate Limiting (`server/index.js`):** Configured via `express-rate-limit` on `/api` and `/api/admin/login`.
* **Sandbox Queue (`server/sandboxClient.js`):** `MAX_CONCURRENT_JOBS = 4`, `MAX_QUEUED_JOBS = 50`, hard timeout `<= 5000ms` per request.
* **Production Build Time:** `9.69s` (`3,286` modules transformed, `0` TypeScript errors).
