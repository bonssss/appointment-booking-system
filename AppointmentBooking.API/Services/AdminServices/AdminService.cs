using AppointmentBooking.API.Context;
using AppointmentBooking.API.DTOS.Auth;
using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.DTOS.Providers;
using Dapper;

namespace AppointmentBooking.API.Services.AdminServices
{
    public class AdminService : IAdminService
    {
        private static readonly HashSet<string> AllowedRoles = new(StringComparer.OrdinalIgnoreCase)
        {
            "Customer",
            "Provider",
            "Admin"
        };

        private readonly DapperContext _context;

        public AdminService(DapperContext context)
        {
            _context = context;
        }

        public async Task<PagedResponse<UserDto>> GetUsersAsync(string? search, string? role, int page, int pageSize)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);
            var offset = (page - 1) * pageSize;

            var searchPattern = string.IsNullOrWhiteSpace(search) ? null : $"%{search.Trim()}%";
            var roleFilter = string.IsNullOrWhiteSpace(role) ? null : role.Trim();

            using var connection = _context.CreateConnection();

            const string whereClause = """
                FROM users
                WHERE (@Search IS NULL OR name ILIKE @Search OR email ILIKE @Search)
                  AND (@Role IS NULL OR LOWER(role) = LOWER(@Role))
                """;

            var totalCount = await connection.ExecuteScalarAsync<int>($"SELECT COUNT(*) {whereClause};", new
            {
                Search = searchPattern,
                Role = roleFilter
            });

            var dataSql = $"""
                SELECT id, name, email, phone_number AS PhoneNumber, photo_url AS PhotoUrl, role, is_active AS IsActive, created_at_utc AS CreatedAtUtc
                {whereClause}
                ORDER BY created_at_utc DESC
                LIMIT @PageSize OFFSET @Offset;
                """;

            var items = (await connection.QueryAsync<UserDto>(dataSql, new
            {
                Search = searchPattern,
                Role = roleFilter,
                PageSize = pageSize,
                Offset = offset
            })).ToList();

            return new PagedResponse<UserDto>
            {
                Items = items,
                Page = page,
                PageSize = pageSize,
                TotalCount = totalCount
            };
        }

        public async Task<(UserDto? User, string? Error, int StatusCode)> UpdateUserRoleAsync(int id, string role)
        {
            var trimmed = role.Trim();
            if (!AllowedRoles.Contains(trimmed))
            {
                return (null, "Role must be Customer, Provider, or Admin.", StatusCodes.Status400BadRequest);
            }

            var canonicalRole = AllowedRoles.First(r => r.Equals(trimmed, StringComparison.OrdinalIgnoreCase));

            using var connection = _context.CreateConnection();
            const string sql = """
                UPDATE users
                SET role = @Role, updated_at_utc = @Now
                WHERE id = @Id
                RETURNING id, name, email, phone_number AS PhoneNumber, photo_url AS PhotoUrl, role, is_active AS IsActive, created_at_utc AS CreatedAtUtc;
                """;

            var updated = await connection.QueryFirstOrDefaultAsync<UserDto>(sql, new
            {
                Id = id,
                Role = canonicalRole,
                Now = DateTime.UtcNow
            });

            return updated is null
                ? (null, "User not found.", StatusCodes.Status404NotFound)
                : (updated, null, StatusCodes.Status200OK);
        }

        public async Task<(UserDto? User, string? Error, int StatusCode)> UpdateUserStatusAsync(int id, bool isActive)
        {
            using var connection = _context.CreateConnection();
            const string sql = """
                UPDATE users
                SET is_active = @IsActive, updated_at_utc = @Now
                WHERE id = @Id
                RETURNING id, name, email, phone_number AS PhoneNumber, photo_url AS PhotoUrl, role, is_active AS IsActive, created_at_utc AS CreatedAtUtc;
                """;

            var updated = await connection.QueryFirstOrDefaultAsync<UserDto>(sql, new
            {
                Id = id,
                IsActive = isActive,
                Now = DateTime.UtcNow
            });

            return updated is null
                ? (null, "User not found.", StatusCodes.Status404NotFound)
                : (updated, null, StatusCodes.Status200OK);
        }

        public async Task<PagedResponse<ProviderProfileDto>> GetAllProvidersAsync(int page, int pageSize)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);
            var offset = (page - 1) * pageSize;

            using var connection = _context.CreateConnection();
            var totalCount = await connection.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM provider_profiles;");

            const string sql = """
                SELECT id, user_id AS UserId, display_name AS DisplayName, description,
                       phone_number AS PhoneNumber, photo_url AS PhotoUrl, address, time_zone_id AS TimeZoneId,
                       is_approved AS IsApproved, created_at_utc AS CreatedAtUtc, updated_at_utc AS UpdatedAtUtc
                FROM provider_profiles
                ORDER BY created_at_utc DESC
                LIMIT @PageSize OFFSET @Offset;
                """;

            var items = (await connection.QueryAsync<ProviderProfileDto>(sql, new { PageSize = pageSize, Offset = offset })).ToList();
            return new PagedResponse<ProviderProfileDto>
            {
                Items = items,
                Page = page,
                PageSize = pageSize,
                TotalCount = totalCount
            };
        }

        public async Task<(ProviderProfileDto? Provider, string? Error, int StatusCode)> UpdateProviderApprovalAsync(int id, bool isApproved)
        {
            using var connection = _context.CreateConnection();
            const string sql = """
                UPDATE provider_profiles
                SET is_approved = @IsApproved, updated_at_utc = @Now
                WHERE id = @Id
                RETURNING id, user_id AS UserId, display_name AS DisplayName, description,
                          phone_number AS PhoneNumber, photo_url AS PhotoUrl, address, time_zone_id AS TimeZoneId,
                          is_approved AS IsApproved, created_at_utc AS CreatedAtUtc, updated_at_utc AS UpdatedAtUtc;
                """;

            var updated = await connection.QueryFirstOrDefaultAsync<ProviderProfileDto>(sql, new
            {
                Id = id,
                IsApproved = isApproved,
                Now = DateTime.UtcNow
            });

            return updated is null
                ? (null, "Provider profile not found.", StatusCodes.Status404NotFound)
                : (updated, null, StatusCodes.Status200OK);
        }
    }
}
