using System.ComponentModel.DataAnnotations;

namespace AppointmentBooking.API.DTOS.Services
{
    public class CreateCategoryRequest
    {
        [Required]
        [MaxLength(120)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Description { get; set; }
    }

    public class UpdateCategoryRequest
    {
        [Required]
        [MaxLength(120)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(500)]
        public string? Description { get; set; }

        public bool IsActive { get; set; } = true;
    }

    public class ServiceCategoryDto
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public bool IsActive { get; set; }
    }

    public class CreateServiceRequest
    {
        [Required]
        public int ServiceCategoryId { get; set; }

        [Required]
        [MaxLength(150)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(2000)]
        public string? Description { get; set; }

        [Range(5, 480)]
        public int DurationMinutes { get; set; }

        [Range(0, 1000000)]
        public decimal? Price { get; set; }
    }

    public class UpdateServiceRequest
    {
        [Required]
        public int ServiceCategoryId { get; set; }

        [Required]
        [MaxLength(150)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(2000)]
        public string? Description { get; set; }

        [Range(5, 480)]
        public int DurationMinutes { get; set; }

        [Range(0, 1000000)]
        public decimal? Price { get; set; }

        public bool IsActive { get; set; } = true;
    }

    public class ServiceDto
    {
        public int Id { get; set; }
        public int ProviderProfileId { get; set; }
        public string ProviderDisplayName { get; set; } = string.Empty;
        public int ServiceCategoryId { get; set; }
        public string CategoryName { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int DurationMinutes { get; set; }
        public decimal? Price { get; set; }
        public string? ImageUrl { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAtUtc { get; set; }
        public DateTime UpdatedAtUtc { get; set; }
    }
}
