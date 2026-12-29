using AppointmentBooking.API.Context;
using AppointmentBooking.API.Extensions;
using Dapper;
using Npgsql;

namespace AppointmentBooking.API.Services.NotificationServices
{
    /// <summary>
    /// Sends customers one in-app + email reminder ahead of each confirmed appointment.
    /// Configure with Reminders:Enabled, Reminders:LeadHours and Reminders:PollMinutes.
    /// </summary>
    public sealed class AppointmentReminderService : BackgroundService
    {
        private readonly DapperContext _context;
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ILogger<AppointmentReminderService> _logger;
        private readonly bool _enabled;
        private readonly bool _serverless;
        private readonly TimeSpan _lead;
        private readonly TimeSpan _pollInterval;

        public AppointmentReminderService(
            DapperContext context,
            IServiceScopeFactory scopeFactory,
            IConfiguration configuration,
            ILogger<AppointmentReminderService> logger)
        {
            _context = context;
            _scopeFactory = scopeFactory;
            _logger = logger;
            _enabled = configuration.GetValue("Reminders:Enabled", true);
            _serverless = configuration.IsServerless();
            _lead = TimeSpan.FromHours(configuration.ReminderLeadHours());
            _pollInterval = TimeSpan.FromMinutes(Math.Clamp(configuration.GetValue("Reminders:PollMinutes", 5d), 0.05, 60));
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            if (!_enabled)
            {
                _logger.LogInformation("Appointment reminders are disabled.");
                return;
            }

            if (_serverless)
            {
                // The host's scheduler calls RunOnceAsync through JobsController instead.
                return;
            }

            using var timer = new PeriodicTimer(_pollInterval);
            try
            {
                do
                {
                    try
                    {
                        await SendDueRemindersAsync(stoppingToken);
                    }
                    catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UndefinedColumn)
                    {
                        _logger.LogWarning("Appointment reminders are off until Database/008_appointment_reminders.sql is applied. Restart the API afterwards.");
                        return;
                    }
                    catch (Exception ex) when (ex is not OperationCanceledException)
                    {
                        // A transient database failure must not stop the host; retry next tick.
                        _logger.LogError(ex, "Sending appointment reminders failed; retrying in {Interval}.", _pollInterval);
                    }
                }
                while (await timer.WaitForNextTickAsync(stoppingToken));
            }
            catch (OperationCanceledException)
            {
                // Normal shutdown.
            }
        }

        /// <summary>Sends the reminders due now and returns how many there were.</summary>
        public Task<int> RunOnceAsync(CancellationToken cancellationToken) =>
            _enabled ? SendDueRemindersAsync(cancellationToken) : Task.FromResult(0);

        private async Task<int> SendDueRemindersAsync(CancellationToken stoppingToken)
        {
            // Claim and mark in one statement so several API instances never remind twice.
            // Bookings made inside the lead window are skipped: the customer has only just
            // received a confirmation.
            const string claimSql = """
                UPDATE appointments a
                SET reminder_sent_at_utc = @Now
                FROM provider_profiles p
                WHERE p.id = a.provider_profile_id
                  AND a.status = 'Confirmed'
                  AND a.reminder_sent_at_utc IS NULL
                  AND a.start_at_utc > @Now
                  AND a.start_at_utc <= @DueBefore
                  AND a.created_at_utc <= a.start_at_utc - @Lead
                RETURNING a.id AS Id, a.customer_user_id AS CustomerUserId,
                          a.public_reference AS PublicReference, a.service_name_snapshot AS ServiceName,
                          a.start_at_utc AS StartAtUtc, p.display_name AS ProviderName, p.time_zone_id AS TimeZoneId;
                """;

            var now = DateTime.UtcNow;
            List<DueReminder> due;
            using (var connection = _context.CreateConnection())
            {
                due = (await connection.QueryAsync<DueReminder>(new CommandDefinition(
                    claimSql,
                    new { Now = now, DueBefore = now.Add(_lead), Lead = _lead },
                    cancellationToken: stoppingToken))).ToList();
            }

            if (due.Count == 0)
            {
                return 0;
            }

            using var scope = _scopeFactory.CreateScope();
            var notifications = scope.ServiceProvider.GetRequiredService<INotificationService>();
            foreach (var item in due)
            {
                try
                {
                    await notifications.CreateNotificationAsync(
                        item.CustomerUserId,
                        "AppointmentReminder",
                        "Upcoming appointment",
                        $"Reminder: {item.ServiceName} with {item.ProviderName} on {item.StartAtUtc.ToLocalDisplay(item.TimeZoneId)} ({item.PublicReference}).",
                        item.Id);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Could not send the reminder for appointment {AppointmentId}.", item.Id);
                }
            }

            _logger.LogInformation("Processed {Count} appointment reminder(s).", due.Count);
            return due.Count;
        }

        private sealed class DueReminder
        {
            public int Id { get; set; }
            public int CustomerUserId { get; set; }
            public string PublicReference { get; set; } = string.Empty;
            public string ServiceName { get; set; } = string.Empty;
            public DateTime StartAtUtc { get; set; }
            public string ProviderName { get; set; } = string.Empty;
            public string TimeZoneId { get; set; } = "UTC";
        }
    }
}
