using AppointmentBooking.API.Context;
using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.DTOS.Notifications;
using AppointmentBooking.API.Services.EmailServices;
using Dapper;

namespace AppointmentBooking.API.Services.NotificationServices
{
    public class NotificationService : INotificationService
    {
        private readonly DapperContext _context;
        private readonly IEmailService _emailService;

        public NotificationService(DapperContext context, IEmailService emailService)
        {
            _context = context;
            _emailService = emailService;
        }

        public async Task CreateNotificationAsync(int userId, string type, string title, string message, int? relatedEntityId = null)
        {
            using var connection = _context.CreateConnection();
            const string sql = """
                INSERT INTO notifications (user_id, type, title, message, related_entity_id, is_read, created_at_utc)
                VALUES (@UserId, @Type, @Title, @Message, @RelatedEntityId, FALSE, @Now);
                """;

            await connection.ExecuteAsync(sql, new
            {
                UserId = userId,
                Type = type,
                Title = title,
                Message = message,
                RelatedEntityId = relatedEntityId,
                Now = DateTime.UtcNow
            });

            var recipientEmail = await connection.ExecuteScalarAsync<string?>(
                "SELECT email FROM users WHERE id = @UserId LIMIT 1;",
                new { UserId = userId });

            if (!string.IsNullOrWhiteSpace(recipientEmail))
            {
                await _emailService.SendEmailAsync(recipientEmail, title, message);
            }
        }

        public async Task<PagedResponse<NotificationDto>> GetMyNotificationsAsync(int userId, bool unreadOnly, int page, int pageSize)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);
            var offset = (page - 1) * pageSize;

            using var connection = _context.CreateConnection();

            const string whereClause = """
                FROM notifications
                WHERE user_id = @UserId
                  AND (@UnreadOnly = FALSE OR is_read = FALSE)
                """;

            var totalCount = await connection.ExecuteScalarAsync<int>($"SELECT COUNT(*) {whereClause};", new
            {
                UserId = userId,
                UnreadOnly = unreadOnly
            });

            var dataSql = $"""
                SELECT id, type, title, message, related_entity_id AS RelatedEntityId,
                       is_read AS IsRead, created_at_utc AS CreatedAtUtc, read_at_utc AS ReadAtUtc
                {whereClause}
                ORDER BY created_at_utc DESC
                LIMIT @PageSize OFFSET @Offset;
                """;

            var items = (await connection.QueryAsync<NotificationDto>(dataSql, new
            {
                UserId = userId,
                UnreadOnly = unreadOnly,
                PageSize = pageSize,
                Offset = offset
            })).ToList();

            return new PagedResponse<NotificationDto>
            {
                Items = items,
                Page = page,
                PageSize = pageSize,
                TotalCount = totalCount
            };
        }

        public async Task<(NotificationDto? Notification, string? Error, int StatusCode)> MarkAsReadAsync(int userId, int id)
        {
            using var connection = _context.CreateConnection();

            const string ownerSql = "SELECT user_id FROM notifications WHERE id = @Id LIMIT 1;";
            var ownerUserId = await connection.ExecuteScalarAsync<int?>(ownerSql, new { Id = id });
            if (!ownerUserId.HasValue)
            {
                return (null, "Notification not found.", StatusCodes.Status404NotFound);
            }

            if (ownerUserId.Value != userId)
            {
                return (null, "You do not have permission to update this notification.", StatusCodes.Status403Forbidden);
            }

            const string updateSql = """
                UPDATE notifications
                SET is_read = TRUE,
                    read_at_utc = COALESCE(read_at_utc, @Now)
                WHERE id = @Id
                RETURNING id, type, title, message, related_entity_id AS RelatedEntityId,
                          is_read AS IsRead, created_at_utc AS CreatedAtUtc, read_at_utc AS ReadAtUtc;
                """;

            var updated = await connection.QuerySingleAsync<NotificationDto>(updateSql, new { Id = id, Now = DateTime.UtcNow });
            return (updated, null, StatusCodes.Status200OK);
        }
    }
}
