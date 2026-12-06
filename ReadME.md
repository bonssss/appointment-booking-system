# Appointment Booking & Management System

A backend platform for discovering service providers, checking availability, booking appointments, and managing scheduling workflows. Built with **ASP.NET Core Web API (.NET 10)**, **Clean Architecture**, **Entity Framework Core**, and **PostgreSQL**.

> 🚧 **Project status:** In Development

## Overview

The Appointment Booking & Management System is designed for appointment-based businesses such as clinics, salons, consultants, repair services, and tutors.

It provides a centralized platform where customers can discover providers and book services, providers can manage their services and working schedules, and administrators can oversee platform operations.

The system follows a modular monolith architecture using Clean Architecture principles to keep business logic maintainable, testable, and independent of infrastructure concerns.

## Key Features

### Authentication & Authorization
- User registration and login
- JWT access tokens and refresh-token rotation
- Role-based access control
- Password recovery and account security
- Profile management

### Provider Management
- Provider profile creation and management
- Service and category management
- Working schedule configuration
- Blocked time management
- Appointment management

### Appointment Management
- Browse providers and services
- Retrieve available appointment slots
- Book appointments
- Cancel and reschedule appointments
- Prevent overlapping bookings
- Appointment history and status tracking

### Notifications & Reviews
- In-app appointment notifications
- Email notifications and reminders
- Customer reviews and ratings
- Review eligibility based on completed appointments

### AI Appointment Assistant (Planned)
- Natural-language service discovery
- Search for suitable appointment slots
- AI-powered recommendations
- Explicit customer confirmation before booking

**Important:** AI suggestions will never bypass normal application validation or create appointments without customer confirmation.

## User Roles

| Role | Responsibilities |
|---|---|
| Admin | Manage users, providers, categories, and platform operations |
| Provider | Manage profile, services, availability, and appointments |
| Customer | Discover services, book appointments, and submit eligible reviews |

## Technology Stack

| Area | Technology |
|---|---|
| Backend | ASP.NET Core Web API |
| Runtime | .NET 10 |
| Language | C# |
| Architecture | Clean Architecture |
| Database | PostgreSQL |
| ORM | Entity Framework Core |
| Authentication | ASP.NET Core Identity + JWT |
| API Style | RESTful Controllers |
| API Documentation | OpenAPI / Swagger |
| Containerization | Docker |
| Testing | xUnit |
| AI Integration | OpenAI API (planned) |

## Architecture

The application uses Clean Architecture within a modular monolith.

```text
AppointmentBooking/
│
├── src/
│   ├── AppointmentBooking.Domain/
│   │
│   ├── AppointmentBooking.Application/
│   │
│   ├── AppointmentBooking.Infrastructure/
│   │
│   └── AppointmentBooking.API/
│
├── tests/
│   ├── AppointmentBooking.Domain.Tests/
│   ├── AppointmentBooking.Application.Tests/
│   └── AppointmentBooking.IntegrationTests/
│
├── docs/
│
├── AppointmentBooking.sln
└── README.md
```

### Layer Responsibilities

- **Domain:** Entities, value objects, domain events, and business rules.
- **Application:** Use cases, application services, interfaces, and validation.
- **Infrastructure:** PostgreSQL, EF Core, Identity, email, and external integrations.
- **API:** HTTP controllers, middleware, authentication configuration, and dependency injection.

### Dependency Rules

```text
API
 ├── Application
 └── Infrastructure

Infrastructure
 ├── Application
 └── Domain

Application
 └── Domain

Domain
 └── No external project dependencies
```

## Booking & Scheduling Rules

Appointment scheduling is one of the most important parts of this system.

The backend will enforce the following rules:

- Appointment duration is calculated from the selected service.
- Customers cannot book inactive providers or services.
- Appointments cannot be created in the past.
- Providers cannot have overlapping active appointments.
- Availability must respect provider working hours and blocked periods.
- Provider time zones are respected when calculating availability.
- Appointment timestamps are stored in UTC.
- Concurrent booking attempts must be handled safely at the database level.

Booking conflicts will return an appropriate HTTP `409 Conflict` response.

## Getting Started

### Prerequisites

Install the following tools:

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [PostgreSQL](https://www.postgresql.org/download/)
- [Docker](https://www.docker.com/) (optional)
- [Git](https://git-scm.com/)

### Clone the Repository

```bash
git clone https://github.com/bonssss/appointment-booking-system.git

cd appointment-booking-system
```

### Restore Dependencies

```bash
dotnet restore
```

### Build the Solution

```bash
dotnet build
```

### Run the API

```bash
dotnet run --project src/AppointmentBooking.API
```

> Database configuration and migrations will be documented as PostgreSQL integration is implemented.

## Development Roadmap

- [x] Initial solution structure
- [ ] Domain entities and business rules
- [ ] PostgreSQL and EF Core integration
- [ ] Authentication and authorization
- [ ] Provider and service management
- [ ] Availability and blocked-time management
- [ ] Appointment booking and conflict prevention
- [ ] Cancellation and rescheduling
- [ ] Notifications and email integration
- [ ] Reviews and ratings
- [ ] Unit and integration testing
- [ ] Docker configuration
- [ ] AI appointment assistant

## Security Considerations

- Passwords will be hashed using ASP.NET Core Identity.
- Access tokens will be short-lived.
- Refresh tokens will support rotation and revocation.
- Resource ownership will be validated server-side.
- Secrets will be stored outside source control.
- Sensitive credentials and tokens will never be written to logs.
- AI-generated suggestions will be treated as untrusted input.

## Documentation

Project requirements and technical design are maintained in the `docs/` directory.

Planned documentation:
- Software Requirements Specification (SRS)
- Software Design Document (SDD)
- API documentation
- Database design
- Deployment guide

## Contributing

Contributions, suggestions, and feedback are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Commit your changes.
4. Open a pull request.

## License

This project is currently under development. A license will be added when the project licensing is decided.

---

**Built with C# and ASP.NET Core.**