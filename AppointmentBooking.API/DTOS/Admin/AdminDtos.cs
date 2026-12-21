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
}
