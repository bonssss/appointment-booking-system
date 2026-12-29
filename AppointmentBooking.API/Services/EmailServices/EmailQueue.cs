using System.Threading.Channels;
using AppointmentBooking.API.Extensions;

namespace AppointmentBooking.API.Services.EmailServices
{
    /// <summary>Delivers one message now. Used by the queue; everything else should use <see cref="IEmailService"/>.</summary>
    public interface IEmailSender
    {
        Task SendAsync(string toEmail, string subject, string body, string? htmlBody, CancellationToken cancellationToken);
    }

    /// <summary>
    /// Queues emails and sends them in the background, so nobody waits for the mail server.
    /// The queue lives in memory: a normal shutdown sends what is left, a crash loses it.
    /// With Hosting:Serverless there is no queue and each email is sent before the caller continues.
    /// </summary>
    public sealed class EmailQueue : BackgroundService, IEmailService
    {
        private const int Capacity = 2000;
        private const int Workers = 2;
        private static readonly TimeSpan SendTimeout = TimeSpan.FromSeconds(30);

        private readonly Channel<Email> _channel = Channel.CreateBounded<Email>(Capacity);
        private readonly IEmailSender _sender;
        private readonly ILogger<EmailQueue> _logger;
        private readonly bool _sendNow;

        public EmailQueue(IEmailSender sender, IConfiguration configuration, ILogger<EmailQueue> logger)
        {
            _sender = sender;
            _logger = logger;
            _sendNow = configuration.IsServerless();
        }

        public Task SendEmailAsync(string toEmail, string subject, string body, string? htmlBody = null)
        {
            var email = new Email(toEmail, subject, body, htmlBody);
            if (_sendNow)
            {
                return DeliverAsync(email);
            }

            // With the default "wait" mode TryWrite only fails when the queue is full or closed.
            if (!_channel.Writer.TryWrite(email))
            {
                _logger.LogError("Email queue is full or closed; dropped '{Subject}'.", subject);
            }

            return Task.CompletedTask;
        }

        // The stopping token is ignored on purpose: StopAsync closes the queue and the rest is sent.
        protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
            Task.WhenAll(Enumerable.Range(0, Workers).Select(_ => SendQueuedAsync()));

        public override async Task StopAsync(CancellationToken cancellationToken)
        {
            _channel.Writer.TryComplete();
            await base.StopAsync(cancellationToken);

            // If the app stops right after starting, the workers may never have run.
            if (!cancellationToken.IsCancellationRequested)
            {
                await SendQueuedAsync().WaitAsync(cancellationToken);
            }
        }

        private async Task SendQueuedAsync()
        {
            await foreach (var email in _channel.Reader.ReadAllAsync())
            {
                await DeliverAsync(email);
            }
        }

        private async Task DeliverAsync(Email email)
        {
            using var timeout = new CancellationTokenSource(SendTimeout);
            try
            {
                await _sender.SendAsync(email.To, email.Subject, email.Body, email.HtmlBody, timeout.Token);
            }
            catch (Exception ex)
            {
                // One bad address or a mail server outage must not stop the queue or fail the request.
                _logger.LogError(ex, "Failed to send the email '{Subject}'.", email.Subject);
            }
        }

        private sealed record Email(string To, string Subject, string Body, string? HtmlBody);
    }
}
