using AppointmentBooking.API.DTOS.Reviews;

namespace AppointmentBooking.API.Services.ReviewServices
{
    public interface IReviewService
    {
        Task<(ReviewDto? Review, string? Error, int StatusCode)> CreateReviewAsync(int customerUserId, bool isAdmin, int appointmentId, CreateReviewRequest request);
        Task<ProviderReviewsResponse?> GetProviderReviewsAsync(int providerId, int page, int pageSize);
    }
}
