using System.Security.Cryptography;
using System.Text;
using AppointmentBooking.API.Context;
using AppointmentBooking.API.Extensions;
using AppointmentBooking.API.Services.EmailServices;
using Dapper;
using Microsoft.IdentityModel.Tokens;

namespace AppointmentBooking.API.Services.AuthServices
{
    public class PasswordResetService : IPasswordResetService
    {
        private const int LinkMinutes = 30;
        private const int MaxLinksPerHour = 5;
        private static readonly TimeSpan Cooldown = TimeSpan.FromMinutes(1);
        private static readonly TimeSpan ServerlessReplyTime = TimeSpan.FromSeconds(4);

        private readonly DapperContext _context;
        private readonly IEmailService _emailService;
        private readonly IConfiguration _configuration;
        private readonly ILogger<PasswordResetService> _logger;

        public PasswordResetService(
            DapperContext context,
            IEmailService emailService,
            IConfiguration configuration,
            ILogger<PasswordResetService> logger)
        {
            _context = context;
            _emailService = emailService;
            _configuration = configuration;
            _logger = logger;
        }

        public async Task<(string? Error, int StatusCode)> RequestResetAsync(string email)
        {
            if (string.IsNullOrWhiteSpace(_configuration["Smtp:Host"])
                || string.IsNullOrWhiteSpace(_configuration["Smtp:FromEmail"]))
            {
                return ("Password reset emails are not set up on this server.", StatusCodes.Status503ServiceUnavailable);
            }

            // The account lookup also runs in the background, so response time cannot reveal who has an account.
            var sending = SendLinkInBackgroundAsync(email.Trim().ToLowerInvariant());
            if (_configuration.IsServerless())
            {
                // Work left after the response would be paused, so wait for it, and for long enough
                // that a real account normally takes no longer than an unknown one.
                await Task.WhenAll(sending, Task.Delay(ServerlessReplyTime));
            }

            return (null, StatusCodes.Status202Accepted);
        }

        public async Task<(string? Error, int StatusCode)> ResetAsync(string token, string newPassword)
        {
            const string invalidLink = "This reset link is invalid or has expired. Request a new one.";
            var tokenHash = Hash(token.Trim());
            var now = DateTime.UtcNow;

            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            // Locking the user first makes concurrent resets for one account run one after another.
            var user = await connection.QueryFirstOrDefaultAsync<UserRow>("""
                SELECT u.id AS Id, u.name AS Name, u.email AS Email
                FROM password_reset_tokens t
                JOIN users u ON u.id = t.user_id
                WHERE t.token_hash = @tokenHash AND u.is_active
                FOR UPDATE OF u;
                """, new { tokenHash }, transaction);
            if (user is null)
            {
                return (invalidLink, StatusCodes.Status400BadRequest);
            }

            var claimed = await connection.ExecuteAsync("""
                UPDATE password_reset_tokens
                SET used_at_utc = @now
                WHERE token_hash = @tokenHash AND used_at_utc IS NULL AND expires_at_utc > @now;
                """, new { tokenHash, now }, transaction);
            if (claimed == 0)
            {
                return (invalidLink, StatusCodes.Status400BadRequest);
            }

            // Also cancels the account's other links and signs it out everywhere.
            await connection.ExecuteAsync("""
                UPDATE users SET password = @password, updated_at_utc = @now WHERE id = @Id;
                UPDATE password_reset_tokens SET used_at_utc = @now WHERE user_id = @Id AND used_at_utc IS NULL;
                UPDATE refresh_tokens SET revoked_at_utc = @now WHERE user_id = @Id AND revoked_at_utc IS NULL;
                """, new { password = BCrypt.Net.BCrypt.HashPassword(newPassword), now, user.Id }, transaction);
            transaction.Commit();

            await SendAsync(user, new AppointmentEmailInfo
            {
                Subject = "Your Appointly password was changed",
                Headline = "Your password was changed",
                Intro = "You can now sign in with your new password. For your security, we signed you out on all devices.",
                StatusLabel = "Password changed",
                StatusTone = "positive",
                ActionLabel = "Sign in",
                ActionUrl = $"{FrontendUrl}/login",
                FooterNote = $"Wasn't you? Reset your password right away at {FrontendUrl}/forgot-password."
            });

            return (null, StatusCodes.Status204NoContent);
        }

        private string FrontendUrl =>
            (_configuration["App:FrontendUrl"] ?? "http://localhost:3000").TrimEnd('/');

        private async Task SendLinkAsync(string email)
        {
            var token = Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(32));
            var now = DateTime.UtcNow;
            UserRow? user;

            using (var connection = _context.CreateConnection())
            {
                connection.Open();
                using var transaction = connection.BeginTransaction();

                user = await connection.QueryFirstOrDefaultAsync<UserRow>("""
                    SELECT id AS Id, name AS Name, email AS Email
                    FROM users
                    WHERE LOWER(email) = @email AND is_active
                    LIMIT 1
                    FOR UPDATE;
                    """, new { email }, transaction);
                if (user is null)
                {
                    return;
                }

                await connection.ExecuteAsync(
                    "DELETE FROM password_reset_tokens WHERE user_id = @Id AND created_at_utc < @cutoff;",
                    new { user.Id, cutoff = now.AddHours(-1) }, transaction);

                // Stops anyone from flooding someone else's inbox. Earlier links stay valid until they expire.
                var recent = (await connection.QueryAsync<DateTime>(
                    "SELECT created_at_utc FROM password_reset_tokens WHERE user_id = @Id;",
                    new { user.Id }, transaction)).ToList();
                if (recent.Count >= MaxLinksPerHour || recent.Any(created => created > now - Cooldown))
                {
                    return;
                }

                await connection.ExecuteAsync("""
                    INSERT INTO password_reset_tokens (user_id, token_hash, expires_at_utc, created_at_utc)
                    VALUES (@Id, @tokenHash, @expires, @now);
                    """, new { user.Id, tokenHash = Hash(token), expires = now.AddMinutes(LinkMinutes), now }, transaction);
                transaction.Commit();
            }

            await SendAsync(user, new AppointmentEmailInfo
            {
                Subject = "Reset your Appointly password",
                Headline = "Choose a new password",
                Intro = $"We received a request to reset your password. The link below works once and expires in {LinkMinutes} minutes.",
                StatusLabel = "Password reset",
                StatusTone = "info",
                ActionLabel = "Reset password",
                // After '#', the token stays in the browser and out of server logs and Referer headers.
                ActionUrl = $"{FrontendUrl}/reset-password#token={token}",
                FooterNote = "Didn't ask for this? You can ignore this email. Your password hasn't changed."
            });
        }

        private Task SendAsync(UserRow user, AppointmentEmailInfo info)
        {
            info.RecipientName = user.Name;
            var (plainText, html) = EmailTemplateBuilder.Build(info);
            return _emailService.SendEmailAsync(user.Email, info.Subject, plainText, html);
        }

        private Task SendLinkInBackgroundAsync(string email) => Task.Run(async () =>
        {
            try
            {
                await SendLinkAsync(email);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to send a password reset link.");
            }
        });

        private static string Hash(string token) =>
            Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

        private sealed class UserRow
        {
            public int Id { get; set; }
            public string Name { get; set; } = string.Empty;
            public string Email { get; set; } = string.Empty;
        }
    }
}
