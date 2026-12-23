using AppointmentBooking.API.Context;
using Dapper;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace AppointmentBooking.API.Health
{
    /// <summary>
    /// Reports unhealthy when the database cannot be reached, so /health reflects
    /// the real availability of the API's backing store.
    /// </summary>
    public sealed class DatabaseHealthCheck : IHealthCheck
    {
        private readonly DapperContext _context;

        public DatabaseHealthCheck(DapperContext context)
        {
            _context = context;
        }

        public async Task<HealthCheckResult> CheckHealthAsync(
            HealthCheckContext context,
            CancellationToken cancellationToken = default)
        {
            try
            {
                using var connection = _context.CreateConnection();
                await connection.ExecuteScalarAsync<int>(
                    new CommandDefinition("SELECT 1;", cancellationToken: cancellationToken));

                return HealthCheckResult.Healthy("Database is reachable.");
            }
            catch (Exception ex)
            {
                return HealthCheckResult.Unhealthy("Database is unavailable.", ex);
            }
        }
    }
}
