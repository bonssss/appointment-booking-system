using System.ComponentModel.DataAnnotations;

namespace AppointmentBooking.API.DTOS.Auth
{
    public class GoogleRoleRequest
    {
        [Required]
        public string IdToken { get; set; } = string.Empty;

        [Required]
        [RegularExpression("^(?i)(Customer|Provider)$", ErrorMessage = "Role must be either 'Customer' or 'Provider'.")]
        public string Role { get; set; } = "Customer";
    }
}
