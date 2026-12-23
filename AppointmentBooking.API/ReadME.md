# Appointment Booking & Management System

A backend platform for discovering service providers, checking availability, booking appointments, and managing scheduling workflows. Built with **ASP.NET Core Web API (.NET 10)**, **Dapper**, and **PostgreSQL**.

> **Project Status:** In Development — Single-project ASP.NET Core Web API (`AppointmentBooking.API`) with Swagger/OpenAPI configured and initial authentication service scaffolding in progress, guided by the requirements in [appointment_booking_srs_sdd.md](./appointment_booking_srs_sdd.md).

## Overview

The Appointment Booking & Management System is a multi-role appointment platform for businesses such as clinics, salons, consultants, repair services, and tutors.

Customers can discover providers and services, check real-time availability, book appointments, and manage their reservations. Providers can manage their profiles, services, recurring weekly schedules, blocked periods, and appointments. Administrators oversee users, service categories, and platform operations.

The system is organized as a streamlined single-project **ASP.NET Core Web API** (`AppointmentBooking.API`) structured by responsibility (`Controllers/`, `Services/`, `Models/`, `DTOS/`, `Middleware/`).

## User Roles

| Role | Description | Typical Responsibilities |
|---|---|---|
| **Anonymous Visitor** | Unauthenticated user | Browse public active providers, services, availability, and reviews |
| **Customer** | Registered service consumer | Manage profile, book/cancel/reschedule appointments, submit eligible reviews |
| **Provider** | Registered service professional | Manage provider profile, services, weekly schedules, blocked times, and assigned appointments |
| **Admin** | Platform operator | Manage users, provider approvals, service categories, and platform operations |

## Key Features

### Authentication & Account Security
- User registration, sign-in, and profile management (`/api/v1/auth/*`, `/api/v1/users/me`)
- ASP.NET Core Identity password hashing and account lockout/throttling
- Short-lived JWT access tokens and refresh-token rotation with reuse detection and logout revocation
- Password recovery (`forgot-password` / `reset-password`) and email verification

### Provider, Service & Schedule Management
- Provider profiles with display name, description, contact details, location, and time zone (`TimeZoneId`)
- Admin-managed service categories and provider-managed services (duration, optional price, active status)
- Recurring weekly availability (supporting multiple intervals per day) and one-off blocked periods
- Search, filtering, sorting, and pagination for providers and services

### Appointment Engine & Lifecycle
- Server-side available-slot calculation respecting provider time zones, working hours, blocked times, and existing active bookings
- Concurrency-safe booking transactions preventing overlapping active appointments (`409 Conflict` on conflicts)
- Full appointment workflow: confirm, reject, cancel, reschedule, complete, and no-show
- Audit trail via `AppointmentStatusHistory`

### Reviews & Notifications
- In-app notifications and email reminders (via background jobs)
- Customer ratings and reviews restricted to eligible completed appointments

### AI Appointment Assistant (Planned — Milestone 8)
- Natural-language service discovery and available-slot recommendations via the OpenAI API
- Conversation history and tool-assisted search
- **Safety boundary:** AI output is treated as untrusted input; it can suggest options, but never bypasses authentication, authorization, or booking validation, and never creates bookings without explicit customer confirmation.

## Technology Stack

| Area | Technology | Notes |
|---|---|---|
| **Runtime** | .NET 10 (LTS) | Configured in `AppointmentBooking.API.csproj` |
| **API** | ASP.NET Core Web API (Controllers / REST) | `/api/v1` convention |
| **API Documentation** | OpenAPI / Swagger (`Swashbuckle.AspNetCore` `11.0.0`) | Active in Development |
| **Data Access** | Dapper (`DapperContext`) | Lightweight SQL micro-ORM |
| **Database** | PostgreSQL | Target relational database |
| **Auth & Security** | JWT Bearer | Authentication & role-based access |
| **Testing** | xUnit | Planned |
| **Containers** | Docker & Docker Compose | Planned |
| **AI Integration** | OpenAI API | Planned (Milestone 8) |

## Project Structure

The project uses a single ASP.NET Core Web API layout organized by folder:

```text
AppointmentBooking.API/
├── Controllers/
│   └── AuthController.cs              # Authentication endpoints
├── DTOS/                              # Request and response DTOs
├── Middleware/                        # Cross-cutting middleware (e.g., error handling)
├── Models/
│   └── Users.cs                       # User model (Id, Name, Email, Password, Role)
├── Services/
│   └── AuthServices/
│       ├── IAuthServices.cs           # Authentication service contract
│       └── Authservices.cs            # Authentication service (Dapper-based)
├── Properties/
│   └── launchSettings.json            # Local HTTP (5036) & HTTPS (7014) profiles
├── Program.cs                         # Startup, DI, and Swagger/OpenAPI setup
├── AppointmentBooking.API.csproj      # .NET 10 Web API project
├── appsettings.json
├── appsettings.Development.json
├── appointment_booking_srs_sdd.md     # Full SRS & SDD (v1.0)
└── ReadME.md
```

### Folder Responsibilities

- **`Controllers/`** — REST API controllers handling HTTP requests, routing, and responses.
- **`Services/`** — Business logic and data-access services grouped by feature (e.g., `AuthServices/`).
- **`Models/`** — Domain/database models (e.g., `Users`).
- **`DTOS/`** — Data Transfer Objects for API request/response contracts.
- **`Middleware/`** — Request pipeline middleware (exception handling, logging, etc.).
- **`Context/`** *(referenced by `Authservices`)* — Database connection context (`DapperContext`).

## Core Domain Model

The SRS/SDD defines 12 core entities:

- **Identity & Profiles:** `ApplicationUser` (extends Identity user), `CustomerProfile`, `ProviderProfile`, `RefreshToken`
- **Catalog & Scheduling:** `ServiceCategory`, `Service`, `WeeklyAvailability`, `BlockedTime`
- **Bookings & Engagement:** `Appointment`, `AppointmentStatusHistory`, `Review`, `Notification`

### Appointment State Transitions

```text
Pending ------> Confirmed ------> Completed
   |                 |
   |                 +----------> CancelledByProvider
   +----------------------------> Rejected
   |
   +----------------------------> CancelledByCustomer
   +----------------------------> CancelledByAdmin

Confirmed ------> CancelledByCustomer
Confirmed ------> CancelledByProvider
Confirmed ------> CancelledByAdmin
Confirmed ------> NoShow
Confirmed ------> Rescheduled (prefer a new appointment or explicit history)
```

Status transitions are enforced in domain/application services—never via generic CRUD updates.

## Booking & Scheduling Rules

- Appointment duration is derived from the selected `Service` (`DurationMinutes`).
- Inactive providers or inactive services cannot be booked.
- Appointments cannot be created in the past.
- Providers cannot have overlapping active appointments (`Pending` or `Confirmed`). Cancelled and rejected appointments do not reserve time.
- Availability respects provider working hours (`WeeklyAvailability`), one-off `BlockedTime` periods, and the provider's configured `TimeZoneId`.
- All appointment timestamps are stored in **UTC** and converted for display.
- Concurrent booking requests are protected at the database/transaction level; conflicts return `409 Conflict`.

## Planned API Overview (`/api/v1`)

| Area | Example Endpoints |
|---|---|
| **Auth & Users** | `POST /api/v1/auth/register`, `login`, `refresh`, `logout`, `forgot-password`, `reset-password`, `verify-email`; `GET/PUT /api/v1/users/me` |
| **Providers & Services** | `GET /api/v1/providers`, `POST /api/v1/providers/profile`, `PUT /api/v1/providers/me`; `GET/POST/PUT/DELETE /api/v1/services`; `/api/v1/service-categories` |
| **Availability** | `GET /api/v1/providers/{id}/availability`, `GET /api/v1/providers/{id}/available-slots`; `POST/PUT/DELETE /api/v1/availability`; `POST/DELETE /api/v1/blocked-times` |
| **Appointments** | `POST /api/v1/appointments`, `GET /api/v1/appointments/{id}`, `GET /api/v1/appointments/mine`, `GET /api/v1/provider/appointments`, `cancel`, `reschedule`, `confirm`, `reject`, `complete`, `no-show` |
| **Reviews & Notifications** | `POST /api/v1/appointments/{id}/review`, `GET /api/v1/providers/{id}/reviews`; `GET /api/v1/notifications`, `PATCH /api/v1/notifications/{id}/read` |
| **AI Assistant** | `POST /api/v1/ai/assistant/message`, `GET /api/v1/ai/conversations/{id}` |

All endpoints will use request/response DTOs, standard HTTP status codes (`200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`, `429`), `ProblemDetails` for errors, and paginated list responses (`items`, `page`, `pageSize`, `totalCount`, `totalPages`).

## Getting Started

### Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Git](https://git-scm.com/)
- [PostgreSQL](https://www.postgresql.org/download/) *(required once Milestone 1 persistence is added)*
- [Docker](https://www.docker.com/) *(optional, for local containerized dependencies)*

### Clone & Run Locally

```bash
git clone https://github.com/bonssss/appointment-booking-system.git
cd appointment-booking-system
```

Configure local development secrets using .NET User Secrets (never commit credentials or JWT keys to `appsettings.json` or `appsettings.Development.json`):

```bash
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=appointment_booking;Username=postgres;Password=YOUR_PASSWORD"
dotnet user-secrets set "Jwt:Key" "YOUR_LOCAL_DEV_JWT_SIGNING_KEY_AT_LEAST_32_CHARS"
```

Restore, build, and run the current API project:

```bash
dotnet restore
dotnet build
dotnet run
```

When running in `Development` mode, Swagger UI is available at:
- `https://localhost:7014/swagger` (HTTPS profile)
- `http://localhost:5036/swagger` (HTTP profile)

> **Note:** Database connection strings, schema setup/migrations, and Docker Compose configuration will be added as PostgreSQL integration is implemented in Milestone 1. Never commit secrets (JWT signing keys, database credentials, or API keys) to `appsettings.json`.

## Implementation Roadmap

Aligned with **Section 22** of the [SRS & SDD](./appointment_booking_srs_sdd.md):

- [ ] **Milestone 1 — Foundation** *(In Progress: `AppointmentBooking.API` project structure, Swagger/OpenAPI, `Users` model, and `AuthServices` scaffolding started; `DapperContext`, database setup, and health checks pending)*
- [ ] **Milestone 2 — Authentication** *(Identity, registration, login, JWT access tokens, refresh-token rotation, logout, password reset, email verification)*
- [ ] **Milestone 3 — Authorization & Profiles** *(Admin/Provider/Customer roles, profile management, policy & resource-based authorization)*
- [ ] **Milestone 4 — Services & Provider Schedules** *(Provider profiles, categories, services, weekly availability, blocked times, pagination/filtering)*
- [ ] **Milestone 5 — Appointment Engine** *(Available-slot calculation, concurrency-safe booking, state transitions, status history, notifications)*
- [ ] **Milestone 6 — Reviews & Operational Features** *(Reviews & moderation, audit logs, background reminders, Serilog, global exception handling)*
- [ ] **Milestone 7 — Testing & Deployment** *(xUnit unit/integration tests, Docker Compose, CI pipeline, staging deployment)*
- [ ] **Milestone 8 — AI Assistant** *(OpenAI abstraction, service/slot search tools, conversation handling, confirmation-based booking flow)*

## Documentation

- [Software Requirements Specification (SRS) & Software Design Document (SDD)](./appointment_booking_srs_sdd.md) — Complete functional/non-functional requirements, domain model, API contracts, security checklist, and deployment design.

## Contributing

1. Fork the repository.
2. Create a feature branch.
3. Commit your changes.
4. Open a pull request.

## License

This project is currently under development. The API Swagger metadata references Apache 2.0; a formal repository license file will be added when finalized.
