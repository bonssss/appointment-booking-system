using System.Security.Claims;
using AppointmentBooking.API.DTOS.AI;
using AppointmentBooking.API.Extensions;
using AppointmentBooking.API.Services.AiServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace AppointmentBooking.API.Controllers
{
    [ApiController]
    [Route("api/v1/ai")]
    [Authorize]
    [EnableRateLimiting("ai")]
    public class AiAssistantController : ControllerBase
    {
        private readonly IAiAssistantService _aiAssistantService;

        public AiAssistantController(IAiAssistantService aiAssistantService)
        {
            _aiAssistantService = aiAssistantService;
        }

        [HttpPost("assistant/message")]
        [ProducesResponseType(typeof(AiMessageResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> SendMessage([FromBody] AiMessageRequest request)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (response, error, statusCode) = await _aiAssistantService.SendMessageAsync(userId, User.FindFirstValue(ClaimTypes.Role) ?? "Customer", request);
            return response is null ? Problem(detail: error, statusCode: statusCode) : Ok(response);
        }

        [HttpGet("conversations/{id:int}")]
        [ProducesResponseType(typeof(AiConversationDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetConversation(int id)
        {
            if (!User.TryGetUserId(out var userId))
            {
                return Unauthorized();
            }

            var (conversation, error, statusCode) = await _aiAssistantService.GetConversationAsync(userId, User.IsAdmin(), id);
            return conversation is null ? Problem(detail: error, statusCode: statusCode) : Ok(conversation);
        }
    }
}
