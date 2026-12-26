using AppointmentBooking.API.Context;
using AppointmentBooking.API.DTOS.Reviews;
using AppointmentBooking.API.Models;
using Dapper;
using Npgsql;

namespace AppointmentBooking.API.Services.ReviewServices
{
    public class ReviewService : IReviewService
    {
        private readonly DapperContext _context;

        public ReviewService(DapperContext context)
        {
            _context = context;
        }

        public async Task<(ReviewDto? Review, string? Error, int StatusCode)> CreateReviewAsync(
            int customerUserId, bool isAdmin, int appointmentId, CreateReviewRequest request)
        {
            using var connection = _context.CreateConnection();

            const string appointmentSql = """
                SELECT id, customer_user_id AS CustomerUserId, provider_profile_id AS ProviderProfileId, status
                FROM appointments
                WHERE id = @AppointmentId
                LIMIT 1;
                """;

            var appointment = await connection.QueryFirstOrDefaultAsync<AppointmentReviewTarget>(appointmentSql, new { AppointmentId = appointmentId });
            if (appointment is null)
            {
                return (null, "Appointment not found.", StatusCodes.Status404NotFound);
            }

            if (!isAdmin && appointment.CustomerUserId != customerUserId)
            {
                return (null, "Only the booking customer can review this appointment.", StatusCodes.Status403Forbidden);
            }

            if (appointment.Status != AppointmentStatus.Completed)
            {
                return (null, "Only completed appointments can be reviewed.", StatusCodes.Status409Conflict);
            }

            var alreadyReviewed = await connection.ExecuteScalarAsync<int?>(
                "SELECT 1 FROM reviews WHERE appointment_id = @AppointmentId LIMIT 1;",
                new { AppointmentId = appointmentId });

            if (alreadyReviewed.HasValue)
            {
                return (null, "A review has already been submitted for this appointment.", StatusCodes.Status409Conflict);
            }

            const string insertSql = """
                INSERT INTO reviews (appointment_id, customer_user_id, provider_profile_id, rating, comment, is_visible, created_at_utc)
                VALUES (@AppointmentId, @CustomerUserId, @ProviderProfileId, @Rating, @Comment, TRUE, @Now)
                RETURNING id;
                """;

            int reviewId;
            try
            {
                reviewId = await connection.ExecuteScalarAsync<int>(insertSql, new
                {
                    AppointmentId = appointmentId,
                    appointment.CustomerUserId,
                    appointment.ProviderProfileId,
                    request.Rating,
                    Comment = request.Comment?.Trim(),
                    Now = DateTime.UtcNow
                });
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
            {
                return (null, "A review has already been submitted for this appointment.", StatusCodes.Status409Conflict);
            }

            const string fetchSql = """
                SELECT r.id, r.appointment_id AS AppointmentId, r.customer_user_id AS CustomerUserId,
                       u.name AS CustomerName, u.photo_url AS CustomerPhotoUrl, r.provider_profile_id AS ProviderProfileId,
                       r.rating, r.comment, r.created_at_utc AS CreatedAtUtc
                FROM reviews r
                INNER JOIN users u ON u.id = r.customer_user_id
                WHERE r.id = @ReviewId
                LIMIT 1;
                """;

            var dto = await connection.QueryFirstAsync<ReviewDto>(fetchSql, new { ReviewId = reviewId });
            return (dto, null, StatusCodes.Status201Created);
        }

        public async Task<ProviderReviewsResponse?> GetProviderReviewsAsync(int providerId, int page, int pageSize)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);
            var offset = (page - 1) * pageSize;

            using var connection = _context.CreateConnection();

            var providerExists = await connection.ExecuteScalarAsync<int?>(
                "SELECT 1 FROM provider_profiles WHERE id = @ProviderId AND is_approved = TRUE LIMIT 1;",
                new { ProviderId = providerId });

            if (!providerExists.HasValue)
            {
                return null;
            }

            const string statsSql = """
                SELECT COUNT(*) AS TotalCount, COALESCE(AVG(rating), 0)::double precision AS AverageRating
                FROM reviews
                WHERE provider_profile_id = @ProviderId AND is_visible = TRUE;
                """;

            var stats = await connection.QuerySingleAsync<(int TotalCount, double AverageRating)>(statsSql, new { ProviderId = providerId });

            const string dataSql = """
                SELECT r.id, r.appointment_id AS AppointmentId, r.customer_user_id AS CustomerUserId,
                       u.name AS CustomerName, u.photo_url AS CustomerPhotoUrl, r.provider_profile_id AS ProviderProfileId,
                       r.rating, r.comment, r.created_at_utc AS CreatedAtUtc
                FROM reviews r
                INNER JOIN users u ON u.id = r.customer_user_id
                WHERE r.provider_profile_id = @ProviderId AND r.is_visible = TRUE
                ORDER BY r.created_at_utc DESC
                LIMIT @PageSize OFFSET @Offset;
                """;

            var items = (await connection.QueryAsync<ReviewDto>(dataSql, new
            {
                ProviderId = providerId,
                PageSize = pageSize,
                Offset = offset
            })).ToList();

            return new ProviderReviewsResponse
            {
                ProviderProfileId = providerId,
                AverageRating = Math.Round(stats.AverageRating, 2),
                Items = items,
                Page = page,
                PageSize = pageSize,
                TotalCount = stats.TotalCount
            };
        }

        private sealed class AppointmentReviewTarget
        {
            public int Id { get; set; }
            public int CustomerUserId { get; set; }
            public int ProviderProfileId { get; set; }
            public string Status { get; set; } = string.Empty;
        }
    }
}
