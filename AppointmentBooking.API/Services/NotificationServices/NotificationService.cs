using AppointmentBooking.API.Context;
using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.DTOS.Notifications;
using AppointmentBooking.API.Extensions;
using AppointmentBooking.API.Services.EmailServices;
using System.Data;
using Dapper;

namespace AppointmentBooking.API.Services.NotificationServices
{
    public class NotificationService : INotificationService
    {
        private readonly DapperContext _context;
        private readonly IEmailService _emailService;
        private readonly IConfiguration _configuration;

        public NotificationService(
            DapperContext context,
            IEmailService emailService,
            IConfiguration configuration)
        {
            _context = context;
            _emailService = emailService;
            _configuration = configuration;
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

            var recipient = await connection.QueryFirstOrDefaultAsync<UserEmailRow>(
                "SELECT name AS Name, email AS Email FROM users WHERE id = @UserId LIMIT 1;",
                new { UserId = userId });

            if (string.IsNullOrWhiteSpace(recipient?.Email))
            {
                return;
            }

            if (type.StartsWith("Appointment", StringComparison.OrdinalIgnoreCase) && relatedEntityId.HasValue)
            {
                var info = await BuildAppointmentEmailInfoAsync(
                    connection, userId, type, title, message, relatedEntityId.Value);

                if (info is not null)
                {
                    info.RecipientName = recipient.Name;
                    var (plainText, html) = EmailTemplateBuilder.Build(info);
                    await _emailService.SendEmailAsync(recipient.Email, info.Subject, plainText, html);
                    return;
                }
            }

            await _emailService.SendEmailAsync(recipient.Email, title, message);
        }

        private async Task<AppointmentEmailInfo?> BuildAppointmentEmailInfoAsync(
            IDbConnection connection, int userId, string type, string title, string message, int appointmentId)
        {
            const string sql = """
                SELECT a.id AS Id, a.public_reference AS PublicReference,
                       a.service_name_snapshot AS ServiceName, a.duration_minutes_snapshot AS DurationMinutes,
                       a.price_snapshot AS Price, a.start_at_utc AS StartAtUtc, a.status AS Status,
                       a.customer_user_id AS CustomerUserId,
                       cu.name AS CustomerName, p.display_name AS ProviderName,
                       p.time_zone_id AS ProviderTimeZone
                FROM appointments a
                INNER JOIN users cu ON cu.id = a.customer_user_id
                INNER JOIN provider_profiles p ON p.id = a.provider_profile_id
                WHERE a.id = @Id
                LIMIT 1;
                """;

            var row = await connection.QueryFirstOrDefaultAsync<AppointmentEmailRow>(sql, new { Id = appointmentId });
            if (row is null)
            {
                return null;
            }

            var isCustomer = userId == row.CustomerUserId;
            var frontendUrl = (_configuration["App:FrontendUrl"] ?? "http://localhost:3000").TrimEnd('/');
            var whenLocal = row.StartAtUtc.ToLocalDisplay(row.ProviderTimeZone);

            string headline, statusLabel, tone, intro, ctaLabel, ctaUrl;

            switch (type)
            {
                case "AppointmentCreated" when isCustomer:
                    headline = "We've received your booking request";
                    statusLabel = "Pending";
                    tone = "neutral";
                    intro = $"Your request for {row.ServiceName} with {row.ProviderName} is waiting for confirmation. We'll email you as soon as they respond.";
                    ctaLabel = "View my appointment";
                    ctaUrl = $"{frontendUrl}/appointments";
                    break;
                case "AppointmentCreated":
                    headline = "New appointment request";
                    statusLabel = "Pending";
                    tone = "neutral";
                    intro = $"{row.CustomerName} requested {row.ServiceName} with you. Review the details and confirm or decline in your provider dashboard.";
                    ctaLabel = "Review booking";
                    ctaUrl = $"{frontendUrl}/provider";
                    break;
                case "AppointmentConfirmed":
                    headline = "Your appointment is confirmed";
                    statusLabel = "Confirmed";
                    tone = "positive";
                    intro = $"Great news — {row.ProviderName} confirmed your {row.ServiceName} booking. We'll see you at the scheduled time!";
                    ctaLabel = "View my appointment";
                    ctaUrl = $"{frontendUrl}/appointments";
                    break;
                case "AppointmentReminder":
                    headline = "Your appointment is coming up";
                    statusLabel = "Reminder";
                    tone = "info";
                    intro = $"A friendly reminder about your {row.ServiceName} appointment with {row.ProviderName}. If you can't make it, please reschedule or cancel so the slot can be offered to someone else.";
                    ctaLabel = "Manage appointment";
                    ctaUrl = $"{frontendUrl}/appointments";
                    break;
                case "AppointmentRejected":
                    headline = "Appointment request declined";
                    statusLabel = "Rejected";
                    tone = "negative";
                    intro = $"{row.ProviderName} couldn't accept your {row.ServiceName} request. You can browse other providers or pick a different time.";
                    ctaLabel = "Find another slot";
                    ctaUrl = $"{frontendUrl}/providers";
                    break;
                case "AppointmentRescheduled":
                    headline = "Your appointment was rescheduled";
                    statusLabel = "Rescheduled";
                    tone = "info";
                    intro = $"The time for your {row.ServiceName} booking with {row.ProviderName} has changed. Please check the updated details below.";
                    ctaLabel = "View updated appointment";
                    ctaUrl = isCustomer ? $"{frontendUrl}/appointments" : $"{frontendUrl}/provider";
                    break;
                case "AppointmentCompleted":
                    headline = "Appointment completed";
                    statusLabel = "Completed";
                    tone = "positive";
                    intro = $"Your {row.ServiceName} appointment with {row.ProviderName} is complete. Thank you for using Appointly!";
                    ctaLabel = isCustomer ? "Leave a review" : "Open dashboard";
                    ctaUrl = isCustomer ? $"{frontendUrl}/appointments" : $"{frontendUrl}/provider";
                    break;
                case "AppointmentNoShow":
                    headline = "Appointment marked as no-show";
                    statusLabel = "No-show";
                    tone = "warning";
                    intro = $"The {row.ServiceName} appointment with {row.ProviderName} was marked as a no-show. Review the details in your dashboard.";
                    ctaLabel = "View details";
                    ctaUrl = isCustomer ? $"{frontendUrl}/appointments" : $"{frontendUrl}/provider";
                    break;
                default:
                    if (!type.StartsWith("AppointmentCancelled", StringComparison.OrdinalIgnoreCase))
                    {
                        return new AppointmentEmailInfo
                        {
                            Headline = title,
                            Intro = message,
                            StatusLabel = "Update",
                            StatusTone = "neutral"
                        };
                    }
                    headline = "Appointment cancelled";
                    statusLabel = "Cancelled";
                    tone = "negative";
                    intro = $"The {row.ServiceName} appointment with {row.ProviderName} has been cancelled. You can book a new slot anytime.";
                    ctaLabel = "Book a new slot";
                    ctaUrl = isCustomer ? $"{frontendUrl}/providers" : $"{frontendUrl}/provider";
                    break;
            }

            return new AppointmentEmailInfo
            {
                Subject = $"{headline} · {row.PublicReference}",
                Headline = headline,
                Intro = intro,
                StatusLabel = statusLabel,
                StatusTone = tone,
                PublicReference = row.PublicReference,
                ServiceName = row.ServiceName,
                ProviderName = row.ProviderName,
                CustomerName = row.CustomerName,
                WhenLocal = whenLocal,
                DurationMinutes = row.DurationMinutes,
                Price = row.Price,
                ActionLabel = ctaLabel,
                ActionUrl = ctaUrl
            };
        }

        private sealed class UserEmailRow
        {
            public string Name { get; set; } = string.Empty;
            public string Email { get; set; } = string.Empty;
        }

        private sealed class AppointmentEmailRow
        {
            public int Id { get; set; }
            public string PublicReference { get; set; } = string.Empty;
            public string ServiceName { get; set; } = string.Empty;
            public int DurationMinutes { get; set; }
            public decimal? Price { get; set; }
            public DateTime StartAtUtc { get; set; }
            public string Status { get; set; } = string.Empty;
            public int CustomerUserId { get; set; }
            public string CustomerName { get; set; } = string.Empty;
            public string ProviderName { get; set; } = string.Empty;
            public string ProviderTimeZone { get; set; } = string.Empty;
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

        public async Task<int> MarkAllAsReadAsync(int userId)
        {
            using var connection = _context.CreateConnection();
            return await connection.ExecuteAsync(
                "UPDATE notifications SET is_read = TRUE, read_at_utc = @Now WHERE user_id = @UserId AND is_read = FALSE;",
                new { UserId = userId, Now = DateTime.UtcNow });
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
