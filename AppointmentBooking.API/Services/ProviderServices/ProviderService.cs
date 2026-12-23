using AppointmentBooking.API.Context;
using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.DTOS.Providers;
using Dapper;

namespace AppointmentBooking.API.Services.ProviderServices
{
    public class ProviderService : IProviderService
    {
        private readonly DapperContext _context;

        public ProviderService(DapperContext context)
        {
            _context = context;
        }

        public async Task<PagedResponse<ProviderProfileDto>> GetProvidersAsync(string? search, int page, int pageSize)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);
            var offset = (page - 1) * pageSize;

            var searchPattern = string.IsNullOrWhiteSpace(search) ? null : $"%{search.Trim()}%";

            using var connection = _context.CreateConnection();

            const string whereClause = """
                FROM provider_profiles p
                INNER JOIN users u ON u.id = p.user_id
                WHERE p.is_approved = TRUE
                  AND u.is_active = TRUE
                  AND (@Search IS NULL OR p.display_name ILIKE @Search OR p.description ILIKE @Search OR p.address ILIKE @Search)
                """;

            var countSql = $"SELECT COUNT(*) {whereClause};";
            var totalCount = await connection.ExecuteScalarAsync<int>(countSql, new { Search = searchPattern });

            var dataSql = $"""
                SELECT p.id, p.user_id AS UserId, p.display_name AS DisplayName, p.description,
                       p.phone_number AS PhoneNumber, p.address, p.time_zone_id AS TimeZoneId,
                       p.is_approved AS IsApproved, p.created_at_utc AS CreatedAtUtc, p.updated_at_utc AS UpdatedAtUtc
                {whereClause}
                ORDER BY p.display_name ASC
                LIMIT @PageSize OFFSET @Offset;
                """;

            var items = (await connection.QueryAsync<ProviderProfileDto>(dataSql, new
            {
                Search = searchPattern,
                PageSize = pageSize,
                Offset = offset
            })).ToList();

            return new PagedResponse<ProviderProfileDto>
            {
                Items = items,
                Page = page,
                PageSize = pageSize,
                TotalCount = totalCount
            };
        }

        public async Task<ProviderProfileDto?> GetProviderByIdAsync(int id)
        {
            using var connection = _context.CreateConnection();

            const string sql = """
                SELECT p.id, p.user_id AS UserId, p.display_name AS DisplayName, p.description,
                       p.phone_number AS PhoneNumber, p.address, p.time_zone_id AS TimeZoneId,
                       p.is_approved AS IsApproved, p.created_at_utc AS CreatedAtUtc, p.updated_at_utc AS UpdatedAtUtc
                FROM provider_profiles p
                INNER JOIN users u ON u.id = p.user_id
                WHERE p.id = @Id AND p.is_approved = TRUE AND u.is_active = TRUE
                LIMIT 1;
                """;

            return await connection.QueryFirstOrDefaultAsync<ProviderProfileDto>(sql, new { Id = id });
        }

        public async Task<(ProviderProfileDto? Profile, string? Error, int StatusCode)> CreateProfileAsync(int userId, UpsertProviderProfileRequest request)
        {
            if (!IsValidTimeZone(request.TimeZoneId))
            {
                return (null, $"Invalid time zone '{request.TimeZoneId}'.", StatusCodes.Status400BadRequest);
            }

            using var connection = _context.CreateConnection();

            const string existsSql = "SELECT 1 FROM provider_profiles WHERE user_id = @UserId LIMIT 1;";
            var exists = await connection.ExecuteScalarAsync<int?>(existsSql, new { UserId = userId });
            if (exists.HasValue)
            {
                return (null, "Provider profile already exists for this user.", StatusCodes.Status409Conflict);
            }

            var now = DateTime.UtcNow;
            const string insertSql = """
                INSERT INTO provider_profiles (user_id, display_name, description, phone_number, address, time_zone_id, is_approved, created_at_utc, updated_at_utc)
                VALUES (@UserId, @DisplayName, @Description, @PhoneNumber, @Address, @TimeZoneId, FALSE, @Now, @Now)
                RETURNING id, user_id AS UserId, display_name AS DisplayName, description,
                          phone_number AS PhoneNumber, address, time_zone_id AS TimeZoneId,
                          is_approved AS IsApproved, created_at_utc AS CreatedAtUtc, updated_at_utc AS UpdatedAtUtc;
                """;

            var profile = await connection.QuerySingleAsync<ProviderProfileDto>(insertSql, new
            {
                UserId = userId,
                DisplayName = request.DisplayName.Trim(),
                Description = request.Description?.Trim(),
                PhoneNumber = request.PhoneNumber?.Trim(),
                Address = request.Address?.Trim(),
                TimeZoneId = request.TimeZoneId.Trim(),
                Now = now
            });

            return (profile, null, StatusCodes.Status201Created);
        }

        public async Task<(ProviderProfileDto? Profile, string? Error, int StatusCode)> UpdateMyProfileAsync(int userId, UpsertProviderProfileRequest request)
        {
            if (!IsValidTimeZone(request.TimeZoneId))
            {
                return (null, $"Invalid time zone '{request.TimeZoneId}'.", StatusCodes.Status400BadRequest);
            }

            using var connection = _context.CreateConnection();

            const string updateSql = """
                UPDATE provider_profiles
                SET display_name = @DisplayName,
                    description = @Description,
                    phone_number = @PhoneNumber,
                    address = @Address,
                    time_zone_id = @TimeZoneId,
                    updated_at_utc = @Now
                WHERE user_id = @UserId
                RETURNING id, user_id AS UserId, display_name AS DisplayName, description,
                          phone_number AS PhoneNumber, address, time_zone_id AS TimeZoneId,
                          is_approved AS IsApproved, created_at_utc AS CreatedAtUtc, updated_at_utc AS UpdatedAtUtc;
                """;

            var profile = await connection.QueryFirstOrDefaultAsync<ProviderProfileDto>(updateSql, new
            {
                UserId = userId,
                DisplayName = request.DisplayName.Trim(),
                Description = request.Description?.Trim(),
                PhoneNumber = request.PhoneNumber?.Trim(),
                Address = request.Address?.Trim(),
                TimeZoneId = request.TimeZoneId.Trim(),
                Now = DateTime.UtcNow
            });

            if (profile is null)
            {
                return (null, "Provider profile not found.", StatusCodes.Status404NotFound);
            }

            return (profile, null, StatusCodes.Status200OK);
        }

        public async Task<ProviderProfileDto?> GetMyProfileAsync(int userId)
        {
            using var connection = _context.CreateConnection();

            const string sql = """
                SELECT p.id, p.user_id AS UserId, p.display_name AS DisplayName, p.description,
                       p.phone_number AS PhoneNumber, p.address, p.time_zone_id AS TimeZoneId,
                       p.is_approved AS IsApproved, p.created_at_utc AS CreatedAtUtc, p.updated_at_utc AS UpdatedAtUtc
                FROM provider_profiles p
                WHERE p.user_id = @UserId
                LIMIT 1;
                """;

            return await connection.QueryFirstOrDefaultAsync<ProviderProfileDto>(sql, new { UserId = userId });
        }

        private static bool IsValidTimeZone(string timeZoneId)
        {
            try
            {
                TimeZoneInfo.FindSystemTimeZoneById(timeZoneId.Trim());
                return true;
            }
            catch (Exception ex) when (ex is TimeZoneNotFoundException or InvalidTimeZoneException)
            {
                return false;
            }
        }
    }
}
