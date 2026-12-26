using System.Data;
using Dapper;

namespace AppointmentBooking.API.Services.AdminServices
{
    /// <summary>Records what administrators change. Call it inside the same transaction as the change.</summary>
    public static class AdminAudit
    {
        public static Task RecordAsync(
            IDbConnection connection,
            IDbTransaction transaction,
            int adminUserId,
            string action,
            string targetType,
            int targetId,
            string targetName,
            string? details = null)
        {
            const string sql = """
                INSERT INTO admin_audit_log (admin_user_id, admin_name, action, target_type, target_id, target_name, details, created_at_utc)
                SELECT id, name, @Action, @TargetType, @TargetId, @TargetName, @Details, @Now
                FROM users
                WHERE id = @AdminUserId;
                """;

            return connection.ExecuteAsync(sql, new
            {
                AdminUserId = adminUserId,
                Action = action,
                TargetType = targetType,
                TargetId = targetId,
                TargetName = targetName,
                Details = details,
                Now = DateTime.UtcNow
            }, transaction);
        }
    }
}
