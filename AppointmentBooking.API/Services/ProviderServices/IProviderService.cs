using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.DTOS.Providers;

namespace AppointmentBooking.API.Services.ProviderServices
{
    public interface IProviderService
    {
        Task<PagedResponse<ProviderProfileDto>> GetProvidersAsync(string? search, int? categoryId, string? sort, int page, int pageSize);
        Task<ProviderProfileDto?> GetProviderByIdAsync(int id);
        Task<ProviderProfileDto?> GetMyProfileAsync(int userId);
        Task<(ProviderProfileDto? Profile, string? Error, int StatusCode)> CreateProfileAsync(int userId, UpsertProviderProfileRequest request);
        Task<(ProviderProfileDto? Profile, string? Error, int StatusCode)> UpdateMyProfileAsync(int userId, UpsertProviderProfileRequest request);
    }
}
