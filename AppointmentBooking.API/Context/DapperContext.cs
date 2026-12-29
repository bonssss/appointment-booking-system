using System.Data;
using Npgsql;

namespace AppointmentBooking.API.Context
{
    /// <summary>
    /// Provides database connections for Dapper queries using PostgreSQL.
    /// </summary>
    public class DapperContext
    {
        private readonly string _connectionString;

        public DapperContext(IConfiguration configuration)
        {
            var connectionString = configuration.GetConnectionString("DefaultConnection");
            if (string.IsNullOrWhiteSpace(connectionString) && configuration["DATABASE_URL"] is { Length: > 0 } url)
            {
                connectionString = FromUrl(url);
            }

            _connectionString = connectionString
                ?? throw new InvalidOperationException("Connection string 'DefaultConnection' is not configured.");
        }

        /// <summary>Hosts such as Neon hand out postgresql:// addresses, which Npgsql cannot read.</summary>
        public static string FromUrl(string url)
        {
            var uri = new Uri(url);
            var login = uri.UserInfo.Split(':', 2);
            return new NpgsqlConnectionStringBuilder
            {
                Host = uri.Host,
                Port = uri.Port > 0 ? uri.Port : 5432,
                Database = Uri.UnescapeDataString(uri.AbsolutePath.TrimStart('/')),
                Username = Uri.UnescapeDataString(login[0]),
                Password = login.Length > 1 ? Uri.UnescapeDataString(login[1]) : null,
                // Encrypted, and the server's certificate is checked.
                SslMode = SslMode.VerifyFull,
                // The address usually points at a pooler, where a reset would hit someone else's session.
                NoResetOnClose = true
            }.ConnectionString;
        }

        public IDbConnection CreateConnection()
            => new NpgsqlConnection(_connectionString);
    }
}
