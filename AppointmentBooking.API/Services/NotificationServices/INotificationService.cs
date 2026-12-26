using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.DTOS.Notifications;

namespace AppointmentBooking.API.Services.NotificationServices
{
    public interface INotificationService
    {
        Task CreateNotificationAsync(int userId, string type, string title, string message, int? relatedEntityId = null);
        Task<PagedResponse<NotificationDto>> GetMyNotificationsAsync(int userId, bool unreadOnly, int page, int pageSize);
        Task<(NotificationDto? Notification, string? Error, int StatusCode)> MarkAsReadAsync(int userId, int id);
        Task<int> MarkAllAsReadAsync(int userId);
    }
}
