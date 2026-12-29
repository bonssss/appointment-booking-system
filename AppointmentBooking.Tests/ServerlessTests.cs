using System.Diagnostics;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using AppointmentBooking.API.Context;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Npgsql;

namespace AppointmentBooking.Tests;

/// <summary>The API as it runs on Vercel, where nothing may be left for after the response.</summary>
public sealed class ServerlessTests(ApiFactory factory) : ApiTest(factory)
{
    private const string ResetPath = "/api/v1/auth/forgot-password";
    private const string JobPath = "/api/v1/jobs/reminders";

    private WebApplicationFactory<Program> Serverless(string cronSecret = "cron-test") =>
        Factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("Hosting:Serverless", "true");
            builder.UseSetting("Reminders:Enabled", "true");
            builder.UseSetting("CRON_SECRET", cronSecret);
        });

    [Fact]
    public async Task Reset_email_is_sent_before_the_reply_and_timing_hides_who_has_an_account()
    {
        var customer = await NewUserAsync();
        await using var app = Serverless();
        var client = app.CreateClient();

        var watch = Stopwatch.StartNew();
        await JsonAsync(await client.PostAsJsonAsync(ResetPath, new { email = customer.Email }), HttpStatusCode.Accepted);
        var known = watch.Elapsed;
        Assert.Contains(Factory.Emails.To(customer.Email), m => m.Subject.Contains("Reset your"));

        watch.Restart();
        await JsonAsync(await client.PostAsJsonAsync(ResetPath, new { email = "nobody@app.test" }), HttpStatusCode.Accepted);
        Assert.InRange((known - watch.Elapsed).Duration().TotalSeconds, 0, 1);
    }

    [Fact]
    public async Task Reminder_job_needs_the_secret_and_reminds_once()
    {
        var provider = await NewProviderAsync();
        var customer = await NewUserAsync();
        var id = await BookedAsync(customer, provider, At(10));
        await JsonAsync(await ChangeAsync(provider.User, id, "confirm"));
        await MoveAppointmentAsync(id, TimeSpan.FromHours(30));
        await SqlAsync("UPDATE appointments SET created_at_utc = NOW() - INTERVAL '3 days' WHERE id = @id;", new { id });

        await using var app = Serverless();
        var client = app.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(JobPath)).StatusCode);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "wrong");
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(JobPath)).StatusCode);
        Assert.DoesNotContain(Factory.Emails.To(customer.Email), m => m.Subject.Contains("coming up"));

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "cron-test");
        for (var run = 0; run < 2; run++)
        {
            await JsonAsync(await client.GetAsync(JobPath));
            Assert.Single(Factory.Emails.To(customer.Email), m => m.Subject.Contains("coming up"));
        }
    }

    [Fact]
    public async Task Reminder_job_is_closed_without_a_secret()
    {
        await using var app = Serverless(cronSecret: "");
        using var request = new HttpRequestMessage(HttpMethod.Get, JobPath);
        request.Headers.TryAddWithoutValidation("Authorization", "Bearer ");
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.CreateClient().SendAsync(request)).StatusCode);
    }
}

public sealed class DatabaseUrlTests
{
    [Fact]
    public void Neon_style_address_is_understood()
    {
        // Made up for each run; '@' and ':' must survive the escaping used in addresses.
        var password = $"{Guid.NewGuid():N}@:";
        var login = $"owner:{Uri.EscapeDataString(password)}";
        var parsed = new NpgsqlConnectionStringBuilder(DapperContext.FromUrl(
            $"postgresql://{login}@db-pooler.example.test/neondb?sslmode=require&channel_binding=require"));

        Assert.Equal(("db-pooler.example.test", 5432, "neondb", "owner", password, SslMode.VerifyFull),
            (parsed.Host, parsed.Port, parsed.Database, parsed.Username, parsed.Password, parsed.SslMode));
    }
}
