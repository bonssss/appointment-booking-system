using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace AppointmentBooking.API.Services.EmailServices
{
    public class SmtpEmailService : IEmailService
    {
        private readonly IConfiguration _configuration;
        private readonly ILogger<SmtpEmailService> _logger;

        public SmtpEmailService(IConfiguration configuration, ILogger<SmtpEmailService> logger)
        {
            _configuration = configuration;
            _logger = logger;
        }

        public async Task SendEmailAsync(string toEmail, string subject, string body, string? htmlBody = null)
        {
            var host = _configuration["Smtp:Host"];
            var fromEmail = _configuration["Smtp:FromEmail"];

            if (string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(fromEmail))
            {
                _logger.LogInformation("SMTP not configured; skipping email to {Recipient} with subject '{Subject}'.", toEmail, subject);
                return;
            }

            var port = _configuration.GetValue<int?>("Smtp:Port") ?? 587;
            var username = _configuration["Smtp:Username"];
            var password = _configuration["Smtp:Password"];
            var fromName = _configuration["Smtp:FromName"] ?? "Appointment Booking";
            var enableSsl = _configuration.GetValue<bool?>("Smtp:EnableSsl") ?? true;

            try
            {
                var email = new MimeMessage();
                email.From.Add(new MailboxAddress(fromName, fromEmail));
                email.To.Add(MailboxAddress.Parse(toEmail));
                email.Subject = subject;
                if (!string.IsNullOrWhiteSpace(htmlBody))
                {
                    var alternative = new Multipart("alternative");
                    alternative.Add(new TextPart("plain") { Text = body });
                    alternative.Add(new TextPart("html") { Text = htmlBody });
                    email.Body = alternative;
                }
                else
                {
                    email.Body = new TextPart("plain") { Text = body };
                }

                var socketOptions = port == 465
                    ? SecureSocketOptions.SslOnConnect
                    : (enableSsl ? SecureSocketOptions.StartTls : SecureSocketOptions.None);

                using var client = new SmtpClient();
                await client.ConnectAsync(host, port, socketOptions);

                if (!string.IsNullOrWhiteSpace(username) && !string.IsNullOrWhiteSpace(password))
                {
                    await client.AuthenticateAsync(username, password);
                }

                await client.SendAsync(new MailKit.SendRequest(email));
                await client.DisconnectAsync(true);
            }
            catch (Exception ex)
            {
                // Log without failing the already-committed appointment operation.
                _logger.LogError(ex, "Failed to send email to {Recipient} with subject '{Subject}'.", toEmail, subject);
            }
        }
    }
}
