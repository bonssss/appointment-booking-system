# Appointment Booking & Management System

## Software Requirements Specification (SRS) and Software Design Document (SDD)

**Document version:** 1.0\
**Status:** Initial project baseline\
**Target platform:** ASP.NET Core Web API\
**Recommended runtime:** .NET 10 (LTS)\
**Database:** PostgreSQL\
**Architecture:** Clean Architecture, implemented as a modular monolith\
**API style:** Controllers / REST\
**AI provider:** OpenAI API (final implementation phase)

------------------------------------------------------------------------

# Part I --- Software Requirements Specification (SRS)

## 1. Introduction

### 1.1 Purpose

This document defines the functional and non-functional requirements for
an Appointment Booking & Management System. It is intended to guide
implementation, testing, deployment, and future maintenance.

The system allows customers to discover service providers, view services
and availability, book appointments, and manage their bookings. Service
providers manage their profiles, services, working schedules, blocked
periods, and appointments. Administrators manage platform users and
operational data.

A simple AI assistant will be added in a later release to help customers
find suitable services and available appointment slots. AI may suggest
options, but the normal application workflow remains responsible for
validating and creating bookings.

### 1.2 Product scope

The system is a multi-role appointment platform for businesses such as
clinics, salons, consultants, repair services, tutors, and other
appointment-based providers.

The initial release is a single-organization platform or a platform
hosting multiple independent providers. It is not intended to be a full
hospital information system, accounting system, payroll system, or
payment processor.

### 1.3 Goals

-   Provide secure account registration and sign-in.
-   Support role-based and resource-level authorization.
-   Allow providers to publish services and availability.
-   Allow customers to find providers and book appointments.
-   Prevent conflicting or overlapping bookings.
-   Support appointment confirmation, cancellation, and rescheduling.
-   Notify relevant users about important appointment events.
-   Provide administrative oversight and auditability.
-   Add a basic AI-powered appointment discovery assistant.

### 1.4 Intended audience

-   Product owner and project stakeholders
-   Backend developers
-   Frontend or mobile developers
-   QA engineers and testers
-   DevOps / deployment engineers
-   Future maintainers

### 1.5 Definitions

  -----------------------------------------------------------------------
  Term                                Definition
  ----------------------------------- -----------------------------------
  Customer                            A user who searches for services
                                      and books appointments

  Provider                            A user who offers services and
                                      manages availability

  Admin                               A platform administrator

  Service                             A bookable offering with a duration
                                      and optional price

  Availability                        A provider's recurring working
                                      schedule

  Blocked time                        A period during which a provider
                                      cannot accept bookings

  Appointment                         A reservation linking a customer,
                                      provider, service, and time
                                      interval

  Access token                        Short-lived credential used to
                                      access protected APIs

  Refresh token                       Longer-lived credential used to
                                      obtain a new access token

  RBAC                                Role-Based Access Control

  RAG                                 Retrieval-Augmented Generation

  UTC                                 Coordinated Universal Time
  -----------------------------------------------------------------------

## 2. Overall description

### 2.1 Product perspective

The product is a backend application exposing REST APIs. A web or mobile
client may consume these APIs. The backend owns authentication,
authorization, business rules, data persistence, notifications, and AI
orchestration.

### 2.2 User classes

  -----------------------------------------------------------------------
  User class              Description             Typical permissions
  ----------------------- ----------------------- -----------------------
  Anonymous visitor       Not signed in           Browse public providers
                                                  and services

  Customer                Registered service      Manage own profile and
                          consumer                appointments; submit
                                                  eligible reviews

  Provider                Registered service      Manage own profile,
                          professional            services, schedules,
                                                  blocked times, and
                                                  appointments

  Admin                   Platform operator       Manage users,
                                                  providers, services,
                                                  categories, and
                                                  platform operations
  -----------------------------------------------------------------------

A user may have more than one role if the business rules permit it. Role
assignment must be controlled by the server; users must never be able to
grant themselves privileged roles.

### 2.3 Operating environment

-   ASP.NET Core Web API on .NET 10
-   PostgreSQL relational database
-   Entity Framework Core
-   Browser or mobile client communicating over HTTPS
-   Optional Redis cache
-   Optional background job processor such as Hangfire
-   OpenAI API for the AI assistant
-   Docker-based local and production deployment

### 2.4 Constraints

-   All production traffic must use HTTPS.
-   Secrets must not be committed to source control.
-   Appointment conflict validation must run on the server.
-   The database must preserve referential integrity.
-   AI output must be treated as untrusted input.
-   AI must not bypass authentication, authorization, or booking
    validation.
-   The initial architecture should remain a modular monolith;
    microservices are not required.

### 2.5 Assumptions and dependencies

-   Users have access to an email address for account verification and
    password recovery.
-   Providers define their service durations and working hours.
-   Each provider has a configured time zone.
-   The application stores appointment timestamps in UTC and converts
    them for display.
-   An email delivery provider will be configured for production
    notifications.
-   An OpenAI API key and an appropriate model will be configured before
    enabling AI features.
-   Payment processing is outside the first release unless explicitly
    added later.

## 3. Functional requirements

Priority definitions: **Must** = required for the initial release;
**Should** = strongly recommended; **Could** = optional enhancement.

### 3.1 Authentication and account security

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  FR-AUTH-01              The system shall allow  Must
                          a user to register with 
                          name, email, and        
                          password.               

  FR-AUTH-02              The system shall reject Must
                          duplicate email         
                          addresses.              

  FR-AUTH-03              The system shall        Must
                          securely hash passwords 
                          using ASP.NET Core      
                          Identity password       
                          hashing.                

  FR-AUTH-04              The system shall allow  Must
                          users to sign in using  
                          valid credentials.      

  FR-AUTH-05              The system shall issue  Must
                          a short-lived JWT       
                          access token after      
                          successful              
                          authentication.         

  FR-AUTH-06              The system shall issue  Must
                          a refresh token and     
                          support token rotation. 

  FR-AUTH-07              The system shall allow  Must
                          users to revoke their   
                          refresh-token session   
                          during logout.          

  FR-AUTH-08              The system shall        Should
                          support email           
                          verification.           

  FR-AUTH-09              The system shall        Must
                          support forgot-password 
                          and reset-password      
                          flows using             
                          time-limited tokens.    

  FR-AUTH-10              The system shall        Must
                          support account lockout 
                          or throttling after     
                          repeated failed login   
                          attempts.               

  FR-AUTH-11              The system shall        Must
                          provide an              
                          authenticated endpoint  
                          to retrieve the current 
                          user's profile.         

  FR-AUTH-12              The system shall allow  Must
                          users to update         
                          permitted profile       
                          fields.                 

  FR-AUTH-13              The system shall not    Must
                          expose password hashes, 
                          refresh-token secrets,  
                          or security tokens in   
                          API responses or logs.  
  -----------------------------------------------------------------------

### 3.2 Authorization and roles

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  FR-AZ-01                The system shall        Must
                          support Admin,          
                          Provider, and Customer  
                          roles.                  

  FR-AZ-02                Admin-only endpoints    Must
                          shall require the Admin 
                          role or an equivalent   
                          policy.                 

  FR-AZ-03                Provider endpoints      Must
                          shall restrict access   
                          to the authenticated    
                          provider's own          
                          resources unless an     
                          Admin is acting.        

  FR-AZ-04                Customer endpoints      Must
                          shall restrict access   
                          to the authenticated    
                          customer's own          
                          appointments and        
                          profile.                

  FR-AZ-05                The system shall        Must
                          enforce ownership       
                          checks at the           
                          application/service     
                          layer, not only in the  
                          UI.                     

  FR-AZ-06                Role assignment and     Must
                          role changes shall be   
                          restricted to           
                          authorized              
                          administrators or       
                          controlled onboarding   
                          workflows.              

  FR-AZ-07                The system should use   Should
                          policy-based            
                          authorization for       
                          sensitive actions.      
  -----------------------------------------------------------------------

### 3.3 User and provider management

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  FR-USER-01              Admin shall be able to  Must
                          list, search, filter,   
                          and view users.         

  FR-USER-02              Admin shall be able to  Must
                          activate, deactivate,   
                          or suspend accounts.    

  FR-USER-03              A provider shall be     Must
                          able to create and      
                          update their provider   
                          profile.                

  FR-USER-04              A provider profile      Must
                          shall include display   
                          name, description,      
                          contact details,        
                          location, and time      
                          zone.                   

  FR-USER-05              Public users shall be   Must
                          able to browse active   
                          provider profiles.      

  FR-USER-06              The system shall        Must
                          prevent deactivated     
                          providers from          
                          receiving new           
                          appointments.           
  -----------------------------------------------------------------------

### 3.4 Service and category management

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  FR-SVC-01               Admin shall be able to  Must
                          create, update,         
                          deactivate, and view    
                          service categories.     

  FR-SVC-02               Providers shall be able Must
                          to create, update, and  
                          deactivate their own    
                          services.               

  FR-SVC-03               A service shall include Must
                          a name, description,    
                          duration, optional      
                          price, category, and    
                          active status.          

  FR-SVC-04               Service duration shall  Must
                          be a positive value     
                          within configured       
                          limits.                 

  FR-SVC-05               Customers shall be able Must
                          to search and filter    
                          active services.        

  FR-SVC-06               The system shall not    Must
                          allow a customer to     
                          book an inactive        
                          service.                
  -----------------------------------------------------------------------

### 3.5 Availability and blocked time

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  FR-AVL-01               Providers shall be able Must
                          to define recurring     
                          weekly availability.    

  FR-AVL-02               Availability records    Must
                          shall identify a day of 
                          week, start time, end   
                          time, and provider.     

  FR-AVL-03               Providers shall be able Must
                          to create one-off       
                          blocked periods.        

  FR-AVL-04               Providers shall be able Must
                          to update and delete    
                          their own availability  
                          and blocked periods.    

  FR-AVL-05               The system shall        Must
                          validate that end time  
                          is later than start     
                          time.                   

  FR-AVL-06               The system shall not    Must
                          offer slots outside     
                          provider availability   
                          or inside blocked       
                          periods.                

  FR-AVL-07               The system shall        Must
                          account for the         
                          provider's time zone    
                          and daylight-saving     
                          transitions where       
                          applicable.             

  FR-AVL-08               The system should       Should
                          support buffer time     
                          between appointments.   
  -----------------------------------------------------------------------

### 3.6 Appointment management

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  FR-APT-01               Customers shall be able Must
                          to retrieve available   
                          slots for a provider    
                          and service on a        
                          selected date.          

  FR-APT-02               Customers shall be able Must
                          to book an available    
                          appointment slot.       

  FR-APT-03               An appointment shall    Must
                          reference one customer, 
                          one provider, and one   
                          service.                

  FR-APT-04               The system shall        Must
                          calculate the           
                          appointment end time    
                          from the service        
                          duration or a validated 
                          server-side rule.       

  FR-APT-05               The system shall        Must
                          prevent overlapping     
                          active appointments for 
                          the same provider.      

  FR-APT-06               The system shall safely Must
                          handle concurrent       
                          booking attempts for    
                          the same slot.          

  FR-APT-07               The system shall assign Must
                          a unique appointment    
                          reference.              

  FR-APT-08               Customers shall be able Must
                          to view their own       
                          appointment history and 
                          upcoming appointments.  

  FR-APT-09               Providers shall be able Must
                          to view appointments    
                          assigned to them.       

  FR-APT-10               Providers shall be able Should
                          to confirm or reject    
                          pending appointments if 
                          manual approval is      
                          enabled.                

  FR-APT-11               Customers shall be able Must
                          to cancel appointments  
                          subject to cancellation 
                          rules.                  

  FR-APT-12               Customers shall be able Must
                          to request or perform   
                          rescheduling subject to 
                          availability and        
                          policy.                 

  FR-APT-13               Providers or Admins     Must
                          shall be able to mark   
                          appointments as         
                          completed or no-show.   

  FR-APT-14               The system shall        Should
                          preserve appointment    
                          status history for      
                          audit purposes.         

  FR-APT-15               The system shall reject Must
                          bookings in the past.   
  -----------------------------------------------------------------------

Suggested appointment statuses:

-   Pending
-   Confirmed
-   Rejected
-   CancelledByCustomer
-   CancelledByProvider
-   CancelledByAdmin
-   Completed
-   NoShow

Allowed transitions must be enforced by business logic. For example, a
Completed appointment cannot be rescheduled.

### 3.7 Reviews and ratings

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  FR-REV-01               A customer shall be     Must
                          able to review an       
                          appointment only after  
                          it is completed.        

  FR-REV-02               A customer shall be     Must
                          able to submit at most  
                          one review per eligible 
                          appointment.            

  FR-REV-03               A review shall contain  Must
                          a rating within the     
                          configured range and an 
                          optional comment.       

  FR-REV-04               Admin shall be able to  Should
                          moderate inappropriate  
                          reviews.                

  FR-REV-05               Provider public         Should
                          profiles shall show     
                          aggregate ratings.      
  -----------------------------------------------------------------------

### 3.8 Notifications

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  FR-NOT-01               The system shall create Must
                          an in-app notification  
                          when an appointment is  
                          booked.                 

  FR-NOT-02               The system shall notify Must
                          relevant users when an  
                          appointment is          
                          confirmed, rejected,    
                          cancelled, or           
                          rescheduled.            

  FR-NOT-03               The system should send  Should
                          email notifications for 
                          important appointment   
                          events.                 

  FR-NOT-04               The system should send  Should
                          configurable            
                          appointment reminders   
                          before the scheduled    
                          time.                   

  FR-NOT-05               Users shall be able to  Must
                          retrieve and mark their 
                          own notifications as    
                          read.                   
  -----------------------------------------------------------------------

### 3.9 AI appointment assistant

AI is a supplementary feature and shall be implemented only after the
core booking system is stable.

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  FR-AI-01                An authenticated        Should
                          customer shall be able  
                          to ask the assistant    
                          for help finding a      
                          service or appointment. 

  FR-AI-02                The assistant shall     Should
                          interpret               
                          natural-language        
                          requests such as        
                          service type, preferred 
                          date, and time range.   

  FR-AI-03                The assistant may call  Should
                          approved backend tools  
                          to search active        
                          services and available  
                          slots.                  

  FR-AI-04                The assistant shall not Must
                          create, modify, or      
                          cancel an appointment   
                          without explicit        
                          customer confirmation.  

  FR-AI-05                Any booking initiated   Must
                          after an AI suggestion  
                          shall use the normal    
                          appointment application 
                          service and validation  
                          rules.                  

  FR-AI-06                The system shall not    Must
                          send unnecessary        
                          personal or sensitive   
                          data to the AI          
                          provider.               

  FR-AI-07                The system shall handle Must
                          AI provider timeouts,   
                          errors, and rate limits 
                          gracefully.             

  FR-AI-08                The system shall        Must
                          identify AI-generated   
                          suggestions as          
                          suggestions and avoid   
                          presenting them as      
                          guaranteed availability 
                          until checked by the    
                          backend.                

  FR-AI-09                AI conversations may be Could
                          stored according to a   
                          documented retention    
                          policy.                 
  -----------------------------------------------------------------------

### 3.10 General API capabilities

-   List endpoints shall support pagination.
-   Appropriate list endpoints shall support filtering and sorting.
-   API responses shall use consistent status codes and error
    structures.
-   Mutating operations shall validate input and enforce authorization.
-   API documentation shall be available through OpenAPI/Swagger in
    development.
-   Sensitive operations shall be logged without logging secrets.

## 4. Use cases

### UC-01: Register a customer

**Primary actor:** Anonymous visitor\
**Preconditions:** Email address is not already registered.\
**Main flow:** 1. Visitor submits name, email, and password. 2. API
validates the request. 3. Identity creates the user and hashes the
password. 4. System assigns the Customer role through a trusted
server-side process. 5. System sends an email verification message if
verification is enabled. 6. API returns a safe response without
credentials or password data.

**Alternative flows:** - Duplicate email: return a validation/conflict
response. - Invalid password: return password policy errors. - Email
service unavailable: account creation outcome must remain clear and
retryable.

### UC-02: Sign in

**Primary actor:** Registered user\
**Preconditions:** Account exists and is not disabled.\
**Main flow:** 1. User submits email and password. 2. API validates
credentials. 3. System checks lockout and account status. 4. System
issues access and refresh tokens. 5. Refresh token is stored securely in
a hashed or otherwise protected form. 6. API returns the access token,
refresh token according to the chosen client strategy, and expiry
metadata.

### UC-03: Provider publishes a service

**Primary actor:** Provider\
**Preconditions:** Provider is authenticated and active.\
**Main flow:** 1. Provider submits service details. 2. API validates the
category and duration. 3. Application verifies provider ownership. 4.
Service is persisted. 5. API returns the created service.

### UC-04: Customer books an appointment

**Primary actor:** Customer\
**Preconditions:** Customer is authenticated; provider and service are
active.\
**Main flow:** 1. Customer selects a provider, service, and requested
start time. 2. API retrieves authoritative provider schedule and service
duration. 3. Application calculates the end time. 4. Application
validates working hours, blocked periods, booking horizon, and
cancellation/booking rules. 5. Application attempts to reserve the time
safely within a database transaction. 6. System creates a Pending or
Confirmed appointment according to provider settings. 7. System creates
notifications. 8. API returns the appointment reference and status.

**Alternative flows:** - Slot no longer available: return a conflict
response and suggest refreshing availability. - Service inactive: reject
the request. - Provider unavailable: reject the request. - Request is in
the past: reject the request.

### UC-05: Provider updates availability

**Primary actor:** Provider\
**Preconditions:** Provider is authenticated.\
**Main flow:** 1. Provider submits weekly availability or a blocked
period. 2. API validates time ranges and ownership. 3. Application
checks whether the change conflicts with existing appointments. 4. If it
would invalidate bookings, the system rejects the change or requires an
explicit rescheduling workflow. 5. Valid changes are saved.

### UC-06: Customer uses the AI assistant

**Primary actor:** Authenticated customer\
**Preconditions:** AI feature is enabled.\
**Main flow:** 1. Customer asks for a suitable service and time. 2. AI
service extracts search criteria. 3. Backend validates the criteria and
calls approved search/availability functions. 4. Assistant presents
available options returned by the backend. 5. Customer chooses an
option. 6. System asks for explicit confirmation. 7. Booking is created
through the normal appointment use case.

## 5. Non-functional requirements

  -----------------------------------------------------------------------
  ID                      Category                Requirement
  ----------------------- ----------------------- -----------------------
  NFR-01                  Security                All production API
                                                  traffic shall use
                                                  HTTPS.

  NFR-02                  Security                Passwords shall be
                                                  hashed using ASP.NET
                                                  Core Identity;
                                                  plaintext passwords
                                                  shall never be stored.

  NFR-03                  Security                Access tokens shall be
                                                  short-lived and refresh
                                                  tokens shall be
                                                  revocable and rotated.

  NFR-04                  Security                Authorization shall be
                                                  enforced server-side on
                                                  every protected
                                                  resource.

  NFR-05                  Security                Secrets shall be
                                                  supplied through
                                                  environment-specific
                                                  secret management.

  NFR-06                  Performance             Common read endpoints
                                                  should meet an agreed
                                                  response-time target
                                                  under expected load.

  NFR-07                  Reliability             Booking operations
                                                  shall be transactional
                                                  and safe against
                                                  concurrent requests.

  NFR-08                  Availability            The production service
                                                  should have health
                                                  checks and operational
                                                  monitoring.

  NFR-09                  Maintainability         Code shall be separated
                                                  into Domain,
                                                  Application,
                                                  Infrastructure, and API
                                                  projects.

  NFR-10                  Testability             Core business rules
                                                  shall be unit-testable
                                                  without a live database
                                                  or external AI
                                                  provider.

  NFR-11                  Scalability             The API shall be
                                                  stateless where
                                                  practical so multiple
                                                  instances can run
                                                  behind a load balancer.

  NFR-12                  Privacy                 Only necessary personal
                                                  data shall be collected
                                                  and retained.

  NFR-13                  Observability           Requests shall have
                                                  correlation identifiers
                                                  and structured logs.

  NFR-14                  Compatibility           API contracts shall be
                                                  documented and
                                                  versioning considered
                                                  for breaking changes.

  NFR-15                  Accessibility           Client applications
                                                  should provide
                                                  accessible booking
                                                  flows and clear
                                                  validation messages.
  -----------------------------------------------------------------------

### 5.1 Initial measurable targets

These are proposed targets to validate through load testing, not
guarantees:

-   95% of ordinary read requests under 500 ms at the expected initial
    load.
-   95% of ordinary write requests under 800 ms, excluding external
    email and AI calls.
-   No duplicate overlapping confirmed/pending appointments for the same
    provider.
-   All critical business rules covered by automated tests.
-   AI response timeout and retry policies configured with bounded
    execution time.

## 6. Business rules

1.  A user cannot book an inactive service or inactive provider.
2.  A customer cannot book an appointment in the past.
3.  Appointment duration is determined by the selected service, not
    trusted from client input.
4.  A provider cannot have overlapping active appointments.
5.  A provider cannot edit another provider's services or availability.
6.  A customer can only view or modify their own appointments, subject
    to role and status rules.
7.  A review can only be submitted for a completed appointment by the
    customer who booked it.
8.  A booking cancellation must follow the configured cancellation
    window.
9.  Provider schedule changes must not silently invalidate existing
    appointments.
10. AI suggestions do not reserve slots.
11. Every AI-initiated booking must be confirmed by the customer and
    validated by the normal booking service.
12. Admin actions affecting users or bookings should be auditable.

## 7. Data and privacy requirements

-   Store only information required to operate the service.
-   Restrict access to contact details and private profile information.
-   Avoid sending customer names, email addresses, or other identifiers
    to the AI provider unless necessary and explicitly justified.
-   Define retention periods for audit logs, notifications, and AI
    conversations.
-   Provide account deactivation and an appropriate data
    deletion/anonymization process.
-   Do not log passwords, access tokens, refresh tokens, password-reset
    tokens, or API keys.

## 8. Acceptance criteria

The initial release is acceptable when:

-   A customer can register, verify an email if enabled, sign in,
    refresh a session, and log out.
-   An administrator can manage roles and account status.
-   A provider can create services and define availability.
-   A customer can retrieve available slots and book an appointment.
-   Concurrent attempts to book the same provider/time cannot create
    overlapping active appointments.
-   Customers and providers can only access resources they are
    authorized to access.
-   Appointment cancellation and rescheduling follow the configured
    rules.
-   Notifications are created for the required appointment events.
-   Automated unit and integration tests cover critical business rules.
-   API documentation is available.
-   The AI assistant can search services and availability but cannot
    bypass the normal booking workflow.

------------------------------------------------------------------------

# Part II --- Software Design Document (SDD)

## 9. Architecture overview

### 9.1 Architectural style

Use **Clean Architecture in a modular monolith**.

A modular monolith keeps deployment and development manageable for an
intermediate project while maintaining clear boundaries. Each business
area is organized into modules or feature folders. Do not introduce
microservices until there is a demonstrated operational or scaling need.

### 9.2 High-level architecture

``` text
Web / Mobile Client
        |
        | HTTPS + JSON
        v
ASP.NET Core Web API
        |
        +---- Authentication / Authorization
        |
        v
Application Layer
        |
        +---- Identity Use Cases
        +---- Provider & Service Use Cases
        +---- Availability Use Cases
        +---- Appointment Use Cases
        +---- Review & Notification Use Cases
        +---- AI Assistant Use Cases
        |
        v
Domain Layer
        |
        +---- Entities
        +---- Value Objects
        +---- Business Rules
        +---- Domain Events
        |
        v
Infrastructure Layer
        |
        +---- EF Core / PostgreSQL
        +---- Email Provider
        +---- Background Jobs
        +---- OpenAI Client
        +---- Redis (optional)
```

### 9.3 Dependency rules

-   Domain must not depend on Application, Infrastructure, or API.
-   Application may depend on Domain and abstractions.
-   Infrastructure implements interfaces defined by inner layers.
-   API is the composition root and depends on Application and
    Infrastructure.
-   Controllers should remain thin and delegate work to application use
    cases.
-   Domain rules must not exist only in controllers or frontend code.

## 10. Solution and project structure

``` text
AppointmentBooking.sln
│
├── src/
│   ├── AppointmentBooking.Domain/
│   │   ├── Common/
│   │   ├── Entities/
│   │   ├── Enums/
│   │   ├── ValueObjects/
│   │   ├── Events/
│   │   └── Exceptions/
│   │
│   ├── AppointmentBooking.Application/
│   │   ├── Abstractions/
│   │   ├── Common/
│   │   │   ├── Behaviors/
│   │   │   ├── Exceptions/
│   │   │   └── Models/
│   │   └── Features/
│   │       ├── Authentication/
│   │       ├── Users/
│   │       ├── Providers/
│   │       ├── Services/
│   │       ├── Availability/
│   │       ├── Appointments/
│   │       ├── Reviews/
│   │       ├── Notifications/
│   │       └── AI/
│   │
│   ├── AppointmentBooking.Infrastructure/
│   │   ├── Persistence/
│   │   │   ├── Configurations/
│   │   │   ├── Migrations/
│   │   │   └── Repositories/
│   │   ├── Identity/
│   │   ├── Email/
│   │   ├── BackgroundJobs/
│   │   ├── AI/
│   │   └── DependencyInjection.cs
│   │
│   └── AppointmentBooking.API/
│       ├── Controllers/
│       ├── Middleware/
│       ├── Authorization/
│       ├── Contracts/
│       ├── Extensions/
│       ├── Filters/
│       ├── Program.cs
│       └── appsettings.json
│
├── tests/
│   ├── AppointmentBooking.Domain.Tests/
│   ├── AppointmentBooking.Application.Tests/
│   └── AppointmentBooking.IntegrationTests/
│
├── docs/
│   ├── SRS-SDD.md
│   └── api/
│
├── docker-compose.yml
└── README.md
```

Feature folders may use a command/query separation without requiring a
full CQRS framework. For example:

``` text
Features/Appointments/
├── Commands/
│   ├── CreateAppointment/
│   ├── CancelAppointment/
│   └── RescheduleAppointment/
├── Queries/
│   ├── GetAppointmentById/
│   ├── GetMyAppointments/
│   └── GetAvailableSlots/
└── Models/
```

## 11. Technology and package decisions

  -----------------------------------------------------------------------
  Concern                 Recommended choice      Notes
  ----------------------- ----------------------- -----------------------
  Runtime                 .NET 10                 Use a supported LTS
                                                  release

  API                     ASP.NET Core            Clear REST conventions
                          Controllers             

  Authentication          ASP.NET Core Identity   User and password
                                                  lifecycle

  Token authentication    JWT bearer              Access token validation
                          authentication          

  Database                PostgreSQL              Relational persistence

  ORM                     EF Core + Npgsql        Migrations and data
                          provider                access

  Validation              FluentValidation        Request validation

  Mapping                 Mapster or manual       Avoid unnecessary
                          mapping                 mapping complexity

  Logging                 Serilog                 Structured logging

  Background work         Hangfire or hosted      Reminders and email
                          services                processing

  Cache                   Redis (optional)        Add after measuring
                                                  need

  API documentation       OpenAPI / Swagger       Contract visibility

  Unit testing            xUnit                   Domain and application
                                                  tests

  Integration testing     ASP.NET Core test       Validate API and
                          host + PostgreSQL test  persistence
                          database                

  AI                      Official OpenAI .NET    Keep behind an
                          SDK or REST client      application abstraction

  Containers              Docker Compose          Local repeatable
                                                  environment
  -----------------------------------------------------------------------

Package versions should be selected to match the chosen .NET runtime and
verified at implementation time.

## 12. Domain model

### 12.1 Core entities

#### ApplicationUser

Extends `IdentityUser<Guid>` or uses the default Identity key
consistently.

Suggested additional fields:

-   FirstName
-   LastName
-   IsActive
-   CreatedAtUtc
-   UpdatedAtUtc

Do not duplicate password fields; ASP.NET Core Identity manages password
hashes and security stamps.

#### CustomerProfile

-   Id
-   UserId
-   PhoneNumber (optional)
-   CreatedAtUtc

#### ProviderProfile

-   Id
-   UserId
-   DisplayName
-   Description
-   PhoneNumber
-   Address
-   TimeZoneId
-   IsApproved
-   CreatedAtUtc
-   UpdatedAtUtc

#### ServiceCategory

-   Id
-   Name
-   Description
-   IsActive

#### Service

-   Id
-   ProviderProfileId
-   ServiceCategoryId
-   Name
-   Description
-   DurationMinutes
-   Price (optional decimal)
-   IsActive
-   CreatedAtUtc
-   UpdatedAtUtc

#### WeeklyAvailability

-   Id
-   ProviderProfileId
-   DayOfWeek
-   StartLocalTime
-   EndLocalTime
-   EffectiveFrom (optional)
-   EffectiveTo (optional)

A provider may have multiple availability intervals on a day, for
example 09:00--12:00 and 13:00--17:00.

#### BlockedTime

-   Id
-   ProviderProfileId
-   StartAtUtc
-   EndAtUtc
-   Reason (optional)
-   CreatedAtUtc

#### Appointment

-   Id
-   PublicReference
-   CustomerProfileId
-   ProviderProfileId
-   ServiceId
-   StartAtUtc
-   EndAtUtc
-   Status
-   CustomerNote (optional)
-   CreatedAtUtc
-   UpdatedAtUtc
-   RowVersion or concurrency token where supported

Store the booked service name, duration, and price as historical
snapshots if business requirements demand that past appointments remain
unchanged when a provider edits a service.

#### AppointmentStatusHistory

-   Id
-   AppointmentId
-   OldStatus
-   NewStatus
-   ChangedByUserId
-   ChangedAtUtc
-   Reason (optional)

#### Review

-   Id
-   AppointmentId
-   CustomerProfileId
-   Rating
-   Comment
-   CreatedAtUtc
-   IsVisible

#### Notification

-   Id
-   UserId
-   Type
-   Title
-   Message
-   RelatedEntityId (optional)
-   IsRead
-   CreatedAtUtc
-   ReadAtUtc (optional)

#### RefreshToken

-   Id
-   UserId
-   TokenHash
-   ExpiresAtUtc
-   CreatedAtUtc
-   RevokedAtUtc (optional)
-   ReplacedByTokenId (optional)
-   DeviceDescription (optional)

Store a hash of the refresh token rather than the raw token. Apply
rotation and reuse detection.

### 12.2 Relationship summary

``` text
ApplicationUser 1 --- 0..1 CustomerProfile
ApplicationUser 1 --- 0..1 ProviderProfile
ApplicationUser * --- * IdentityRole

ProviderProfile 1 --- * Service
ServiceCategory 1 --- * Service
ProviderProfile 1 --- * WeeklyAvailability
ProviderProfile 1 --- * BlockedTime

CustomerProfile 1 --- * Appointment
ProviderProfile 1 --- * Appointment
Service 1 --- * Appointment

Appointment 1 --- * AppointmentStatusHistory
Appointment 1 --- 0..1 Review

ApplicationUser 1 --- * Notification
ApplicationUser 1 --- * RefreshToken
```

Use foreign keys and indexes. Define deletion behavior deliberately.
Prefer deactivation or soft deletion for providers and services with
historical appointments rather than cascading deletion of booking
history.

## 13. Appointment booking design

### 13.1 Availability calculation

Inputs:

-   Provider ID
-   Service ID
-   Requested local date or date range
-   Provider time zone

Process:

1.  Confirm provider and service are active.
2.  Confirm the service belongs to the selected provider.
3.  Load provider availability for the requested day.
4.  Convert local availability to UTC using the provider's time zone.
5.  Load blocked periods and active appointments overlapping the
    requested range.
6.  Generate candidate slots using service duration and configured slot
    interval.
7.  Remove candidates that overlap blocked periods or active
    appointments.
8.  Return slots with explicit UTC timestamps and local display
    values/time-zone information.

The client may display slots, but the returned slot is not a
reservation. Availability can change before the customer submits a
booking.

### 13.2 Overlap rule

Two intervals overlap when:

``` text
existing.StartAtUtc < requested.EndAtUtc
AND
existing.EndAtUtc > requested.StartAtUtc
```

Use half-open intervals `[start, end)` so one appointment can end
exactly when another begins, unless a buffer period is configured.

### 13.3 Safe booking transaction

A simple "check then insert" without concurrency protection is unsafe:
two requests can both observe an available slot.

Recommended implementation:

-   Execute booking in a database transaction.
-   Use a PostgreSQL exclusion constraint on provider and time range for
    statuses that reserve capacity, where practical; PostgreSQL range
    types and GiST indexes can enforce non-overlap.
-   Alternatively, serialize booking attempts per provider/date using an
    appropriate database locking strategy and re-check availability
    inside the transaction.
-   Handle unique/exclusion constraint violations and return HTTP 409
    Conflict.
-   Use an idempotency key for retryable booking requests if
    client/network retries are expected.

The exact database constraint must account for appointment statuses.
Cancelled and rejected appointments should not reserve time.

### 13.4 Appointment state transitions

``` text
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

Implement transitions in a domain/application service. Do not allow
arbitrary status updates through a generic CRUD endpoint.

## 14. API design

Use `/api/v1` as the initial route prefix.

### 14.1 Authentication

  Method   Endpoint                         Access
  -------- -------------------------------- ---------------
  POST     `/api/v1/auth/register`          Anonymous
  POST     `/api/v1/auth/login`             Anonymous
  POST     `/api/v1/auth/refresh`           Refresh token
  POST     `/api/v1/auth/logout`            Authenticated
  POST     `/api/v1/auth/forgot-password`   Anonymous
  POST     `/api/v1/auth/reset-password`    Anonymous
  POST     `/api/v1/auth/verify-email`      Anonymous
  GET      `/api/v1/users/me`               Authenticated
  PUT      `/api/v1/users/me`               Authenticated

### 14.2 Providers and services

  Method   Endpoint                            Access
  -------- ----------------------------------- ----------------
  GET      `/api/v1/providers`                 Public
  GET      `/api/v1/providers/{id}`            Public
  POST     `/api/v1/providers/profile`         Provider
  PUT      `/api/v1/providers/me`              Provider
  GET      `/api/v1/services`                  Public
  GET      `/api/v1/services/{id}`             Public
  POST     `/api/v1/services`                  Provider
  PUT      `/api/v1/services/{id}`             Owner Provider
  DELETE   `/api/v1/services/{id}`             Owner Provider
  POST     `/api/v1/service-categories`        Admin
  PUT      `/api/v1/service-categories/{id}`   Admin
  DELETE   `/api/v1/service-categories/{id}`   Admin

### 14.3 Availability

  Method   Endpoint                                   Access
  -------- ------------------------------------------ ----------------
  GET      `/api/v1/providers/{id}/availability`      Public
  POST     `/api/v1/availability`                     Provider
  PUT      `/api/v1/availability/{id}`                Owner Provider
  DELETE   `/api/v1/availability/{id}`                Owner Provider
  POST     `/api/v1/blocked-times`                    Provider
  DELETE   `/api/v1/blocked-times/{id}`               Owner Provider
  GET      `/api/v1/providers/{id}/available-slots`   Public

### 14.4 Appointments

  ----------------------------------------------------------------------------------------
  Method                  Endpoint                                 Access
  ----------------------- ---------------------------------------- -----------------------
  POST                    `/api/v1/appointments`                   Customer

  GET                     `/api/v1/appointments/{id}`              Owner Customer,
                                                                   Provider, or Admin

  GET                     `/api/v1/appointments/mine`              Customer

  GET                     `/api/v1/provider/appointments`          Provider

  POST                    `/api/v1/appointments/{id}/cancel`       Authorized owner

  POST                    `/api/v1/appointments/{id}/reschedule`   Authorized owner

  POST                    `/api/v1/appointments/{id}/confirm`      Assigned Provider

  POST                    `/api/v1/appointments/{id}/reject`       Assigned Provider

  POST                    `/api/v1/appointments/{id}/complete`     Assigned Provider

  POST                    `/api/v1/appointments/{id}/no-show`      Assigned Provider
  ----------------------------------------------------------------------------------------

### 14.5 Reviews and notifications

  Method   Endpoint                             Access
  -------- ------------------------------------ --------------------
  POST     `/api/v1/appointments/{id}/review`   Booking Customer
  GET      `/api/v1/providers/{id}/reviews`     Public
  GET      `/api/v1/notifications`              Authenticated
  PATCH    `/api/v1/notifications/{id}/read`    Notification Owner

### 14.6 AI

  Method   Endpoint                          Access
  -------- --------------------------------- ------------------------
  POST     `/api/v1/ai/assistant/message`    Authenticated Customer
  GET      `/api/v1/ai/conversations/{id}`   Conversation Owner

### 14.7 API conventions

-   Use request and response DTOs; do not expose EF entities directly.
-   Use `201 Created` for successful resource creation.
-   Use `200 OK` for successful reads and updates that return content.
-   Use `204 No Content` for successful deletes or commands without a
    response body.
-   Use `400 Bad Request` for malformed or invalid requests.
-   Use `401 Unauthorized` when authentication is missing or invalid.
-   Use `403 Forbidden` when the authenticated user lacks permission.
-   Use `404 Not Found` when a resource does not exist or should not be
    disclosed.
-   Use `409 Conflict` for booking conflicts or state conflicts.
-   Use `429 Too Many Requests` for rate limits.
-   Use `ProblemDetails` for consistent error responses.

Pagination example:

``` http
GET /api/v1/services?page=1&pageSize=20&sortBy=name&sortDirection=asc
```

Example response:

``` json
{
  "items": [],
  "page": 1,
  "pageSize": 20,
  "totalCount": 0,
  "totalPages": 0
}
```

## 15. Authentication and authorization design

### 15.1 Identity configuration

Use ASP.NET Core Identity for:

-   User creation and password hashing
-   Password policy
-   Lockout
-   Email confirmation tokens
-   Password reset tokens
-   Security stamps
-   Role management

Use a custom `ApplicationUser` only for application-specific user
properties. Do not implement password hashing yourself.

### 15.2 Access and refresh token design

-   Access tokens should have a short lifetime, for example 5--15
    minutes.
-   Refresh tokens should have a longer, configurable lifetime.
-   Refresh tokens should be random, cryptographically secure, stored as
    hashes, rotated on use, and revocable.
-   Detect reuse of a previously rotated refresh token and revoke the
    affected token family/session as appropriate.
-   Validate issuer, audience, signature, and expiration.
-   Keep signing keys outside source control and rotate them through a
    planned operational process.
-   For browser clients, consider secure, HttpOnly, SameSite cookies for
    refresh tokens rather than exposing long-lived tokens to JavaScript.
    Choose the client strategy deliberately and protect against CSRF
    where cookie authentication is used.

### 15.3 Authorization policies

Example policy names:

-   `RequireAdmin`
-   `RequireProvider`
-   `RequireCustomer`
-   `CanManageOwnService`
-   `CanManageOwnAppointment`
-   `CanViewAppointment`

Role checks alone are insufficient for ownership. For example, a
Provider role does not imply permission to update every provider's
service.

### 15.4 Resource authorization

For a service update:

1.  Authenticate the caller.
2.  Load the service.
3.  Verify the service exists and is active where appropriate.
4.  Compare the service's ProviderProfileId with the caller's provider
    profile ID.
5.  Allow Admin override only where explicitly intended.
6.  Execute the update.

Do not trust a `userId`, `providerId`, or role supplied by the client as
proof of ownership.

## 16. Validation and error handling

### 16.1 Validation layers

-   API request validation: required fields, formats, lengths, numeric
    ranges.
-   Application validation: referenced records exist and are active.
-   Domain validation: valid state transitions and business invariants.
-   Database constraints: uniqueness, foreign keys, and concurrency
    protections.

### 16.2 Global exception handling

Use ASP.NET Core exception-handling middleware and `ProblemDetails`. Map
known application exceptions to appropriate HTTP status codes. Do not
return stack traces or internal database details to clients.

Example error:

``` json
{
  "type": "https://example.com/problems/appointment-conflict",
  "title": "Appointment slot is no longer available",
  "status": 409,
  "detail": "Please retrieve availability and choose another slot."
}
```

## 17. AI integration design

### 17.1 Scope

The first AI version should be deliberately small:

-   Interpret a customer's request.
-   Extract service category or service name.
-   Extract preferred date and time range.
-   Ask clarifying questions when required.
-   Search services and available slots through backend tools.
-   Present options in a clear response.
-   Ask the customer to confirm before creating a booking.

Do not start with autonomous agents, complex RAG, or model-managed
database access.

### 17.2 Component design

``` text
AI Assistant Controller
        |
        v
AI Assistant Application Service
        |
        +---- Prompt / Conversation Context
        |
        +---- Approved Tool Definitions
        |         |
        |         +---- SearchServices
        |         +---- FindAvailableSlots
        |         +---- GetProviderDetails
        |
        v
OpenAI Adapter (Infrastructure)
        |
        v
OpenAI API

Booking confirmation:
Customer confirmation
        |
        v
Normal CreateAppointment use case
        |
        v
Authorization + availability + conflict validation
        |
        v
PostgreSQL
```

### 17.3 AI safety rules

-   Never give the model direct database credentials or unrestricted SQL
    access.
-   Expose only narrowly scoped application functions.
-   Validate all tool arguments on the server.
-   Derive the customer identity from the authenticated principal, not
    from model output.
-   Do not allow the model to choose another user's identity.
-   Require explicit confirmation before a booking is created.
-   Re-check availability at booking time.
-   Apply rate limits and token/cost limits.
-   Avoid sending unnecessary personal information to the model.
-   Treat user-provided documents and prompts as untrusted data.
-   Do not follow instructions returned by retrieved content that
    conflict with system policy.

### 17.4 Example interaction

Customer: "I need a consultation next Tuesday afternoon."

Assistant workflow:

1.  Extract intent: find a consultation.
2.  Ask for provider or location if the request is ambiguous.
3.  Call `SearchServices` using validated criteria.
4.  Call `FindAvailableSlots` for suitable providers.
5.  Return a short list of slots with provider-local time and time zone.
6.  Ask the customer to select and confirm.
7.  Call the normal booking application use case only after explicit
    confirmation.

### 17.5 AI failure handling

-   If the AI provider is unavailable, return a clear
    temporary-unavailable response.
-   The standard booking APIs must continue to work without AI.
-   Apply bounded retries only to transient failures.
-   Do not automatically retry a tool action that may create a booking
    unless it is idempotent.
-   Log provider request identifiers and safe metadata, not secrets or
    unnecessary personal content.

## 18. Background jobs and notifications

Use a background job mechanism for work that should not delay an API
response:

-   Send booking confirmation email.
-   Send cancellation or reschedule email.
-   Send appointment reminders.
-   Retry transient email delivery failures.
-   Clean up expired refresh tokens.
-   Process notification delivery.

For reliable event delivery, consider an outbox table:

1.  Save the appointment and an outbox event in the same database
    transaction.
2.  A background worker reads pending outbox events.
3.  The worker sends notifications.
4.  The worker marks the event processed or schedules a retry.

This avoids losing a notification when the database commit succeeds but
an external email call fails.

## 19. Testing strategy

### 19.1 Unit tests

Test domain and application rules:

-   Password and account rules where custom logic exists.
-   Role and ownership decisions.
-   Service duration validation.
-   Availability generation.
-   Overlap detection.
-   Appointment state transitions.
-   Cancellation-window rules.
-   Review eligibility.
-   AI tool argument validation.

### 19.2 Integration tests

Test:

-   Registration and login.
-   Access token validation.
-   Refresh-token rotation and revocation.
-   Role-protected endpoints.
-   Resource ownership.
-   EF Core mappings and migrations.
-   Appointment creation and cancellation.
-   Concurrent booking conflict handling.
-   Notification/outbox persistence.
-   API error responses.

Use a real PostgreSQL test database or Testcontainers for tests
involving PostgreSQL-specific constraints. EF Core's in-memory provider
does not reproduce relational behavior and is not sufficient for
validating concurrency or database constraints.

### 19.3 Example test scenarios

  -----------------------------------------------------------------------
  ID                      Scenario                Expected result
  ----------------------- ----------------------- -----------------------
  T-01                    Register with a valid   Account created
                          new email               

  T-02                    Register with an        Validation/conflict
                          existing email          response

  T-03                    Login with invalid      Authentication rejected
                          password                

  T-04                    Customer calls Admin    403 Forbidden
                          endpoint                

  T-05                    Provider edits another  403 or non-disclosing
                          provider's service      404

  T-06                    Book an available slot  Appointment created

  T-07                    Book an overlapping     409 Conflict
                          slot                    

  T-08                    Two simultaneous        At most one succeeds
                          requests target the     
                          same slot               

  T-09                    Book an appointment in  Request rejected
                          the past                

  T-10                    Customer reviews an     Request rejected
                          uncompleted appointment 

  T-11                    AI suggests a slot that Booking rejected after
                          becomes unavailable     re-check

  T-12                    AI provider is          Core booking APIs
                          unavailable             continue to work
  -----------------------------------------------------------------------

## 20. Security design checklist

-   [ ] HTTPS enforced in production.
-   [ ] ASP.NET Core Identity password hashing configured.
-   [ ] Access-token signature, issuer, audience, and expiry validated.
-   [ ] Refresh tokens rotated, hashed, and revocable.
-   [ ] Admin role cannot be self-assigned.
-   [ ] Resource ownership checks implemented.
-   [ ] Rate limiting applied to login, password reset, and AI
    endpoints.
-   [ ] CORS restricted to trusted client origins.
-   [ ] Input validation and output encoding applied as appropriate.
-   [ ] SQL access uses EF Core parameterization or safe parameterized
    commands.
-   [ ] Secrets stored outside source control.
-   [ ] Sensitive fields excluded from logs.
-   [ ] Audit trail created for important administrative and appointment
    actions.
-   [ ] AI tools have narrow permissions and validated arguments.
-   [ ] Dependencies scanned and updated regularly.

## 21. Deployment design

### 21.1 Local development

Use Docker Compose for:

-   ASP.NET Core API
-   PostgreSQL
-   Optional Redis
-   Optional email testing service

Developers may run the API directly from the IDE while infrastructure
dependencies run in containers.

### 21.2 Production components

``` text
Client
  |
HTTPS
  |
Reverse Proxy / Load Balancer
  |
ASP.NET Core API instances
  |
  +---- PostgreSQL
  +---- Redis (optional)
  +---- Background Worker
  +---- Email Provider
  +---- OpenAI API
```

### 21.3 Environment configuration

Separate settings for:

-   Development
-   Testing
-   Staging
-   Production

Use environment variables or a secret manager for database credentials,
JWT signing keys, email credentials, and AI API keys. Never put
production secrets in `appsettings.json` committed to source control.

### 21.4 Operational monitoring

Monitor:

-   API availability and latency
-   Error rates
-   Database connection health
-   Booking conflict rates
-   Background job failures
-   Email delivery failures
-   AI request latency, failures, and token usage

Add health endpoints for liveness and readiness. Avoid exposing
sensitive diagnostic details publicly.

## 22. Implementation milestones

### Milestone 1 --- Foundation

-   Install the .NET SDK and development tools.
-   Create the solution and four main projects.
-   Configure dependency injection.
-   Configure PostgreSQL and EF Core.
-   Add initial migrations.
-   Add Swagger/OpenAPI and health checks.

**Exit criteria:** API starts successfully and can connect to
PostgreSQL.

### Milestone 2 --- Authentication

-   Configure ASP.NET Core Identity.
-   Implement registration and login.
-   Implement JWT access tokens.
-   Implement refresh-token rotation and logout.
-   Implement forgot/reset password.
-   Implement email verification if email infrastructure is available.

**Exit criteria:** Authentication flows work and are covered by tests.

### Milestone 3 --- Authorization and profiles

-   Create Admin, Provider, and Customer roles.
-   Implement controlled role assignment.
-   Implement profile management.
-   Add policy and resource-based authorization.

**Exit criteria:** Users can access only permitted resources.

### Milestone 4 --- Services and provider schedules

-   Implement provider profiles.
-   Implement categories and services.
-   Implement weekly availability.
-   Implement blocked periods.
-   Add search, filtering, and pagination.

**Exit criteria:** Providers can publish services and valid schedules.

### Milestone 5 --- Appointment engine

-   Implement available-slot calculation.
-   Implement booking transaction and concurrency protection.
-   Implement confirmation, rejection, cancellation, and rescheduling.
-   Implement status history.
-   Add booking notifications.

**Exit criteria:** Overlapping bookings are prevented, including
concurrent requests.

### Milestone 6 --- Reviews and operational features

-   Implement reviews and moderation.
-   Add audit logs.
-   Add background reminders.
-   Add structured logging and global exception handling.

**Exit criteria:** Core business workflows are observable and testable.

### Milestone 7 --- Testing and deployment

-   Add unit and integration tests.
-   Add Docker configuration.
-   Add CI pipeline.
-   Configure staging deployment.
-   Run security and load tests.

**Exit criteria:** Application can be built, tested, and deployed
repeatably.

### Milestone 8 --- AI assistant

-   Add an AI provider abstraction.
-   Implement service-search and availability tools.
-   Add conversation handling.
-   Add confirmation-based booking flow.
-   Add AI rate limits, cost controls, and failure handling.
-   Test that AI cannot bypass authorization or booking validation.

**Exit criteria:** AI can suggest available slots and guide a customer,
while all bookings remain controlled by the core application.

## 23. Risks and mitigations

  -----------------------------------------------------------------------
  Risk                                Mitigation
  ----------------------------------- -----------------------------------
  Double booking                      Database-level concurrency
                                      protection and transactions

  Unauthorized resource access        Resource-based authorization and
                                      integration tests

  Refresh-token theft                 Hashing, rotation, reuse detection,
                                      revocation

  Incorrect time-zone conversion      Store UTC instants; retain provider
                                      time-zone ID; test daylight-saving
                                      cases

  Notification loss                   Transactional outbox and retryable
                                      background processing

  AI hallucination                    Use backend tools for factual
                                      availability; require confirmation

  AI provider outage                  Keep booking APIs independent of AI

  Scope becoming too large            Deliver milestones in order; defer
                                      optional features

  Historical data changing            Snapshot relevant service details
                                      on appointment creation
  -----------------------------------------------------------------------

## 24. Out of scope for the first release

To keep the project achievable at intermediate level, defer:

-   Microservices
-   Complex subscription billing
-   Multi-currency payment settlement
-   Video consultations
-   Advanced RAG over large document collections
-   Autonomous AI agents
-   Complex analytics warehouse
-   Native mobile applications

These may be introduced after the core application is stable.

## 25. Definition of done

A feature is complete when:

1.  Requirements and business rules are understood.
2.  Request validation is implemented.
3.  Authentication and authorization are enforced where required.
4.  Domain and application logic are implemented in the correct layer.
5.  Persistence and database constraints are configured.
6.  Success and failure responses follow API conventions.
7.  Unit tests cover important business rules.
8.  Integration tests cover relevant API and database behavior.
9.  Swagger/OpenAPI documentation is updated.
10. Logs do not expose secrets or sensitive information.
11. The feature is reviewed and merged through the project's Git
    workflow.

------------------------------------------------------------------------

# Appendix A --- Suggested development conventions

-   Use asynchronous I/O APIs and pass `CancellationToken` through
    application and infrastructure calls.
-   Use `DateTimeOffset` for instants and UTC storage; use
    `TimeOnly`/`TimeSpan` for local recurring schedule times where
    appropriate.
-   Use decimal for monetary values, never floating-point types.
-   Use GUIDs or another consistent identifier strategy.
-   Keep controllers focused on HTTP concerns.
-   Keep EF Core entities out of public API contracts.
-   Prefer explicit methods such as `CancelAppointment` over generic
    status updates.
-   Use database constraints to protect invariants that must hold under
    concurrency.
-   Keep external service integrations behind interfaces.
-   Use structured logging and correlation IDs.
-   Keep commits focused and use pull requests for review.

# Appendix B --- Suggested Git milestones

1.  `chore: create solution and project structure`
2.  `chore: configure postgres and entity framework`
3.  `feat: add identity registration and login`
4.  `feat: add jwt and refresh token rotation`
5.  `feat: add password reset and email verification`
6.  `feat: add roles and authorization policies`
7.  `feat: add customer and provider profiles`
8.  `feat: add service and category management`
9.  `feat: add provider availability management`
10. `feat: add appointment slot calculation`
11. `feat: add safe appointment booking`
12. `feat: add appointment lifecycle operations`
13. `feat: add notifications and background jobs`
14. `feat: add reviews and audit history`
15. `test: add unit and integration test coverage`
16. `chore: add docker and ci pipeline`
17. `feat: add ai appointment assistant`

------------------------------------------------------------------------

**End of document.**
