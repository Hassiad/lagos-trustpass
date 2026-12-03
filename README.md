# Lagos TrustPass

**One verified LagID. Faster public service access. Zero duplicate paperwork.**

**Lagos TrustPass** is a production-grade, **LagID-powered Verified Resident Service Access & Bulk Beneficiary Reconciliation Platform** built for the **Identiko LagID Hackathon 2026**. It bridges the gap between **Lagos State residents** applying for public support programmes and the **agencies/supervisors** responsible for verifying identities, preventing duplicate claims, and auditing beneficiary rosters at scale.

---

## 1. Real-World Problem & Pain Points

Across Lagos State, public agencies, local government relief desks, and partner institutions manage high-volume resident support programmes (food relief, primary healthcare vouchers, SME micro-grants, transit rebates, emergency housing aid, and student bursaries). In practice, service delivery breaks down at five predictable points:

1. **Repeated Manual Identity Entry:** Residents submit the same personal details on paper or disconnected forms at every office, introducing spelling errors and inconsistent records.
2. **Unverified or Inactive IDs:** Front-desk staff often cannot verify in real time whether a resident's LagID is active before accepting an application.
3. **Duplicate ("Double-Dipping") Applications:** Without a unique verified identifier tied to each programme request, the same resident can submit multiple active applications for the same benefit.
4. **No Transparency for Residents:** Once a paper or manual request is submitted, residents have no tracking reference number or visibility into whether their case is *Submitted*, *Under Review*, *Approved*, *Completed*, or *Rejected* (and why).
5. **Painful Bulk Beneficiary Vetting:** When an agency receives a spreadsheet of 50–100+ applicants for disbursement, staff have no fast way to separate valid active residents from inactive records or mistyped IDs—causing delays or ghost payouts.

---

## 2. How Lagos TrustPass Solves It

Lagos TrustPass uses the **LagID Sandbox API** as the single trusted identity layer and builds a stateful, role-secured service workflow on top of it:

| Real-World Pain Point | Lagos TrustPass Solution |
| :--- | :--- |
| **Manual ID entry & typos** | **Live LagID KYC Gate (`GET /api/v1/identity/lag/{lagId}`):** Resident enters their LagID once; verified profile details are pulled live from LagID and locked to the application. Inactive/missing (`404`) IDs are blocked immediately. |
| **Duplicate claims** | **Transactional Duplicate Guard (`409 Conflict`):** Enforces *"one active/completed request per verified `lag_id` per programme"* in PostgreSQL and returns the existing tracking reference instead of creating a duplicate. |
| **Zero status visibility** | **QR TrustPass Receipt & Public Tracker:** Every submission generates a unique reference (`LTP-2026-XXXX-XXX`) and scannable QR receipt. Residents can track progress (`SUBMITTED → UNDER_REVIEW → APPROVED → COMPLETED / REJECTED`) including optional reviewer/rejection notes. |
| **Slow bulk vetting** | **Supervisor Bulk Reconciliation (`POST /api/v1/identity/lag/batch`):** Upload a CSV or paste up to 100 LagIDs to get instant `FOUND`, `NOT_FOUND`, and `INVALID_ID` breakdowns, inline ID correction + re-verification, and CSV export. |
| **Assisted desk lookup** | **Staff-Protected Resident Directory (`GET /api/v1/identity/verify`):** Authenticated officers can paginate and search active residents to assist walk-in citizens without exposing resident lists to the public internet. |

> **Clear Responsibility Boundary:** LagID provides authoritative **identity & active-status verification**; Lagos TrustPass owns **programme rules, deduplication, case lifecycle state, and auditability**.

---

## 3. System Architecture & Repository Structure

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                React 19 + Vite + TypeScript + Tailwind UI                 │
│  Public Portal: Overview · Verify & Apply · Track Request                 │
│  Protected Staff Console: Review Queue · Case Registry · Bulk Audit       │
└─────────────────────────────────────┬─────────────────────────────────────┘
                                      │ HTTPS / JSON (Bearer JWT for Staff)
                                      ▼
┌───────────────────────────────────────────────────────────────────────────┐
│              NestJS 10 BFF API (TypeScript + Prisma ORM)                  │
│  • LAG_API_KEY & JWT_SECRET isolated server-side (.env)                   │
│  • Helmet, Throttler Rate Limiting, Global Exception Filter, Validation   │
│  • Role-Based Access Control (ADMIN vs REVIEWER Separation of Duties)     │
└──────────────────┬───────────────────────────────────┬────────────────────┘
                   │ X-API-Key (Server-to-Server)      │ Prisma Client
                   ▼                                   ▼
┌──────────────────────────────────┐  ┌─────────────────────────────────────┐
│        LagID Sandbox API         │  │            PostgreSQL               │
│ • GET  /api/v1/identity/verify   │  │ • StaffUser (RBAC accounts)         │
│ • GET  /api/v1/identity/lag/{id} │  │ • Programme (6 Lagos programmes)    │
│ • POST /api/v1/identity/lag/batch│  │ • ServiceApplication & BatchAuditRun│
└──────────────────────────────────┘  │ • AuditLog (immutable telemetry)    │
                                      └─────────────────────────────────────┘
```

```text
identiko_hackaton_challenge/
├── backend/
│   ├── prisma/
│   │   ├── migrations/              # Production SQL migrations (prisma migrate deploy)
│   │   ├── schema.prisma            # PostgreSQL schema
│   │   └── seed.ts                  # Seeds 6 Lagos programmes & staff RBAC accounts
│   └── src/
│       ├── applications/            # Service submission, duplicate guard, state machine, tracking
│       ├── audit/                   # Paginated & filterable immutable audit trail
│       ├── auth/                    # JWT authentication, scrypt verification, RolesGuard
│       ├── batch-audit/             # Bulk LagID reconciliation & history persistence
│       ├── common/                  # AllExceptionsFilter & LoggingInterceptor
│       ├── health/                  # Liveness & PostgreSQL readiness (/api/health)
│       ├── lagid-gateway/           # Resilient BFF proxy for all 3 LagID endpoints
│       └── programmes/              # Active Lagos State programmes API
└── frontend/
    └── src/
        ├── api/client.ts            # Axios client with Bearer JWT interceptor
        └── components/              # LandingPage, VerifyAndApplyTab, TrackRequestTab,
                                     # BulkAuditTab, AdminConsoleTab, ServiceRequestsPage,
                                     # SandboxDirectoryDrawer, StaffLoginModal, RejectReasonModal
```

---

## 4. Security, Trust & Separation of Duties

* **Zero Client-Side Key Exposure:** `LAG_API_KEY` lives strictly in server-side `.env` (gitignored) and is never bundled into frontend code or committed to the repository.
* **Public vs. Protected Boundary:**
  * **Public Resident Endpoints:** `GET /api/programmes`, `GET /api/lagid/verify/:lagId`, `POST /api/applications`, `GET /api/applications/track/:query`, `GET /api/health`.
  * **Staff-Protected Endpoints (`JwtAuthGuard` + `RolesGuard`):**
    * **Case Reviewer (`REVIEWER`):** Can view the Review Queue, triage `SUBMITTED → UNDER_REVIEW`, and use the assisted Resident Directory (`GET /api/lagid/directory`). Cannot approve/complete/reject payouts, run bulk audits, or view the security audit trail.
    * **Supervisor (`ADMIN`):** Full oversight—final `APPROVED` / `COMPLETED` / `REJECTED` (with optional rejection reason) sign-off, Bulk Beneficiary Audits (`POST /api/batch-audits`), and the paginated Security & LagID Telemetry Audit Trail (`GET /api/audit`).
* **Hardening & Observability:** `helmet` security headers, `@nestjs/throttler` rate limiting, `scrypt` per-user salted password hashing with `timingSafeEqual`, strict DTO whitelisting (`whitelist: true, forbidNonWhitelisted: true`), and immutable PostgreSQL audit logging recording every LagID call, HTTP status, and latency.

---

## 5. Tech Stack

* **Backend:** NestJS 10, TypeScript, Prisma ORM, PostgreSQL, Swagger/OpenAPI (`/api/docs`), `@nestjs/jwt`, `helmet`, `@nestjs/throttler`, Jest.
* **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, TanStack Query, React Hook Form + Zod, Axios, Recharts, `qrcode.react`, Lucide Icons.

---

## 6. Quick Start

### Prerequisites
* Node.js 20+ and PostgreSQL 15+
* Active LagID Hackathon Team API Key

### 1. Backend Setup (`/backend`)
```bash
cd backend
cp .env.example .env   # Configure DATABASE_URL, JWT_SECRET, and LAG_API_KEY
npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
npm run start:dev
```
* API Base: `http://localhost:3001`
* Swagger Docs: `http://localhost:3001/api/docs`

### 2. Frontend Setup (`/frontend`)
```bash
cd frontend
npm install
npm run dev
```
* App URL: `http://localhost:5173`

### 3. Demo Staff Accounts (Seeded)
* **Supervisor (`ADMIN`):** `supervisor@lagostrustpass.gov.ng` / `TrustPass@2026!`
* **Case Reviewer (`REVIEWER`):** `reviewer@lagostrustpass.gov.ng` / `Reviewer@2026!`

*(One-click quick-fill buttons are also available in the **Staff Sign In** modal for live evaluation.)*

### 4. Run Tests
```bash
cd backend
npm test
```
