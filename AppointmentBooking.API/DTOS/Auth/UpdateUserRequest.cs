using System.ComponentModel.DataAnnotations;

namespace AppointmentBooking.API.DTOS.Auth
{
    public class UpdateUserRequest
    {
        [Required]
        [MaxLength(150)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(30)]
        public string? PhoneNumber { get; set; }
    }
}
