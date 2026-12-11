namespace AppointmentBooking.API.Models
{
    public class Review
    {
        public int Id { get; set; }
        public int AppointmentId { get; set; }
        public int CustomerUserId { get; set; }
        public int ProviderProfileId { get; set; }
        public int Rating { get; set; }
        public string? Comment { get; set; }
        public bool IsVisible { get; set; } = true;
        public DateTime CreatedAtUtc { get; set; }
    }
}
