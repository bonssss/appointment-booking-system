using AppointmentBooking.API.DTOS.Availability;

namespace AppointmentBooking.API.Services.AvailabilityServices
{
    public interface IAvailabilityService
    {
        Task<ProviderScheduleDto?> GetProviderScheduleAsync(int providerId, int? viewerUserId = null, bool isAdmin = false);
        Task<(WeeklyAvailabilityDto? Availability, string? Error, int StatusCode)> CreateAvailabilityAsync(int userId, CreateAvailabilityRequest request);
        Task<(WeeklyAvailabilityDto? Availability, string? Error, int StatusCode)> UpdateAvailabilityAsync(int userId, bool isAdmin, int id, UpdateAvailabilityRequest request);
        Task<(bool Success, string? Error, int StatusCode)> DeleteAvailabilityAsync(int userId, bool isAdmin, int id);
        Task<(BlockedTimeDto? BlockedTime, string? Error, int StatusCode)> CreateBlockedTimeAsync(int userId, CreateBlockedTimeRequest request);
        Task<(bool Success, string? Error, int StatusCode)> DeleteBlockedTimeAsync(int userId, bool isAdmin, int id);
    }
}
