namespace AppointmentBooking.API.Services.EmailServices
{
    public interface IEmailService
    {
        Task SendEmailAsync(string toEmail, string subject, string body, string? htmlBody = null);
    }
}
