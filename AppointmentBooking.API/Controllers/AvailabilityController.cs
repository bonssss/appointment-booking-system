using AppointmentBooking.API.DTOS.Appointments;
using AppointmentBooking.API.DTOS.Availability;
using AppointmentBooking.API.Extensions;
using AppointmentBooking.API.Services.AppointmentServices;
using AppointmentBooking.API.Services.AvailabilityServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppointmentBooking.API.Controllers
{
    [ApiController]
    [Route("api/v1")]
    public class AvailabilityController : ControllerBase
    {
        private readonly IAvailabilityService _availabilityService;
        private readonly IAppointmentService _appointmentService;

        public AvailabilityController(IAvailabilityService availabilityService, IAppointmentService appointmentService)
        {
            _availabilityService = availabilityService;
            _appointmentService = appointmentService;
        }

        [HttpGet("providers/{id:int}/available-slots")]
        [AllowAnonymous]
        [ProducesResponseType(typeof(AvailableSlotsResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetAvailableSlots(int id, [FromQuery] int serviceId, [FromQuery] DateOnly date)
        {
            var (slots, error, statusCode) = await _appointmentService.GetAvailableSlotsAsync(id, serviceId, date);
            return slots is null ? Problem(detail: error, statusCode: statusCode) : Ok(slots);
        }

        [HttpGet("providers/{id:int}/availability-summary")]
        [AllowAnonymous]
        [ProducesResponseType(typeof(AvailabilitySummaryResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetAvailabilitySummary(int id, [FromQuery] int serviceId, [FromQuery] DateOnly? from, [FromQuery] int days = 14)
        {
            var (summary, error, statusCode) = await _appointmentService.GetAvailabilitySummaryAsync(id, serviceId, from, days);
            return summary is null ? Problem(detail: error, statusCode: statusCode) : Ok(summary);
        }

        [HttpGet("providers/{id:int}/availability")]
        [AllowAnonymous]
        [ProducesResponseType(typeof(ProviderScheduleDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetProviderAvailability(int id)
        {
            int? viewerUserId = User.TryGetUserId(out var uid) ? uid : null;
            var schedule = await _availabilityService.GetProviderScheduleAsync(id, viewerUserId, User.IsAdmin());
            return schedule is null ? NotFound() : Ok(schedule);
        }

        [HttpPost("availability")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(typeof(WeeklyAvailabilityDto), StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> CreateAvailability([FromBody] CreateAvailabilityRequest request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (availability, error, statusCode) = await _availabilityService.CreateAvailabilityAsync(userId, request);
            if (availability is null)
            {
                return Problem(detail: error, statusCode: statusCode);
            }

            return StatusCode(StatusCodes.Status201Created, availability);
        }

        [HttpPut("availability/{id:int}")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(typeof(WeeklyAvailabilityDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> UpdateAvailability(int id, [FromBody] UpdateAvailabilityRequest request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (availability, error, statusCode) = await _availabilityService.UpdateAvailabilityAsync(userId, User.IsAdmin(), id, request);
            if (availability is null)
            {
                return Problem(detail: error, statusCode: statusCode);
            }

            return Ok(availability);
        }

        [HttpDelete("availability/{id:int}")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DeleteAvailability(int id)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (success, error, statusCode) = await _availabilityService.DeleteAvailabilityAsync(userId, User.IsAdmin(), id);
            return success ? NoContent() : Problem(detail: error, statusCode: statusCode);
        }

        [HttpPost("blocked-times")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(typeof(BlockedTimeDto), StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        public async Task<IActionResult> CreateBlockedTime([FromBody] CreateBlockedTimeRequest request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (blockedTime, error, statusCode) = await _availabilityService.CreateBlockedTimeAsync(userId, request);
            if (blockedTime is null)
            {
                return Problem(detail: error, statusCode: statusCode);
            }

            return StatusCode(StatusCodes.Status201Created, blockedTime);
        }

        [HttpDelete("blocked-times/{id:int}")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DeleteBlockedTime(int id)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (success, error, statusCode) = await _availabilityService.DeleteBlockedTimeAsync(userId, User.IsAdmin(), id);
            return success ? NoContent() : Problem(detail: error, statusCode: statusCode);
        }
    }
}
