using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;

namespace AppointmentBooking.API.Extensions
{
    public static class ClaimsPrincipalExtensions
    {
        public static bool TryGetUserId(this ClaimsPrincipal user, out int userId)
        {
            var claim = user.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? user.FindFirstValue(JwtRegisteredClaimNames.Sub);

            return int.TryParse(claim, out userId);
        }

        public static bool IsAdmin(this ClaimsPrincipal user) => user.IsInRole("Admin");
    }
}
