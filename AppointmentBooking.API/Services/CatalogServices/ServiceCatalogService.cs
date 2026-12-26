using AppointmentBooking.API.Context;
using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.DTOS.Services;
using AppointmentBooking.API.Services.AdminServices;
using Dapper;

namespace AppointmentBooking.API.Services.CatalogServices
{
    public class ServiceCatalogService : IServiceCatalogService
    {
        // The owner's view of a service, whether or not the public can see it yet.
        private const string OwnerServiceSql = """
            SELECT s.id, s.provider_profile_id AS ProviderProfileId, p.display_name AS ProviderDisplayName,
                   s.service_category_id AS ServiceCategoryId, c.name AS CategoryName,
                   s.name, s.description, s.duration_minutes AS DurationMinutes, s.price, s.image_url AS ImageUrl,
                   s.is_active AS IsActive, s.created_at_utc AS CreatedAtUtc, s.updated_at_utc AS UpdatedAtUtc
            FROM services s
            INNER JOIN provider_profiles p ON p.id = s.provider_profile_id
            INNER JOIN service_categories c ON c.id = s.service_category_id
            WHERE s.id = @Id
            LIMIT 1;
            """;

        private readonly DapperContext _context;

        public ServiceCatalogService(DapperContext context)
        {
            _context = context;
        }

        public async Task<IReadOnlyList<ServiceCategoryDto>> GetCategoriesAsync(bool includeInactive)
        {
            using var connection = _context.CreateConnection();
            const string sql = """
                SELECT id, name, description, is_active AS IsActive
                FROM service_categories
                WHERE (@IncludeInactive = TRUE OR is_active = TRUE)
                ORDER BY name ASC;
                """;

            return (await connection.QueryAsync<ServiceCategoryDto>(sql, new { IncludeInactive = includeInactive })).ToList();
        }

        public async Task<(ServiceCategoryDto? Category, string? Error, int StatusCode)> CreateCategoryAsync(int adminUserId, CreateCategoryRequest request)
        {
            using var connection = _context.CreateConnection();
            var name = request.Name.Trim();

            const string existsSql = "SELECT 1 FROM service_categories WHERE LOWER(name) = LOWER(@Name) LIMIT 1;";
            if (await connection.ExecuteScalarAsync<int?>(existsSql, new { Name = name }) is not null)
            {
                return (null, "A category with this name already exists.", StatusCodes.Status409Conflict);
            }

            const string insertSql = """
                INSERT INTO service_categories (name, description, is_active)
                VALUES (@Name, @Description, TRUE)
                RETURNING id, name, description, is_active AS IsActive;
                """;

            connection.Open();
            using var transaction = connection.BeginTransaction();
            var category = await connection.QuerySingleAsync<ServiceCategoryDto>(insertSql, new
            {
                Name = name,
                Description = request.Description?.Trim()
            }, transaction);
            await AdminAudit.RecordAsync(connection, transaction, adminUserId, "CategoryCreated", "Category", category.Id, category.Name);
            transaction.Commit();

            return (category, null, StatusCodes.Status201Created);
        }

        public async Task<(ServiceCategoryDto? Category, string? Error, int StatusCode)> UpdateCategoryAsync(int adminUserId, int id, UpdateCategoryRequest request)
        {
            using var connection = _context.CreateConnection();
            const string sql = """
                UPDATE service_categories
                SET name = @Name, description = @Description, is_active = @IsActive
                WHERE id = @Id
                RETURNING id, name, description, is_active AS IsActive;
                """;

            connection.Open();
            using var transaction = connection.BeginTransaction();
            var updated = await connection.QueryFirstOrDefaultAsync<ServiceCategoryDto>(sql, new
            {
                Id = id,
                Name = request.Name.Trim(),
                Description = request.Description?.Trim(),
                request.IsActive
            }, transaction);

            if (updated is null)
            {
                return (null, "Service category not found.", StatusCodes.Status404NotFound);
            }

            await AdminAudit.RecordAsync(connection, transaction, adminUserId, "CategoryUpdated", "Category", id, updated.Name,
                updated.IsActive ? null : "Inactive");
            transaction.Commit();
            return (updated, null, StatusCodes.Status200OK);
        }

        public async Task<(bool Success, string? Error, int StatusCode)> DeleteCategoryAsync(int adminUserId, int id)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();
            var name = await connection.ExecuteScalarAsync<string?>(
                "UPDATE service_categories SET is_active = FALSE WHERE id = @Id RETURNING name;",
                new { Id = id }, transaction);
            if (name is null)
            {
                return (false, "Service category not found.", StatusCodes.Status404NotFound);
            }

            await AdminAudit.RecordAsync(connection, transaction, adminUserId, "CategoryDeactivated", "Category", id, name);
            transaction.Commit();
            return (true, null, StatusCodes.Status204NoContent);
        }

        public async Task<PagedResponse<ServiceDto>> GetServicesAsync(string? search, int? categoryId, int? providerId, int page, int pageSize, int? viewerUserId = null, bool isAdmin = false)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);
            var offset = (page - 1) * pageSize;
            var searchPattern = string.IsNullOrWhiteSpace(search) ? null : $"%{search.Trim()}%";

            using var connection = _context.CreateConnection();

            // Owners (and admins) can see their own services even before their
            // provider profile is approved; public queries remain restricted.
            var includeUnapproved = isAdmin;
            if (!includeUnapproved && providerId.HasValue && viewerUserId.HasValue)
            {
                const string ownerSql = "SELECT 1 FROM provider_profiles WHERE id = @ProviderId AND user_id = @UserId LIMIT 1;";
                includeUnapproved = await connection.ExecuteScalarAsync<int?>(ownerSql, new
                {
                    ProviderId = providerId.Value,
                    UserId = viewerUserId.Value
                }) is not null;
            }

            const string fromClause = """
                FROM services s
                INNER JOIN provider_profiles p ON p.id = s.provider_profile_id
                INNER JOIN users u ON u.id = p.user_id
                INNER JOIN service_categories c ON c.id = s.service_category_id
                WHERE s.is_active = TRUE
                  AND (@IncludeUnapproved = TRUE OR (p.is_approved = TRUE AND u.is_active = TRUE))
                  AND c.is_active = TRUE
                  AND (@CategoryId IS NULL OR s.service_category_id = @CategoryId)
                  AND (@ProviderId IS NULL OR s.provider_profile_id = @ProviderId)
                  AND (@Search IS NULL OR s.name ILIKE @Search OR s.description ILIKE @Search)
                """;

            var totalCount = await connection.ExecuteScalarAsync<int>($"SELECT COUNT(*) {fromClause};", new
            {
                CategoryId = categoryId,
                ProviderId = providerId,
                Search = searchPattern,
                IncludeUnapproved = includeUnapproved
            });

            var dataSql = $"""
                SELECT s.id, s.provider_profile_id AS ProviderProfileId, p.display_name AS ProviderDisplayName,
                       s.service_category_id AS ServiceCategoryId, c.name AS CategoryName,
                       s.name, s.description, s.duration_minutes AS DurationMinutes, s.price, s.image_url AS ImageUrl,
                       s.is_active AS IsActive, s.created_at_utc AS CreatedAtUtc, s.updated_at_utc AS UpdatedAtUtc
                {fromClause}
                ORDER BY s.name ASC
                LIMIT @PageSize OFFSET @Offset;
                """;

            var items = (await connection.QueryAsync<ServiceDto>(dataSql, new
            {
                CategoryId = categoryId,
                ProviderId = providerId,
                Search = searchPattern,
                IncludeUnapproved = includeUnapproved,
                PageSize = pageSize,
                Offset = offset
            })).ToList();

            return new PagedResponse<ServiceDto>
            {
                Items = items,
                Page = page,
                PageSize = pageSize,
                TotalCount = totalCount
            };
        }

        public async Task<ServiceDto?> GetServiceByIdAsync(int id)
        {
            using var connection = _context.CreateConnection();
            const string sql = """
                SELECT s.id, s.provider_profile_id AS ProviderProfileId, p.display_name AS ProviderDisplayName,
                       s.service_category_id AS ServiceCategoryId, c.name AS CategoryName,
                       s.name, s.description, s.duration_minutes AS DurationMinutes, s.price, s.image_url AS ImageUrl,
                       s.is_active AS IsActive, s.created_at_utc AS CreatedAtUtc, s.updated_at_utc AS UpdatedAtUtc
                FROM services s
                INNER JOIN provider_profiles p ON p.id = s.provider_profile_id
                INNER JOIN users u ON u.id = p.user_id
                INNER JOIN service_categories c ON c.id = s.service_category_id
                WHERE s.id = @Id AND s.is_active = TRUE AND p.is_approved = TRUE AND u.is_active = TRUE
                LIMIT 1;
                """;

            return await connection.QueryFirstOrDefaultAsync<ServiceDto>(sql, new { Id = id });
        }

        public async Task<(ServiceDto? Service, string? Error, int StatusCode)> CreateServiceAsync(int userId, CreateServiceRequest request)
        {
            using var connection = _context.CreateConnection();

            var providerId = await connection.ExecuteScalarAsync<int?>(
                "SELECT id FROM provider_profiles WHERE user_id = @UserId LIMIT 1;",
                new { UserId = userId });

            if (!providerId.HasValue)
            {
                return (null, "Create a provider profile before adding services.", StatusCodes.Status400BadRequest);
            }

            var categoryActive = await connection.ExecuteScalarAsync<bool?>(
                "SELECT is_active FROM service_categories WHERE id = @CategoryId LIMIT 1;",
                new { CategoryId = request.ServiceCategoryId });

            if (categoryActive != true)
            {
                return (null, "Selected service category does not exist or is inactive.", StatusCodes.Status400BadRequest);
            }

            var now = DateTime.UtcNow;
            const string insertSql = """
                INSERT INTO services (provider_profile_id, service_category_id, name, description, duration_minutes, price, is_active, created_at_utc, updated_at_utc)
                VALUES (@ProviderProfileId, @ServiceCategoryId, @Name, @Description, @DurationMinutes, @Price, TRUE, @Now, @Now)
                RETURNING id;
                """;

            var newId = await connection.ExecuteScalarAsync<int>(insertSql, new
            {
                ProviderProfileId = providerId.Value,
                request.ServiceCategoryId,
                Name = request.Name.Trim(),
                Description = request.Description?.Trim(),
                request.DurationMinutes,
                request.Price,
                Now = now
            });

            var created = await connection.QueryFirstAsync<ServiceDto>(OwnerServiceSql, new { Id = newId });
            return (created, null, StatusCodes.Status201Created);
        }

        public async Task<(ServiceDto? Service, string? Error, int StatusCode)> UpdateServiceAsync(int userId, bool isAdmin, int id, UpdateServiceRequest request)
        {
            using var connection = _context.CreateConnection();

            const string ownerSql = """
                SELECT p.user_id
                FROM services s
                INNER JOIN provider_profiles p ON p.id = s.provider_profile_id
                WHERE s.id = @Id
                LIMIT 1;
                """;

            var ownerUserId = await connection.ExecuteScalarAsync<int?>(ownerSql, new { Id = id });
            if (!ownerUserId.HasValue)
            {
                return (null, "Service not found.", StatusCodes.Status404NotFound);
            }

            if (!isAdmin && ownerUserId.Value != userId)
            {
                return (null, "You do not have permission to update this service.", StatusCodes.Status403Forbidden);
            }

            var categoryActive = await connection.ExecuteScalarAsync<bool?>(
                "SELECT is_active FROM service_categories WHERE id = @CategoryId LIMIT 1;",
                new { CategoryId = request.ServiceCategoryId });

            if (categoryActive != true)
            {
                return (null, "Selected service category does not exist or is inactive.", StatusCodes.Status400BadRequest);
            }

            const string updateSql = """
                UPDATE services
                SET service_category_id = @ServiceCategoryId,
                    name = @Name,
                    description = @Description,
                    duration_minutes = @DurationMinutes,
                    price = @Price,
                    is_active = @IsActive,
                    updated_at_utc = @Now
                WHERE id = @Id;
                """;

            await connection.ExecuteAsync(updateSql, new
            {
                Id = id,
                request.ServiceCategoryId,
                Name = request.Name.Trim(),
                Description = request.Description?.Trim(),
                request.DurationMinutes,
                request.Price,
                request.IsActive,
                Now = DateTime.UtcNow
            });

            var updated = await connection.QueryFirstAsync<ServiceDto>(OwnerServiceSql, new { Id = id });
            return (updated, null, StatusCodes.Status200OK);
        }

        public async Task<(bool Success, string? Error, int StatusCode)> DeleteServiceAsync(int userId, bool isAdmin, int id)
        {
            using var connection = _context.CreateConnection();

            const string ownerSql = """
                SELECT p.user_id
                FROM services s
                INNER JOIN provider_profiles p ON p.id = s.provider_profile_id
                WHERE s.id = @Id
                LIMIT 1;
                """;

            var ownerUserId = await connection.ExecuteScalarAsync<int?>(ownerSql, new { Id = id });
            if (!ownerUserId.HasValue)
            {
                return (false, "Service not found.", StatusCodes.Status404NotFound);
            }

            if (!isAdmin && ownerUserId.Value != userId)
            {
                return (false, "You do not have permission to delete this service.", StatusCodes.Status403Forbidden);
            }

            await connection.ExecuteAsync("UPDATE services SET is_active = FALSE, updated_at_utc = @Now WHERE id = @Id;", new
            {
                Id = id,
                Now = DateTime.UtcNow
            });

            return (true, null, StatusCodes.Status204NoContent);
        }
    }
}
