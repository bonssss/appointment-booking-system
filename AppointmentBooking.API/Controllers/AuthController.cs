using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using AppointmentBooking.API.DTOS.Auth;
using AppointmentBooking.API.Extensions;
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
        private readonly IPasswordResetService _passwordResetService;

        public AuthController(IAuthServices authServices, IPasswordResetService passwordResetService)
        {
            _authServices = authServices;
            _passwordResetService = passwordResetService;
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

        [HttpPost("auth/google")]
        [AllowAnonymous]
        [ProducesResponseType(typeof(AuthResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
        public async Task<IActionResult> GoogleSignIn([FromBody] GoogleIdTokenRequest request)
        {
            var (response, error, statusCode) = await _authServices.GoogleSignInAsync(request.IdToken);
            return response is null ? Problem(detail: error, statusCode: statusCode) : Ok(response);
        }

        [HttpPost("auth/google/role")]
        [AllowAnonymous]
        [ProducesResponseType(typeof(AuthResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> CompleteGoogleRole([FromBody] GoogleRoleRequest request)
        {
            var (response, error, statusCode) = await _authServices.CompleteGoogleRoleAsync(request.IdToken, request.Role);
            return response is null ? Problem(detail: error, statusCode: statusCode) : Ok(response);
        }

        [HttpPost("auth/forgot-password")]
        [AllowAnonymous]
        [ProducesResponseType(StatusCodes.Status202Accepted)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
        public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request)
        {
            var (error, statusCode) = await _passwordResetService.RequestResetAsync(request.Email);
            return error is null
                ? Accepted(new { message = "If an account uses this email, a reset link is on its way." })
                : Problem(detail: error, statusCode: statusCode);
        }

        [HttpPost("auth/reset-password")]
        [AllowAnonymous]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request)
        {
            var (error, statusCode) = await _passwordResetService.ResetAsync(request.Token, request.Password);
            return error is null ? NoContent() : Problem(detail: error, statusCode: statusCode);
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
        [DisableRateLimiting]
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

        [HttpPut("users/me")]
        [Authorize]
        [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> UpdateCurrentUser([FromBody] UpdateUserRequest request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (user, error, statusCode) = await _authServices.UpdateCurrentUserAsync(userId, request);
            return user is null ? Problem(detail: error, statusCode: statusCode) : Ok(user);
        }
    }
}
