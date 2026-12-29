using System.Security.Cryptography;
using System.Text;
using AppointmentBooking.API.Services.NotificationServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AppointmentBooking.API.Controllers
{
    /// <summary>Work started by the host's scheduler, which sends "Authorization: Bearer CRON_SECRET".</summary>
    [ApiController]
    [AllowAnonymous]
    [Route("api/v1/jobs")]
    [ApiExplorerSettings(IgnoreApi = true)]
    public class JobsController : ControllerBase
    {
        private readonly AppointmentReminderService _reminders;
        private readonly IConfiguration _configuration;

        public JobsController(AppointmentReminderService reminders, IConfiguration configuration)
        {
            _reminders = reminders;
            _configuration = configuration;
        }

        // Vercel Cron only sends GET requests.
        [HttpGet("reminders")]
        public async Task<IActionResult> SendReminders()
        {
            var secret = _configuration["CRON_SECRET"];
            if (string.IsNullOrWhiteSpace(secret)
                || !CryptographicOperations.FixedTimeEquals(
                    Encoding.UTF8.GetBytes($"Bearer {secret}"),
                    Encoding.UTF8.GetBytes(Request.Headers.Authorization.ToString())))
            {
                return Unauthorized();
            }

            // Not tied to the request: claimed reminders must go out even if the caller hangs up.
            return Ok(new { sent = await _reminders.RunOnceAsync(CancellationToken.None) });
        }
    }
}
