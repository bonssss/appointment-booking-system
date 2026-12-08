namespace AppointmentBooking.API.Models
{
    public class Service
    {
        public int Id { get; set; }
        public int ProviderProfileId { get; set; }
        public int ServiceCategoryId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int DurationMinutes { get; set; }
        public decimal? Price { get; set; }
        public bool IsActive { get; set; } = true;
        public DateTime CreatedAtUtc { get; set; }
        public DateTime UpdatedAtUtc { get; set; }
    }
}
