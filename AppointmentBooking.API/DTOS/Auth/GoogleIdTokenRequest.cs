using System.ComponentModel.DataAnnotations;

namespace AppointmentBooking.API.DTOS.Auth
{
    public class GoogleIdTokenRequest
    {
        [Required]
        public string IdToken { get; set; } = string.Empty;
    }
}
