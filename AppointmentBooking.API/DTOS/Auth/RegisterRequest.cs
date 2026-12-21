using System.ComponentModel.DataAnnotations;

namespace AppointmentBooking.API.DTOS.Auth
{
    public class RegisterRequest
    {
        [Required]
        [MaxLength(150)]
        public string Name { get; set; } = string.Empty;

        [Required]
        [EmailAddress]
        [MaxLength(255)]
        public string Email { get; set; } = string.Empty;

        [Required]
        [MinLength(8)]
        [MaxLength(128)]
        public string Password { get; set; } = string.Empty;

        [RegularExpression("^(?i)(Customer|Provider)$", ErrorMessage = "Role must be either 'Customer' or 'Provider'.")]
        public string Role { get; set; } = "Customer";
    }
}
