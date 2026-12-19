# Application Capacity Planning Platform

Post-release infrastructure capacity planning and forecasting platform built with **Next.js (App Router, TypeScript)**, **PostgreSQL + Prisma**, **Recharts**, and server-side **PDF export (`@react-pdf/renderer`)**.

It supports two interchangeable telemetry modes with identical contracts:
- **Demo Mode (default):** 10 built-in enterprise hosts (Linux & Windows across App, Backend, and Database tiers) with deterministic scaling across `7d`/`30d`/`90d` and `MAX`/`P95`.
- **Live Dynatrace API v2:** Server-side proxy using an AES-256-GCM encrypted API token with automatic transparent fallback to Demo Mode when unconfigured or unreachable.

---

## Features

- **Project Dashboard (`/`):** Manage capacity plans, view status (`OK` / `Upgrade Needed`), search & filter, edit criteria, refresh telemetry, export PDF, or delete with confirmation.
- **Guided 3-Step Project Wizard (`/projects/new`, `/projects/[id]/edit`):**
  1. Metadata, PIC contacts (`ASP`, `IOG`, `IDG`, `User`), forecast horizon (`1–5` years), lookback (`7d`/`30d`/`90d`), peak mode (`MAX`/`P95`), and target utilization overrides.
  2. Searchable host picker with live provenance badge (`Live Dynatrace` vs. `Demo Mode`) and tier assignment.
  3. Per-server annual growth %, retention policy, auto-populated OS disks + optional manual logical storage items, and an optional **Has Scheduler?** toggle (`false` by default) with double-count prevention.
- **Interactive Forecast Dashboard (`/projects/[id]`):** Executive KPI cards, procurement-rounded server spec recommendations, Recharts growth-vs-installed ceiling charts, Year `1..N` breakdown tables, and collapsible Formula Methodology reference.
- **Executive PDF Report (`/api/projects/[id]/export/pdf`):** Landscape A4 report rendered server-side (no headless Chromium required) with provenance badge, procurement table, Year `1..N` tables, scheduler/retention notes, formula reference, and PIC sign-off block.

---

## Quickstart (Local Development)

### Prerequisites
- Node.js `20+` (tested on Node `22`)
- PostgreSQL `14+`

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
On Windows PowerShell:
```powershell
Copy-Item .env.example .env
```

Generate a 32-byte encryption key for `APP_ENCRYPTION_KEY`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Fill in `.env`:
| Variable | Required | Description |
| :--- | :---: | :--- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (`postgresql://user:pass@host:5432/capacity_planning?schema=public`). |
| `APP_ENCRYPTION_KEY` | Yes (for Live Dynatrace) | 32-byte key (64 hex chars or canonical 32-byte base64) used for AES-256-GCM encryption of the stored Dynatrace API token. |
| `NODE_EXTRA_CA_CERTS` | Optional | Path to a corporate CA certificate bundle (`.pem`) for internal TLS Dynatrace Managed hosts. |

### 3. Push schema & seed Demo project
```bash
npx prisma db push
npm run db:seed
```
This creates the schema tables and seeds an example 3-year project (`BSI Mobile & Digital Banking Gateway`) with mixed server tiers (App without scheduler, Backend with unobserved batch scheduler, Database with physical & logical storage).

### 4. Start development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Dynatrace API v2 Integration Setup

By default the platform operates in **Demo Mode**. To connect a live Dynatrace environment:

1. In Dynatrace, create an **API Token** with these two **read-only** scopes:
   - `entities.read` (*Read entities*)
   - `metrics.read` (*Read metrics*)
2. Open **`/settings`** in the web app.
3. Select **Live Dynatrace API Token**.
4. Enter your **Base URL** (no trailing slash needed):
   - SaaS: `https://{environment-id}.live.dynatrace.com`
   - Managed: `https://{host}/e/{environment-id}`
5. Paste the API Token and click **Test Connection** to verify both scopes.
6. Click **Save Settings**. The token is encrypted server-side using `AES-256-GCM` before storing in PostgreSQL and is never returned to the browser (only the masked hint `****XXXX` is displayed).

To switch back to **Demo Mode**, select **Demo Mode (Simulated Hosts)** in `/settings` and click **Save Settings**.

### Internal Corporate TLS
If your Dynatrace Managed host uses an internal corporate Certificate Authority:
```bash
export NODE_EXTRA_CA_CERTS=/etc/ssl/certs/corporate-ca.pem
```
Or in PowerShell:
```powershell
$env:NODE_EXTRA_CA_CERTS = "C:\certs\corporate-ca.pem"
```

---

## Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Create standalone production build |
| `npm run start` | Start Next.js production server |
| `npm run lint` | Run ESLint checks |
| `npm run test -- --run` | Run Vitest unit & contract tests (PowerShell: `npm run test '--' --run`) |
| `npm run db:generate` | Regenerate Prisma Client |
| `npm run db:push` | Sync Prisma schema to PostgreSQL |
| `npm run db:seed` | Seed the Demo Capacity Plan project |

---

## Standalone Production Deployment

`next.config.ts` is configured with `output: "standalone"` and `serverExternalPackages: ["@react-pdf/renderer"]`.

### 1. Build
```bash
npm ci
npx prisma generate
npm run build
```

Copy static assets into the standalone bundle:
```bash
cp -r .next/static .next/standalone/.next/static
cp -r public .next/standalone/public   # if a public/ directory exists
```

### 2. Run on Linux (`systemd`)
Example `/etc/systemd/system/capacity-planning.service`:
```ini
[Unit]
Description=Application Capacity Planning Platform
After=network.target postgresql.service

[Service]
Type=simple
WorkingDirectory=/opt/capacity-planning/.next/standalone
Environment=NODE_ENV=production
Environment=PORT=3000
Environment=HOSTNAME=0.0.0.0
EnvironmentFile=/opt/capacity-planning/.env
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```
Enable & start:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now capacity-planning
```

### 3. Run on Windows Internal Server
```powershell
$env:NODE_ENV = "production"
$env:PORT = "3000"
$env:HOSTNAME = "0.0.0.0"
# Load DATABASE_URL, APP_ENCRYPTION_KEY (and optional NODE_EXTRA_CA_CERTS) from your environment / service wrapper (e.g. NSSM or PM2)
node .next\standalone\server.js
```

---

## Core Capacity Methodology (1-Server Baseline)

- `Current_Avg = Installed × (Avg% / 100)`
- `Current_Peak = Installed × (Peak% / 100)`
- `Year_y_Peak = Current_Peak × (1 + Growth% / 100)^y` for `y = 1 .. forecastYears`
- `Unobserved_Batch = (hasScheduler && !schedulerAlreadyInPeak) ? BatchLoad : 0`
- `Required_Compute = (Year_N_Peak + Unobserved_Batch) / (Target% / 100)`
- `Required_Storage = Year_N_Peak / (StorageTarget% / 100)`
- `Gap = MAX(0, Required - Installed)`
- **Procurement rounding** (when `Gap > 0`): CPU → next even core (min `2`); RAM → `4 GB` steps `≤ 32 GB` / `8 GB` steps `> 32 GB`; Storage → `10 GB` steps `< 100 GB` / `50 GB` steps `≥ 100 GB`.
