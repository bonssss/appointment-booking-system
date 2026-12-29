using AppointmentBooking.API.Context;
using AppointmentBooking.API.Services.EmailServices;
using AppointmentBooking.API.Services.NotificationServices;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace AppointmentBooking.Tests;

public sealed class BackgroundTests(ApiFactory factory) : ApiTest(factory)
{
    [Fact]
    public async Task Database_scripts_can_be_run_again() => await Factory.ApplyMigrationsAsync();

    [Fact]
    public async Task Confirmed_appointments_get_exactly_one_reminder()
    {
        var provider = await NewProviderAsync();
        var customer = await NewUserAsync();
        var id = await BookedAsync(customer, provider, At(10));
        await JsonAsync(await ChangeAsync(provider.User, id, "confirm"));
        await MoveAppointmentAsync(id, TimeSpan.FromHours(20));
        await SqlAsync("UPDATE appointments SET created_at_utc = NOW() - INTERVAL '3 days' WHERE id = @id;", new { id });

        for (var run = 0; run < 2; run++)
        {
            var reminders = new AppointmentReminderService(
                Factory.Services.GetRequiredService<DapperContext>(),
                Factory.Services.GetRequiredService<IServiceScopeFactory>(),
                new ConfigurationBuilder().AddInMemoryCollection([new("Reminders:LeadHours", "24")]).Build(),
                NullLogger<AppointmentReminderService>.Instance);
            await reminders.StartAsync(CancellationToken.None);
            await Factory.Emails.WaitForAsync(customer.Email, "coming up");
            await Task.Delay(300);
            await reminders.StopAsync(CancellationToken.None);
        }

        Assert.Single(Factory.Emails.To(customer.Email), m => m.Subject.Contains("coming up"));
    }
}

public sealed class EmailQueueTests
{
    [Fact]
    public async Task Queueing_does_not_wait_and_a_failure_does_not_stop_the_rest()
    {
        var sender = new SlowSender();
        var queue = new EmailQueue(sender, new ConfigurationBuilder().Build(), NullLogger<EmailQueue>.Instance);
        await queue.StartAsync(CancellationToken.None);

        for (var i = 0; i < 10; i++)
        {
            Assert.True(queue.SendEmailAsync(i == 3 ? "broken" : $"to{i}", "Hello", "Body").IsCompletedSuccessfully);
        }

        Assert.True(sender.Sent < 10);
        await queue.StopAsync(CancellationToken.None); // A normal shutdown sends what is left.
        Assert.Equal(9, sender.Sent);
    }

    private sealed class SlowSender : IEmailSender
    {
        private int _sent;
        public int Sent => _sent;

        public async Task SendAsync(string toEmail, string subject, string body, string? htmlBody, CancellationToken cancellationToken)
        {
            await Task.Delay(40, cancellationToken);
            if (toEmail == "broken")
            {
                throw new InvalidOperationException("Mail server said no.");
            }

            Interlocked.Increment(ref _sent);
        }
    }
}
