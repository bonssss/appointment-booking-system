using AppointmentBooking.API.DTOS.Reviews;
using AppointmentBooking.API.Extensions;
using AppointmentBooking.API.Services.ReviewServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppointmentBooking.API.Controllers
{
    [ApiController]
    [Route("api/v1")]
    public class ReviewsController : ControllerBase
    {
        private readonly IReviewService _reviewService;

        public ReviewsController(IReviewService reviewService)
        {
            _reviewService = reviewService;
        }

        [HttpPost("appointments/{id:int}/review")]
        [Authorize(Roles = "Customer,Admin")]
        [ProducesResponseType(typeof(ReviewDto), StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> CreateReview(int id, [FromBody] CreateReviewRequest request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (review, error, statusCode) = await _reviewService.CreateReviewAsync(userId, User.IsAdmin(), id, request);
            if (review is null)
            {
                return Problem(detail: error, statusCode: statusCode);
            }

            return StatusCode(StatusCodes.Status201Created, review);
        }

        [HttpGet("providers/{id:int}/reviews")]
        [AllowAnonymous]
        [ProducesResponseType(typeof(ProviderReviewsResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetProviderReviews(int id, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        {
            var result = await _reviewService.GetProviderReviewsAsync(id, page, pageSize);
            return result is null ? NotFound() : Ok(result);
        }
    }
}
