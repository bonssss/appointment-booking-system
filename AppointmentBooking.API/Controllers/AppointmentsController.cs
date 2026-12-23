using AppointmentBooking.API.DTOS.Appointments;
using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.Extensions;
using AppointmentBooking.API.Services.AppointmentServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppointmentBooking.API.Controllers
{
    [ApiController]
    [Route("api/v1")]
    [Authorize]
    public class AppointmentsController : ControllerBase
    {
        private readonly IAppointmentService _appointmentService;

        public AppointmentsController(IAppointmentService appointmentService)
        {
            _appointmentService = appointmentService;
        }

        [HttpPost("appointments")]
        [Authorize(Roles = "Customer,Admin")]
        [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> CreateAppointment([FromBody] CreateAppointmentRequest request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (appointment, error, statusCode) = await _appointmentService.CreateAppointmentAsync(userId, request);
            if (appointment is null)
            {
                return Problem(detail: error, statusCode: statusCode);
            }

            return CreatedAtAction(nameof(GetAppointmentById), new { id = appointment.Id }, appointment);
        }

        [HttpGet("appointments/{id:int}")]
        [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetAppointmentById(int id)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (appointment, error, statusCode) = await _appointmentService.GetAppointmentByIdAsync(userId, User.IsAdmin(), id);
            return appointment is null ? Problem(detail: error, statusCode: statusCode) : Ok(appointment);
        }

        [HttpGet("appointments/mine")]
        [Authorize(Roles = "Customer,Admin")]
        [ProducesResponseType(typeof(PagedResponse<AppointmentDto>), StatusCodes.Status200OK)]
        public async Task<IActionResult> GetMyAppointments([FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var result = await _appointmentService.GetCustomerAppointmentsAsync(userId, status, page, pageSize);
            return Ok(result);
        }

        [HttpGet("provider/appointments")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(typeof(PagedResponse<AppointmentDto>), StatusCodes.Status200OK)]
        public async Task<IActionResult> GetProviderAppointments([FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var result = await _appointmentService.GetProviderAppointmentsAsync(userId, status, page, pageSize);
            return Ok(result);
        }

        [HttpPost("appointments/{id:int}/confirm")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> Confirm(int id, [FromBody] StatusChangeReasonRequest? request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (appointment, error, statusCode) = await _appointmentService.ConfirmAsync(userId, User.IsAdmin(), id, request?.Reason);
            return appointment is null ? Problem(detail: error, statusCode: statusCode) : Ok(appointment);
        }

        [HttpPost("appointments/{id:int}/reject")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> Reject(int id, [FromBody] StatusChangeReasonRequest? request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (appointment, error, statusCode) = await _appointmentService.RejectAsync(userId, User.IsAdmin(), id, request?.Reason);
            return appointment is null ? Problem(detail: error, statusCode: statusCode) : Ok(appointment);
        }

        [HttpPost("appointments/{id:int}/complete")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> Complete(int id, [FromBody] StatusChangeReasonRequest? request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (appointment, error, statusCode) = await _appointmentService.CompleteAsync(userId, User.IsAdmin(), id, request?.Reason);
            return appointment is null ? Problem(detail: error, statusCode: statusCode) : Ok(appointment);
        }

        [HttpPost("appointments/{id:int}/no-show")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> NoShow(int id, [FromBody] StatusChangeReasonRequest? request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (appointment, error, statusCode) = await _appointmentService.NoShowAsync(userId, User.IsAdmin(), id, request?.Reason);
            return appointment is null ? Problem(detail: error, statusCode: statusCode) : Ok(appointment);
        }

        [HttpPost("appointments/{id:int}/cancel")]
        [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> Cancel(int id, [FromBody] StatusChangeReasonRequest? request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (appointment, error, statusCode) = await _appointmentService.CancelAsync(userId, User.IsAdmin(), id, request?.Reason);
            return appointment is null ? Problem(detail: error, statusCode: statusCode) : Ok(appointment);
        }

        [HttpPost("appointments/{id:int}/reschedule")]
        [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<IActionResult> Reschedule(int id, [FromBody] RescheduleAppointmentRequest request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (appointment, error, statusCode) = await _appointmentService.RescheduleAsync(userId, User.IsAdmin(), id, request);
            return appointment is null
                ? Problem(detail: error, statusCode: statusCode)
                : CreatedAtAction(nameof(GetAppointmentById), new { id = appointment.Id }, appointment);
        }
    }
}
