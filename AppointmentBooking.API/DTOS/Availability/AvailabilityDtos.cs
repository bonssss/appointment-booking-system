using System.ComponentModel.DataAnnotations;

namespace AppointmentBooking.API.DTOS.Availability
{
    public class CreateAvailabilityRequest
    {
        [Range(0, 6)]
        public int DayOfWeek { get; set; }

        [Required]
        public TimeSpan StartLocalTime { get; set; }

        [Required]
        public TimeSpan EndLocalTime { get; set; }

        public DateTime? EffectiveFrom { get; set; }
        public DateTime? EffectiveTo { get; set; }
    }

    public class UpdateAvailabilityRequest
    {
        [Range(0, 6)]
        public int DayOfWeek { get; set; }

        [Required]
        public TimeSpan StartLocalTime { get; set; }

        [Required]
        public TimeSpan EndLocalTime { get; set; }

        public DateTime? EffectiveFrom { get; set; }
        public DateTime? EffectiveTo { get; set; }
    }

    public class WeeklyAvailabilityDto
    {
        public int Id { get; set; }
        public int ProviderProfileId { get; set; }
        public int DayOfWeek { get; set; }
        public TimeSpan StartLocalTime { get; set; }
        public TimeSpan EndLocalTime { get; set; }
        public DateTime? EffectiveFrom { get; set; }
        public DateTime? EffectiveTo { get; set; }
    }

    public class CreateBlockedTimeRequest
    {
        [Required]
        public DateTime StartAtUtc { get; set; }

        [Required]
        public DateTime EndAtUtc { get; set; }

        [MaxLength(250)]
        public string? Reason { get; set; }
    }

    public class BlockedTimeDto
    {
        public int Id { get; set; }
        public int ProviderProfileId { get; set; }
        public DateTime StartAtUtc { get; set; }
        public DateTime EndAtUtc { get; set; }
        public string? Reason { get; set; }
        public DateTime CreatedAtUtc { get; set; }
    }

    public class ProviderScheduleDto
    {
        public int ProviderProfileId { get; set; }
        public string TimeZoneId { get; set; } = "UTC";
        public IReadOnlyList<WeeklyAvailabilityDto> WeeklyAvailability { get; set; } = [];
        public IReadOnlyList<BlockedTimeDto> BlockedTimes { get; set; } = [];
    }
}
