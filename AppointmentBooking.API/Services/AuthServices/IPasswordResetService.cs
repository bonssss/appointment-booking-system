namespace AppointmentBooking.API.Services.AuthServices
{
    public interface IPasswordResetService
    {
        /// <summary>
        /// Starts sending a reset link and returns at once. The result never reveals whether the account exists.
        /// </summary>
        (string? Error, int StatusCode) RequestReset(string email);

        Task<(string? Error, int StatusCode)> ResetAsync(string token, string newPassword);
    }
}
