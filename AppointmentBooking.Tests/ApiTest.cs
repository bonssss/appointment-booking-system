using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Npgsql;

namespace AppointmentBooking.Tests;

/// <summary>Shared steps. Every test creates its own users, so tests never depend on each other.</summary>
[Collection(ApiCollection.Name)]
public abstract class ApiTest(ApiFactory factory)
{
    /// <summary>Made up for each run, so no password is written in the code.</summary>
    protected static readonly string Password = $"Test-{Guid.NewGuid():N}";
    private static int _clientNumber;

    protected ApiFactory Factory { get; } = factory;

    /// <summary>A client with its own address, so tests don't use up each other's rate limit.</summary>
    protected HttpClient NewClient(string? token = null, string? address = null)
    {
        var number = Interlocked.Increment(ref _clientNumber);
        var client = Factory.CreateClient();
        client.DefaultRequestHeaders.Add("X-Forwarded-For", address ?? $"10.{number >> 16 & 255}.{number >> 8 & 255}.{number & 255}");
        if (token is not null)
        {
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        return client;
    }

    protected async Task<int> SqlAsync(string sql, object? args = null)
    {
        await using var connection = new NpgsqlConnection(Factory.ConnectionString);
        return await connection.ExecuteAsync(sql, args);
    }

    protected async Task<T?> ScalarAsync<T>(string sql, object? args = null)
    {
        await using var connection = new NpgsqlConnection(Factory.ConnectionString);
        return await connection.ExecuteScalarAsync<T>(sql, args);
    }

    protected static async Task<JsonElement> JsonAsync(HttpResponseMessage response, HttpStatusCode expected = HttpStatusCode.OK)
    {
        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == expected, $"Expected {expected}, got {response.StatusCode}: {body}");
        return body.Length == 0 ? default : JsonSerializer.Deserialize<JsonElement>(body);
    }

    /// <summary>Checks the status and that the message shown to people contains the text.</summary>
    protected static async Task AssertProblemAsync(HttpResponseMessage response, HttpStatusCode expected, string text)
    {
        var problem = await JsonAsync(response, expected);
        Assert.Contains(text, problem.GetProperty("detail").GetString(), StringComparison.OrdinalIgnoreCase);
    }

    protected async Task<TestUser> NewUserAsync(string role = "Customer")
    {
        var email = $"{role.ToLowerInvariant()}-{Guid.NewGuid():N}@app.test";
        var name = $"{role} {email[^20..^9]}";
        var client = NewClient();
        await JsonAsync(await client.PostAsJsonAsync("/api/v1/auth/register",
            new { name, email, password = Password, role = role == "Admin" ? "Customer" : role }), HttpStatusCode.Created);
        if (role == "Admin")
        {
            await SqlAsync("UPDATE users SET role = 'Admin' WHERE email = @email;", new { email });
        }

        var session = await JsonAsync(await LoginAsync(email));
        return new TestUser(
            session.GetProperty("user").GetProperty("id").GetInt32(), name, email,
            session.GetProperty("refreshToken").GetString()!,
            NewClient(session.GetProperty("accessToken").GetString()));
    }

    protected Task<HttpResponseMessage> LoginAsync(string email, string? password = null) =>
        NewClient().PostAsJsonAsync("/api/v1/auth/login", new { email, password = password ?? Password });

    /// <summary>An approved provider, open 09:00-17:00 every day, with one 30-minute service.</summary>
    protected async Task<TestProvider> NewProviderAsync(int bufferMinutes = 0, int noticeHours = 0, string timeZone = "UTC")
    {
        var user = await NewUserAsync("Provider");
        var profile = await JsonAsync(await user.Client.PostAsJsonAsync("/api/v1/providers/profile", new
        {
            displayName = user.Name,
            timeZoneId = timeZone,
            bufferMinutes,
            cancellationNoticeHours = noticeHours
        }), HttpStatusCode.Created);
        var id = profile.GetProperty("id").GetInt32();
        await SqlAsync("UPDATE provider_profiles SET is_approved = TRUE WHERE id = @id;", new { id });

        var categoryId = await ScalarAsync<int>(
            "INSERT INTO service_categories (name) VALUES (@name) RETURNING id;", new { name = $"Category {Guid.NewGuid():N}" });
        var service = await JsonAsync(await user.Client.PostAsJsonAsync("/api/v1/services", new
        {
            serviceCategoryId = categoryId,
            name = "Consultation",
            durationMinutes = 30,
            price = 40
        }), HttpStatusCode.Created);

        for (var day = 0; day < 7; day++)
        {
            await JsonAsync(await user.Client.PostAsJsonAsync("/api/v1/availability", new
            {
                dayOfWeek = day,
                startLocalTime = "09:00:00",
                endLocalTime = "17:00:00"
            }), HttpStatusCode.Created);
        }

        return new TestProvider(user, id, service.GetProperty("id").GetInt32());
    }

    /// <summary>A time on a day far enough ahead that every slot is still in the future.</summary>
    protected static DateTime At(int hour, int minute = 0, int daysAhead = 5) =>
        DateTime.UtcNow.Date.AddDays(daysAhead).AddHours(hour).AddMinutes(minute);

    protected static Task<HttpResponseMessage> BookAsync(TestUser customer, TestProvider provider, DateTime startAtUtc) =>
        customer.Client.PostAsJsonAsync("/api/v1/appointments", new { serviceId = provider.ServiceId, startAtUtc });

    protected static async Task<int> BookedAsync(TestUser customer, TestProvider provider, DateTime startAtUtc) =>
        (await JsonAsync(await BookAsync(customer, provider, startAtUtc), HttpStatusCode.Created)).GetProperty("id").GetInt32();

    protected static Task<HttpResponseMessage> ChangeAsync(TestUser actor, int appointmentId, string action) =>
        actor.Client.PostAsJsonAsync($"/api/v1/appointments/{appointmentId}/{action}", new { reason = "test" });

    protected static async Task<string[]> SlotsAsync(HttpClient client, TestProvider provider, DateTime day)
    {
        var result = await JsonAsync(await client.GetAsync(
            $"/api/v1/providers/{provider.Id}/available-slots?serviceId={provider.ServiceId}&date={day:yyyy-MM-dd}"));
        return result.GetProperty("slots").EnumerateArray()
            .Select(slot => slot.GetProperty("startLocal").GetDateTime().ToString("HH:mm")).ToArray();
    }

    protected Task MoveAppointmentAsync(int id, TimeSpan fromNow) => SqlAsync(
        "UPDATE appointments SET start_at_utc = @start, end_at_utc = @start + INTERVAL '30 minutes' WHERE id = @id;",
        new { id, start = DateTime.UtcNow + fromNow });
}

public sealed record TestUser(int Id, string Name, string Email, string RefreshToken, HttpClient Client);

public sealed record TestProvider(TestUser User, int Id, int ServiceId);
