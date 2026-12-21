using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using AppointmentBooking.API.DTOS.Auth;
using AppointmentBooking.API.Services.AuthServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace AppointmentBooking.API.Controllers
{
    [ApiController]
    [Route("api/v1")]
    [EnableRateLimiting("auth")]
    public class AuthController : ControllerBase
    {
        private readonly IAuthServices _authServices;

        public AuthController(IAuthServices authServices)
        {
            _authServices = authServices;
        }

        [HttpPost("auth/register")]
        [AllowAnonymous]
        [ProducesResponseType(typeof(RegisterResponse), StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request)
        {
            var (response, error, statusCode) = await _authServices.RegisterAsync(request);
            if (response is null)
            {
                return Problem(detail: error, statusCode: statusCode);
            }

            return StatusCode(StatusCodes.Status201Created, response);
        }

        [HttpPost("auth/login")]
        [AllowAnonymous]
        [ProducesResponseType(typeof(AuthResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)
        {
            var (response, error, statusCode) = await _authServices.LoginAsync(request);
            if (response is null)
            {
                return Problem(detail: error, statusCode: statusCode);
            }

            return Ok(response);
        }

        [HttpPost("auth/refresh")]
        [AllowAnonymous]
        [ProducesResponseType(typeof(AuthResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        public async Task<IActionResult> Refresh([FromBody] RefreshTokenRequest request)
        {
            var (response, error, statusCode) = await _authServices.RefreshAsync(request.RefreshToken);
            if (response is null)
            {
                return Problem(detail: error, statusCode: statusCode);
            }

            return Ok(response);
        }

        [HttpPost("auth/logout")]
        [Authorize]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        public async Task<IActionResult> Logout([FromBody] RefreshTokenRequest request)
        {
            await _authServices.LogoutAsync(request.RefreshToken);
            return NoContent();
        }

        [HttpGet("users/me")]
        [Authorize]
        [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetCurrentUser()
        {
            var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);
            if (!int.TryParse(userIdClaim, out var userId))
            {
                return Unauthorized();
            }

            var user = await _authServices.GetCurrentUserAsync(userId);
            if (user is null)
            {
                return NotFound();
            }

            return Ok(user);
        }
    }
}
