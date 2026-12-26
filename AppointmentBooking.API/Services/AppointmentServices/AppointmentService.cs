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
        private const string ActiveServiceSql = """
                SELECT s.id, s.provider_profile_id AS ProviderProfileId, s.duration_minutes AS DurationMinutes,
                       p.time_zone_id AS TimeZoneId, p.buffer_minutes AS BufferMinutes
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

            var svc = await connection.QueryFirstOrDefaultAsync<ServiceContextRow>(ActiveServiceSql, new { ServiceId = serviceId, ProviderId = providerId });
            if (svc is null)
            {
                return (null, "Active service not found for this provider.", StatusCodes.Status404NotFound);
            }

            var tz = TimeZoneInfo.FindSystemTimeZoneById(svc.TimeZoneId);
            var (windows, busyIntervals) = await LoadScheduleAsync(connection, svc, tz, date, 1);

            return (new AvailableSlotsResponse
            {
                ProviderProfileId = providerId,
                ServiceId = serviceId,
                DurationMinutes = svc.DurationMinutes,
                TimeZoneId = svc.TimeZoneId,
                Date = date,
                Slots = ComputeSlots(date, windows, busyIntervals, tz, svc, DateTime.UtcNow)
            }, null, StatusCodes.Status200OK);
        }

        public async Task<(AvailabilitySummaryResponse? Summary, string? Error, int StatusCode)> GetAvailabilitySummaryAsync(int providerId, int serviceId, DateOnly? from, int days)
        {
            days = Math.Clamp(days, 1, 31);
            using var connection = _context.CreateConnection();

            var svc = await connection.QueryFirstOrDefaultAsync<ServiceContextRow>(ActiveServiceSql, new { ServiceId = serviceId, ProviderId = providerId });
            if (svc is null)
            {
                return (null, "Active service not found for this provider.", StatusCodes.Status404NotFound);
            }

            var tz = TimeZoneInfo.FindSystemTimeZoneById(svc.TimeZoneId);
            var nowUtc = DateTime.UtcNow;

            // "Today" is the provider's calendar day, not the server's or the browser's.
            var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(nowUtc, tz));
            var firstDay = from.HasValue && from.Value > today ? from.Value : today;
            if (firstDay > today.AddYears(1))
            {
                return (null, "Availability can only be viewed up to one year ahead.", StatusCodes.Status400BadRequest);
            }

            // Load the whole range once, then compute each day in memory.
            var (windows, busyIntervals) = await LoadScheduleAsync(connection, svc, tz, firstDay, days);

            var summary = new List<DayAvailabilityDto>(days);
            AvailableSlotDto? nextAvailable = null;
            for (var i = 0; i < days; i++)
            {
                var day = firstDay.AddDays(i);
                var slots = ComputeSlots(day, windows, busyIntervals, tz, svc, nowUtc);
                nextAvailable ??= slots.FirstOrDefault();
                summary.Add(new DayAvailabilityDto { Date = day, OpenSlots = slots.Count });
            }

            return (new AvailabilitySummaryResponse
            {
                ProviderProfileId = providerId,
                ServiceId = serviceId,
                TimeZoneId = svc.TimeZoneId,
                Days = summary,
                NextAvailable = nextAvailable
            }, null, StatusCodes.Status200OK);
        }

        private static async Task<(List<AvailabilityWindowRow> Windows, List<UtcIntervalRow> Busy)> LoadScheduleAsync(
            IDbConnection connection, ServiceContextRow svc, TimeZoneInfo tz, DateOnly firstDay, int days)
        {
            const string availSql = """
                SELECT day_of_week AS DayOfWeek, start_local_time AS StartLocalTime, end_local_time AS EndLocalTime,
                       effective_from::timestamp AS EffectiveFrom, effective_to::timestamp AS EffectiveTo
                FROM weekly_availability
                WHERE provider_profile_id = @ProviderId
                ORDER BY start_local_time ASC;
                """;

            const string busySql = """
                SELECT start_at_utc AS StartAtUtc, end_at_utc AS EndAtUtc
                FROM blocked_times
                WHERE provider_profile_id = @ProviderId
                  AND start_at_utc < @RangeEndUtc
                  AND end_at_utc > @RangeStartUtc
                UNION ALL
                SELECT start_at_utc - @Buffer, end_at_utc + @Buffer
                FROM appointments
                WHERE provider_profile_id = @ProviderId
                  AND status IN ('Pending', 'Confirmed')
                  AND start_at_utc - @Buffer < @RangeEndUtc
                  AND end_at_utc + @Buffer > @RangeStartUtc;
                """;

            var windows = (await connection.QueryAsync<AvailabilityWindowRow>(availSql, new { ProviderId = svc.ProviderProfileId })).ToList();
            var busy = (await connection.QueryAsync<UtcIntervalRow>(busySql, new
            {
                ProviderId = svc.ProviderProfileId,
                Buffer = TimeSpan.FromMinutes(svc.BufferMinutes),
                RangeStartUtc = firstDay.ToDateTime(TimeOnly.MinValue).ToUtcDayBoundary(tz),
                RangeEndUtc = firstDay.AddDays(days).ToDateTime(TimeOnly.MinValue).ToUtcDayBoundary(tz)
            })).ToList();

            return (windows, busy);
        }

        private static List<AvailableSlotDto> ComputeSlots(
            DateOnly date,
            List<AvailabilityWindowRow> windows,
            List<UtcIntervalRow> busyIntervals,
            TimeZoneInfo tz,
            ServiceContextRow svc,
            DateTime nowUtc)
        {
            var localDateStart = date.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified);
            var duration = TimeSpan.FromMinutes(svc.DurationMinutes);
            var buffer = TimeSpan.FromMinutes(svc.BufferMinutes);
            var slots = new List<AvailableSlotDto>();

            var dayWindows = windows.Where(w =>
                w.DayOfWeek == (int)date.DayOfWeek
                && (w.EffectiveFrom is null || w.EffectiveFrom <= localDateStart)
                && (w.EffectiveTo is null || w.EffectiveTo >= localDateStart));

            foreach (var window in dayWindows)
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
                    if (slotStartUtc.HasValue && slotEndUtc.HasValue
                        && slotStartUtc.Value > nowUtc
                        && !OverlapsAny(slotStartUtc.Value, slotEndUtc.Value, busyIntervals))
                    {
                        slots.Add(new AvailableSlotDto
                        {
                            StartAtUtc = slotStartUtc.Value,
                            EndAtUtc = slotEndUtc.Value,
                            StartLocal = cursorLocal,
                            EndLocal = slotEndLocal
                        });
                    }

                    cursorLocal = slotEndLocal.Add(buffer);
                }
            }

            return slots;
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
                           s.price, p.time_zone_id AS TimeZoneId, p.user_id AS ProviderUserId,
                           p.buffer_minutes AS BufferMinutes, p.cancellation_notice_hours AS CancellationNoticeHours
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
                    connection, transaction, svc.ProviderProfileId, svc.TimeZoneId, svc.BufferMinutes, startAtUtc, endAtUtc, excludeAppointmentId: null);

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
                        start_at_utc, end_at_utc, status, customer_note, cancellation_notice_hours_snapshot, created_at_utc, updated_at_utc
                    )
                    VALUES (
                        @PublicReference, @CustomerUserId, @ProviderProfileId, @ServiceId,
                        @ServiceNameSnapshot, @DurationMinutesSnapshot, @PriceSnapshot,
                        @StartAtUtc, @EndAtUtc, @Status, @CustomerNote, @CancellationNoticeHours, @Now, @Now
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
                    svc.CancellationNoticeHours,
                    Now = now
                }, transaction);

                await InsertHistoryAsync(connection, transaction, appointmentId, null, AppointmentStatus.Pending, customerUserId, "Appointment created");

                transaction.Commit();

                await _notificationService.CreateNotificationAsync(
                    svc.ProviderUserId,
                    "AppointmentCreated",
                    "New appointment request",
                    $"New booking {publicRef} for {svc.Name} on {startAtUtc.ToLocalDisplay(svc.TimeZoneId)}.",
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

                if (!isAdmin && existing.CustomerUserId == userId && CustomerChangeError(existing) is { } tooLate)
                {
                    return (null, tooLate, StatusCodes.Status409Conflict);
                }

                await connection.ExecuteAsync("SELECT pg_advisory_xact_lock(@ProviderId);", new { ProviderId = existing.ProviderProfileId }, transaction);

                var newEndUtc = newStartUtc.AddMinutes(existing.DurationMinutesSnapshot);
                var (valid, error, statusCode) = await ValidateSlotBookableAsync(
                    connection, transaction, existing.ProviderProfileId, existing.TimeZoneId, existing.BufferMinutes, newStartUtc, newEndUtc, excludeAppointmentId: id);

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
                        start_at_utc, end_at_utc, status, customer_note, cancellation_notice_hours_snapshot, created_at_utc, updated_at_utc
                    )
                    SELECT @PublicReference, customer_user_id, provider_profile_id, service_id,
                           service_name_snapshot, duration_minutes_snapshot, price_snapshot,
                           @StartAtUtc, @EndAtUtc, @Status, customer_note, cancellation_notice_hours_snapshot, @Now, @Now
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

                foreach (var recipientUserId in new[] { existing.CustomerUserId, existing.ProviderUserId }.Where(p => p != userId))
                {
                    await _notificationService.CreateNotificationAsync(
                        recipientUserId,
                        "AppointmentRescheduled",
                        "Appointment rescheduled",
                        $"Appointment {existing.PublicReference} moved to {newStartUtc.ToLocalDisplay(existing.TimeZoneId)} (new reference {publicRef}).",
                        newAppointmentId);
                }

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

            if (newStatus == AppointmentStatus.CancelledByCustomer && CustomerChangeError(owner) is { } tooLate)
            {
                return (null, tooLate, StatusCodes.Status409Conflict);
            }

            // An outcome can only be recorded once the appointment has begun; otherwise a
            // future visit could be marked completed and reviewed before it happened.
            if ((newStatus is AppointmentStatus.Completed or AppointmentStatus.NoShow) && owner.StartAtUtc > DateTime.UtcNow)
            {
                return (null, "This appointment has not started yet.", StatusCodes.Status409Conflict);
            }

            await connection.ExecuteAsync(
                "UPDATE appointments SET status = @Status, updated_at_utc = @Now WHERE id = @Id;",
                new { Status = newStatus, Now = DateTime.UtcNow, Id = id },
                transaction);

            await InsertHistoryAsync(connection, transaction, id, owner.Status, newStatus, userId, reason?.Trim());
            transaction.Commit();

            // Notify every participant except the actor, so an admin's change reaches both sides.
            var label = AppointmentStatus.Describe(newStatus);
            foreach (var recipientUserId in new[] { owner.CustomerUserId, owner.ProviderUserId }.Where(p => p != userId))
            {
                await _notificationService.CreateNotificationAsync(
                    recipientUserId,
                    $"Appointment{newStatus}",
                    $"Appointment {label}",
                    $"Appointment {owner.PublicReference} is now {label}.",
                    id);
            }

            var dto = await FetchAppointmentDtoAsync(connection, id, includeHistory: true);
            return (dto, null, StatusCodes.Status200OK);
        }

        /// <summary>
        /// Explains why a customer can no longer cancel or move a confirmed appointment, or returns null
        /// when they still can. Requests the provider has not accepted yet can always be withdrawn.
        /// </summary>
        private static string? CustomerChangeError(AppointmentOwnershipRow appointment)
        {
            if (appointment.Status != AppointmentStatus.Confirmed)
            {
                return null;
            }

            var timeLeft = appointment.StartAtUtc - DateTime.UtcNow;
            if (timeLeft <= TimeSpan.Zero)
            {
                return "This appointment has already started, so it can no longer be changed.";
            }

            var hours = appointment.CancellationNoticeHours;
            return timeLeft < TimeSpan.FromHours(hours)
                ? $"Changes close {hours} hour{(hours == 1 ? "" : "s")} before the appointment. Please contact the provider directly."
                : null;
        }

        private static async Task<(bool Valid, string? Error, int StatusCode)> ValidateSlotBookableAsync(
            IDbConnection connection,
            IDbTransaction transaction,
            int providerProfileId,
            string timeZoneId,
            int bufferMinutes,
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
                  AND start_at_utc < @EndAtUtc + @Buffer
                  AND end_at_utc > @StartAtUtc - @Buffer
                LIMIT 1;
                """;

            var hasOverlap = await connection.ExecuteScalarAsync<int?>(overlapSql, new
            {
                ProviderId = providerProfileId,
                ExcludeId = excludeAppointmentId,
                Buffer = TimeSpan.FromMinutes(bufferMinutes),
                StartAtUtc = startAtUtc,
                EndAtUtc = endAtUtc
            }, transaction);

            if (hasOverlap.HasValue)
            {
                return (false, bufferMinutes > 0
                    ? $"The selected time is too close to another appointment. This provider keeps {bufferMinutes} minutes between appointments."
                    : "The selected time slot conflicts with an existing appointment.", StatusCodes.Status409Conflict);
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
                       cu.name AS CustomerName, cu.photo_url AS CustomerPhotoUrl, a.provider_profile_id AS ProviderProfileId,
                       p.display_name AS ProviderDisplayName, p.photo_url AS ProviderPhotoUrl, a.service_id AS ServiceId,
                       a.service_name_snapshot AS ServiceNameSnapshot,
                       a.duration_minutes_snapshot AS DurationMinutesSnapshot,
                       a.price_snapshot AS PriceSnapshot, a.start_at_utc AS StartAtUtc, a.end_at_utc AS EndAtUtc,
                       a.status, a.customer_note AS CustomerNote, a.created_at_utc AS CreatedAtUtc, a.updated_at_utc AS UpdatedAtUtc,
                       p.time_zone_id AS ProviderTimeZoneId,
                       a.start_at_utc - make_interval(hours => a.cancellation_notice_hours_snapshot) AS CustomerChangeDeadlineUtc,
                       EXISTS (SELECT 1 FROM reviews r WHERE r.appointment_id = a.id) AS HasReview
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
                       a.start_at_utc AS StartAtUtc, a.status, p.buffer_minutes AS BufferMinutes,
                       a.cancellation_notice_hours_snapshot AS CancellationNoticeHours
                FROM appointments a
                INNER JOIN provider_profiles p ON p.id = a.provider_profile_id
                WHERE a.id = @Id
                """;

            // Inside a transaction, lock the row so concurrent status changes (e.g. a
            // customer cancelling while the provider confirms) cannot overwrite each other.
            var query = transaction is null ? sql : $"{sql}\nFOR UPDATE OF a";
            return await connection.QueryFirstOrDefaultAsync<AppointmentOwnershipRow>(query, new { Id = id }, transaction);
        }

        private static async Task<AppointmentDto?> FetchAppointmentDtoAsync(IDbConnection connection, int id, bool includeHistory)
        {
            const string sql = """
                SELECT a.id, a.public_reference AS PublicReference, a.customer_user_id AS CustomerUserId,
                       cu.name AS CustomerName, cu.photo_url AS CustomerPhotoUrl, a.provider_profile_id AS ProviderProfileId,
                       p.display_name AS ProviderDisplayName, p.photo_url AS ProviderPhotoUrl, a.service_id AS ServiceId,
                       a.service_name_snapshot AS ServiceNameSnapshot,
                       a.duration_minutes_snapshot AS DurationMinutesSnapshot,
                       a.price_snapshot AS PriceSnapshot, a.start_at_utc AS StartAtUtc, a.end_at_utc AS EndAtUtc,
                       a.status, a.customer_note AS CustomerNote, a.created_at_utc AS CreatedAtUtc, a.updated_at_utc AS UpdatedAtUtc,
                       p.time_zone_id AS ProviderTimeZoneId,
                       a.start_at_utc - make_interval(hours => a.cancellation_notice_hours_snapshot) AS CustomerChangeDeadlineUtc,
                       EXISTS (SELECT 1 FROM reviews r WHERE r.appointment_id = a.id) AS HasReview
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
            public int BufferMinutes { get; set; }
            public string TimeZoneId { get; set; } = "UTC";
        }

        private sealed class BookableServiceRow : ServiceContextRow
        {
            public string Name { get; set; } = string.Empty;
            public decimal? Price { get; set; }
            public int ProviderUserId { get; set; }
            public int CancellationNoticeHours { get; set; }
        }

        private sealed class AvailabilityWindowRow
        {
            public int DayOfWeek { get; set; }
            public DateTime? EffectiveFrom { get; set; }
            public DateTime? EffectiveTo { get; set; }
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
            public int BufferMinutes { get; set; }
            public int CancellationNoticeHours { get; set; }
            public DateTime StartAtUtc { get; set; }
            public string Status { get; set; } = string.Empty;
        }
    }
}
