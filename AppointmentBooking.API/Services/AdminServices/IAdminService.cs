using AppointmentBooking.API.DTOS.Admin;
using AppointmentBooking.API.DTOS.Auth;
using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.DTOS.Providers;

namespace AppointmentBooking.API.Services.AdminServices
{
    public interface IAdminService
    {
        Task<PagedResponse<UserDto>> GetUsersAsync(string? search, string? role, int page, int pageSize);
        Task<(UserDto? User, string? Error, int StatusCode)> UpdateUserRoleAsync(int adminUserId, int id, string role);
        Task<(UserDto? User, string? Error, int StatusCode)> UpdateUserStatusAsync(int adminUserId, int id, bool isActive);
        Task<PagedResponse<ProviderProfileDto>> GetAllProvidersAsync(int page, int pageSize);
        Task<(ProviderProfileDto? Provider, string? Error, int StatusCode)> UpdateProviderApprovalAsync(int adminUserId, int id, bool isApproved);
        Task<PagedResponse<AdminReviewDto>> GetReviewsAsync(string? search, bool? isVisible, int page, int pageSize);
        Task<(bool Success, string? Error, int StatusCode)> UpdateReviewVisibilityAsync(int adminUserId, int id, bool isVisible, string? reason);
        Task<PagedResponse<AuditEntryDto>> GetAuditLogAsync(int page, int pageSize);
    }
}
