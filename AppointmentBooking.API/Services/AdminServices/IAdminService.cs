using AppointmentBooking.API.DTOS.Auth;
using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.DTOS.Providers;

namespace AppointmentBooking.API.Services.AdminServices
{
    public interface IAdminService
    {
        Task<PagedResponse<UserDto>> GetUsersAsync(string? search, string? role, int page, int pageSize);
        Task<(UserDto? User, string? Error, int StatusCode)> UpdateUserRoleAsync(int id, string role);
        Task<(UserDto? User, string? Error, int StatusCode)> UpdateUserStatusAsync(int id, bool isActive);
        Task<PagedResponse<ProviderProfileDto>> GetAllProvidersAsync(int page, int pageSize);
        Task<(ProviderProfileDto? Provider, string? Error, int StatusCode)> UpdateProviderApprovalAsync(int id, bool isApproved);
    }
}
