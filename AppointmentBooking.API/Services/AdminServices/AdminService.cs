using AppointmentBooking.API.Context;
using System.Data;
using AppointmentBooking.API.DTOS.Admin;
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

        public async Task<(UserDto? User, string? Error, int StatusCode)> UpdateUserRoleAsync(int adminUserId, int id, string role)
        {
            var trimmed = role.Trim();
            if (!AllowedRoles.Contains(trimmed))
            {
                return (null, "Role must be Customer, Provider, or Admin.", StatusCodes.Status400BadRequest);
            }

            var canonicalRole = AllowedRoles.First(r => r.Equals(trimmed, StringComparison.OrdinalIgnoreCase));

            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            var user = await LockUserAsync(connection, transaction, id);
            if (user is null)
            {
                return (null, "User not found.", StatusCodes.Status404NotFound);
            }

            if (user.Role != canonicalRole)
            {
                await connection.ExecuteAsync(
                    "UPDATE users SET role = @Role, updated_at_utc = @Now WHERE id = @Id;",
                    new { Id = id, Role = canonicalRole, Now = DateTime.UtcNow }, transaction);
                await AdminAudit.RecordAsync(connection, transaction, adminUserId,
                    "UserRoleChanged", "User", id, user.Name, $"{user.Role} → {canonicalRole}");
                transaction.Commit();
                user.Role = canonicalRole;
            }

            return (user, null, StatusCodes.Status200OK);
        }

        public async Task<(UserDto? User, string? Error, int StatusCode)> UpdateUserStatusAsync(int adminUserId, int id, bool isActive)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            var user = await LockUserAsync(connection, transaction, id);
            if (user is null)
            {
                return (null, "User not found.", StatusCodes.Status404NotFound);
            }

            if (user.IsActive != isActive)
            {
                await connection.ExecuteAsync(
                    "UPDATE users SET is_active = @IsActive, updated_at_utc = @Now WHERE id = @Id;",
                    new { Id = id, IsActive = isActive, Now = DateTime.UtcNow }, transaction);
                await AdminAudit.RecordAsync(connection, transaction, adminUserId,
                    isActive ? "UserActivated" : "UserSuspended", "User", id, user.Name);
                transaction.Commit();
                user.IsActive = isActive;
            }

            return (user, null, StatusCodes.Status200OK);
        }

        // Locking the row keeps the "before" value in the activity log correct.
        private static Task<UserDto?> LockUserAsync(IDbConnection connection, IDbTransaction transaction, int id) =>
            connection.QueryFirstOrDefaultAsync<UserDto>("""
                SELECT id, name, email, phone_number AS PhoneNumber, photo_url AS PhotoUrl, role, is_active AS IsActive, created_at_utc AS CreatedAtUtc
                FROM users
                WHERE id = @Id
                FOR UPDATE;
                """, new { Id = id }, transaction);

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

        public async Task<(ProviderProfileDto? Provider, string? Error, int StatusCode)> UpdateProviderApprovalAsync(int adminUserId, int id, bool isApproved)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            var provider = await connection.QueryFirstOrDefaultAsync<ProviderProfileDto>("""
                SELECT id, user_id AS UserId, display_name AS DisplayName, description,
                       phone_number AS PhoneNumber, photo_url AS PhotoUrl, address, time_zone_id AS TimeZoneId,
                       is_approved AS IsApproved, created_at_utc AS CreatedAtUtc, updated_at_utc AS UpdatedAtUtc
                FROM provider_profiles
                WHERE id = @Id
                FOR UPDATE;
                """, new { Id = id }, transaction);
            if (provider is null)
            {
                return (null, "Provider profile not found.", StatusCodes.Status404NotFound);
            }

            if (provider.IsApproved != isApproved)
            {
                var now = DateTime.UtcNow;
                await connection.ExecuteAsync(
                    "UPDATE provider_profiles SET is_approved = @IsApproved, updated_at_utc = @Now WHERE id = @Id;",
                    new { Id = id, IsApproved = isApproved, Now = now }, transaction);
                await AdminAudit.RecordAsync(connection, transaction, adminUserId,
                    isApproved ? "ProviderApproved" : "ProviderSuspended", "Provider", id, provider.DisplayName);
                transaction.Commit();
                provider.IsApproved = isApproved;
                provider.UpdatedAtUtc = now;
            }

            return (provider, null, StatusCodes.Status200OK);
        }

        public async Task<PagedResponse<AdminReviewDto>> GetReviewsAsync(string? search, bool? isVisible, int page, int pageSize)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);
            var filter = new
            {
                Search = string.IsNullOrWhiteSpace(search) ? null : $"%{search.Trim()}%",
                IsVisible = isVisible,
                PageSize = pageSize,
                Offset = (page - 1) * pageSize
            };

            using var connection = _context.CreateConnection();
            const string fromClause = """
                FROM reviews r
                INNER JOIN users u ON u.id = r.customer_user_id
                INNER JOIN provider_profiles p ON p.id = r.provider_profile_id
                WHERE (@IsVisible::boolean IS NULL OR r.is_visible = @IsVisible::boolean)
                  AND (@Search IS NULL OR r.comment ILIKE @Search OR u.name ILIKE @Search OR p.display_name ILIKE @Search)
                """;

            var totalCount = await connection.ExecuteScalarAsync<int>($"SELECT COUNT(*) {fromClause};", filter);
            var items = (await connection.QueryAsync<AdminReviewDto>($"""
                SELECT r.id, u.name AS CustomerName, u.photo_url AS CustomerPhotoUrl,
                       r.provider_profile_id AS ProviderProfileId, p.display_name AS ProviderDisplayName,
                       r.rating, r.comment, r.is_visible AS IsVisible, r.created_at_utc AS CreatedAtUtc
                {fromClause}
                ORDER BY r.created_at_utc DESC, r.id DESC
                LIMIT @PageSize OFFSET @Offset;
                """, filter)).ToList();

            return new PagedResponse<AdminReviewDto> { Items = items, Page = page, PageSize = pageSize, TotalCount = totalCount };
        }

        public async Task<(bool Success, string? Error, int StatusCode)> UpdateReviewVisibilityAsync(int adminUserId, int id, bool isVisible, string? reason)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            var review = await connection.QueryFirstOrDefaultAsync<ReviewTarget>("""
                SELECT r.is_visible AS IsVisible, r.rating AS Rating, u.name AS CustomerName, p.display_name AS ProviderName
                FROM reviews r
                INNER JOIN users u ON u.id = r.customer_user_id
                INNER JOIN provider_profiles p ON p.id = r.provider_profile_id
                WHERE r.id = @Id
                FOR UPDATE OF r;
                """, new { Id = id }, transaction);
            if (review is null)
            {
                return (false, "Review not found.", StatusCodes.Status404NotFound);
            }

            if (review.IsVisible != isVisible)
            {
                await connection.ExecuteAsync(
                    "UPDATE reviews SET is_visible = @IsVisible WHERE id = @Id;",
                    new { Id = id, IsVisible = isVisible }, transaction);
                await AdminAudit.RecordAsync(connection, transaction, adminUserId,
                    isVisible ? "ReviewRestored" : "ReviewHidden", "Review", id,
                    $"{review.Rating}★ review of {review.ProviderName} by {review.CustomerName}",
                    string.IsNullOrWhiteSpace(reason) ? null : reason.Trim());
                transaction.Commit();
            }

            return (true, null, StatusCodes.Status204NoContent);
        }

        public async Task<PagedResponse<AuditEntryDto>> GetAuditLogAsync(int page, int pageSize)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            using var connection = _context.CreateConnection();
            var totalCount = await connection.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM admin_audit_log;");
            var items = (await connection.QueryAsync<AuditEntryDto>("""
                SELECT id, admin_name AS AdminName, action, target_type AS TargetType, target_id AS TargetId,
                       target_name AS TargetName, details, created_at_utc AS CreatedAtUtc
                FROM admin_audit_log
                ORDER BY created_at_utc DESC, id DESC
                LIMIT @PageSize OFFSET @Offset;
                """, new { PageSize = pageSize, Offset = (page - 1) * pageSize })).ToList();

            return new PagedResponse<AuditEntryDto> { Items = items, Page = page, PageSize = pageSize, TotalCount = totalCount };
        }

        private sealed class ReviewTarget
        {
            public bool IsVisible { get; set; }
            public int Rating { get; set; }
            public string CustomerName { get; set; } = string.Empty;
            public string ProviderName { get; set; } = string.Empty;
        }
    }
}
