using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.DTOS.Services;
using AppointmentBooking.API.Extensions;
using AppointmentBooking.API.Services.CatalogServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppointmentBooking.API.Controllers
{
    [ApiController]
    [Route("api/v1/services")]
    public class ServicesController : ControllerBase
    {
        private readonly IServiceCatalogService _catalogService;

        public ServicesController(IServiceCatalogService catalogService)
        {
            _catalogService = catalogService;
        }

        [HttpGet]
        [AllowAnonymous]
        [ProducesResponseType(typeof(PagedResponse<ServiceDto>), StatusCodes.Status200OK)]
        public async Task<IActionResult> GetServices(
            [FromQuery] string? search,
            [FromQuery] int? categoryId,
            [FromQuery] int? providerId,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20)
        {
            int? viewerUserId = User.TryGetUserId(out var uid) ? uid : null;
            var result = await _catalogService.GetServicesAsync(
                search, categoryId, providerId, page, pageSize, viewerUserId, User.IsAdmin());
            return Ok(result);
        }

        [HttpGet("{id:int}")]
        [AllowAnonymous]
        [ProducesResponseType(typeof(ServiceDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetServiceById(int id)
        {
            var service = await _catalogService.GetServiceByIdAsync(id);
            return service is null ? NotFound() : Ok(service);
        }

        [HttpPost]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(typeof(ServiceDto), StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        public async Task<IActionResult> CreateService([FromBody] CreateServiceRequest request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (service, error, statusCode) = await _catalogService.CreateServiceAsync(userId, request);
            if (service is null)
            {
                return Problem(detail: error, statusCode: statusCode);
            }

            return CreatedAtAction(nameof(GetServiceById), new { id = service.Id }, service);
        }

        [HttpPut("{id:int}")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(typeof(ServiceDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> UpdateService(int id, [FromBody] UpdateServiceRequest request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (service, error, statusCode) = await _catalogService.UpdateServiceAsync(userId, User.IsAdmin(), id, request);
            if (service is null)
            {
                return Problem(detail: error, statusCode: statusCode);
            }

            return Ok(service);
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DeleteService(int id)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (success, error, statusCode) = await _catalogService.DeleteServiceAsync(userId, User.IsAdmin(), id);
            return success ? NoContent() : Problem(detail: error, statusCode: statusCode);
        }
    }
}
