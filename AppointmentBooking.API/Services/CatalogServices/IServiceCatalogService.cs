using AppointmentBooking.API.DTOS.Common;
using AppointmentBooking.API.DTOS.Services;

namespace AppointmentBooking.API.Services.CatalogServices
{
    public interface IServiceCatalogService
    {
        Task<IReadOnlyList<ServiceCategoryDto>> GetCategoriesAsync(bool includeInactive);
        Task<(ServiceCategoryDto? Category, string? Error, int StatusCode)> CreateCategoryAsync(int adminUserId, CreateCategoryRequest request);
        Task<(ServiceCategoryDto? Category, string? Error, int StatusCode)> UpdateCategoryAsync(int adminUserId, int id, UpdateCategoryRequest request);
        Task<(bool Success, string? Error, int StatusCode)> DeleteCategoryAsync(int adminUserId, int id);

        Task<PagedResponse<ServiceDto>> GetServicesAsync(string? search, int? categoryId, int? providerId, int page, int pageSize, int? viewerUserId = null, bool isAdmin = false);
        Task<ServiceDto?> GetServiceByIdAsync(int id);
        Task<(ServiceDto? Service, string? Error, int StatusCode)> CreateServiceAsync(int userId, CreateServiceRequest request);
        Task<(ServiceDto? Service, string? Error, int StatusCode)> UpdateServiceAsync(int userId, bool isAdmin, int id, UpdateServiceRequest request);
        Task<(bool Success, string? Error, int StatusCode)> DeleteServiceAsync(int userId, bool isAdmin, int id);
    }
}
