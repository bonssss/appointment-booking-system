using System.ComponentModel.DataAnnotations;

namespace AppointmentBooking.API.DTOS.Auth
{
    public class RefreshTokenRequest
    {
        [Required]
        public string RefreshToken { get; set; } = string.Empty;
    }
}
