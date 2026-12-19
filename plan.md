# Execution Plan - Application Capacity Planning Platform

- **Notion PRD:** https://app.notion.com/p/43b3b8b200a681e38073da37899ffbe1?pvs=204
- **Notion Page ID:** `43b3b8b2-00a6-81e3-8073-da37899ffbe1`
- **PRD Version:** 1.0.0
- **PRD Status:** Approved

---

## Execution Instructions for Antigravity (MUST FOLLOW)

1. **One Batch per Turn & Context Budget:** Work on **ONLY ONE active batch** per turn. Do not touch files or features outside that batch's scope, and read **only** `PLAN.md` plus the files listed in **Related Files** for the active batch unless a direct import error requires checking a referenced file. If requirements are ambiguous, stop and ask instead of guessing extra features.
2. **Strict Verification:** Run the command in **Verification Method** for each task and perform a quick solo smoke/regression check on affected behavior:
   - Mark task status as `[x] DONE` only if verification genuinely passes.
   - If verification cannot run in the current environment (e.g., requires live corporate Dynatrace credentials or PostgreSQL server), mark as `[!] UNVERIFIED` and explain why in **Progress & Decisions Log**.
3. **Failure Escalation:** If a task fails verification **2 times** or its complexity far exceeds its model tier, immediately stop batch execution, promote the tier (`Tier 1 (Helium)` -> `Tier 2 (Neon / Sonnet Claude)` -> `Tier 3 (Carbon / Opus Claude)`), use relevant local diagnostic/verification skills if available, record the root cause in **Progress & Decisions Log**, and execute a **Checkpoint**.
4. **Conditional Local Skills:** Use local Antigravity skills only when relevant to the active task or review stage—such as clean local git commits without AI attribution after verified work, dependency/security checks when modifying packages or encryption/API boundaries, diagnostic verification on tough bugs, or UI/design skills when working on frontend components. Skip unrelated skills to save tokens.
5. **Mandatory Checkpoint (After Every Batch Completes or Fails):**
   - Update **Current Execution Status**, task status checkboxes, created/modified files, any spec deviations to sync back to the Notion PRD, and notes in **Progress & Decisions Log** directly inside this `PLAN.md` file.
   - Output the exact message below:
     `Batch berikutnya: [ID Batch], level [TIER]. Silakan ganti model, lalu ketik LANJUT.`
   - **STOP.** Do not continue to the next batch until the user types `LANJUT`.
6. **Resume Rule (`LANJUT`):** When the user types `LANJUT` in a new session, read **Current Execution Status** and the next batch details directly from this `PLAN.md` file, then read **only** code files relevant to that batch to keep context lean.

---

## Model Tier Classification Reference

- **`Tier 1 (Helium)`**: Project scaffolding, boilerplate configs, `.env.example`, `README.md`, and low-coupling static files.
- **`Tier 2 (Neon / Sonnet Claude)`**: Standard CRUD API routes, UI pages, forms, interactive charts, and moderate multi-file features with clear contracts.
- **`Tier 3 (Carbon / Opus Claude)`**: Prisma schema design, AES-256-GCM encryption, pure capacity math engine + unit tests, Dynatrace API v2 + Demo fallback adapter, server-side PDF report generation, failure escalations, and end-of-phase reviews.

---

## Current Execution Status

- **Active Phase:** Phase 1
- **Last Completed Batch:** Batch 1.3 (`T-1.3`)
- **Last Batch Status:** DONE
- **Next Batch:** Batch 1.99: Phase 1 Review (`Tier 3 (Carbon / Opus Claude)`)

### Progress & Decisions Log
- **2026-12-19:** `PLAN.md` created from Notion PRD v1.0.0 (`Approved`, Page ID `43b3b8b2-00a6-81e3-8073-da37899ffbe1`). Ready to start `Batch 1.1`.
- **2026-12-19 (Batch 1.1 / T-1.1 DONE):** Bootstrapped Next.js 15.5.31 (App Router, TypeScript strict, Tailwind CSS v4), Vitest 3.2.7, ESLint flat config, Prisma 6.19.3, `@react-pdf/renderer`, `recharts`, `lucide-react`, `zod` 3.25.x, and `tsx`. Created `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts` (`output: "standalone"`, `outputFileTracingRoot`, `serverExternalPackages: ["@react-pdf/renderer"]`), `vitest.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `.gitignore`, `.env.example`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, and `src/lib/db.ts`.
  - **Verification:** `npm run lint` → pass (0 warnings/errors; note `next lint` deprecation notice for Next 16). `npm run test '--' --run --passWithNoTests` → pass (0 test files yet; in PowerShell 5.1, quote `'--'` so npm forwards flags to Vitest). `npm run build` → pass (static `/` and `/_not-found` built cleanly).
  - **Dependency audit (`npm audit`):** 10 vulnerabilities (2 moderate, 6 high, 2 critical; prod-only: 1 moderate, 6 high, 0 critical). All reported fixes require major-version upgrades (`next@16.5.3` for `next`/`postcss`, `prisma@7.10.1` for `prisma`/`@prisma/config`/`deepmerge-ts`/`effect`, `zod@4.6.7` for `zod`, `vitest@5.1.2` for dev-only `vitest`/`tinypool`/`@vitest/mocker`). No force-upgrade performed per `dependency-security` rules; user should decide whether to stay on pinned majors or schedule upgrades.
  - **UI/DB note:** Minimal placeholder `layout.tsx`/`page.tsx` created for `next build`; database client (`src/lib/db.ts`) not exercised against a live PostgreSQL instance yet (schema arrives in `Batch 1.2`).
- **2026-12-19 (Batch 1.2 / T-1.2 AUTHORED — `[!] UNVERIFIED` awaiting Helium test run):** Authored `prisma/schema.prisma` (`IntegrationSetting`, `Project`, `ProjectServer`, `ServerStorageItem` with PostgreSQL enums and `onDelete: Cascade`), `prisma/seed.ts` (idempotent Demo project with 1 App server without scheduler, 1 Backend server with unobserved nightly scheduler, and 1 Database server with 5 physical/logical storage categories), `src/lib/crypto.ts` (`AES-256-GCM` random 12-byte IV, 16-byte auth tag verification, `CryptoConfigError` / `CryptoDecryptionError`, `maskToken()`), `src/lib/validation/settings.ts`, `src/lib/validation/project.ts`, and `src/lib/__tests__/crypto.test.ts` (covering both AES-256-GCM crypto and Zod cross-field refinements).
  - **Verification (Helium, 2026-12-19):** `npx prisma validate` → pass (schema valid; minor Prisma 7 deprecation warning for `package.json#prisma`). `npx prisma generate` → pass (generated Prisma Client v6.19.3). `npm run test '--' --run src/lib/__tests__/crypto.test.ts` → pass (9/9 tests passed). `npm run lint` → pass (0 ESLint warnings/errors). `npm run db:push` → pass (synced to PostgreSQL `capacity_planning` on `localhost:5433`). `npm run db:seed` → pass (seeded `demo-core-digital-banking`).
- **2026-12-19 (Batch 1.3 / T-1.3 AUTHORED — `[!] UNVERIFIED` awaiting Helium test run):** Authored pure Post-Release Capacity Forecast Engine across `src/lib/capacity/types.ts`, `src/lib/capacity/rounding.ts` (`cleanFloat`, `roundToDecimals`, `roundCpuSpec`, `roundRamSpec`, `roundStorageSpec`), `src/lib/capacity/engine.ts` (`CapacityValidationError`, `calculateComputeForecast`, `calculateStorageItemForecast`, `calculateServerForecast`, `calculateProjectForecast`), and `src/lib/capacity/__tests__/engine.test.ts` (covering Worked Cases A/B/C, Excel bug regression proof, double-count prevention, `hasScheduler = false`, procurement rounding tiers, per-partition storage deficit preservation, 1-year & 5-year horizons, project-wide rollups, and invalid input guards).
  - **Verification (Helium, 2026-12-19):** `npm run test '--' --run src/lib/capacity/__tests__/engine.test.ts` → pass (11/11 tests passed, 12ms). `npm run build` → pass (compiled in 2.4s, lint & typecheck clean, static `/` and `/_not-found` generated).

---

## Architecture Summary & Core Specifications

### 1. Tech Stack & Target Directory Structure
- **Framework:** Next.js (App Router, TypeScript strict mode)
- **Styling & UI:** Tailwind CSS, `lucide-react`, `recharts`
- **Database & ORM:** PostgreSQL + Prisma ORM (`prisma`, `@prisma/client`)
- **Validation:** `zod`
- **PDF Export:** `@react-pdf/renderer` (pure server-side PDF generation—no headless Chromium required on Linux/Windows internal hosts)
- **Testing:** `vitest` (unit & contract tests)
- **Main Folder Structure:**
  ```text
  ├── PLAN.md
  ├── README.md
  ├── .env.example
  ├── next.config.ts
  ├── package.json
  ├── prisma/
  │   ├── schema.prisma
  │   └── seed.ts
  └── src/
      ├── app/
      │   ├── layout.tsx
      │   ├── page.tsx                              # Project Dashboard (+ Add Project)
      │   ├── settings/page.tsx                     # Dynatrace Token & Global Policy Defaults
      │   ├── projects/
      │   │   ├── new/page.tsx                      # Add Project Guided Wizard
      │   │   └── [id]/
      │   │       ├── page.tsx                      # Project Forecast Detail + Export PDF
      │   │       └── edit/page.tsx                 # Edit Project & Server Criteria
      │   └── api/
      │       ├── settings/
      │       │   ├── route.ts                      # GET/PUT integration & policy defaults
      │       │   └── test-connection/route.ts      # POST validate Dynatrace URL + API Token
      │       ├── telemetry/
      │       │   ├── hosts/route.ts                # GET host list (Dynatrace or Demo)
      │       │   └── snapshot/route.ts             # POST fetch metrics snapshot for selected hosts
      │       └── projects/
      │           ├── route.ts                      # GET list, POST create project
      │           └── [id]/
      │               ├── route.ts                  # GET detail + forecast, PUT update, DELETE
      │               ├── refresh-telemetry/route.ts# POST re-pull telemetry for project servers
      │               └── export/pdf/route.ts       # GET downloadable PDF report
      ├── components/
      │   ├── layout/                               # AppShell, TopNav, DataSourceBadge
      │   ├── settings/                             # DynatraceConfigForm, PolicyDefaultsForm
      │   ├── projects/                             # ProjectTable, ProjectWizard, HostPicker, ServerCriteriaCard, StorageItemsEditor
      │   └── forecast/                             # SummaryKpiCards, ForecastCharts, ForecastTable, SpecRecommendationTable, FormulaDrawer
      └── lib/
          ├── db.ts                                 # Prisma singleton client
          ├── crypto.ts                             # AES-256-GCM encrypt/decrypt for API token
          ├── validation/
          │   ├── settings.ts                       # Zod schemas for settings/connection
          │   └── project.ts                        # Zod schemas for projects, servers, storage, scheduler
          ├── capacity/
          │   ├── types.ts                          # Forecast input/output TypeScript types
          │   ├── rounding.ts                       # Practical procurement spec rounding rules
          │   ├── engine.ts                         # Pure Post-Release capacity calculation engine
          │   └── __tests__/engine.test.ts          # Verified unit tests (including Excel bug regression)
          ├── telemetry/
          │   ├── types.ts                          # Unified TelemetryProvider interface & DTOs
          │   ├── demo-provider.ts                  # Realistic dummy hosts & metrics (identical contract)
          │   ├── dynatrace-provider.ts             # Dynatrace Environment API v2 client (15s timeout)
          │   ├── provider-factory.ts               # Resolves Live Dynatrace vs. Demo fallback cleanly
          │   └── __tests__/providers.test.ts       # Parity & fallback contract tests
          └── pdf/
              ├── CapacityReportDocument.tsx        # @react-pdf/renderer executive report layout
              └── generate-report.ts                # Renders Buffer for streaming HTTP response
  ```

### 2. Data Model Schema (PostgreSQL / Prisma)
- **`IntegrationSetting`** (singleton `id = "default"`):
  - `providerMode`: `"DEMO" | "DYNATRACE"` (default `"DEMO"`)
  - `dynatraceBaseUrl`: `String?` (normalized without trailing slash; supports SaaS `https://{env}.live.dynatrace.com` and Managed `https://{host}/e/{envId}`)
  - `encryptedApiToken`: `String?` (AES-256-GCM `iv:authTag:ciphertext`, never serialized to client)
  - `tokenHint`: `String?` (masked hint, e.g., `****ABCD`)
  - `lastTestedAt`, `lastTestStatus` (`"UNCONFIGURED" | "CONNECTED" | "FAILED"`), `lastTestMessage`
  - `defaultCpuTargetPct` (`Float`, default `80`), `defaultRamTargetPct` (`Float`, default `80`), `defaultStorageTargetPct` (`Float`, default `70`)
- **`Project`**:
  - `id` (`cuid`), `name` (Application Name), `ownerUnit` (Unit/Division)
  - `picAsp`, `picIog`, `picIdg`, `picUser` (`String?`)
  - `forecastYears` (`Int`, `1..5`, default `3`)
  - `lookbackDays` (`Int`, `7 | 30 | 90`, default `30`)
  - `peakMetricMode` (`"MAX" | "P95"`, default `"MAX"`)
  - `dataSource` (`"DYNATRACE" | "DEMO"`, default `"DEMO"`), `telemetryFetchedAt` (`DateTime?`)
  - `cpuTargetPct` (`Float`, default `80`), `ramTargetPct` (`Float`, default `80`), `storageTargetPct` (`Float`, default `70`)
  - `notes` (`String?`), `servers` (`ProjectServer[]`, cascade delete), `createdAt`, `updatedAt`
- **`ProjectServer`**:
  - `id` (`cuid`), `projectId` (FK -> `Project`, `onDelete: Cascade`)
  - `hostEntityId` (`String`), `hostname` (`String`), `osType` (`String?`)
  - `tierRole` (`"APP" | "BACKEND" | "DATABASE" | "CUSTOM"`), `customTierLabel` (`String?`)
  - `installedCpuCores` (`Float`, `> 0`), `installedRamGb` (`Float`, `> 0`)
  - `cpuAvgPct`, `cpuPeakPct`, `ramAvgPct`, `ramPeakPct` (`Float`, `0..100`, enforce `peak >= avg`)
  - `computeGrowthPct` (`Float`, default `20`), `storageGrowthPct` (`Float`, default `20`)
  - `retentionYears` (`Int?`)
  - **Optional Scheduler Fields (not all servers have schedulers):**
    - `hasScheduler` (`Boolean`, default `false`)
    - `schedulerName` (`String?`), `schedulerSchedule` (`String?`)
    - `schedulerAlreadyInPeak` (`Boolean`, default `false`)
    - `schedulerCpuCores` (`Float`, default `0`), `schedulerRamGb` (`Float`, default `0`)
  - `storageItems` (`ServerStorageItem[]`, cascade delete)
- **`ServerStorageItem`**:
  - `id` (`cuid`), `serverId` (FK -> `ProjectServer`, `onDelete: Cascade`)
  - `source` (`"DYNATRACE_DISK" | "DEMO_DISK" | "MANUAL_LOGICAL"`)
  - `category` (`"OS_MOUNT" | "DB_DATA" | "DOCUMENT" | "AUDIT" | "LOG" | "BACKUP" | "OTHER"`)
  - `label` (`String`, e.g., `/var/lib/postgresql`, `C:\`, `External Backup NAS`)
  - `installedGb` (`Float`, `> 0`), `usedAvgPct`, `usedPeakPct` (`Float`, `0..100`, `peak >= avg`)
  - `growthPct` (`Float`, default `20`), `retentionYears` (`Int?`)

### 3. Corrected Capacity Calculation Engine Specification (Zero Legacy Bugs)
All formulas assume a **1-server baseline** (no automatic HA/cluster multiplier):
1. **Current Baseline & Peak Usage (Absolute):**
   - `currentAvg = installed * (avgPct / 100)`
   - `currentPeak = installed * (peakPct / 100)`
2. **Year-by-Year Projections (`y = 1 .. forecastYears`):**
   - `yearAvg[y] = currentAvg * (1 + growthPct / 100)^y`
   - `yearPeak[y] = currentPeak * (1 + growthPct / 100)^y`
3. **Horizon Required Capacity (`N = forecastYears`):**
   - **Compute (CPU / RAM):**
     - `unobservedBatch = (hasScheduler && !schedulerAlreadyInPeak) ? schedulerLoad : 0`
     - `required = (yearPeak[N] + unobservedBatch) / (targetPct / 100)`
     - *(Fixes legacy Excel bug `(YearN_Avg * Peak%) / Target% + Batch` which shrank demand by `Peak%` and omitted target-utilization headroom on batch loads.)*
   - **Storage (Per Storage Item):**
     - `required = yearPeak[N] / (storageTargetPct / 100)`
4. **Capacity Gap & Action Status:**
   - `gap = Math.max(0, required - installed)`
   - Compute status: `gap > 0 ? "UPGRADE_REQUIRED" : "OK"`
   - Storage status: `gap > 0 ? "EXPAND_STORAGE" : "OK"`
5. **Recommended Provisioning Spec (Procurement Rounding):**
   - If `gap === 0`: `recommendedSpec = installed` (action: `"Keep Current Spec"`).
   - If `gap > 0`:
     - **CPU:** `Math.max(2, Math.ceil(required / 2) * 2)` cores (next even integer).
     - **RAM:** `required <= 32 ? Math.max(4, Math.ceil(required / 4) * 4) : Math.ceil(required / 8) * 8` GB.
     - **Storage:** `required < 100 ? Math.max(10, Math.ceil(required / 10) * 10) : Math.ceil(required / 50) * 50` GB.
6. **Mandatory Worked Verification Cases:**
   - **Case A (No Scheduler):** `installed = 8 cores`, `avg = 50%`, `peak = 65%`, `growth = 20%`, `years = 3`, `target = 80%` -> `currentAvg = 4.00`, `currentPeak = 5.20`, `year3Avg = 6.912`, `year3Peak = 8.9856`, `required = 11.232` (`11.23`), `gap = 3.232` (`3.23`), `status = UPGRADE_REQUIRED`, `recommended = 12 Cores`.
   - **Case B (Unobserved Scheduler `+2` Cores):** same inputs + `hasScheduler = true`, `schedulerAlreadyInPeak = false`, `schedulerCpuCores = 2` -> `required = (8.9856 + 2) / 0.8 = 13.732` (`13.73`), `gap = 5.732` (`5.73`), `recommended = 14 Cores`.
   - **Case C (Already-Captured Scheduler `+2` Cores):** same as Case B but `schedulerAlreadyInPeak = true` -> `unobservedBatch = 0` -> exact same result as Case A (`11.232` cores, prevents double-counting).

### 4. Dynatrace Environment API v2 Contract & Demo Parity
- **Auth Header:** `Authorization: Api-Token <decrypted_token>` (scopes required: `entities.read`, `metrics.read`).
- **Host Inventory:** `GET {baseUrl}/api/v2/entities?entitySelector=type("HOST")&fields=+properties.cpuCores,+properties.logicalCpuCores,+properties.osType,+tags,+managementZones&pageSize=100`
- **Metrics Query:** `GET {baseUrl}/api/v2/metrics/query` with `from=now-{lookbackDays}d` and `resolution=Inf` (single aggregated scalar per entity for fast snapshot):
  - CPU Avg: `builtin:host.cpu.usage:avg`
  - CPU Peak: `builtin:host.cpu.usage:max` (or `builtin:host.cpu.usage:percentile(95)` when `peakMetricMode === "P95"`)
  - RAM Total (Bytes -> GB via `/ 1024^3`): `builtin:host.mem.total:avg`
  - RAM Avg: `builtin:host.mem.usage:avg`
  - RAM Peak: `builtin:host.mem.usage:max` (or `percentile(95)`)
  - Disk Used (Bytes -> GB): `builtin:host.disk.used:avg`
  - Disk Avail (Bytes -> GB): `builtin:host.disk.avail:avg` (Installed Disk GB = `used + avail`)
  - Disk Avg %: `builtin:host.disk.usedPct:avg`
  - Disk Peak %: `builtin:host.disk.usedPct:max` (or `percentile(95)`)
- **Seamless Demo Fallback:** Whenever `providerMode === "DEMO"`, or credentials are missing, or Dynatrace is unreachable (with explicit fallback metadata), `DemoProvider` returns the **exact same TypeScript DTOs** (`TelemetryHostSummary[]`, `TelemetryHostSnapshot[]`) so the UI, calculation engine, database persistence, and PDF export behave identically.

### 5. PRD Requirements Reference (Single Source Snapshot)
- **FR-01 (Project CRUD & Dashboard):** Project list with `Add Project`, status, server count, horizon, `Live`/`Demo` badge, edit, recalculate, and delete in PostgreSQL.
- **FR-02 (Dynatrace Token Connector & Demo Fallback):** Server-side URL + API Token config with `Test Connection`; automatic identical Demo Mode when disconnected; clear provenance badge in UI & PDF.
- **FR-03 (Host Discovery & Telemetry Snapshot):** Searchable host picker (hostname, OS, tag/management zone), tier assignment, auto-pulled CPU/RAM/Disk installed + Avg/Peak % persisted per project.
- **FR-04 (Minimal Guided Form & Optional Per-Server Scheduler):** Horizon 1–5 yrs, growth %, retention notes, optional manual logical DB storage items, and per-server `hasScheduler` toggle (`false` default) with `schedulerAlreadyInPeak` double-count guard.
- **FR-05 (Corrected Forecast Engine):** Fixed peak scaling, scheduler headroom inside divisor, validation (`peak >= avg`, `installed > 0`, `target in (0, 100]`), practical recommended specs, unit tested.
- **FR-06 (Interactive Forecast Summary & Charts):** KPI cards, Year 1..N tables, Recharts growth vs. installed charts, gap/action badges, transparent formula reference.
- **FR-07 (Executive PDF Export):** Clean downloadable PDF per project with provenance, policies, Year 1..N tables, gap & recommended server specs, scheduler/retention notes, formula reference, and PIC sign-off block.
- **NFR-01 (Security):** Encrypted API token at rest, never sent to browser or logged, Zod validation, server-only Dynatrace proxy, `NODE_EXTRA_CA_CERTS` support.
- **NFR-02 (Performance):** Recalculation `< 200ms`, Dynatrace timeout `<= 15s`, PDF generation `< 5s`.
- **NFR-03 (Maintainability):** Clean `TelemetryProvider` interface + pure deterministic math modules.
- **NFR-04 (Deployment):** Standalone Next.js + Prisma + PostgreSQL on internal Linux/Windows servers.

---

## Phase 1: Foundation, Database Schema & Pure Capacity Engine

### Batch 1.1 (Tier 1 (Helium))
- **ID:** T-1.1
- **Status:** `[x] DONE`
- **Goal:** Bootstrap Next.js (App Router, TypeScript, Tailwind CSS) project, install required dependencies (`prisma`, `@prisma/client`, `zod`, `lucide-react`, `recharts`, `@react-pdf/renderer`, `vitest`, `@vitejs/plugin-react`), configure Vitest, ESLint, `next.config.ts` (`output: "standalone"`), and create `.env.example`.
- **Requirement:** `NFR-04` (Initial project scaffold and runtime configuration)
- **Related Files:** `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `.env.example`, `src/app/globals.css`, `src/lib/db.ts`
- **Dependencies:** `-`
- **Tier & Rationale:** `Tier 1 (Helium)` — Standard boilerplate setup and package configuration with no complex business logic.
- **Acceptance Criteria:**
  - `package.json` includes scripts: `dev`, `build`, `start`, `lint`, `test`, `db:generate`, `db:push`, `db:seed`.
  - `.env.example` documents `DATABASE_URL`, `APP_ENCRYPTION_KEY`, and optional `NODE_EXTRA_CA_CERTS` (no real secrets).
  - `src/lib/db.ts` exports a global-cached Prisma client singleton for Next.js dev/prod.
  - `npm run lint` and `npm run build` succeed cleanly.
- **Verification Method:** Run `npm run lint && npm run test -- --run --passWithNoTests && npm run build`.

### Batch 1.2 (Tier 3 (Carbon / Opus Claude))
- **ID:** T-1.2
- **Status:** `[x] DONE`
- **Goal:** Author the complete PostgreSQL Prisma schema (`IntegrationSetting`, `Project`, `ProjectServer`, `ServerStorageItem`), seed script with a realistic Demo Capacity Plan project (mixed servers: 1 App with no scheduler, 1 Backend with scheduler, 1 Database with multi-category storage), AES-256-GCM encryption utility (`src/lib/crypto.ts`), and Zod validation schemas (`src/lib/validation/settings.ts`, `src/lib/validation/project.ts`).
- **Requirement:** `FR-01`, `FR-02`, `FR-04`, `NFR-01`
- **Related Files:** `prisma/schema.prisma`, `prisma/seed.ts`, `src/lib/crypto.ts`, `src/lib/validation/settings.ts`, `src/lib/validation/project.ts`, `src/lib/__tests__/crypto.test.ts`
- **Dependencies:** `T-1.1`
- **Tier & Rationale:** `Tier 3 (Carbon / Opus Claude)` — Relational schema integrity, cascade deletes, cryptographic token security (`AES-256-GCM`), and cross-field Zod refinements (`peak >= avg`, `installed > 0`, conditional scheduler validation).
- **Acceptance Criteria:**
  - `npx prisma validate && npx prisma generate` pass with zero errors.
  - `src/lib/crypto.ts` encrypts/decrypts tokens with random 12-byte IV, auth tag verification, graceful error on missing/invalid `APP_ENCRYPTION_KEY`, and helper `maskToken()` returning only last 4 characters.
  - Zod schemas reject `peakPct < avgPct`, `installed <= 0`, `forecastYears` outside `1..5`, and zero-out or ignore scheduler fields when `hasScheduler === false`.
  - Unit tests in `src/lib/__tests__/crypto.test.ts` verify round-trip encryption, tamper rejection, and token masking.
- **Verification Method:** Run `npx prisma validate && npx prisma generate && npm run test -- --run src/lib/__tests__/crypto.test.ts && npm run lint`.

### Batch 1.3 (Tier 3 (Carbon / Opus Claude))
- **ID:** T-1.3
- **Status:** `[x] DONE`
- **Goal:** Implement the pure, deterministic Post-Release Capacity Forecast Engine (`src/lib/capacity/types.ts`, `rounding.ts`, `engine.ts`) fixing all legacy Excel bugs, plus comprehensive unit tests covering compute, storage, optional schedulers, double-count prevention, project-level rollups, and edge cases.
- **Requirement:** `FR-05`, `NFR-02`, `NFR-03`
- **Related Files:** `src/lib/capacity/types.ts`, `src/lib/capacity/rounding.ts`, `src/lib/capacity/engine.ts`, `src/lib/capacity/__tests__/engine.test.ts`
- **Dependencies:** `T-1.1`
- **Tier & Rationale:** `Tier 3 (Carbon / Opus Claude)` — Core mathematical specification where precision, formula correctness, rounding rules, and regression safety are mission-critical.
- **Acceptance Criteria:**
  - Implements exact peak-based compounding (`Year_N_Peak = Installed * (Peak%/100) * (1 + Growth%/100)^N`), scheduler headroom inside divisor (`(Year_N_Peak + Unobserved_Batch) / Target%`), gap (`MAX(0, Required - Installed)`), action status, and procurement spec rounding.
  - Computes per-server forecasts, per-storage-item forecasts, server total storage summary, and project-wide totals (total installed vs. required vs. gap for CPU/RAM/Storage, count of servers needing upgrade).
  - Unit tests explicitly verify worked Cases A (`11.232` cores -> `12 Cores`), B (`13.732` cores -> `14 Cores`), C (already-in-peak guard -> `11.232` cores), storage expansion, `hasScheduler = false`, 1-year and 5-year horizons, and validation errors on invalid inputs.
- **Verification Method:** Run `npm run test -- --run src/lib/capacity/__tests__/engine.test.ts && npm run build`.

### Batch 1.99: Phase 1 Review (Tier 3 (Carbon / Opus Claude))
- **ID:** T-1.R
- **Status:** `[ ] PENDING`
- **Goal:** Audit Phase 1 schema, crypto boundaries, Zod validation rules, and Capacity Engine accuracy against `FR-01`, `FR-04`, `FR-05`, `NFR-01`, `NFR-03`.
- **Requirement:** `FR-01`, `FR-04`, `FR-05`, `NFR-01`, `NFR-03`
- **Related Files:** `prisma/schema.prisma`, `prisma/seed.ts`, `src/lib/crypto.ts`, `src/lib/validation/settings.ts`, `src/lib/validation/project.ts`, `src/lib/capacity/engine.ts`, `src/lib/capacity/rounding.ts`, `src/lib/capacity/__tests__/engine.test.ts`
- **Dependencies:** `T-1.1`, `T-1.2`, `T-1.3`
- **Tier & Rationale:** `Tier 3 (Carbon / Opus Claude)` — Cross-module verification of data integrity, cryptography, and mathematical correctness.
- **Acceptance Criteria:**
  - All Phase 1 unit tests pass.
  - No hardcoded credentials or raw secrets anywhere in repo.
  - Formula edge cases and cascade relationships match PRD v1.0.0.
- **Verification Method:** Run `npx prisma validate && npm run test -- --run && npm run lint && npm run build`.

---

## Phase 2: Telemetry Adapter Layer (Dynatrace API v2 + Demo Mode) & Backend APIs

### Batch 2.1 (Tier 3 (Carbon / Opus Claude))
- **ID:** T-2.1
- **Status:** `[ ] PENDING`
- **Goal:** Build the unified `TelemetryProvider` abstraction (`src/lib/telemetry/types.ts`), realistic `DemoProvider` (`demo-provider.ts`), real `DynatraceProvider` (`dynatrace-provider.ts`) using Environment API v2 with 15s timeout and scope check, automatic fallback factory (`provider-factory.ts`), and provider parity unit tests.
- **Requirement:** `FR-02`, `FR-03`, `NFR-01`, `NFR-02`, `NFR-03`
- **Related Files:** `src/lib/telemetry/types.ts`, `src/lib/telemetry/demo-provider.ts`, `src/lib/telemetry/dynatrace-provider.ts`, `src/lib/telemetry/provider-factory.ts`, `src/lib/telemetry/__tests__/providers.test.ts`
- **Dependencies:** `T-1.2`
- **Tier & Rationale:** `Tier 3 (Carbon / Opus Claude)` — External Dynatrace API v2 parsing, multi-metric aggregation (`avg`, `max`, `percentile(95)`), byte-to-GB conversion, mount-point pairing, timeout/error handling, and strict DTO parity with Demo Mode.
- **Acceptance Criteria:**
  - `DemoProvider` provides at least 9 realistic enterprise hosts across multiple applications (App, Backend, Database, Linux & Windows, varying CPU/RAM/disk mounts, including both healthy and near-capacity hosts) with deterministic variations by `lookbackDays` (`7`, `30`, `90`) and `peakMetricMode` (`MAX`, `P95`).
  - `DynatraceProvider` queries `/api/v2/entities` (`type("HOST")`) and `/api/v2/metrics/query` (`builtin:host.cpu.usage`, `builtin:host.mem.total`, `builtin:host.mem.usage`, `builtin:host.disk.used`, `builtin:host.disk.avail`, `builtin:host.disk.usedPct`), enforces `peakPct >= avgPct` normalization, uses `AbortSignal.timeout(15000)`, and supports `testConnection()` validating `entities.read` + `metrics.read`.
  - `provider-factory.ts` returns `DynatraceProvider` only when configured & active, and falls back transparently to `DemoProvider` with explicit `dataSource: "DEMO"` and fallback reason when disconnected.
  - Unit tests mock `fetch` to verify `DynatraceProvider` response parsing, error/timeout handling, and identical DTO schema between `DynatraceProvider` and `DemoProvider`.
- **Verification Method:** Run `npm run test -- --run src/lib/telemetry/__tests__/providers.test.ts && npm run lint`.

### Batch 2.2 (Tier 2 (Neon / Sonnet Claude))
- **ID:** T-2.2
- **Status:** `[ ] PENDING`
- **Goal:** Implement server-side Settings and Telemetry API routes (`GET/PUT /api/settings`, `POST /api/settings/test-connection`, `GET /api/telemetry/hosts`, `POST /api/telemetry/snapshot`).
- **Requirement:** `FR-02`, `FR-03`, `NFR-01`
- **Related Files:** `src/app/api/settings/route.ts`, `src/app/api/settings/test-connection/route.ts`, `src/app/api/telemetry/hosts/route.ts`, `src/app/api/telemetry/snapshot/route.ts`
- **Dependencies:** `T-2.1`
- **Tier & Rationale:** `Tier 2 (Neon / Sonnet Claude)` — Standard Next.js Route Handlers wired to validated Zod schemas and the already-built telemetry/crypto layer.
- **Acceptance Criteria:**
  - `GET /api/settings` returns `providerMode`, `dynatraceBaseUrl`, `hasApiToken` (boolean), `tokenHint`, `lastTestStatus`, `lastTestedAt`, `lastTestMessage`, and default policy percentages—NEVER `encryptedApiToken` or raw token.
  - `PUT /api/settings` validates inputs, encrypts any newly submitted token before saving, allows clearing token or toggling back to `DEMO`.
  - `POST /api/settings/test-connection` tests supplied or saved credentials server-side, updates connection status in DB, and returns structured diagnostics (401/403 scope hint, timeout, TLS/network error).
  - `GET /api/telemetry/hosts?q=&tier=` and `POST /api/telemetry/snapshot` return `{ dataSource, fallbackReason?, fetchedAt, hosts/snapshots }` transparently across Live and Demo modes.
- **Verification Method:** Run `npm run lint && npm run build`.

### Batch 2.3 (Tier 2 (Neon / Sonnet Claude))
- **ID:** T-2.3
- **Status:** `[ ] PENDING`
- **Goal:** Implement Project CRUD, live forecast computation response, and telemetry refresh API routes (`GET/POST /api/projects`, `GET/PUT/DELETE /api/projects/[id]`, `POST /api/projects/[id]/refresh-telemetry`).
- **Requirement:** `FR-01`, `FR-03`, `FR-04`, `FR-05`
- **Related Files:** `src/app/api/projects/route.ts`, `src/app/api/projects/[id]/route.ts`, `src/app/api/projects/[id]/refresh-telemetry/route.ts`
- **Dependencies:** `T-1.3`, `T-2.1`
- **Tier & Rationale:** `Tier 2 (Neon / Sonnet Claude)` — Standard Prisma transactional CRUD routes invoking the pure capacity engine on read/write.
- **Acceptance Criteria:**
  - `GET /api/projects` returns project summaries with server count, data source badge, overall action status (`OK` vs. `ACTION_REQUIRED`), and updated timestamp.
  - `POST /api/projects` and `PUT /api/projects/[id]` validate complete project + servers + storage items + optional scheduler payloads with Zod, persist atomically via Prisma `$transaction`, and return the computed forecast alongside saved records.
  - `POST /api/projects/[id]/refresh-telemetry` re-fetches metrics from the active provider for existing `hostEntityId`s, updates telemetry fields while preserving user-entered growth rates, retention notes, manual logical storage items, and scheduler configs, and updates `dataSource` + `telemetryFetchedAt`.
  - `DELETE /api/projects/[id]` cleanly cascades server & storage records and returns `200`.
- **Verification Method:** Run `npm run lint && npm run build`.

### Batch 2.99: Phase 2 Review (Tier 3 (Carbon / Opus Claude))
- **ID:** T-2.R
- **Status:** `[ ] PENDING`
- **Goal:** Audit all Phase 2 telemetry adapters and API endpoints for security (zero token leakage), Zod validation coverage, error handling, and Live/Demo contract parity.
- **Requirement:** `FR-01`, `FR-02`, `FR-03`, `FR-04`, `FR-05`, `NFR-01`, `NFR-02`
- **Related Files:** All files in `src/lib/telemetry/` and `src/app/api/`
- **Dependencies:** `T-2.1`, `T-2.2`, `T-2.3`
- **Tier & Rationale:** `Tier 3 (Carbon / Opus Claude)` — Security and API boundary verification across server routes and external Dynatrace integration.
- **Acceptance Criteria:**
  - Confirmed zero API responses or console logs ever include raw or encrypted Dynatrace API tokens.
  - Confirmed Demo Mode works seamlessly when `IntegrationSetting` row does not exist yet or token is unconfigured.
  - All unit tests, lint, and production build pass.
- **Verification Method:** Run `npm run test -- --run && npm run lint && npm run build`.

---

## Phase 3: Web UI — Dashboard, `Add Project` Wizard, Scheduler Config & Forecast Visualizations

### Batch 3.1 (Tier 2 (Neon / Sonnet Claude))
- **ID:** T-3.1
- **Status:** `[ ] PENDING`
- **Goal:** Build the clean enterprise application shell (`AppShell`, `TopNav`, persistent `Live Dynatrace` / `Demo Mode` status pill), the **Settings page** (`/settings`), and the **Project Dashboard** (`/`) with the **Add Project** primary button, search/filter, and project status cards/table.
- **Requirement:** `FR-01`, `FR-02`
- **Related Files:** `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/settings/page.tsx`, `src/components/layout/AppShell.tsx`, `src/components/layout/DataSourceBadge.tsx`, `src/components/settings/DynatraceConfigForm.tsx`, `src/components/projects/ProjectDashboard.tsx`
- **Dependencies:** `T-2.2`, `T-2.3`
- **Tier & Rationale:** `Tier 2 (Neon / Sonnet Claude)` — Standard Next.js UI pages and forms consuming the Phase 2 API endpoints.
- **Acceptance Criteria:**
  - Top navigation shows brand title, `Projects` and `Settings` links, and live status badge (`Live Dynatrace` in green or `Demo Mode` in amber with link to Settings).
  - Dashboard (`/`) displays prominent **`+ Add Project`** button, search input, summary stats, and project list with Application Name, Owner Unit, Horizon (`N Years`), Server Count, Data Source badge, Overall Status (`OK` / `Upgrade Needed`), quick actions (`View`, `Edit`, `Export PDF`, `Delete` with confirmation).
  - Empty state clearly guides user to click **Add Project** (or run seed).
  - Settings page lets user switch between `Demo Mode` and `Dynatrace API Token`, enter Base URL + Token (password input with masked saved hint), click **Test Connection** with clear feedback, and edit global default Target Utilization % (`CPU 80%`, `RAM 80%`, `Storage 70%`).
- **Verification Method:** Run `npm run lint && npm run build`.

### Batch 3.2 (Tier 2 (Neon / Sonnet Claude))
- **ID:** T-3.2
- **Status:** `[ ] PENDING`
- **Goal:** Build Steps 1 & 2 of the **Add Project / Edit Project** wizard: Step 1 (Project Metadata, PIC contacts, Forecast Horizon `1–5` years, Lookback `7d/30d/90d`, Peak mode `MAX`/`P95`, Policy overrides) and Step 2 (Searchable Host Picker pulling from Live Dynatrace or Demo catalog, tier role selector, and one-click Telemetry Snapshot preview).
- **Requirement:** `FR-01`, `FR-02`, `FR-03`
- **Related Files:** `src/app/projects/new/page.tsx`, `src/app/projects/[id]/edit/page.tsx`, `src/components/projects/ProjectWizard.tsx`, `src/components/projects/ProjectMetadataStep.tsx`, `src/components/projects/HostPickerStep.tsx`
- **Dependencies:** `T-3.1`
- **Tier & Rationale:** `Tier 2 (Neon / Sonnet Claude)` — Multi-step form state management and host selection UI with identical rendering across Live and Demo providers.
- **Acceptance Criteria:**
  - Step 1 pre-fills policy thresholds from `/api/settings` defaults and enforces `forecastYears` `1..5`.
  - Step 2 displays searchable/filterable hosts (`hostname`, `OS`, `tags/managementZones`, installed CPU/RAM) with a clear banner noting whether data is coming from `Live Dynatrace` or `Demo Mode`.
  - Selecting hosts and clicking Next fetches `/api/telemetry/snapshot` and populates each server's Installed CPU/RAM/Disks and Avg/Peak % automatically.
  - Works seamlessly for both creating a new project (`/projects/new`) and editing an existing project (`/projects/[id]/edit`).
- **Verification Method:** Run `npm run lint && npm run build`.

### Batch 3.3 (Tier 2 (Neon / Sonnet Claude))
- **ID:** T-3.3
- **Status:** `[ ] PENDING`
- **Goal:** Build Step 3 of the Project Wizard: Per-Server Minimal Capacity Criteria Editor (annual Compute & Storage growth %, retention years, auto-populated OS disk mounts + optional "+ Add Manual Logical Storage" rows for DB/Document/Audit/Log/Backup, and the optional per-server **Has Scheduler?** toggle with double-count guard) plus live real-time inline forecast preview and Save action.
- **Requirement:** `FR-04`, `FR-05`
- **Related Files:** `src/components/projects/ServerCriteriaStep.tsx`, `src/components/projects/ServerCriteriaCard.tsx`, `src/components/projects/StorageItemsEditor.tsx`, `src/components/projects/ProjectWizard.tsx`
- **Dependencies:** `T-3.2`
- **Tier & Rationale:** `Tier 2 (Neon / Sonnet Claude)` — Interactive form components with conditional scheduler visibility and client-side real-time recalculation using the pure `engine.ts` module.
- **Acceptance Criteria:**
  - Servers default to `Has Scheduler = false` and hide all scheduler inputs unless explicitly toggled on (respecting that not all servers have schedulers).
  - When `Has Scheduler = true`, shows Scheduler Name, Schedule Window, `Already captured in Dynatrace observed peak?` checkbox (with clear inline explanation that checked = excluded from additive math to prevent double-counting), and Additional CPU Cores / RAM GB inputs.
  - Allows adjusting auto-pulled disk growth % and adding optional manual logical storage items (e.g., External Backup NAS, Audit Trail, Document Storage).
  - Shows instant client-side preview badge (`OK` / `Upgrade Required` / `Expand Storage`) and saves via `POST /api/projects` or `PUT /api/projects/[id]`, redirecting to `/projects/[id]`.
- **Verification Method:** Run `npm run lint && npm run build`.

### Batch 3.4 (Tier 2 (Neon / Sonnet Claude))
- **ID:** T-3.4
- **Status:** `[ ] PENDING`
- **Goal:** Build the Project Detail & Interactive Capacity Forecast Dashboard (`/projects/[id]`) with executive KPI cards, per-server Year 1..N forecast tables, Recharts growth-vs-installed capacity charts, Recommended Server Specification summary table, Refresh Telemetry action, Export PDF trigger button, and transparent Formula Methodology panel.
- **Requirement:** `FR-05`, `FR-06`
- **Related Files:** `src/app/projects/[id]/page.tsx`, `src/components/forecast/SummaryKpiCards.tsx`, `src/components/forecast/ForecastCharts.tsx`, `src/components/forecast/ForecastTable.tsx`, `src/components/forecast/SpecRecommendationTable.tsx`, `src/components/forecast/FormulaDrawer.tsx`
- **Dependencies:** `T-1.3`, `T-2.3`, `T-3.1`
- **Tier & Rationale:** `Tier 2 (Neon / Sonnet Claude)` — Data visualization and structured reporting dashboard wired to deterministic forecast outputs.
- **Acceptance Criteria:**
  - Clearly displays project metadata, PIC contacts, `Live Dynatrace` (with fetch timestamp & lookback) vs. `Demo Mode` provenance banner, and policy thresholds.
  - Renders dynamic columns for `Current (Avg / Peak)`, `Year 1 .. Year N` (matching `project.forecastYears`), `Exact Required`, `Capacity Gap`, `Recommended Spec`, and color-coded status badge (`OK`, `Upgrade Required`, `Expand Storage`).
  - Recharts bar/line charts visually compare `Installed Capacity` (reference line) against `Year 1..N Projected Peak` and `Required Capacity` for CPU, RAM, and Storage per server.
  - Includes a collapsible **Formula Methodology** panel showing the exact corrected equations and scheduler double-count rule.
  - Includes **Refresh Telemetry**, **Edit Criteria**, and **Export PDF** buttons (Export PDF links to `/api/projects/[id]/export/pdf`, enabled in Batch 4.1).
- **Verification Method:** Run `npm run lint && npm run build`.

### Batch 3.99: Phase 3 Review (Tier 3 (Carbon / Opus Claude))
- **ID:** T-3.R
- **Status:** `[ ] PENDING`
- **Goal:** End-to-end UI/UX, state consistency, and calculation alignment audit across Settings, Dashboard, `Add Project` Wizard, optional Scheduler flows, and Forecast Dashboard in Demo Mode.
- **Requirement:** `FR-01`, `FR-02`, `FR-03`, `FR-04`, `FR-05`, `FR-06`
- **Related Files:** All files in `src/app/` and `src/components/`
- **Dependencies:** `T-3.1`, `T-3.2`, `T-3.3`, `T-3.4`
- **Tier & Rationale:** `Tier 3 (Carbon / Opus Claude)` — Holistic cross-page integration audit verifying zero calculation drift between wizard preview and saved forecast page.
- **Acceptance Criteria:**
  - Verified full flow: `Add Project` -> select multiple Demo hosts -> toggle scheduler on 1 server only (leave others `false`) -> verify double-count toggle behavior -> save -> verify Forecast Dashboard renders accurate charts, gaps, and specs.
  - Verified no hydration warnings, TypeScript errors, or unhandled loading/error states.
- **Verification Method:** Run `npm run test -- --run && npm run lint && npm run build`.

---

## Phase 4: Executive PDF Report Export, Deployment Readiness & Final Review

### Batch 4.1 (Tier 3 (Carbon / Opus Claude))
- **ID:** T-4.1
- **Status:** `[ ] PENDING`
- **Goal:** Implement the server-side Executive PDF Capacity Planning Report using `@react-pdf/renderer` (`src/lib/pdf/CapacityReportDocument.tsx`, `src/lib/pdf/generate-report.ts`) and expose it via `GET /api/projects/[id]/export/pdf`, wired cleanly to the `Export PDF` buttons on Dashboard and Project Detail pages.
- **Requirement:** `FR-07`, `NFR-02`
- **Related Files:** `src/lib/pdf/CapacityReportDocument.tsx`, `src/lib/pdf/generate-report.ts`, `src/app/api/projects/[id]/export/pdf/route.ts`, `src/lib/pdf/__tests__/generate-report.test.ts`
- **Dependencies:** `T-1.3`, `T-2.3`, `T-3.4`
- **Tier & Rationale:** `Tier 3 (Carbon / Opus Claude)` — Complex multi-page PDF layout/pagination, crisp enterprise typography, server-side binary streaming in Next.js App Router (`runtime = "nodejs"`), and binary output smoke test.
- **Acceptance Criteria:**
  - `GET /api/projects/[id]/export/pdf` returns `Content-Type: application/pdf` and `Content-Disposition: attachment; filename="Capacity_Plan_<slug>_<YYYY-MM-DD>.pdf"`.
  - PDF cleanly paginates and includes all required sections:
    1. **Report Header & Metadata:** Project Name, Owner Unit/Division, Report Date, Forecast Horizon (`1–5 Years`), Lookback Window, Peak Mode (`MAX`/`P95`), and Data Source Provenance (`Live Dynatrace` + fetch timestamp OR prominent `DEMO / SIMULATED DATA` badge).
    2. **Executive Server Specification Summary (Underlying Procurement Table):** Per-server Installed Spec vs. Exact Required Capacity vs. Gap vs. **Recommended Target Specification** (CPU Cores, RAM GB, Total Storage GB) and Action Status.
    3. **Shared Policy Thresholds & Assumptions:** CPU/RAM/Storage Target Utilization %, 1-server baseline note (no HA multiplier).
    4. **Per-Server Detailed Year-by-Year Forecast (`Year 1 .. Year N`):** Compute (CPU & RAM) and Storage breakdown per mount/logical item, plus Scheduler impact note (`No Scheduler` / `Included in Dynatrace Peak` / `+X Cores / +Y GB Added`) and Retention Years.
    5. **Formula Methodology Reference & PIC Sign-Off Block:** Exact equations used + signature lines for PIC ASP, PIC IOG, PIC IDG, and PIC USER/Business.
  - Unit test in `src/lib/pdf/__tests__/generate-report.test.ts` verifies non-empty valid PDF buffer (`%PDF-` header) renders in `< 5s` for a multi-server project (with mixed scheduler & non-scheduler servers).
- **Verification Method:** Run `npm run test -- --run src/lib/pdf/__tests__/generate-report.test.ts && npm run lint && npm run build`.

### Batch 4.2 (Tier 1 (Helium))
- **ID:** T-4.2
- **Status:** `[ ] PENDING`
- **Goal:** Finalize deployment readiness files and write a concise, operator-friendly `README.md` covering local setup, PostgreSQL migrations & Demo seed, Dynatrace API Token scopes (`entities.read`, `metrics.read`), switching between Demo Mode and Live Dynatrace, internal corporate TLS (`NODE_EXTRA_CA_CERTS`), and Linux (`systemd`) / Windows internal server deployment.
- **Requirement:** `NFR-01`, `NFR-04`
- **Related Files:** `README.md`, `.env.example`, `next.config.ts`
- **Dependencies:** `T-4.1`
- **Tier & Rationale:** `Tier 1 (Helium)` — Documentation and deployment configuration cleanup.
- **Acceptance Criteria:**
  - `README.md` includes clear step-by-step quickstart (`npm install`, `.env`, `npx prisma db push`, `npm run db:seed`, `npm run dev`), Dynatrace token setup guide, and standalone production build instructions.
  - `.env.example` matches every environment variable read by the codebase.
- **Verification Method:** Run `npm run lint && npm run build`.

### Batch 4.99: Final Release Review & Acceptance Gate (Tier 3 (Carbon / Opus Claude))
- **ID:** T-4.R
- **Status:** `[ ] PENDING`
- **Goal:** Perform final end-to-end release verification across all requirements (`FR-01`–`FR-07`, `NFR-01`–`NFR-04`), verify dependency/security hygiene, verify PDF export quality, and pause for explicit user approval before any production deployment.
- **Requirement:** `FR-01`, `FR-02`, `FR-03`, `FR-04`, `FR-05`, `FR-06`, `FR-07`, `NFR-01`, `NFR-02`, `NFR-03`, `NFR-04`
- **Related Files:** `PLAN.md`, `README.md`, `package.json`, `prisma/schema.prisma`, `src/lib/capacity/engine.ts`, `src/lib/telemetry/dynatrace-provider.ts`, `src/lib/pdf/CapacityReportDocument.tsx`
- **Dependencies:** All Phase 1–4 tasks
- **Tier & Rationale:** `Tier 3 (Carbon / Opus Claude)` — Full system audit, PRD traceability verification, security hygiene check, and production release gate.
- **Acceptance Criteria:**
  - Full unit test suite, ESLint, Prisma validation, and production build (`npm run build`) pass with zero errors.
  - Every `FR-01..FR-07` and `NFR-01..NFR-04` acceptance criterion is verified and checked off.
  - No secrets committed; token encryption & masking confirmed.
  - Explicit checkpoint presented to user requesting approval prior to production deployment.
- **Verification Method:** Run `npx prisma validate && npm run test -- --run && npm run lint && npm run build`.