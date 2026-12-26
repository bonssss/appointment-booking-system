using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.DTOS.Notifications;
using AppointmentBooking.API.Extensions;
using AppointmentBooking.API.Services.NotificationServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppointmentBooking.API.Controllers
{
    [ApiController]
    [Route("api/v1/notifications")]
    [Authorize]
    public class NotificationsController : ControllerBase
    {
        private readonly INotificationService _notificationService;

        public NotificationsController(INotificationService notificationService)
        {
            _notificationService = notificationService;
        }

        [HttpGet]
        [ProducesResponseType(typeof(PagedResponse<NotificationDto>), StatusCodes.Status200OK)]
        public async Task<IActionResult> GetMyNotifications(
            [FromQuery] bool unreadOnly = false,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var result = await _notificationService.GetMyNotificationsAsync(userId, unreadOnly, page, pageSize);
            return Ok(result);
        }

        [HttpPost("read-all")]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        public async Task<IActionResult> MarkAllAsRead()
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            await _notificationService.MarkAllAsReadAsync(userId);
            return NoContent();
        }

        [HttpPatch("{id:int}/read")]
        [ProducesResponseType(typeof(NotificationDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> MarkAsRead(int id)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (notification, error, statusCode) = await _notificationService.MarkAsReadAsync(userId, id);
            return notification is null ? Problem(detail: error, statusCode: statusCode) : Ok(notification);
        }
    }
}
