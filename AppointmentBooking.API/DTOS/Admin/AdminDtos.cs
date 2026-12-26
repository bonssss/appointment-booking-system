using System.ComponentModel.DataAnnotations;

namespace AppointmentBooking.API.DTOS.Admin
{
    public class UpdateUserRoleRequest
    {
        [Required]
        public string Role { get; set; } = string.Empty;
    }

    public class UpdateUserStatusRequest
    {
        public bool IsActive { get; set; }
    }

    public class UpdateProviderApprovalRequest
    {
        public bool IsApproved { get; set; }
    }

    public class UpdateReviewVisibilityRequest
    {
        public bool IsVisible { get; set; }

        [MaxLength(500)]
        public string? Reason { get; set; }
    }

    public class AdminReviewDto
    {
        public int Id { get; set; }
        public string CustomerName { get; set; } = string.Empty;
        public string? CustomerPhotoUrl { get; set; }
        public int ProviderProfileId { get; set; }
        public string ProviderDisplayName { get; set; } = string.Empty;
        public int Rating { get; set; }
        public string? Comment { get; set; }
        public bool IsVisible { get; set; }
        public DateTime CreatedAtUtc { get; set; }
    }

    public class AuditEntryDto
    {
        public int Id { get; set; }
        public string AdminName { get; set; } = string.Empty;
        public string Action { get; set; } = string.Empty;
        public string TargetType { get; set; } = string.Empty;
        public int TargetId { get; set; }
        public string TargetName { get; set; } = string.Empty;
        public string? Details { get; set; }
        public DateTime CreatedAtUtc { get; set; }
    }
}
