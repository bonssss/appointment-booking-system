namespace AppointmentBooking.API.Models
{
    public class BlockedTime
    {
        public int Id { get; set; }
        public int ProviderProfileId { get; set; }
        public DateTime StartAtUtc { get; set; }
        public DateTime EndAtUtc { get; set; }
        public string? Reason { get; set; }
        public DateTime CreatedAtUtc { get; set; }
    }
}
