using System.ComponentModel.DataAnnotations;

namespace AppointmentBooking.API.DTOS.Providers
{
    public class UpsertProviderProfileRequest
    {
        [Required]
        [MaxLength(150)]
        public string DisplayName { get; set; } = string.Empty;

        [MaxLength(2000)]
        public string? Description { get; set; }

        [MaxLength(30)]
        public string? PhoneNumber { get; set; }

        [MaxLength(300)]
        public string? Address { get; set; }

        [Required]
        [MaxLength(100)]
        public string TimeZoneId { get; set; } = "UTC";
    }

    public class ProviderProfileDto
    {
        public int Id { get; set; }
        public int UserId { get; set; }
        public string DisplayName { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? PhoneNumber { get; set; }
        public string? Address { get; set; }
        public string? PhotoUrl { get; set; }
        public string TimeZoneId { get; set; } = "UTC";
        public bool IsApproved { get; set; }
        public DateTime CreatedAtUtc { get; set; }
        public DateTime UpdatedAtUtc { get; set; }
        public double AverageRating { get; set; }
        public int ReviewCount { get; set; }
    }
}
