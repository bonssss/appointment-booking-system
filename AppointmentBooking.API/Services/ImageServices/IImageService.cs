namespace AppointmentBooking.API.Services.ImageServices
{
    public interface IImageService
    {
        Task<(string? Url, string? Error, int StatusCode)> SetUserPhotoAsync(int userId, IFormFile file, CancellationToken cancellationToken);
        Task<(string? Url, string? Error, int StatusCode)> SetProviderPhotoAsync(int userId, IFormFile file, CancellationToken cancellationToken);
        Task<(string? Url, string? Error, int StatusCode)> SetServiceImageAsync(int userId, bool isAdmin, int serviceId, IFormFile file, CancellationToken cancellationToken);
        Task<(bool Success, string? Error, int StatusCode)> RemoveUserPhotoAsync(int userId);
        Task<(bool Success, string? Error, int StatusCode)> RemoveProviderPhotoAsync(int userId);
        Task<(bool Success, string? Error, int StatusCode)> RemoveServiceImageAsync(int userId, bool isAdmin, int serviceId);
    }
}
