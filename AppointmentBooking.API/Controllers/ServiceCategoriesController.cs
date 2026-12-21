using AppointmentBooking.API.DTOS.Services;
using AppointmentBooking.API.Services.CatalogServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppointmentBooking.API.Controllers
{
    [ApiController]
    [Route("api/v1/service-categories")]
    public class ServiceCategoriesController : ControllerBase
    {
        private readonly IServiceCatalogService _catalogService;

        public ServiceCategoriesController(IServiceCatalogService catalogService)
        {
            _catalogService = catalogService;
        }

        [HttpGet]
        [AllowAnonymous]
        [ProducesResponseType(typeof(IReadOnlyList<ServiceCategoryDto>), StatusCodes.Status200OK)]
        public async Task<IActionResult> GetCategories([FromQuery] bool includeInactive = false)
        {
            var categories = await _catalogService.GetCategoriesAsync(includeInactive && User.IsInRole("Admin"));
            return Ok(categories);
        }

        [HttpPost]
        [Authorize(Roles = "Admin,Provider")]
        [ProducesResponseType(typeof(ServiceCategoryDto), StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> CreateCategory([FromBody] CreateCategoryRequest request)
        {
            var (category, error, statusCode) = await _catalogService.CreateCategoryAsync(request);
            if (category is null)
            {
                return Problem(detail: error, statusCode: statusCode);
            }

            return StatusCode(StatusCodes.Status201Created, category);
        }

        [HttpPut("{id:int}")]
        [Authorize(Roles = "Admin")]
        [ProducesResponseType(typeof(ServiceCategoryDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> UpdateCategory(int id, [FromBody] UpdateCategoryRequest request)
        {
            var (category, error, statusCode) = await _catalogService.UpdateCategoryAsync(id, request);
            if (category is null)
            {
                return Problem(detail: error, statusCode: statusCode);
            }

            return Ok(category);
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = "Admin")]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DeleteCategory(int id)
        {
            var (success, error, statusCode) = await _catalogService.DeleteCategoryAsync(id);
            return success ? NoContent() : Problem(detail: error, statusCode: statusCode);
        }
    }
}
