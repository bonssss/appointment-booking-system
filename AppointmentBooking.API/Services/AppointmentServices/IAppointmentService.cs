using AppointmentBooking.API.DTOS.Appointments;
using AppointmentBooking.API.DTOS.Common;

namespace AppointmentBooking.API.Services.AppointmentServices
{
    public interface IAppointmentService
    {
        Task<(AvailableSlotsResponse? Slots, string? Error, int StatusCode)> GetAvailableSlotsAsync(int providerId, int serviceId, DateOnly date);
        Task<(AvailabilitySummaryResponse? Summary, string? Error, int StatusCode)> GetAvailabilitySummaryAsync(int providerId, int serviceId, DateOnly? from, int days);
        Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> CreateAppointmentAsync(int customerUserId, CreateAppointmentRequest request);
        Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> GetAppointmentByIdAsync(int userId, bool isAdmin, int id);
        Task<PagedResponse<AppointmentDto>> GetCustomerAppointmentsAsync(int customerUserId, string? status, int page, int pageSize);
        Task<PagedResponse<AppointmentDto>> GetProviderAppointmentsAsync(int providerUserId, string? status, int page, int pageSize);

        Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> ConfirmAsync(int providerUserId, bool isAdmin, int id, string? reason);
        Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> RejectAsync(int providerUserId, bool isAdmin, int id, string? reason);
        Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> CompleteAsync(int providerUserId, bool isAdmin, int id, string? reason);
        Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> NoShowAsync(int providerUserId, bool isAdmin, int id, string? reason);
        Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> CancelAsync(int userId, bool isAdmin, int id, string? reason);
        Task<(AppointmentDto? Appointment, string? Error, int StatusCode)> RescheduleAsync(int userId, bool isAdmin, int id, RescheduleAppointmentRequest request);
    }
}
