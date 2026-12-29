namespace AppointmentBooking.API.Services.AuthServices
{
    public interface IPasswordResetService
    {
        /// <summary>
        /// Starts sending a reset link and returns at once. The result never reveals whether the account exists.
        /// </summary>
        Task<(string? Error, int StatusCode)> RequestResetAsync(string email);

        Task<(string? Error, int StatusCode)> ResetAsync(string token, string newPassword);
    }
}
