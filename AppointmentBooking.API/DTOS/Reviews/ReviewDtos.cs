using System.ComponentModel.DataAnnotations;
using AppointmentBooking.API.DTOS.Common;

namespace AppointmentBooking.API.DTOS.Reviews
{
    public class CreateReviewRequest
    {
        [Range(1, 5)]
        public int Rating { get; set; }

        [MaxLength(1500)]
        public string? Comment { get; set; }
    }

    public class ReviewDto
    {
        public int Id { get; set; }
        public int AppointmentId { get; set; }
        public int CustomerUserId { get; set; }
        public string CustomerName { get; set; } = string.Empty;
        public string? CustomerPhotoUrl { get; set; }
        public int ProviderProfileId { get; set; }
        public int Rating { get; set; }
        public string? Comment { get; set; }
        public DateTime CreatedAtUtc { get; set; }
    }

    public class ProviderReviewsResponse : PagedResponse<ReviewDto>
    {
        public int ProviderProfileId { get; set; }
        public double AverageRating { get; set; }
    }
}
