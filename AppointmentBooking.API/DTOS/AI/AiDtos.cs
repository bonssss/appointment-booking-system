using System.ComponentModel.DataAnnotations;

namespace AppointmentBooking.API.DTOS.AI
{
    public class AiMessageRequest
    {
        public int? ConversationId { get; set; }

        [Required]
        [MaxLength(2000)]
        public string Message { get; set; } = string.Empty;
    }

    public class AiSuggestedSlotDto
    {
        public int ProviderProfileId { get; set; }
        public string ProviderDisplayName { get; set; } = string.Empty;
        public int ServiceId { get; set; }
        public string ServiceName { get; set; } = string.Empty;
        public int DurationMinutes { get; set; }
        public decimal? Price { get; set; }
        public DateTime? StartAtUtc { get; set; }
        public DateTime? EndAtUtc { get; set; }
        public string? TimeZoneId { get; set; }
    }

    public class AiMessageResponse
    {
        public int ConversationId { get; set; }
        public int MessageId { get; set; }
        public string Reply { get; set; } = string.Empty;
        public IReadOnlyList<AiSuggestedSlotDto> Suggestions { get; set; } = [];
        public bool UsedFallback { get; set; }
    }

    public class AiChatMessageDto
    {
        public int Id { get; set; }
        public string Role { get; set; } = string.Empty;
        public string Content { get; set; } = string.Empty;
        public DateTime CreatedAtUtc { get; set; }
    }

    public class AiConversationDto
    {
        public int Id { get; set; }
        public int UserId { get; set; }
        public string? Title { get; set; }
        public DateTime CreatedAtUtc { get; set; }
        public DateTime UpdatedAtUtc { get; set; }
        public IReadOnlyList<AiChatMessageDto> Messages { get; set; } = [];
    }
}
