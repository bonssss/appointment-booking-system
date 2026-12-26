using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.DTOS.Providers;
using AppointmentBooking.API.Extensions;
using AppointmentBooking.API.Services.ProviderServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppointmentBooking.API.Controllers
{
    [ApiController]
    [Route("api/v1/providers")]
    public class ProvidersController : ControllerBase
    {
        private readonly IProviderService _providerService;

        public ProvidersController(IProviderService providerService)
        {
            _providerService = providerService;
        }

        [HttpGet]
        [AllowAnonymous]
        [ProducesResponseType(typeof(PagedResponse<ProviderProfileDto>), StatusCodes.Status200OK)]
        public async Task<IActionResult> GetProviders([FromQuery] string? search, [FromQuery] int? categoryId, [FromQuery] string? sort, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        {
            var result = await _providerService.GetProvidersAsync(search, categoryId, sort, page, pageSize);
            return Ok(result);
        }

        [HttpGet("me")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(typeof(ProviderProfileDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetMyProfile()
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var profile = await _providerService.GetMyProfileAsync(userId);
            return profile is null ? NotFound() : Ok(profile);
        }

        [HttpGet("{id:int}")]
        [AllowAnonymous]
        [ProducesResponseType(typeof(ProviderProfileDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetProviderById(int id)
        {
            var provider = await _providerService.GetProviderByIdAsync(id);
            return provider is null ? NotFound() : Ok(provider);
        }

        [HttpPost("profile")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(typeof(ProviderProfileDto), StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> CreateProfile([FromBody] UpsertProviderProfileRequest request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (profile, error, statusCode) = await _providerService.CreateProfileAsync(userId, request);
            if (profile is null)
            {
                return Problem(detail: error, statusCode: statusCode);
            }

            return CreatedAtAction(nameof(GetProviderById), new { id = profile.Id }, profile);
        }

        [HttpPut("me")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(typeof(ProviderProfileDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> UpdateMyProfile([FromBody] UpsertProviderProfileRequest request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (profile, error, statusCode) = await _providerService.UpdateMyProfileAsync(userId, request);
            if (profile is null)
            {
                return Problem(detail: error, statusCode: statusCode);
            }

            return Ok(profile);
        }
    }
}
