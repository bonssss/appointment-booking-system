using System.Collections.Concurrent;
using AppointmentBooking.API.Services.EmailServices;
using Dapper;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;
using Testcontainers.PostgreSql;

namespace AppointmentBooking.Tests;

/// <summary>
/// Runs the real API against a new, empty PostgreSQL database that is dropped afterwards.
/// By default PostgreSQL runs in Docker. To use a server you already have, set TEST_POSTGRES to a
/// connection string whose user may create databases; existing databases are never touched.
/// </summary>
public sealed class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly string _databaseName = $"appointly_test_{Guid.NewGuid():N}";
    private PostgreSqlContainer? _container;
    private string _serverConnection = string.Empty;

    public string ConnectionString { get; private set; } = string.Empty;
    public CapturingEmailSender Emails { get; } = new();

    public async Task InitializeAsync()
    {
        _serverConnection = Environment.GetEnvironmentVariable("TEST_POSTGRES") ?? string.Empty;
        if (_serverConnection.Length == 0)
        {
            _container = new PostgreSqlBuilder("postgres:17-alpine").Build();
            await _container.StartAsync();
            _serverConnection = _container.GetConnectionString();
        }

        await using (var server = new NpgsqlConnection(_serverConnection))
        {
            await server.ExecuteAsync($"CREATE DATABASE {_databaseName};");
        }

        ConnectionString = new NpgsqlConnectionStringBuilder(_serverConnection) { Database = _databaseName }.ConnectionString;
        await ApplyMigrationsAsync();
    }

    public static IEnumerable<string> MigrationFiles =>
        Directory.GetFiles(Path.Combine(AppContext.BaseDirectory, "Database"), "*.sql").Order(StringComparer.Ordinal);

    public async Task ApplyMigrationsAsync()
    {
        await using var connection = new NpgsqlConnection(ConnectionString);
        foreach (var file in MigrationFiles)
        {
            await connection.ExecuteAsync(await File.ReadAllTextAsync(file));
        }
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        // Not "Development", which would load your user secrets. The blanks below also win over
        // environment variables, so tests can never reach real email, AI or image services.
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:DefaultConnection", ConnectionString);
        builder.UseSetting("Jwt:Key", "test-only-signing-key-0123456789-0123456789");
        builder.UseSetting("App:FrontendUrl", "https://app.test");
        builder.UseSetting("Smtp:Host", "smtp.invalid");
        builder.UseSetting("Smtp:FromEmail", "test@app.test");
        builder.UseSetting("Smtp:Username", "");
        builder.UseSetting("Smtp:Password", "");
        builder.UseSetting("Gemini:ApiKey", "");
        builder.UseSetting("Google:ClientId", "");
        builder.UseSetting("Cloudinary:CloudName", "");
        builder.UseSetting("Cloudinary:ApiKey", "");
        builder.UseSetting("Cloudinary:ApiSecret", "");
        builder.UseSetting("Reminders:Enabled", "false");
        builder.UseSetting("ReverseProxy:Count", "1");
        builder.UseSetting("Logging:LogLevel:Default", "Warning");
        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<IEmailSender>();
            services.AddSingleton<IEmailSender>(Emails);
        });
    }

    async Task IAsyncLifetime.DisposeAsync()
    {
        await base.DisposeAsync();
        NpgsqlConnection.ClearAllPools();
        await using (var server = new NpgsqlConnection(_serverConnection))
        {
            await server.ExecuteAsync($"DROP DATABASE IF EXISTS {_databaseName} WITH (FORCE);");
        }

        if (_container is not null)
        {
            await _container.DisposeAsync();
        }
    }
}

public sealed record SentEmail(string To, string Subject, string Body);

public sealed class CapturingEmailSender : IEmailSender
{
    private readonly ConcurrentQueue<SentEmail> _sent = new();

    public Task SendAsync(string toEmail, string subject, string body, string? htmlBody, CancellationToken cancellationToken)
    {
        _sent.Enqueue(new SentEmail(toEmail, subject, body));
        return Task.CompletedTask;
    }

    public IReadOnlyList<SentEmail> To(string email) => _sent.Where(m => m.To == email).ToList();

    /// <summary>Emails are sent in the background, so wait for the one a test expects.</summary>
    public async Task<SentEmail> WaitForAsync(string to, string subjectPart)
    {
        for (var attempt = 0; attempt < 200; attempt++)
        {
            if (To(to).LastOrDefault(m => m.Subject.Contains(subjectPart, StringComparison.OrdinalIgnoreCase)) is { } found)
            {
                return found;
            }

            await Task.Delay(25);
        }

        throw new TimeoutException($"No email to {to} about '{subjectPart}'. Sent: {string.Join(", ", To(to).Select(m => m.Subject))}");
    }
}

[CollectionDefinition(Name)]
public sealed class ApiCollection : ICollectionFixture<ApiFactory>
{
    public const string Name = "API";
}
