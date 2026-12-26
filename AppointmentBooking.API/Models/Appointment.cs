namespace AppointmentBooking.API.Models
{
    public static class AppointmentStatus
    {
        public const string Pending = "Pending";
        public const string Confirmed = "Confirmed";
        public const string Rejected = "Rejected";
        public const string CancelledByCustomer = "CancelledByCustomer";
        public const string CancelledByProvider = "CancelledByProvider";
        public const string CancelledByAdmin = "CancelledByAdmin";
        public const string Completed = "Completed";
        public const string NoShow = "NoShow";
        public const string Rescheduled = "Rescheduled";

        /// <summary>Readable form for messages, e.g. "cancelled by the provider".</summary>
        public static string Describe(string status) => status switch
        {
            CancelledByCustomer => "cancelled by the customer",
            CancelledByProvider => "cancelled by the provider",
            CancelledByAdmin => "cancelled by an administrator",
            NoShow => "marked as a no-show",
            _ => status.ToLowerInvariant()
        };
    }

    public class Appointment
    {
        public int Id { get; set; }
        public string PublicReference { get; set; } = string.Empty;
        public int CustomerUserId { get; set; }
        public int ProviderProfileId { get; set; }
        public int ServiceId { get; set; }
        public string ServiceNameSnapshot { get; set; } = string.Empty;
        public int DurationMinutesSnapshot { get; set; }
        public decimal? PriceSnapshot { get; set; }
        public DateTime StartAtUtc { get; set; }
        public DateTime EndAtUtc { get; set; }
        public string Status { get; set; } = AppointmentStatus.Pending;
        public string? CustomerNote { get; set; }
        public DateTime CreatedAtUtc { get; set; }
        public DateTime UpdatedAtUtc { get; set; }
    }

    public class AppointmentStatusHistory
    {
        public int Id { get; set; }
        public int AppointmentId { get; set; }
        public string? OldStatus { get; set; }
        public string NewStatus { get; set; } = string.Empty;
        public int ChangedByUserId { get; set; }
        public DateTime ChangedAtUtc { get; set; }
        public string? Reason { get; set; }
    }
}
