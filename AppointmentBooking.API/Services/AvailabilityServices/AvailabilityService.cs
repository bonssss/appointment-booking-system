using AppointmentBooking.API.Context;
using AppointmentBooking.API.DTOS.Availability;
using AppointmentBooking.API.Extensions;
using Dapper;

namespace AppointmentBooking.API.Services.AvailabilityServices
{
    public class AvailabilityService : IAvailabilityService
    {
        private readonly DapperContext _context;

        public AvailabilityService(DapperContext context)
        {
            _context = context;
        }

        public async Task<ProviderScheduleDto?> GetProviderScheduleAsync(int providerId, int? viewerUserId = null, bool isAdmin = false)
        {
            using var connection = _context.CreateConnection();

            var isOwner = viewerUserId.HasValue && await connection.ExecuteScalarAsync<int?>(
                "SELECT 1 FROM provider_profiles WHERE id = @ProviderId AND user_id = @UserId LIMIT 1;",
                new { ProviderId = providerId, UserId = viewerUserId.Value }) is not null;
            var canViewUnapproved = isAdmin || isOwner;

            var timeZoneId = await connection.ExecuteScalarAsync<string?>(
                """
                SELECT time_zone_id FROM provider_profiles
                WHERE id = @ProviderId AND (@CanViewUnapproved = TRUE OR is_approved = TRUE)
                LIMIT 1;
                """,
                new { ProviderId = providerId, CanViewUnapproved = canViewUnapproved });

            if (timeZoneId is null)
            {
                return null;
            }

            const string availSql = """
                SELECT id, provider_profile_id AS ProviderProfileId, day_of_week AS DayOfWeek,
                       start_local_time AS StartLocalTime, end_local_time AS EndLocalTime,
                       effective_from AS EffectiveFrom, effective_to AS EffectiveTo
                FROM weekly_availability
                WHERE provider_profile_id = @ProviderId
                ORDER BY day_of_week ASC, start_local_time ASC;
                """;

            const string blockedSql = """
                SELECT id, provider_profile_id AS ProviderProfileId,
                       start_at_utc AS StartAtUtc, end_at_utc AS EndAtUtc,
                       reason, created_at_utc AS CreatedAtUtc
                FROM blocked_times
                WHERE provider_profile_id = @ProviderId AND end_at_utc > @Now
                ORDER BY start_at_utc ASC;
                """;

            var availability = (await connection.QueryAsync<WeeklyAvailabilityDto>(availSql, new { ProviderId = providerId })).ToList();
            var blocked = (await connection.QueryAsync<BlockedTimeDto>(blockedSql, new { ProviderId = providerId, Now = DateTime.UtcNow })).ToList();

            return new ProviderScheduleDto
            {
                ProviderProfileId = providerId,
                TimeZoneId = timeZoneId,
                WeeklyAvailability = availability,
                BlockedTimes = blocked
            };
        }

        public async Task<(WeeklyAvailabilityDto? Availability, string? Error, int StatusCode)> CreateAvailabilityAsync(int userId, CreateAvailabilityRequest request)
        {
            if (request.EndLocalTime <= request.StartLocalTime)
            {
                return (null, "EndLocalTime must be after StartLocalTime.", StatusCodes.Status400BadRequest);
            }

            if (request.EffectiveFrom.HasValue && request.EffectiveTo.HasValue && request.EffectiveTo < request.EffectiveFrom)
            {
                return (null, "EffectiveTo must be on or after EffectiveFrom.", StatusCodes.Status400BadRequest);
            }

            using var connection = _context.CreateConnection();

            var providerId = await connection.ExecuteScalarAsync<int?>(
                "SELECT id FROM provider_profiles WHERE user_id = @UserId LIMIT 1;",
                new { UserId = userId });

            if (!providerId.HasValue)
            {
                return (null, "Create a provider profile before adding availability.", StatusCodes.Status400BadRequest);
            }

            const string overlapSql = """
                SELECT 1
                FROM weekly_availability
                WHERE provider_profile_id = @ProviderProfileId
                  AND day_of_week = @DayOfWeek
                  AND start_local_time < @EndLocalTime
                  AND end_local_time > @StartLocalTime
                  AND (@EffectiveFrom::date IS NULL OR effective_to IS NULL OR effective_to >= @EffectiveFrom::date)
                  AND (@EffectiveTo::date IS NULL OR effective_from IS NULL OR effective_from <= @EffectiveTo::date)
                LIMIT 1;
                """;

            var overlaps = await connection.ExecuteScalarAsync<int?>(overlapSql, new
            {
                ProviderProfileId = providerId.Value,
                request.DayOfWeek,
                request.StartLocalTime,
                request.EndLocalTime,
                request.EffectiveFrom,
                request.EffectiveTo
            });

            if (overlaps.HasValue)
            {
                return (null, "This availability window overlaps an existing schedule on the same day.", StatusCodes.Status409Conflict);
            }

            const string insertSql = """
                INSERT INTO weekly_availability (provider_profile_id, day_of_week, start_local_time, end_local_time, effective_from, effective_to)
                VALUES (@ProviderProfileId, @DayOfWeek, @StartLocalTime, @EndLocalTime, @EffectiveFrom, @EffectiveTo)
                RETURNING id, provider_profile_id AS ProviderProfileId, day_of_week AS DayOfWeek,
                          start_local_time AS StartLocalTime, end_local_time AS EndLocalTime,
                          effective_from AS EffectiveFrom, effective_to AS EffectiveTo;
                """;

            var created = await connection.QuerySingleAsync<WeeklyAvailabilityDto>(insertSql, new
            {
                ProviderProfileId = providerId.Value,
                request.DayOfWeek,
                request.StartLocalTime,
                request.EndLocalTime,
                request.EffectiveFrom,
                request.EffectiveTo
            });

            return (created, null, StatusCodes.Status201Created);
        }

        public async Task<(WeeklyAvailabilityDto? Availability, string? Error, int StatusCode)> UpdateAvailabilityAsync(int userId, bool isAdmin, int id, UpdateAvailabilityRequest request)
        {
            if (request.EndLocalTime <= request.StartLocalTime)
            {
                return (null, "EndLocalTime must be after StartLocalTime.", StatusCodes.Status400BadRequest);
            }

            if (request.EffectiveFrom.HasValue && request.EffectiveTo.HasValue && request.EffectiveTo < request.EffectiveFrom)
            {
                return (null, "EffectiveTo must be on or after EffectiveFrom.", StatusCodes.Status400BadRequest);
            }

            using var connection = _context.CreateConnection();

            const string ownerSql = """
                SELECT w.provider_profile_id AS ProviderProfileId, p.user_id AS OwnerUserId
                FROM weekly_availability w
                INNER JOIN provider_profiles p ON p.id = w.provider_profile_id
                WHERE w.id = @Id
                LIMIT 1;
                """;

            var owner = await connection.QueryFirstOrDefaultAsync<(int ProviderProfileId, int OwnerUserId)?>(ownerSql, new { Id = id });
            if (owner is null)
            {
                return (null, "Availability record not found.", StatusCodes.Status404NotFound);
            }

            if (!isAdmin && owner.Value.OwnerUserId != userId)
            {
                return (null, "You do not have permission to update this availability.", StatusCodes.Status403Forbidden);
            }

            const string overlapSql = """
                SELECT 1
                FROM weekly_availability
                WHERE provider_profile_id = @ProviderProfileId
                  AND day_of_week = @DayOfWeek
                  AND id <> @Id
                  AND start_local_time < @EndLocalTime
                  AND end_local_time > @StartLocalTime
                  AND (@EffectiveFrom::date IS NULL OR effective_to IS NULL OR effective_to >= @EffectiveFrom::date)
                  AND (@EffectiveTo::date IS NULL OR effective_from IS NULL OR effective_from <= @EffectiveTo::date)
                LIMIT 1;
                """;

            var overlaps = await connection.ExecuteScalarAsync<int?>(overlapSql, new
            {
                owner.Value.ProviderProfileId,
                request.DayOfWeek,
                Id = id,
                request.StartLocalTime,
                request.EndLocalTime,
                request.EffectiveFrom,
                request.EffectiveTo
            });

            if (overlaps.HasValue)
            {
                return (null, "This availability window overlaps an existing schedule on the same day.", StatusCodes.Status409Conflict);
            }

            const string updateSql = """
                UPDATE weekly_availability
                SET day_of_week = @DayOfWeek,
                    start_local_time = @StartLocalTime,
                    end_local_time = @EndLocalTime,
                    effective_from = @EffectiveFrom,
                    effective_to = @EffectiveTo
                WHERE id = @Id
                RETURNING id, provider_profile_id AS ProviderProfileId, day_of_week AS DayOfWeek,
                          start_local_time AS StartLocalTime, end_local_time AS EndLocalTime,
                          effective_from AS EffectiveFrom, effective_to AS EffectiveTo;
                """;

            var updated = await connection.QuerySingleAsync<WeeklyAvailabilityDto>(updateSql, new
            {
                Id = id,
                request.DayOfWeek,
                request.StartLocalTime,
                request.EndLocalTime,
                request.EffectiveFrom,
                request.EffectiveTo
            });

            return (updated, null, StatusCodes.Status200OK);
        }

        public async Task<(bool Success, string? Error, int StatusCode)> DeleteAvailabilityAsync(int userId, bool isAdmin, int id)
        {
            using var connection = _context.CreateConnection();

            const string ownerSql = """
                SELECT p.user_id
                FROM weekly_availability w
                INNER JOIN provider_profiles p ON p.id = w.provider_profile_id
                WHERE w.id = @Id
                LIMIT 1;
                """;

            var ownerUserId = await connection.ExecuteScalarAsync<int?>(ownerSql, new { Id = id });
            if (!ownerUserId.HasValue)
            {
                return (false, "Availability record not found.", StatusCodes.Status404NotFound);
            }

            if (!isAdmin && ownerUserId.Value != userId)
            {
                return (false, "You do not have permission to delete this availability.", StatusCodes.Status403Forbidden);
            }

            await connection.ExecuteAsync("DELETE FROM weekly_availability WHERE id = @Id;", new { Id = id });
            return (true, null, StatusCodes.Status204NoContent);
        }

        public async Task<(BlockedTimeDto? BlockedTime, string? Error, int StatusCode)> CreateBlockedTimeAsync(int userId, CreateBlockedTimeRequest request)
        {
            var startAtUtc = request.StartAtUtc.ToUtc();
            var endAtUtc = request.EndAtUtc.ToUtc();
            if (endAtUtc <= startAtUtc)
            {
                return (null, "EndAtUtc must be after StartAtUtc.", StatusCodes.Status400BadRequest);
            }

            using var connection = _context.CreateConnection();

            var providerId = await connection.ExecuteScalarAsync<int?>(
                "SELECT id FROM provider_profiles WHERE user_id = @UserId LIMIT 1;",
                new { UserId = userId });

            if (!providerId.HasValue)
            {
                return (null, "Create a provider profile before adding blocked times.", StatusCodes.Status400BadRequest);
            }

            const string insertSql = """
                INSERT INTO blocked_times (provider_profile_id, start_at_utc, end_at_utc, reason, created_at_utc)
                VALUES (@ProviderProfileId, @StartAtUtc, @EndAtUtc, @Reason, @Now)
                RETURNING id, provider_profile_id AS ProviderProfileId,
                          start_at_utc AS StartAtUtc, end_at_utc AS EndAtUtc,
                          reason, created_at_utc AS CreatedAtUtc;
                """;

            var created = await connection.QuerySingleAsync<BlockedTimeDto>(insertSql, new
            {
                ProviderProfileId = providerId.Value,
                StartAtUtc = startAtUtc,
                EndAtUtc = endAtUtc,
                Reason = request.Reason?.Trim(),
                Now = DateTime.UtcNow
            });

            return (created, null, StatusCodes.Status201Created);
        }

        public async Task<(bool Success, string? Error, int StatusCode)> DeleteBlockedTimeAsync(int userId, bool isAdmin, int id)
        {
            using var connection = _context.CreateConnection();

            const string ownerSql = """
                SELECT p.user_id
                FROM blocked_times b
                INNER JOIN provider_profiles p ON p.id = b.provider_profile_id
                WHERE b.id = @Id
                LIMIT 1;
                """;

            var ownerUserId = await connection.ExecuteScalarAsync<int?>(ownerSql, new { Id = id });
            if (!ownerUserId.HasValue)
            {
                return (false, "Blocked time record not found.", StatusCodes.Status404NotFound);
            }

            if (!isAdmin && ownerUserId.Value != userId)
            {
                return (false, "You do not have permission to delete this blocked time.", StatusCodes.Status403Forbidden);
            }

            await connection.ExecuteAsync("DELETE FROM blocked_times WHERE id = @Id;", new { Id = id });
            return (true, null, StatusCodes.Status204NoContent);
        }
    }
}
