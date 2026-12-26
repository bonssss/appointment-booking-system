using AppointmentBooking.API.DTOS.AI;

namespace AppointmentBooking.API.Services.AiServices
{
    public interface IAiAssistantService
    {
        Task<(AiMessageResponse? Response, string? Error, int StatusCode)> SendMessageAsync(int userId, string role, AiMessageRequest request);
        Task<(AiConversationDto? Conversation, string? Error, int StatusCode)> GetConversationAsync(int userId, bool isAdmin, int conversationId);
    }
}
