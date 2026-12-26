using AppointmentBooking.API.DTOS.Admin;
using AppointmentBooking.API.DTOS.Auth;
using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.DTOS.Providers;
using AppointmentBooking.API.Extensions;
using AppointmentBooking.API.Services.AdminServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppointmentBooking.API.Controllers
{
    [ApiController]
    [Route("api/v1/admin")]
    [Authorize(Roles = "Admin")]
    public class AdminController : ControllerBase
    {
        private readonly IAdminService _adminService;

        public AdminController(IAdminService adminService)
        {
            _adminService = adminService;
        }

        [HttpGet("users")]
        [ProducesResponseType(typeof(PagedResponse<UserDto>), StatusCodes.Status200OK)]
        public async Task<IActionResult> GetUsers(
            [FromQuery] string? search,
            [FromQuery] string? role,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20)
        {
            return Ok(await _adminService.GetUsersAsync(search, role, page, pageSize));
        }

        [HttpPatch("users/{id:int}/role")]
        [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> UpdateUserRole(int id, [FromBody] UpdateUserRoleRequest request)
        {
            if (!User.TryGetUserId(out var adminUserId))
            {
                return Unauthorized();
            }

            var (user, error, statusCode) = await _adminService.UpdateUserRoleAsync(adminUserId, id, request.Role);
            return user is null ? Problem(detail: error, statusCode: statusCode) : Ok(user);
        }

        [HttpPatch("users/{id:int}/status")]
        [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> UpdateUserStatus(int id, [FromBody] UpdateUserStatusRequest request)
        {
            if (!User.TryGetUserId(out var adminUserId))
            {
                return Unauthorized();
            }

            var (user, error, statusCode) = await _adminService.UpdateUserStatusAsync(adminUserId, id, request.IsActive);
            return user is null ? Problem(detail: error, statusCode: statusCode) : Ok(user);
        }

        [HttpGet("providers")]
        [ProducesResponseType(typeof(PagedResponse<ProviderProfileDto>), StatusCodes.Status200OK)]
        public async Task<IActionResult> GetAllProviders([FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        {
            return Ok(await _adminService.GetAllProvidersAsync(page, pageSize));
        }

        [HttpPatch("providers/{id:int}/approval")]
        [ProducesResponseType(typeof(ProviderProfileDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> UpdateProviderApproval(int id, [FromBody] UpdateProviderApprovalRequest request)
        {
            if (!User.TryGetUserId(out var adminUserId))
            {
                return Unauthorized();
            }

            var (provider, error, statusCode) = await _adminService.UpdateProviderApprovalAsync(adminUserId, id, request.IsApproved);
            return provider is null ? Problem(detail: error, statusCode: statusCode) : Ok(provider);
        }

        [HttpGet("reviews")]
        [ProducesResponseType(typeof(PagedResponse<AdminReviewDto>), StatusCodes.Status200OK)]
        public async Task<IActionResult> GetReviews(
            [FromQuery] string? search,
            [FromQuery] bool? isVisible,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20)
        {
            return Ok(await _adminService.GetReviewsAsync(search, isVisible, page, pageSize));
        }

        [HttpPatch("reviews/{id:int}/visibility")]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> UpdateReviewVisibility(int id, [FromBody] UpdateReviewVisibilityRequest request)
        {
            if (!User.TryGetUserId(out var adminUserId))
            {
                return Unauthorized();
            }

            var (success, error, statusCode) = await _adminService.UpdateReviewVisibilityAsync(adminUserId, id, request.IsVisible, request.Reason);
            return success ? NoContent() : Problem(detail: error, statusCode: statusCode);
        }

        [HttpGet("audit-log")]
        [ProducesResponseType(typeof(PagedResponse<AuditEntryDto>), StatusCodes.Status200OK)]
        public async Task<IActionResult> GetAuditLog([FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        {
            return Ok(await _adminService.GetAuditLogAsync(page, pageSize));
        }
    }
}
