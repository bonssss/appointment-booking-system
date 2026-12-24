using System.Data;
using AppointmentBooking.API.Context;
using AppointmentBooking.API.DTOS.Appointments;
using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.Extensions;
using AppointmentBooking.API.Models;
using AppointmentBooking.API.Services.NotificationServices;
using Dapper;
using Npgsql;

namespace AppointmentBooking.API.Services.AppointmentServices
{
    public class AppointmentService : IAppointmentService
    {
        private readonly DapperContext _context;
        private readonly INotificationService _notificationService;

        public AppointmentService(DapperContext context, INotificationService notificationService)
        {
            _context = context;
            _notificationService = notificationService;
        }

        public async Task<(AvailableSlotsResponse? Slots, string? Error, int StatusCode)> GetAvailableSlotsAsync(int providerId, int serviceId, DateOnly date)
        {
            using var connection = _context.CreateConnection();

            const string serviceSql = """
                SELECT s.id, s.provider_profile_id AS ProviderProfileId, s.duration_minutes AS DurationMinutes,
                       p.time_zone_id AS TimeZoneId
                FROM services s
                INNER JOIN provider_profiles p ON p.id = s.provider_profile_id
                INNER JOIN users u ON u.id = p.user_id
                WHERE s.id = @ServiceId
                  AND s.provider_profile_id = @ProviderId
                  AND s.is_active = TRUE
                  AND p.is_approved = TRUE
                  AND u.is_active = TRUE
                LIMIT 1;
                """;

            var svc = await connection.QueryFirstOrDefaultAsync<ServiceContextRow>(serviceSql, new { ServiceId = serviceId, ProviderId = providerId });
            if (svc is null)
            {
                return (null, "Active service not found for this provider.", StatusCodes.Status404NotFound);
            }

            var tz = TimeZoneInfo.FindSystemTimeZoneById(svc.TimeZoneId);
            var localDateStart = date.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified);
            var localDateEnd = date.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified);
            var dayStartUtc = localDateStart.ToUtcDayBoundary(tz);
            var dayEndUtc = localDateEnd.ToUtcDayBoundary(tz);

            const string availSql = """
                SELECT start_local_time AS StartLocalTime, end_local_time AS EndLocalTime
                FROM weekly_availability
                WHERE provider_profile_id = @ProviderId
                  AND day_of_week = @DayOfWeek
                  AND (effective_from IS NULL OR effective_from <= @TargetDate)
                  AND (effective_to IS NULL OR effective_to >= @TargetDate)
                ORDER BY start_local_time ASC;
                """;

            var windows = (await connection.QueryAsync<AvailabilityWindowRow>(availSql, new
            {
                ProviderId = providerId,
                DayOfWeek = (int)date.DayOfWeek,
                TargetDate = localDateStart
            })).ToList();

            if (windows.Count == 0)
            {
                return (new AvailableSlotsResponse
                {
                    ProviderProfileId = providerId,
                    ServiceId = serviceId,
                    DurationMinutes = svc.DurationMinutes,
                    TimeZoneId = svc.TimeZoneId,
                    Date = date,
                    Slots = []
                }, null, StatusCodes.Status200OK);
            }

            const string blockedSql = """
                SELECT start_at_utc AS StartAtUtc, end_at_utc AS EndAtUtc
                FROM blocked_times
                WHERE provider_profile_id = @ProviderId
                  AND start_at_utc < @DayEndUtc
                  AND end_at_utc > @DayStartUtc;
                """;

            const string bookedSql = """
                SELECT start_at_utc AS StartAtUtc, end_at_utc AS EndAtUtc
                FROM appointments
                WHERE provider_profile_id = @ProviderId
                  AND status IN ('Pending', 'Confirmed')
                  AND start_at_utc < @DayEndUtc
                  AND end_at_utc > @DayStartUtc;
                """;

            var busyIntervals = (await connection.QueryAsync<UtcIntervalRow>(blockedSql, new { ProviderId = providerId, DayStartUtc = dayStartUtc, DayEndUtc = dayEndUtc }))
                .Concat(await connection.QueryAsync<UtcIntervalRow>(bookedSql, new { ProviderId = providerId, DayStartUtc = dayStartUtc, DayEndUtc = dayEndUtc }))
                .ToList();

            var nowUtc = DateTime.UtcNow;
            var duration = TimeSpan.FromMinutes(svc.DurationMinutes);
            var slots = new List<AvailableSlotDto>();

            foreach (var window in windows)
            {
                var cursorLocal = localDateStart.Add(window.StartLocalTime);
                var windowEndLocal = localDateStart.Add(window.EndLocalTime);

                while (cursorLocal.Add(duration) <= windowEndLocal)
                {
                    var slotEndLocal = cursorLocal.Add(duration);

                    // A slot that lands in a DST gap does not exist; skip it rather
                    // than throwing. Ambiguous slots resolve to standard time.
                    var slotStartUtc = cursorLocal.ToUtcSafe(tz);
                    var slotEndUtc = slotEndLocal.ToUtcSafe(tz);
                    if (!slotStartUtc.HasValue || !slotEndUtc.HasValue)
                    {
                        cursorLocal = slotEndLocal;
                        continue;
                    }

                    if (slotStartUtc.Value > nowUtc && !OverlapsAny(slotStartUtc.Value, slotEndUtc.Value, busyIntervals))
                    {
                        slots.Add(new AvailableSlotDto
                        {
                            StartAtUtc = slotStartUtc.Value,
                            EndAtUtc = slotEndUtc.Value,
                            StartLocal = cursorLocal,
                            EndLocal = slotEndLocal
                        });
                    }

                    cursorLocal = slotEndLocal;
                }
            }

            return (new AvailableSlotsResponse
            {
                ProviderProfileId = providerId,
                ServiceId = serviceId,
                DurationMinutes = svc.DurationMinutes,
                TimeZoneId = svc.TimeZoneId,
                Date = date,
                Slots = slots
            }, null, StatusCodes.Status200OK);
        }

        public async Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> CreateAppointmentAsync(int customerUserId, CreateAppointmentRequest request)
        {
            var startAtUtc = request.StartAtUtc.ToUtc();
            if (startAtUtc <= DateTime.UtcNow)
            {
                return (null, "Appointments cannot be booked in the past.", StatusCodes.Status400BadRequest);
            }

            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                const string serviceSql = """
                    SELECT s.id, s.provider_profile_id AS ProviderProfileId, s.name, s.duration_minutes AS DurationMinutes,
                           s.price, p.time_zone_id AS TimeZoneId, p.user_id AS ProviderUserId
                    FROM services s
                    INNER JOIN provider_profiles p ON p.id = s.provider_profile_id
                    INNER JOIN users u ON u.id = p.user_id
                    WHERE s.id = @ServiceId
                      AND s.is_active = TRUE
                      AND p.is_approved = TRUE
                      AND u.is_active = TRUE
                    LIMIT 1;
                    """;

                var svc = await connection.QueryFirstOrDefaultAsync<BookableServiceRow>(serviceSql, new { request.ServiceId }, transaction);
                if (svc is null)
                {
                    return (null, "Selected service or provider is unavailable.", StatusCodes.Status404NotFound);
                }

                if (svc.ProviderUserId == customerUserId)
                {
                    return (null, "Providers cannot book appointments with themselves.", StatusCodes.Status400BadRequest);
                }

                var endAtUtc = startAtUtc.AddMinutes(svc.DurationMinutes);

                await connection.ExecuteAsync("SELECT pg_advisory_xact_lock(@ProviderId);", new { ProviderId = svc.ProviderProfileId }, transaction);

                var (valid, error, statusCode) = await ValidateSlotBookableAsync(
                    connection, transaction, svc.ProviderProfileId, svc.TimeZoneId, startAtUtc, endAtUtc, excludeAppointmentId: null);

                if (!valid)
                {
                    return (null, error, statusCode);
                }

                var now = DateTime.UtcNow;
                var publicRef = $"APT-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";

                const string insertSql = """
                    INSERT INTO appointments (
                        public_reference, customer_user_id, provider_profile_id, service_id,
                        service_name_snapshot, duration_minutes_snapshot, price_snapshot,
                        start_at_utc, end_at_utc, status, customer_note, created_at_utc, updated_at_utc
                    )
                    VALUES (
                        @PublicReference, @CustomerUserId, @ProviderProfileId, @ServiceId,
                        @ServiceNameSnapshot, @DurationMinutesSnapshot, @PriceSnapshot,
                        @StartAtUtc, @EndAtUtc, @Status, @CustomerNote, @Now, @Now
                    )
                    RETURNING id;
                    """;

                var appointmentId = await connection.ExecuteScalarAsync<int>(insertSql, new
                {
                    PublicReference = publicRef,
                    CustomerUserId = customerUserId,
                    svc.ProviderProfileId,
                    ServiceId = svc.Id,
                    ServiceNameSnapshot = svc.Name,
                    DurationMinutesSnapshot = svc.DurationMinutes,
                    PriceSnapshot = svc.Price,
                    StartAtUtc = startAtUtc,
                    EndAtUtc = endAtUtc,
                    Status = AppointmentStatus.Pending,
                    CustomerNote = request.CustomerNote?.Trim(),
                    Now = now
                }, transaction);

                await InsertHistoryAsync(connection, transaction, appointmentId, null, AppointmentStatus.Pending, customerUserId, "Appointment created");

                transaction.Commit();

                await _notificationService.CreateNotificationAsync(
                    svc.ProviderUserId,
                    "AppointmentCreated",
                    "New appointment request",
                    $"New booking {publicRef} for {svc.Name} at {startAtUtc:u}.",
                    appointmentId);

                await _notificationService.CreateNotificationAsync(
                    customerUserId,
                    "AppointmentCreated",
                    "Booking request received",
                    $"Your booking {publicRef} for {svc.Name} is pending confirmation.",
                    appointmentId);

                var dto = await FetchAppointmentDtoAsync(connection, appointmentId, includeHistory: true);
                return (dto, null, StatusCodes.Status201Created);
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.ExclusionViolation)
            {
                transaction.Rollback();
                return (null, "The selected time slot conflicts with an existing appointment.", StatusCodes.Status409Conflict);
            }
        }

        public async Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> GetAppointmentByIdAsync(int userId, bool isAdmin, int id)
        {
            using var connection = _context.CreateConnection();
            var owner = await GetAppointmentOwnershipAsync(connection, id);
            if (owner is null)
            {
                return (null, "Appointment not found.", StatusCodes.Status404NotFound);
            }

            if (!isAdmin && owner.CustomerUserId != userId && owner.ProviderUserId != userId)
            {
                return (null, "You do not have permission to view this appointment.", StatusCodes.Status403Forbidden);
            }

            var dto = await FetchAppointmentDtoAsync(connection, id, includeHistory: true);
            return (dto, null, StatusCodes.Status200OK);
        }

        public async Task<PagedResponse<AppointmentDto>> GetCustomerAppointmentsAsync(int customerUserId, string? status, int page, int pageSize)
            => await GetAppointmentsPagedAsync("a.customer_user_id = @UserId", customerUserId, status, page, pageSize);

        public async Task<PagedResponse<AppointmentDto>> GetProviderAppointmentsAsync(int providerUserId, string? status, int page, int pageSize)
            => await GetAppointmentsPagedAsync("p.user_id = @UserId", providerUserId, status, page, pageSize);

        public Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> ConfirmAsync(int providerUserId, bool isAdmin, int id, string? reason)
            => TransitionStatusAsync(providerUserId, isAdmin, id, requireProvider: true, [AppointmentStatus.Pending], AppointmentStatus.Confirmed, reason);

        public Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> RejectAsync(int providerUserId, bool isAdmin, int id, string? reason)
            => TransitionStatusAsync(providerUserId, isAdmin, id, requireProvider: true, [AppointmentStatus.Pending], AppointmentStatus.Rejected, reason);

        public Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> CompleteAsync(int providerUserId, bool isAdmin, int id, string? reason)
            => TransitionStatusAsync(providerUserId, isAdmin, id, requireProvider: true, [AppointmentStatus.Confirmed], AppointmentStatus.Completed, reason);

        public Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> NoShowAsync(int providerUserId, bool isAdmin, int id, string? reason)
            => TransitionStatusAsync(providerUserId, isAdmin, id, requireProvider: true, [AppointmentStatus.Confirmed], AppointmentStatus.NoShow, reason);

        public async Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> CancelAsync(int userId, bool isAdmin, int id, string? reason)
        {
            using var connection = _context.CreateConnection();
            var owner = await GetAppointmentOwnershipAsync(connection, id);
            if (owner is null)
            {
                return (null, "Appointment not found.", StatusCodes.Status404NotFound);
            }

            if (!isAdmin && owner.CustomerUserId != userId && owner.ProviderUserId != userId)
            {
                return (null, "You do not have permission to cancel this appointment.", StatusCodes.Status403Forbidden);
            }

            // Use the actor's persisted role, not just the caller-supplied flag, so an
            // admin is never mislabelled as the provider when cancelling.
            var actorRole = await connection.ExecuteScalarAsync<string?>(
                "SELECT role FROM users WHERE id = @UserId LIMIT 1;",
                new { UserId = userId });

            var isActorAdmin = isAdmin || string.Equals(actorRole, "Admin", StringComparison.OrdinalIgnoreCase);
            var targetStatus = isActorAdmin
                ? AppointmentStatus.CancelledByAdmin
                : owner.CustomerUserId == userId
                    ? AppointmentStatus.CancelledByCustomer
                    : AppointmentStatus.CancelledByProvider;

            return await TransitionStatusAsync(userId, isAdmin, id, requireProvider: false, [AppointmentStatus.Pending, AppointmentStatus.Confirmed], targetStatus, reason);
        }

        public async Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> RescheduleAsync(int userId, bool isAdmin, int id, RescheduleAppointmentRequest request)
        {
            var newStartUtc = request.NewStartAtUtc.ToUtc();
            if (newStartUtc <= DateTime.UtcNow)
            {
                return (null, "New appointment time cannot be in the past.", StatusCodes.Status400BadRequest);
            }

            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                var existing = await GetAppointmentOwnershipAsync(connection, id, transaction);
                if (existing is null)
                {
                    return (null, "Appointment not found.", StatusCodes.Status404NotFound);
                }

                if (!isAdmin && existing.CustomerUserId != userId && existing.ProviderUserId != userId)
                {
                    return (null, "You do not have permission to reschedule this appointment.", StatusCodes.Status403Forbidden);
                }

                if (existing.Status != AppointmentStatus.Pending && existing.Status != AppointmentStatus.Confirmed)
                {
                    return (null, $"Appointments in '{existing.Status}' status cannot be rescheduled.", StatusCodes.Status409Conflict);
                }

                await connection.ExecuteAsync("SELECT pg_advisory_xact_lock(@ProviderId);", new { ProviderId = existing.ProviderProfileId }, transaction);

                var newEndUtc = newStartUtc.AddMinutes(existing.DurationMinutesSnapshot);
                var (valid, error, statusCode) = await ValidateSlotBookableAsync(
                    connection, transaction, existing.ProviderProfileId, existing.TimeZoneId, newStartUtc, newEndUtc, excludeAppointmentId: id);

                if (!valid)
                {
                    return (null, error, statusCode);
                }

                var now = DateTime.UtcNow;

                await connection.ExecuteAsync(
                    "UPDATE appointments SET status = @Status, updated_at_utc = @Now WHERE id = @Id;",
                    new { Status = AppointmentStatus.Rescheduled, Now = now, Id = id },
                    transaction);

                await InsertHistoryAsync(connection, transaction, id, existing.Status, AppointmentStatus.Rescheduled, userId, request.Reason?.Trim() ?? "Rescheduled");

                var publicRef = $"APT-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
                const string insertSql = """
                    INSERT INTO appointments (
                        public_reference, customer_user_id, provider_profile_id, service_id,
                        service_name_snapshot, duration_minutes_snapshot, price_snapshot,
                        start_at_utc, end_at_utc, status, customer_note, created_at_utc, updated_at_utc
                    )
                    SELECT @PublicReference, customer_user_id, provider_profile_id, service_id,
                           service_name_snapshot, duration_minutes_snapshot, price_snapshot,
                           @StartAtUtc, @EndAtUtc, @Status, customer_note, @Now, @Now
                    FROM appointments
                    WHERE id = @OldId
                    RETURNING id;
                    """;

                var newAppointmentId = await connection.ExecuteScalarAsync<int>(insertSql, new
                {
                    PublicReference = publicRef,
                    StartAtUtc = newStartUtc,
                    EndAtUtc = newEndUtc,
                    Status = AppointmentStatus.Pending,
                    Now = now,
                    OldId = id
                }, transaction);

                await InsertHistoryAsync(connection, transaction, newAppointmentId, null, AppointmentStatus.Pending, userId, $"Rescheduled from {existing.PublicReference}");

                transaction.Commit();

                var recipientUserId = existing.CustomerUserId == userId ? existing.ProviderUserId : existing.CustomerUserId;
                await _notificationService.CreateNotificationAsync(
                    recipientUserId,
                    "AppointmentRescheduled",
                    "Appointment rescheduled",
                    $"Appointment {existing.PublicReference} was rescheduled to {newStartUtc:u} ({publicRef}).",
                    newAppointmentId);

                var dto = await FetchAppointmentDtoAsync(connection, newAppointmentId, includeHistory: true);
                return (dto, null, StatusCodes.Status201Created);
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.ExclusionViolation)
            {
                transaction.Rollback();
                return (null, "The selected time slot conflicts with an existing appointment.", StatusCodes.Status409Conflict);
            }
        }

        private async Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> TransitionStatusAsync(
            int userId,
            bool isAdmin,
            int id,
            bool requireProvider,
            string[] allowedCurrentStatuses,
            string newStatus,
            string? reason)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            var owner = await GetAppointmentOwnershipAsync(connection, id, transaction);
            if (owner is null)
            {
                return (null, "Appointment not found.", StatusCodes.Status404NotFound);
            }

            if (requireProvider)
            {
                if (!isAdmin && owner.ProviderUserId != userId)
                {
                    return (null, "Only the assigned provider can perform this action.", StatusCodes.Status403Forbidden);
                }
            }
            else if (!isAdmin && owner.CustomerUserId != userId && owner.ProviderUserId != userId)
            {
                return (null, "You do not have permission to modify this appointment.", StatusCodes.Status403Forbidden);
            }

            if (!allowedCurrentStatuses.Contains(owner.Status))
            {
                return (null, $"Cannot transition appointment from '{owner.Status}' to '{newStatus}'.", StatusCodes.Status409Conflict);
            }

            await connection.ExecuteAsync(
                "UPDATE appointments SET status = @Status, updated_at_utc = @Now WHERE id = @Id;",
                new { Status = newStatus, Now = DateTime.UtcNow, Id = id },
                transaction);

            await InsertHistoryAsync(connection, transaction, id, owner.Status, newStatus, userId, reason?.Trim());
            transaction.Commit();

            var recipientUserId = owner.CustomerUserId == userId ? owner.ProviderUserId : owner.CustomerUserId;
            await _notificationService.CreateNotificationAsync(
                recipientUserId,
                $"Appointment{newStatus}",
                $"Appointment {newStatus}",
                $"Appointment {owner.PublicReference} status changed to {newStatus}.",
                id);

            var dto = await FetchAppointmentDtoAsync(connection, id, includeHistory: true);
            return (dto, null, StatusCodes.Status200OK);
        }

        private static async Task<(bool Valid, string? Error, int StatusCode)> ValidateSlotBookableAsync(
            IDbConnection connection,
            IDbTransaction transaction,
            int providerProfileId,
            string timeZoneId,
            DateTime startAtUtc,
            DateTime endAtUtc,
            int? excludeAppointmentId)
        {
            var tz = TimeZoneInfo.FindSystemTimeZoneById(timeZoneId);
            var startLocal = TimeZoneInfo.ConvertTimeFromUtc(startAtUtc, tz);
            var endLocal = TimeZoneInfo.ConvertTimeFromUtc(endAtUtc, tz);

            if (startLocal.Date != endLocal.Date && endLocal.TimeOfDay != TimeSpan.Zero)
            {
                return (false, "Appointment cannot span across midnight in the provider's local time zone.", StatusCodes.Status400BadRequest);
            }

            var endTime = endLocal.Date > startLocal.Date ? TimeSpan.FromHours(24) : endLocal.TimeOfDay;

            const string availSql = """
                SELECT 1
                FROM weekly_availability
                WHERE provider_profile_id = @ProviderId
                  AND day_of_week = @DayOfWeek
                  AND start_local_time <= @StartTime
                  AND end_local_time >= @EndTime
                  AND (effective_from IS NULL OR effective_from <= @TargetDate)
                  AND (effective_to IS NULL OR effective_to >= @TargetDate)
                LIMIT 1;
                """;

            var withinSchedule = await connection.ExecuteScalarAsync<int?>(availSql, new
            {
                ProviderId = providerProfileId,
                DayOfWeek = (int)startLocal.DayOfWeek,
                StartTime = startLocal.TimeOfDay,
                EndTime = endTime,
                TargetDate = startLocal.Date
            }, transaction);

            if (!withinSchedule.HasValue)
            {
                return (false, "Requested time is outside the provider's weekly availability.", StatusCodes.Status409Conflict);
            }

            const string blockedSql = """
                SELECT 1
                FROM blocked_times
                WHERE provider_profile_id = @ProviderId
                  AND start_at_utc < @EndAtUtc
                  AND end_at_utc > @StartAtUtc
                LIMIT 1;
                """;

            var isBlocked = await connection.ExecuteScalarAsync<int?>(blockedSql, new
            {
                ProviderId = providerProfileId,
                StartAtUtc = startAtUtc,
                EndAtUtc = endAtUtc
            }, transaction);

            if (isBlocked.HasValue)
            {
                return (false, "Requested time overlaps a provider blocked period.", StatusCodes.Status409Conflict);
            }

            const string overlapSql = """
                SELECT 1
                FROM appointments
                WHERE provider_profile_id = @ProviderId
                  AND status IN ('Pending', 'Confirmed')
                  AND (@ExcludeId IS NULL OR id <> @ExcludeId)
                  AND start_at_utc < @EndAtUtc
                  AND end_at_utc > @StartAtUtc
                LIMIT 1;
                """;

            var hasOverlap = await connection.ExecuteScalarAsync<int?>(overlapSql, new
            {
                ProviderId = providerProfileId,
                ExcludeId = excludeAppointmentId,
                StartAtUtc = startAtUtc,
                EndAtUtc = endAtUtc
            }, transaction);

            if (hasOverlap.HasValue)
            {
                return (false, "The selected time slot conflicts with an existing appointment.", StatusCodes.Status409Conflict);
            }

            return (true, null, StatusCodes.Status200OK);
        }

        private async Task<PagedResponse<AppointmentDto>> GetAppointmentsPagedAsync(string ownerFilter, int userId, string? status, int page, int pageSize)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);
            var offset = (page - 1) * pageSize;
            var statusFilter = string.IsNullOrWhiteSpace(status) ? null : status.Trim();

            using var connection = _context.CreateConnection();

            var fromClause = $"""
                FROM appointments a
                INNER JOIN users cu ON cu.id = a.customer_user_id
                INNER JOIN provider_profiles p ON p.id = a.provider_profile_id
                WHERE {ownerFilter}
                  AND (@Status IS NULL OR LOWER(a.status) = LOWER(@Status))
                """;

            var totalCount = await connection.ExecuteScalarAsync<int>($"SELECT COUNT(*) {fromClause};", new { UserId = userId, Status = statusFilter });

            var dataSql = $"""
                SELECT a.id, a.public_reference AS PublicReference, a.customer_user_id AS CustomerUserId,
                       cu.name AS CustomerName, a.provider_profile_id AS ProviderProfileId,
                       p.display_name AS ProviderDisplayName, a.service_id AS ServiceId,
                       a.service_name_snapshot AS ServiceNameSnapshot,
                       a.duration_minutes_snapshot AS DurationMinutesSnapshot,
                       a.price_snapshot AS PriceSnapshot, a.start_at_utc AS StartAtUtc, a.end_at_utc AS EndAtUtc,
                       a.status, a.customer_note AS CustomerNote, a.created_at_utc AS CreatedAtUtc, a.updated_at_utc AS UpdatedAtUtc
                {fromClause}
                ORDER BY a.start_at_utc DESC
                LIMIT @PageSize OFFSET @Offset;
                """;

            var items = (await connection.QueryAsync<AppointmentDto>(dataSql, new
            {
                UserId = userId,
                Status = statusFilter,
                PageSize = pageSize,
                Offset = offset
            })).ToList();

            return new PagedResponse<AppointmentDto>
            {
                Items = items,
                Page = page,
                PageSize = pageSize,
                TotalCount = totalCount
            };
        }

        private static async Task<AppointmentOwnershipRow?> GetAppointmentOwnershipAsync(IDbConnection connection, int id, IDbTransaction? transaction = null)
        {
            const string sql = """
                SELECT a.id, a.public_reference AS PublicReference, a.customer_user_id AS CustomerUserId,
                       a.provider_profile_id AS ProviderProfileId, p.user_id AS ProviderUserId,
                       p.time_zone_id AS TimeZoneId, a.duration_minutes_snapshot AS DurationMinutesSnapshot,
                       a.status
                FROM appointments a
                INNER JOIN provider_profiles p ON p.id = a.provider_profile_id
                WHERE a.id = @Id
                LIMIT 1;
                """;

            return await connection.QueryFirstOrDefaultAsync<AppointmentOwnershipRow>(sql, new { Id = id }, transaction);
        }

        private static async Task<AppointmentDto?> FetchAppointmentDtoAsync(IDbConnection connection, int id, bool includeHistory)
        {
            const string sql = """
                SELECT a.id, a.public_reference AS PublicReference, a.customer_user_id AS CustomerUserId,
                       cu.name AS CustomerName, a.provider_profile_id AS ProviderProfileId,
                       p.display_name AS ProviderDisplayName, a.service_id AS ServiceId,
                       a.service_name_snapshot AS ServiceNameSnapshot,
                       a.duration_minutes_snapshot AS DurationMinutesSnapshot,
                       a.price_snapshot AS PriceSnapshot, a.start_at_utc AS StartAtUtc, a.end_at_utc AS EndAtUtc,
                       a.status, a.customer_note AS CustomerNote, a.created_at_utc AS CreatedAtUtc, a.updated_at_utc AS UpdatedAtUtc
                FROM appointments a
                INNER JOIN users cu ON cu.id = a.customer_user_id
                INNER JOIN provider_profiles p ON p.id = a.provider_profile_id
                WHERE a.id = @Id
                LIMIT 1;
                """;

            var dto = await connection.QueryFirstOrDefaultAsync<AppointmentDto>(sql, new { Id = id });
            if (dto is not null && includeHistory)
            {
                const string historySql = """
                    SELECT id, old_status AS OldStatus, new_status AS NewStatus,
                           changed_by_user_id AS ChangedByUserId, changed_at_utc AS ChangedAtUtc, reason
                    FROM appointment_status_history
                    WHERE appointment_id = @Id
                    ORDER BY changed_at_utc ASC;
                    """;

                dto.StatusHistory = (await connection.QueryAsync<AppointmentStatusHistoryDto>(historySql, new { Id = id })).ToList();
            }

            return dto;
        }

        private static Task InsertHistoryAsync(IDbConnection connection, IDbTransaction transaction, int appointmentId, string? oldStatus, string newStatus, int changedByUserId, string? reason)
        {
            const string sql = """
                INSERT INTO appointment_status_history (appointment_id, old_status, new_status, changed_by_user_id, changed_at_utc, reason)
                VALUES (@AppointmentId, @OldStatus, @NewStatus, @ChangedByUserId, @ChangedAtUtc, @Reason);
                """;

            return connection.ExecuteAsync(sql, new
            {
                AppointmentId = appointmentId,
                OldStatus = oldStatus,
                NewStatus = newStatus,
                ChangedByUserId = changedByUserId,
                ChangedAtUtc = DateTime.UtcNow,
                Reason = reason
            }, transaction);
        }

        private static bool OverlapsAny(DateTime startUtc, DateTime endUtc, List<UtcIntervalRow> intervals)
            => intervals.Any(i => i.StartAtUtc < endUtc && i.EndAtUtc > startUtc);

        private class ServiceContextRow
        {
            public int Id { get; set; }
            public int ProviderProfileId { get; set; }
            public int DurationMinutes { get; set; }
            public string TimeZoneId { get; set; } = "UTC";
        }

        private sealed class BookableServiceRow : ServiceContextRow
        {
            public string Name { get; set; } = string.Empty;
            public decimal? Price { get; set; }
            public int ProviderUserId { get; set; }
        }

        private sealed class AvailabilityWindowRow
        {
            public TimeSpan StartLocalTime { get; set; }
            public TimeSpan EndLocalTime { get; set; }
        }

        private sealed class UtcIntervalRow
        {
            public DateTime StartAtUtc { get; set; }
            public DateTime EndAtUtc { get; set; }
        }

        private sealed class AppointmentOwnershipRow
        {
            public int Id { get; set; }
            public string PublicReference { get; set; } = string.Empty;
            public int CustomerUserId { get; set; }
            public int ProviderProfileId { get; set; }
            public int ProviderUserId { get; set; }
            public string TimeZoneId { get; set; } = "UTC";
            public int DurationMinutesSnapshot { get; set; }
            public string Status { get; set; } = string.Empty;
        }
    }
}
