# AV-Hostel Backend REST API

Production-ready backend services for the **AV-Hostel** platform — a hostel and PG management system featuring student discovery, booking workflows, bed-level inventory tracking, offline manual payment verification, operations & maintenance management, visitor gate-passes, attendance roll calls, and platform governance across five primary roles.

Governed strictly by the authoritative **AV-Hostel MVP SRS v1.1 (21 November 2026)**.

---

## Table of Contents

- [Architectural Overview](#architectural-overview)
- [Technology Stack](#technology-stack)
- [System Roles & Authority Scopes](#system-roles--authority-scopes)
- [Feature Modules & Domain APIs](#feature-modules--domain-apis)
- [Database Schema & Collections](#database-schema--collections)
- [API Conventions & Security Invariants](#api-conventions--security-invariants)
- [Getting Started & Local Setup](#getting-started--local-setup)
- [Available NPM Scripts](#available-npm-scripts)
- [Testing & Quality Verification](#testing--quality-verification)
- [Directory Structure](#directory-structure)
- [License & Governance](#license--governance)

---

## Architectural Overview

The backend is built as a **feature-based modular monolith**:
- **Layered Boundary:** Separation of transport (`controllers/`), business rules & transactions (`services/`), input validation schemas (`validators/`), and database persistence (`src/database/models/`).
- **Centralized Routing:** All domain routers are registered cleanly under the central router at `src/routes/index.ts` mounted on `/api/v1/*`.
- **Anti-Enumeration Safeguards (SRS §5.3):** Resource access checks return uniform `404 Not Found` responses when querying non-existent or foreign-scope resources to mitigate identifier harvesting.
- **Financial Precision:** All monetary amounts across invoices, payments, deposits, and maintenance tasks are recorded strictly in **integer minor currency units (paise)** to prevent IEEE 754 floating-point drift.
- **Idempotency Protections:** Critical write operations (booking creation, manual payment entries) enforce database-level compound unique constraints on idempotency keys.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Runtime & Language** | Node.js (>=20.x), TypeScript 5.8 |
| **Web Framework** | Express 5.3 |
| **Database & ODM** | MongoDB (>=6.0), Mongoose 9.12 |
| **Authentication & Identity** | Clerk (`@clerk/express`) with custom RBAC claims |
| **Asset & Media Management** | Cloudinary v2 (Signed upload parameters & authenticated private deliveries) |
| **Schema Validation** | Zod 3.24 |
| **Security Headers & CORS** | Helmet 8.3, CORS 2.8 |
| **Test Runner** | Node.js Test Runner (`node:test`, `node:assert/strict`) via TSX |

---

## System Roles & Authority Scopes

### 1. System Roles (SRS §2.1)
- **`super_admin`:** Unrestricted platform oversight, platform manager assignment, global configuration, user suspension.
- **`platform_manager`:** City-scoped administrative supervision, property listing verifications, and localized support triage.
- **`owner`:** Commercial hostel owner managing properties, room/bed inventory, staff, tenant onboarding, and financial balances.
- **`property_manager` / `warden`:** Operational on-site staff managing complaints, maintenance tickets, visitor gate-passes, move-out inspections, and night attendance.
- **`student` / `tenant`:** End-users exploring marketplace listings, requesting visits/bookings, signing agreements, logging payments, and submitting complaints.

### 2. Authority Scopes (SRS §2.2, §5.1)
- **`global`:** Entire platform access across all entities (restricted to Super Admin).
- **`city`:** Restricted to assigned municipal boundaries (Platform Managers).
- **`property`:** Restricted to owned or managed hostel properties (Owners & Wardens).
- **`self`:** Restricted strictly to caller's own personal entity records (Students & Tenants).

---

## Feature Modules & Domain APIs

All routes are prefixed with `/api/v1`.

### 1. Authentication & Users (`/me`, `/admin`)
- `GET /me` — Current authenticated user profile with active role context.
- `PATCH /me` — Profile update with mass-assignment protection on privileged fields.
- `GET /me/workspaces` — Discover authorized role contexts and municipal/property scopes.
- `POST /me/active-workspace` — Select active workspace role.
- `GET /admin/users` — Super admin user management with status filters.
- `PATCH /admin/users/:id/status` — Suspend/reactivate accounts (with self-suspension guard).
- `GET /admin/platform-managers` — Manage Platform Managers and city scope assignments.
- `GET /admin/dashboard` — Platform KPIs and pending queue aggregations.

### 2. Owners & Property Inventory (`/owners`, `/properties`)
- `POST /owners` — Register owner KYC profile and emergency contacts.
- `GET /owners/me` — Retrieve owner profile and verified status.
- `POST /properties` — Create hostel property (draft status).
- `POST /properties/:id/verification-request` — Submit property for platform manager review.
- `POST /properties/:id/rooms` & `POST /properties/:id/rooms/:roomId/beds` — Bed-level inventory foundation.
- `PATCH /properties/:id/inventory/beds/:bedId/status` — Mark beds as operational or under maintenance.

### 3. Marketplace, Enquiries & Bookings (`/marketplace`, `/enquiries`, `/visits`, `/bookings`)
- `GET /marketplace/search` — Filter public properties by city, price, gender policy, and room sharing.
- `GET /marketplace/properties/:id` — Public property profile, amenities, and available room types.
- `POST /saved-properties/:propertyId` & `GET /saved-properties` — Student favorite listings.
- `POST /enquiries` & `PATCH /enquiries/:id` — Property enquiries and communications.
- `POST /visits` & `PATCH /visits/:id` — Schedule, cancel, or record in-person visit outcomes.
- `POST /bookings` — Idempotent booking request with start/end interval overlap prevention.
- `PATCH /bookings/:id/status` — Owner booking acceptance/rejection lifecycle.

### 4. Tenants, Allocations & Documents (`/tenants`, `/allocations`, `/agreements`, `/documents`)
- `POST /tenants` — Convert confirmed booking into official tenant record with snapshot.
- `POST /allocations` — Assign tenant to an available bed, marking bed occupied.
- `POST /allocations/:id/transfer` — Bed transfer workflow preserving allocation history.
- `POST /allocations/:id/end` — Conclude bed allocation on tenant checkout.
- `POST /agreements` & `POST /agreements/:id/terminate` — Rental agreements lifecycle.
- `POST /tenants/:id/documents/signature` — Generate signed Cloudinary upload tokens for private KYC docs.
- `GET /files/:assetId/access` — Secure, short-lived signed access URLs for verified parties.

### 5. Financial Management & Deposits (`/invoices`, `/payments`, `/security-deposits`)
- `POST /invoices` — Create rent invoices with due dates, period bounds, and line items.
- `PATCH /invoices/:id/void` — Void unpaid invoices with audit justification.
- `POST /payments/claim` — Tenant submits manual payment receipt (UPI, cash, bank transfer) with idempotency key.
- `POST /payments/:id/verify` — Owner marks payment claim verified, updating invoice balance.
- `POST /payments/:id/reverse` — Reverse bounced or invalid payments with audit reason.
- `POST /security-deposits` & `POST /security-deposits/:id/settle` — Manage security deposits and itemized damage deductions.

### 6. Operations, Complaints & Maintenance (`/complaints`, `/maintenance`)
- `POST /complaints` — Submit hostel complaints with severity tagging (`low`, `medium`, `high`, `urgent`).
- `PATCH /complaints/:id/status` — Resolve or close complaints with append-only timeline events.
- `POST /maintenance` — Create maintenance tasks linked to rooms/beds with estimated costs.
- `PATCH /maintenance/:id/status` — Advance maintenance from `reported` $\rightarrow$ `in_progress` $\rightarrow$ `completed`.

### 7. Notices, Visitors, Attendance & Move-Out (`/notices`, `/visitors`, `/attendance`, `/moveout`)
- `POST /notices` — Broadcast hostel announcements targeted to specific properties.
- `POST /visitors` & `PATCH /visitors/:id/checkin` — Visitor gate-pass issuance and tracking.
- `POST /attendance/roll-call` — Record nightly roll calls (guaranteed single record per tenant/day via compound unique index).
- `POST /moveout` & `POST /moveout/:id/inspection` — Move-out notice submission and room inspection clearance.

### 8. Notifications, Support & System Audit (`/notifications`, `/support`, `/admin/audit-logs`)
- `GET /notifications` & `PATCH /notifications/read-all` — In-app notification center.
- `POST /support` & `POST /support/:id/messages` — Support tickets with role-based internal note redaction.
- `GET /admin/audit-logs` — Immutable platform audit trail with recursive PII masking (`AuditService`).

---

## Database Schema & Collections

All models reside under [backend/src/database/models/](file:///f:/Engineering/VYORAI/AV-Hostel/backend/src/database/models/) and fulfill the 28 collection requirements of SRS Table 26:

```
src/database/models/
├── access-control/     # RoleModel, PermissionModel, UserRoleAssignmentModel
├── attendance/         # AttendanceModel, NoticeModel, VisitorPassModel, MoveOutRequestModel
├── bookings/           # BookingModel, BookingEventModel
├── finance/            # RentInvoiceModel, ManualPaymentModel, PaymentEventModel, SecurityDepositModel
├── marketplace/        # SavedPropertyModel, EnquiryModel, VisitRequestModel
├── operations/         # ComplaintModel, ComplaintEventModel, MaintenanceTaskModel
├── owners/             # OwnerProfileModel
├── properties/         # PropertyModel, RoomModel, BedModel
├── support/            # SupportTicketModel, TicketMessageModel, NotificationModel, NotificationPreferenceModel, AuditLogModel
├── tenants/            # TenantModel, BedAllocationModel, RentalAgreementModel, TenantDocumentModel
└── users/              # UserModel
```

---

## API Conventions & Security Invariants

### 1. Standard Response Envelope (SRS §7.1)
All HTTP responses adhere to a consistent JSON envelope:

**Success Response (HTTP 200/201):**
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "timestamp": "2026-11-22T15:00:00.000Z",
    "requestId": "uuid-v4",
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}
```

**Error Response (HTTP 4xx/5xx):**
```json
{
  "success": false,
  "error": {
    "code": "INVALID_STATE_TRANSITION",
    "message": "Human-readable explanation of error.",
    "details": []
  },
  "meta": {
    "timestamp": "2026-11-22T15:00:00.000Z",
    "requestId": "uuid-v4"
  }
}
```

### 2. Security Invariants
- **Authentication:** Verified via Clerk Bearer tokens on protected endpoints.
- **Authorization Guard:** Evaluates role, authority scope, and required permission before controller execution.
- **PII Redaction:** `AuditService` recursively masks sensitive values (`password`, `token`, `pan`, `aadhaar`, `bankAccount`, `ifsc`) before persisting event entries.
- **Signed Cloudinary Uploads:** Upload parameters include signed SHA signatures with short expirations; direct unauthenticated public bucket uploads are blocked.

---

## Getting Started & Local Setup

### Prerequisites
- **Node.js** >= 20.x
- **MongoDB** >= 6.0 (running locally on `mongodb://127.0.0.1:27017` or MongoDB Atlas)
- **NPM** or compatible package manager

### 1. Clone & Install
```bash
cd backend
npm install
```

### 2. Environment Configuration
Create a `.env` file in `backend/` based on `.env.example`:
```env
NODE_ENV=development
PORT=5000
APP_NAME=AV-Hostel
FRONTEND_URL=http://localhost:3000
MONGODB_URI=mongodb://127.0.0.1:27017/av-hostel

# Clerk Authentication (SRS §11.3)
CLERK_SECRET_KEY=sk_test_...
CLERK_PUBLISHABLE_KEY=pk_test_...

# Cloudinary Asset Storage (SRS §11.3)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

### 3. Run the Development Server
```bash
npm run dev
```
The server will start on `http://localhost:5000` with hot reloading enabled via `tsx`.

Health check endpoint: `GET http://localhost:5000/api/v1/health`

---

## Available NPM Scripts

| Script | Command | Purpose |
| :--- | :--- | :--- |
| `npm run dev` | `tsx watch src/server.ts` | Runs the server in development mode with hot-reloading |
| `npm run build` | `tsc` | Compiles TypeScript down to production JavaScript in `dist/` |
| `npm start` | `node dist/server.js` | Executes the compiled production server |
| `npm run typecheck` | `tsc --noEmit` | Validates TypeScript types across the entire project |
| `npm test` | `node --import tsx --test "tests/**/*.test.ts"` | Executes the complete automated test suite |

---

## Testing & Quality Verification

The backend is backed by an automated test suite executed via the native Node.js test runner:

```bash
npm test
```

### Test Suite Execution Summary
- **Tests Passing:** **381 / 381** (100% pass rate)
- **Test Suites:** **116 suites** across all 13 modules
- **Failures:** 0
- **Skipped:** 0
- **Duration:** ~13.1 seconds

---

## Directory Structure

```text
backend/
├── src/
│   ├── app.ts                  # Express application setup, middlewares & error handling
│   ├── server.ts               # HTTP server bootstrap & MongoDB connection
│   ├── authorization/          # RBAC engine, permission catalog & scope evaluators
│   ├── config/                 # Environment validation via Zod
│   ├── database/
│   │   ├── connection.ts       # Mongoose connection manager
│   │   └── models/             # 35 domain-organized Mongoose models
│   ├── middleware/             # Auth, role guards, validation & error handler
│   ├── modules/                # 13 feature modules (routes, controllers, services)
│   ├── routes/
│   │   └── index.ts            # Central API v1 router
│   ├── services/               # Shared utilities (e.g. Cloudinary service)
│   └── utils/                  # Standard envelope response helpers & loggers
├── tests/                      # 22 test files covering all functional domains
├── .env.example                # Template environment variables
├── package.json
└── tsconfig.json
```

---

## License & Governance

Internal engineering asset for **VYORAI / AV-Hostel**. All rights reserved.  
Governed strictly by **AV-Hostel MVP SRS v1.1 (21 Nov 2026)**.
