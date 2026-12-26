using System.ComponentModel.DataAnnotations;

namespace AppointmentBooking.API.DTOS.Appointments
{
    public class AvailableSlotDto
    {
        public DateTime StartAtUtc { get; set; }
        public DateTime EndAtUtc { get; set; }
        public DateTime StartLocal { get; set; }
        public DateTime EndLocal { get; set; }
    }

    public class AvailableSlotsResponse
    {
        public int ProviderProfileId { get; set; }
        public int ServiceId { get; set; }
        public int DurationMinutes { get; set; }
        public string TimeZoneId { get; set; } = "UTC";
        public DateOnly Date { get; set; }
        public IReadOnlyList<AvailableSlotDto> Slots { get; set; } = [];
    }

    public class DayAvailabilityDto
    {
        public DateOnly Date { get; set; }
        public int OpenSlots { get; set; }
    }

    public class AvailabilitySummaryResponse
    {
        public int ProviderProfileId { get; set; }
        public int ServiceId { get; set; }
        public string TimeZoneId { get; set; } = "UTC";
        public IReadOnlyList<DayAvailabilityDto> Days { get; set; } = [];

        /// <summary>Earliest open slot in the requested range, or null when fully booked.</summary>
        public AvailableSlotDto? NextAvailable { get; set; }
    }

    public class CreateAppointmentRequest
    {
        [Required]
        public int ServiceId { get; set; }

        [Required]
        public DateTime StartAtUtc { get; set; }

        [MaxLength(1000)]
        public string? CustomerNote { get; set; }
    }

    public class RescheduleAppointmentRequest
    {
        [Required]
        public DateTime NewStartAtUtc { get; set; }

        [MaxLength(500)]
        public string? Reason { get; set; }
    }

    public class StatusChangeReasonRequest
    {
        [MaxLength(500)]
        public string? Reason { get; set; }
    }

    public class AppointmentStatusHistoryDto
    {
        public int Id { get; set; }
        public string? OldStatus { get; set; }
        public string NewStatus { get; set; } = string.Empty;
        public int ChangedByUserId { get; set; }
        public DateTime ChangedAtUtc { get; set; }
        public string? Reason { get; set; }
    }

    public class AppointmentDto
    {
        public int Id { get; set; }
        public string PublicReference { get; set; } = string.Empty;
        public int CustomerUserId { get; set; }
        public string CustomerName { get; set; } = string.Empty;
        public string? CustomerPhotoUrl { get; set; }
        public int ProviderProfileId { get; set; }
        public string ProviderDisplayName { get; set; } = string.Empty;
        public string? ProviderPhotoUrl { get; set; }
        public int ServiceId { get; set; }
        public string ServiceNameSnapshot { get; set; } = string.Empty;
        public int DurationMinutesSnapshot { get; set; }
        public decimal? PriceSnapshot { get; set; }
        public DateTime StartAtUtc { get; set; }
        public DateTime EndAtUtc { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? CustomerNote { get; set; }
        public DateTime CreatedAtUtc { get; set; }
        public DateTime UpdatedAtUtc { get; set; }
        public string ProviderTimeZoneId { get; set; } = "UTC";

        /// <summary>Until when the customer can cancel or move the appointment once it is confirmed.</summary>
        public DateTime CustomerChangeDeadlineUtc { get; set; }
        public bool HasReview { get; set; }
        public IReadOnlyList<AppointmentStatusHistoryDto>? StatusHistory { get; set; }
    }
}
