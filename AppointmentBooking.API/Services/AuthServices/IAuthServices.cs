using AppointmentBooking.API.DTOS.Auth;

namespace AppointmentBooking.API.Services.AuthServices
{
    public interface IAuthServices
    {
        Task<(RegisterResponse? Response, string? Error, int StatusCode)> RegisterAsync(RegisterRequest request);
        Task<(AuthResponse? Response, string? Error, int StatusCode)> LoginAsync(LoginRequest request);
        Task<(AuthResponse? Response, string? Error, int StatusCode)> GoogleSignInAsync(string idToken);
        Task<(AuthResponse? Response, string? Error, int StatusCode)> CompleteGoogleRoleAsync(string idToken, string role);
        Task<(AuthResponse? Response, string? Error, int StatusCode)> RefreshAsync(string refreshToken);
        Task<bool> LogoutAsync(string refreshToken);
        Task<UserDto?> GetCurrentUserAsync(int userId);
        Task<(UserDto? User, string? Error, int StatusCode)> UpdateCurrentUserAsync(int userId, UpdateUserRequest request);
    }
}
