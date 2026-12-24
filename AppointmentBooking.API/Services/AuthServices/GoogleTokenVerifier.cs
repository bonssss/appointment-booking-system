using System.IdentityModel.Tokens.Jwt;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.IdentityModel.Tokens;

namespace AppointmentBooking.API.Services.AuthServices
{
    public sealed class GoogleUserInfo
    {
        public required string Subject { get; init; }
        public required string Email { get; init; }
        public bool EmailVerified { get; init; }
        public string? Name { get; init; }
    }

    public interface IGoogleTokenVerifier
    {
        Task<GoogleUserInfo?> VerifyAsync(string idToken, CancellationToken cancellationToken = default);
    }

    /// <summary>
    /// Verifies Google Identity Services ID tokens against Google's public JWKS.
    /// No external Google SDK is required.
    /// </summary>
    public sealed class GoogleTokenVerifier : IGoogleTokenVerifier
    {
        private const string JwksUrl = "https://www.googleapis.com/oauth2/v3/certs";
        private static readonly string[] ValidIssuers =
            ["accounts.google.com", "https://accounts.google.com"];

        private readonly IHttpClientFactory _httpClientFactory;
        private readonly IConfiguration _configuration;
        private readonly ILogger<GoogleTokenVerifier> _logger;
        private readonly object _gate = new();
        private Dictionary<string, RsaSecurityKey>? _keys;
        private DateTime _keysFetchedAtUtc;

        public GoogleTokenVerifier(
            IHttpClientFactory httpClientFactory,
            IConfiguration configuration,
            ILogger<GoogleTokenVerifier> logger)
        {
            _httpClientFactory = httpClientFactory;
            _configuration = configuration;
            _logger = logger;
        }

        public async Task<GoogleUserInfo?> VerifyAsync(
            string idToken,
            CancellationToken cancellationToken = default)
        {
            var clientId = _configuration["Google:ClientId"];
            if (string.IsNullOrWhiteSpace(clientId))
            {
                return null;
            }

            var handler = new JwtSecurityTokenHandler();
            JwtSecurityToken jwt;
            try
            {
                if (!handler.CanReadToken(idToken))
                {
                    return null;
                }
                jwt = handler.ReadJwtToken(idToken);
            }
            catch (Exception ex) when (ex is ArgumentException or SecurityTokenException)
            {
                _logger.LogWarning(ex, "Malformed Google ID token.");
                return null;
            }

            var kid = jwt.Header.Kid;
            if (string.IsNullOrWhiteSpace(kid))
            {
                return null;
            }

            var signingKey = await GetSigningKeyAsync(kid, cancellationToken);
            if (signingKey is null)
            {
                return null;
            }

            try
            {
                handler.ValidateToken(idToken, new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuers = ValidIssuers,
                    ValidateAudience = true,
                    ValidAudience = clientId,
                    ValidateLifetime = true,
                    RequireExpirationTime = true,
                    ClockSkew = TimeSpan.FromMinutes(2),
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = signingKey,
                    ValidAlgorithms = [SecurityAlgorithms.RsaSha256]
                }, out _);
            }
            catch (SecurityTokenException ex)
            {
                _logger.LogWarning(ex, "Google ID token validation failed.");
                return null;
            }

            var subject = jwt.Subject;
            var email = jwt.Claims.FirstOrDefault(c => c.Type == "email")?.Value;
            var emailVerified = bool.TryParse(
                jwt.Claims.FirstOrDefault(c => c.Type == "email_verified")?.Value,
                out var verified) && verified;

            if (string.IsNullOrWhiteSpace(subject) || string.IsNullOrWhiteSpace(email) || !emailVerified)
            {
                return null;
            }

            return new GoogleUserInfo
            {
                Subject = subject,
                Email = email,
                EmailVerified = true,
                Name = jwt.Claims.FirstOrDefault(c => c.Type == "name")?.Value
            };
        }

        private async Task<RsaSecurityKey?> GetSigningKeyAsync(string kid, CancellationToken cancellationToken)
        {
            var cached = GetCachedKeys();
            if (cached is not null && cached.TryGetValue(kid, out var cachedKey))
            {
                return cachedKey;
            }

            try
            {
                var http = _httpClientFactory.CreateClient();
                using var response = await http.GetAsync(JwksUrl, cancellationToken);
                if (!response.IsSuccessStatusCode)
                {
                    _logger.LogWarning("Could not fetch Google JWKS: {Status}", response.StatusCode);
                    return cached is not null && cached.TryGetValue(kid, out var staleKey) ? staleKey : null;
                }

                var json = await response.Content.ReadAsStringAsync(cancellationToken);
                var keys = ParseJwks(json);
                lock (_gate)
                {
                    _keys = keys;
                    _keysFetchedAtUtc = DateTime.UtcNow;
                }

                return keys.TryGetValue(kid, out var freshKey) ? freshKey : null;
            }
            catch (HttpRequestException ex)
            {
                _logger.LogWarning(ex, "Could not fetch Google JWKS.");
                return cached is not null && cached.TryGetValue(kid, out var staleKey) ? staleKey : null;
            }
        }

        private Dictionary<string, RsaSecurityKey>? GetCachedKeys()
        {
            lock (_gate)
            {
                if (_keys is not null && DateTime.UtcNow - _keysFetchedAtUtc < TimeSpan.FromHours(6))
                {
                    return _keys;
                }
                return null;
            }
        }

        private static Dictionary<string, RsaSecurityKey> ParseJwks(string json)
        {
            var result = new Dictionary<string, RsaSecurityKey>(StringComparer.Ordinal);
            using var doc = JsonDocument.Parse(json);
            if (!doc.RootElement.TryGetProperty("keys", out var keys))
            {
                return result;
            }

            foreach (var item in keys.EnumerateArray())
            {
                if (!item.TryGetProperty("kty", out var kty) || kty.GetString() != "RSA")
                {
                    continue;
                }
                if (!item.TryGetProperty("kid", out var kidElement) ||
                    !item.TryGetProperty("n", out var nElement) ||
                    !item.TryGetProperty("e", out var eElement))
                {
                    continue;
                }

                var kid = kidElement.GetString();
                var n = nElement.GetString();
                var e = eElement.GetString();
                if (kid is null || n is null || e is null)
                {
                    continue;
                }

                using var rsa = RSA.Create();
                rsa.ImportParameters(new RSAParameters
                {
                    Modulus = Base64UrlDecode(n),
                    Exponent = Base64UrlDecode(e)
                });
                // Detach from the using scope so the key remains valid after parsing.
                var detached = RSA.Create();
                detached.ImportParameters(rsa.ExportParameters(false));
                result[kid] = new RsaSecurityKey(detached);
            }

            return result;
        }

        private static byte[] Base64UrlDecode(string input)
        {
            var base64 = input.Replace('-', '+').Replace('_', '/');
            base64 += (base64.Length % 4) switch
            {
                2 => "==",
                3 => "=",
                _ => ""
            };
            return Convert.FromBase64String(base64);
        }
    }
}
