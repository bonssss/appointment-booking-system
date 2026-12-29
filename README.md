# Appointly — Appointment Booking & Management System

A full-stack, role-based appointment scheduling platform built as a monorepo with an **ASP.NET Core Web API (.NET 10 + Dapper + PostgreSQL)** backend and a **Next.js 16 (React 19 + TypeScript + Tailwind CSS)** frontend.

## Overview

Appointly connects **Customers**, **Service Providers**, and **Platform Administrators** in one scheduling workflow:

- **Customers** discover active providers and services, view real-time available slots in the provider's local time zone, book appointments without double-booking, reschedule or cancel reservations, leave verified reviews on completed appointments, and chat with a **Gemini AI Receptionist** to find matching services and open slots.
- **Providers** manage their profile, services, recurring weekly hours, one-off blocked periods, and incoming appointment requests (`confirm`, `reject`, `complete`, `no-show`, `cancel`) from a dedicated **Provider Dashboard**.
- **Administrators** manage platform users, assign roles (`Customer`, `Provider`, `Admin`), activate/suspend accounts, approve/suspend providers, and manage service categories from the **Admin Dashboard**.

## Repository Structure

```text
appointment-setter/
├── AppointmentBooking.API/            # .NET 10 Web API (Dapper + PostgreSQL)
│   ├── Controllers/                   # Auth, Admin, Providers, Services, ServiceCategories, Availability, Appointments, Reviews, Notifications, AI
│   ├── Services/                      # Business logic & Dapper data access
│   ├── Models/                        # Domain models
│   ├── DTOS/                          # Request/response DTOs
│   ├── Database/                      # PostgreSQL SQL schema scripts (001–011)
│   ├── Context/DapperContext.cs       # Npgsql connection factory
│   ├── Middleware/                    # Global RFC 7807 ProblemDetails exception handler
│   ├── Health/                        # DB health check for /health
│   ├── Extensions/                    # DateTime normalization + Swagger security filter
│   ├── appointment_booking_srs_sdd.md # Full SRS & SDD specification (v1.0)
│   └── Program.cs
├── appointment-frontend/
│   └── frontend/                      # Next.js 16 App Router frontend
│       ├── src/app/                   # Landing, /login, /register, /providers, /providers/[id], /appointments, /provider, /admin, /notifications, /ai-assistant
│       ├── src/components/            # Navbar, Footer, AuthSplitLayout, DashboardShell, DashboardCharts, StatusBadge
│       ├── src/context/AuthContext.tsx
│       └── src/lib/api.ts             # Fetch client with automatic JWT refresh-token rotation
├── AppointmentBooking.Tests/          # API tests (xUnit) against a real, temporary PostgreSQL database
├── .env.example
└── README.md
```

## Technology Stack

| Layer | Technology |
|---|---|
| **Backend** | ASP.NET Core Web API (.NET 10), C#, REST Controllers |
| **Database & ORM** | PostgreSQL (`btree_gist` exclusion constraint), Dapper, Npgsql |
| **Auth & Security** | JWT Bearer access tokens, SHA-256 hashed refresh-token rotation, BCrypt password hashing |
| **Email & Alerts** | MailKit SMTP email delivery + PostgreSQL in-app notifications |
| **AI Assistant** | Google Gemini API (`gemini-3.5-flash-lite`) with read-only tool calling & local fallback |
| **API Docs** | OpenAPI / Swagger (`Swashbuckle.AspNetCore`) |
| **Frontend** | Next.js 16 (Turbopack), React 19, TypeScript, Tailwind CSS v4 |

## Key Features

- **Conflict-Free Booking Engine:** Database-level `EXCLUDE USING gist` constraint + `pg_advisory_xact_lock` transactions prevent overlapping `Pending`/`Confirmed` bookings (`409 Conflict` on conflicts).
- **Time-Zone-Aware Availability:** Calculates open slots from `weekly_availability`, `blocked_times`, and active appointments in the provider's `TimeZoneId`, storing all timestamps in UTC.
- **Email & In-App Notifications:** Automatically notifies both customers and providers on booking creation, confirmation, rejection, rescheduling, cancellation, completion, and no-show using branded responsive HTML email templates (with plain-text fallback), provider-local time formatting, status pills, and direct dashboard actions. Configure `Smtp:*` and `App__FrontendUrl` for your deployment.
- **AI Assistant:** A Gemini chatbot, on `/ai-assistant` and in a floating window on other pages, for every signed-in role. It answers questions about Appointly only, from the facts in `Services/AiServices/AssistantKnowledge.cs` (update them when behaviour changes), and finds live slots via read-only tools. It never creates a booking without the customer pressing **Book**. Without a `Gemini:ApiKey` it falls back to basic automatic answers.
- **Role-Based Dashboards:** Dedicated `/provider` and `/admin` workspaces with KPI cards, sparklines, status breakdown charts, hourly schedule grid, and user/category governance.
- **Booking Rules:** Each provider can keep free time between appointments and require notice for cancelling or moving a confirmed visit. The notice is copied to each booking, so later changes never affect existing ones. Requires `Database/011_booking_rules_and_audit.sql`.
- **Moderation & Activity Log:** Admins can hide or restore reviews, and every admin change to users, providers, reviews and categories is recorded with who made it.
- **Background Email:** Messages are queued in memory and sent by a background worker, so bookings never wait for the mail server. A normal shutdown sends what is left.
- **Password Reset:** `/forgot-password` emails a single-use link that expires after 30 minutes. Only a hash of the link is stored, and resetting signs the account out everywhere. Needs `Smtp:*`, and `App:FrontendUrl` for the link address. Requires `Database/010_password_reset.sql`.
- **Image Uploads:** Profile photos, provider photos and service images, stored in Cloudinary. Uploads pass through the API, which checks ownership, size (5 MB) and the real file type, and deletes the old file when an image is replaced. Configure `Cloudinary:*`; without it everything else works and uploads explain that they are not set up. Storage sits behind `IImageStorage`. Requires `Database/009_images.sql`.
- **Appointment Reminders:** A background service sends customers one in-app + email reminder ahead of each confirmed appointment. Configure `Reminders:Enabled`, `Reminders:LeadHours` (default 24) and `Reminders:PollMinutes` (default 5). Requires `Database/008_appointment_reminders.sql`.
- **Faster Booking:** Openings per day at a glance, one-click "next available" slot, live countdown to the next visit, activity timeline, and Google Calendar / `.ics` export.
- **Themes & Command Menu:** Light and dark themes driven by the design tokens in `globals.css`, plus a `Ctrl/⌘ K` menu to jump to pages and providers.
- **Rate Limiting & CI:** Built-in ASP.NET Core per-client fixed-window rate limiting (`429 Too Many Requests`) on `/api/v1/auth/*` and `/api/v1/ai/*`, plus GitHub Actions CI and Docker Compose support. Behind a proxy or load balancer, set `ReverseProxy:Count` to the number of proxies so limits apply per visitor.

## Getting Started

### Option A — Run Everything with Docker Compose

Copy `.env.example` to `.env`, then set `POSTGRES_PASSWORD`, `ConnectionStrings__DefaultConnection` (e.g. `Host=postgres;Port=5432;Database=appointment_booking;Username=postgres;Password=<your password>`), and `Jwt__Key` (at least 32 random characters, e.g. `openssl rand -hex 32`). Then start PostgreSQL (auto-initialized with `001`–`011` SQL schemas), the API, and the Next.js frontend:

```bash
cp .env.example .env
# edit .env and fill in the three values above
docker compose up --build
```

- Frontend: `http://localhost:3000`
- API: `http://localhost:5036` (Swagger UI is available when running locally, not inside Docker because the container runs with `Production` and HTTP only)

### Option B — Run Locally Without Docker

#### Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js 22.22+ or 24.15+](https://nodejs.org/)
- [PostgreSQL 15+](https://www.postgresql.org/download/) (or Docker)

### 1. Set Up PostgreSQL & Apply Schemas

Create the `appointment_booking` database and run the SQL scripts in order:

```bash
psql -U postgres -c "CREATE DATABASE appointment_booking;"

cd AppointmentBooking.API
PGPASSWORD=postgres psql -h localhost -U postgres -d appointment_booking -f Database/001_auth_schema.sql
PGPASSWORD=postgres psql -h localhost -U postgres -d appointment_booking -f Database/002_providers_services_schedules.sql
PGPASSWORD=postgres psql -h localhost -U postgres -d appointment_booking -f Database/003_appointments_schema.sql
PGPASSWORD=postgres psql -h localhost -U postgres -d appointment_booking -f Database/004_reviews_notifications.sql
PGPASSWORD=postgres psql -h localhost -U postgres -d appointment_booking -f Database/005_ai_conversations.sql
PGPASSWORD=postgres psql -h localhost -U postgres -d appointment_booking -f Database/006_oauth_accounts.sql
PGPASSWORD=postgres psql -h localhost -U postgres -d appointment_booking -f Database/007_oauth_role_pending.sql
PGPASSWORD=postgres psql -h localhost -U postgres -d appointment_booking -f Database/008_appointment_reminders.sql
PGPASSWORD=postgres psql -h localhost -U postgres -d appointment_booking -f Database/009_images.sql
PGPASSWORD=postgres psql -h localhost -U postgres -d appointment_booking -f Database/010_password_reset.sql
PGPASSWORD=postgres psql -h localhost -U postgres -d appointment_booking -f Database/011_booking_rules_and_audit.sql
```

Upgrading an existing database? Re-run `001`–`011` in order — they are idempotent and add newer columns/constraints (such as `users.phone_number` and `ck_appointments_status`).

### 2. Configure Backend Secrets & Run the API

Inside `AppointmentBooking.API/`, store secrets using `.NET User Secrets` (never commit secrets to `appsettings.json`):

```bash
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=appointment_booking;Username=postgres;Password=postgres"
dotnet user-secrets set "Jwt:Key" "replace-with-a-32-plus-character-random-signing-key"

# Optional: MailKit SMTP email notifications
dotnet user-secrets set "Smtp:Host" "smtp.gmail.com"
dotnet user-secrets set "Smtp:Port" "465"
dotnet user-secrets set "Smtp:EnableSsl" "true"
dotnet user-secrets set "Smtp:Username" "your-email@gmail.com"
dotnet user-secrets set "Smtp:FromEmail" "no-reply@example.com"
dotnet user-secrets set "Smtp:Password" "your-app-password"

# Optional: image uploads (free account at cloudinary.com, keys under Settings > API Keys)
dotnet user-secrets set "Cloudinary:CloudName" "your-cloud-name"
dotnet user-secrets set "Cloudinary:ApiKey" "your-api-key"
dotnet user-secrets set "Cloudinary:ApiSecret" "your-api-secret"

# Optional: Google Gemini AI Receptionist
dotnet user-secrets set "Gemini:ApiKey" "your-gemini-api-key"

dotnet run
```

- API base URL: `http://localhost:5036`
- Swagger UI: `http://localhost:5036/swagger`
- Health check: `http://localhost:5036/health`

### 3. Configure & Run the Frontend

```bash
cd appointment-frontend/frontend
npm install
echo "NEXT_PUBLIC_API_URL=http://localhost:5036" > .env.local
npm run dev
```

Open `http://localhost:3000`.

### 4. Promote Your First Admin User

Public registration creates `Customer` accounts. Promote an initial `Admin` user in PostgreSQL, then use `/admin` to assign `Provider` roles and manage categories:

```bash
PGPASSWORD=postgres psql -h localhost -U postgres -d appointment_booking -c "UPDATE users SET role = 'Admin' WHERE email = 'your-email@example.com';"
```

### 5. Enable Google Sign-In (optional)

The **Sign in with Google** button uses Google Identity Services (OAuth 2.0 / OpenID Connect popup flow). The frontend obtains a signed ID token and the API verifies its signature, issuer, audience, and expiry against Google's public JWKS before issuing Appointly's own JWT + refresh session.

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), create an **OAuth 2.0 Client ID** of type **Web application**.
2. Add `http://localhost:3000` (and `http://127.0.0.1:3000`) under **Authorized JavaScript origins**.
3. Set the same Client ID in both places:
   ```bash
   # Backend (user-secrets for local dev, or Google__ClientId in .env for Docker)
   dotnet user-secrets set "Google:ClientId" "your-client-id.apps.googleusercontent.com"

   # Frontend: appointment-frontend/frontend/.env.local
   NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
   ```
4. Restart the API and frontend. When either value is blank, the Google button is hidden and `POST /api/v1/auth/google` returns `503`.

Verified Google accounts are linked to an existing user with the same email (keeping their current role) or create a new account with an unguessable random password hash. Brand-new Google users pick **Customer** or **Provider** in a dialog right after signing in (`POST /api/v1/auth/google/role`, allowed once per account); new Provider profiles still require admin approval. Links are stored in `oauth_accounts` (`Database/006_oauth_accounts.sql`), and new accounts use `users.oauth_role_pending` (`Database/007_oauth_role_pending.sql`).

## Hosting on Vercel

[`vercel.json`](vercel.json) deploys the website and the API together as one Vercel project on one address: the website is built from source, the API runs from its [Dockerfile](AppointmentBooking.API/Dockerfile), and `/api/*` goes to the API. Vercel Services and container images are in beta.

1. **Database.** Create a PostgreSQL database that supports `btree_gist`, such as [Neon](https://neon.com). From `AppointmentBooking.API/`, apply the scripts using its address:
   ```bash
   for f in Database/0*.sql; do psql "postgresql://..." -v ON_ERROR_STOP=1 -f "$f" || break; done
   ```
2. **Project.** Import the repository in Vercel, keep the root directory as it is, and add these environment variables:

   | Variable | Value |
   | --- | --- |
   | `PORT` | `8080` (where the API's container listens) |
   | `Hosting__Serverless` | `true` |
   | `ReverseProxy__Count` | `1` |
   | `DATABASE_URL` | The `postgresql://` address of the database |
   | `Jwt__Key` | A new key: `openssl rand -hex 32` |
   | `CRON_SECRET` | Another random value: `openssl rand -hex 32` |
   | `App__FrontendUrl` | The site's address, used for links in emails |
   | `Smtp__*`, `Cloudinary__*`, `Gemini__ApiKey` | Same as in [`.env.example`](.env.example) |
   | `Google__ClientId`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Optional; also add the site's address to the client's authorized JavaScript origins |

   Leave `NEXT_PUBLIC_API_URL` out: the website then calls the API on its own address.
3. **Check.** `/health` should say `Healthy`. Then register and [promote yourself to admin](#4-promote-your-first-admin-user).

Vercel pauses the API between requests, so `Hosting__Serverless=true` sends emails before each response instead of in the background. A daily job in `vercel.json` (06:00 UTC) sends reminders for confirmed visits in the next 36 hours. Rate limits are counted separately by each running copy of the API.

## Documentation

- [Software Requirements Specification (SRS) & Software Design Document (SDD)](./AppointmentBooking.API/appointment_booking_srs_sdd.md)
- [Backend API Notes](./AppointmentBooking.API/ReadME.md)

## Tests

```bash
# API: starts PostgreSQL in Docker by default
dotnet test AppointmentBooking.Tests

# API, using a PostgreSQL server you already have (the user must be able to create databases)
TEST_POSTGRES="Host=localhost;Port=5432;Database=postgres;Username=postgres;Password=postgres" dotnet test AppointmentBooking.Tests

# Website
cd appointment-frontend/frontend && npm test
```

API tests create a new database for each run and drop it afterwards. They never open your own database, and they ignore your user secrets, so no real email, AI or image service is used. Both suites run in CI.
