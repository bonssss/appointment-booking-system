using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using AppointmentBooking.API.Context;
using AppointmentBooking.API.DTOS.Auth;
using AppointmentBooking.API.Models;
using Dapper;
using Microsoft.IdentityModel.Tokens;
using Npgsql;

namespace AppointmentBooking.API.Services.AuthServices
{
    public class Authservices : IAuthServices
    {
        private readonly DapperContext _context;
        private readonly IConfiguration _configuration;
        private readonly IGoogleTokenVerifier _googleTokenVerifier;

        public Authservices(
            DapperContext context,
            IConfiguration configuration,
            IGoogleTokenVerifier googleTokenVerifier)
        {
            _context = context;
            _configuration = configuration;
            _googleTokenVerifier = googleTokenVerifier;
        }

        public async Task<(RegisterResponse? Response, string? Error, int StatusCode)> RegisterAsync(RegisterRequest request)
        {
            var normalizedEmail = request.Email.Trim().ToLowerInvariant();
            var requestedRole = (request.Role ?? "Customer").Trim();
            var allowedRoles = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "Customer", "Provider" };
            if (!allowedRoles.Contains(requestedRole))
            {
                return (null, "Role must be either 'Customer' or 'Provider'.", StatusCodes.Status400BadRequest);
            }

            // Normalize to canonical casing.
            var role = allowedRoles.First(r => r.Equals(requestedRole, StringComparison.OrdinalIgnoreCase));

            using var connection = _context.CreateConnection();

            const string existsSql = "SELECT 1 FROM users WHERE LOWER(email) = @Email LIMIT 1;";
            var exists = await connection.ExecuteScalarAsync<int?>(existsSql, new { Email = normalizedEmail });
            if (exists.HasValue)
            {
                return (null, "An account with this email already exists.", StatusCodes.Status409Conflict);
            }

            var passwordHash = BCrypt.Net.BCrypt.HashPassword(request.Password);
            var now = DateTime.UtcNow;

            const string insertSql = """
                INSERT INTO users (name, email, password, role, is_active, created_at_utc, updated_at_utc)
                VALUES (@Name, @Email, @Password, @Role, TRUE, @Now, @Now)
                RETURNING id, name, email, phone_number AS PhoneNumber, photo_url AS PhotoUrl, password, role, is_active AS IsActive, created_at_utc AS CreatedAtUtc, updated_at_utc AS UpdatedAtUtc;
                """;

            Users user;
            try
            {
                user = await connection.QuerySingleAsync<Users>(insertSql, new
                {
                    Name = request.Name.Trim(),
                    Email = normalizedEmail,
                    Password = passwordHash,
                    Role = role,
                    Now = now
                });
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
            {
                // A concurrent registration may win the race after the existence check.
                return (null, "An account with this email already exists.", StatusCodes.Status409Conflict);
            }

            var registerResponse = new RegisterResponse
            {
                Message = "User registered successfully.",
                User = MapToUserDto(user)
            };

            return (registerResponse, null, StatusCodes.Status201Created);
        }

        public async Task<(AuthResponse? Response, string? Error, int StatusCode)> LoginAsync(LoginRequest request)
        {
            var normalizedEmail = request.Email.Trim().ToLowerInvariant();
            using var connection = _context.CreateConnection();

            const string sql = """
                SELECT id, name, email, phone_number AS PhoneNumber, photo_url AS PhotoUrl, password, role, is_active AS IsActive, created_at_utc AS CreatedAtUtc, updated_at_utc AS UpdatedAtUtc
                FROM users
                WHERE LOWER(email) = @Email
                LIMIT 1;
                """;

            var user = await connection.QueryFirstOrDefaultAsync<Users>(sql, new { Email = normalizedEmail });
            if (user is null || !BCrypt.Net.BCrypt.Verify(request.Password, user.Password))
            {
                return (null, "Invalid email or password.", StatusCodes.Status401Unauthorized);
            }

            if (!user.IsActive)
            {
                return (null, "This account is deactivated.", StatusCodes.Status403Forbidden);
            }

            var authResponse = await IssueTokensAsync(connection, user);
            return (authResponse, null, StatusCodes.Status200OK);
        }

        public async Task<(AuthResponse? Response, string? Error, int StatusCode)> GoogleSignInAsync(string idToken)
        {
            if (string.IsNullOrWhiteSpace(idToken))
            {
                return (null, "Google ID token is required.", StatusCodes.Status400BadRequest);
            }

            var google = await _googleTokenVerifier.VerifyAsync(idToken);
            if (google is null)
            {
                var configured = !string.IsNullOrWhiteSpace(_configuration["Google:ClientId"]);
                return (null,
                    configured ? "Invalid or expired Google credential." : "Google sign-in is not configured on this server.",
                    configured ? StatusCodes.Status401Unauthorized : StatusCodes.Status503ServiceUnavailable);
            }

            var normalizedEmail = google.Email.Trim().ToLowerInvariant();
            using var connection = _context.CreateConnection();

            const string linkSql = """
                SELECT u.id, u.name, u.email, u.phone_number AS PhoneNumber, u.photo_url AS PhotoUrl, u.password, u.role,
                       u.is_active AS IsActive, u.created_at_utc AS CreatedAtUtc, u.updated_at_utc AS UpdatedAtUtc
                FROM oauth_accounts oa
                INNER JOIN users u ON u.id = oa.user_id
                WHERE oa.provider = 'Google' AND oa.provider_user_id = @Subject
                LIMIT 1;
                """;

            const string userSql = """
                SELECT id, name, email, phone_number AS PhoneNumber, photo_url AS PhotoUrl, password, role,
                       is_active AS IsActive, created_at_utc AS CreatedAtUtc, updated_at_utc AS UpdatedAtUtc
                FROM users
                WHERE LOWER(email) = @Email
                LIMIT 1;
                """;

            const string insertLinkSql = """
                INSERT INTO oauth_accounts (user_id, provider, provider_user_id)
                VALUES (@UserId, 'Google', @Subject)
                ON CONFLICT (provider, provider_user_id) DO NOTHING;
                """;

            var user = await connection.QuerySingleOrDefaultAsync<Users>(linkSql, new { google.Subject });
            var isNewUser = false;
            if (user is null)
            {
                var existing = await connection.QuerySingleOrDefaultAsync<Users>(userSql, new { Email = normalizedEmail });
                if (existing is not null)
                {
                    // Link the verified Google identity to the existing account by email.
                    user = existing;
                    await connection.ExecuteAsync(insertLinkSql, new { UserId = user.Id, google.Subject });
                }
                else
                {
                    // Create a Customer account with an unguessable password so password
                    // login cannot be used until the user explicitly resets it.
                    var randomPassword = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
                    const string insertUserSql = """
                        INSERT INTO users (name, email, password, role, is_active, oauth_role_pending, created_at_utc, updated_at_utc)
                        VALUES (@Name, @Email, @Password, 'Customer', TRUE, TRUE, @Now, @Now)
                        RETURNING id, name, email, phone_number AS PhoneNumber, photo_url AS PhotoUrl, password, role,
                                  is_active AS IsActive, created_at_utc AS CreatedAtUtc, updated_at_utc AS UpdatedAtUtc;
                        """;

                    try
                    {
                        user = await connection.QuerySingleAsync<Users>(insertUserSql, new
                        {
                            Name = string.IsNullOrWhiteSpace(google.Name)
                                ? normalizedEmail.Split('@')[0]
                                : google.Name.Trim(),
                            Email = google.Email.Trim(),
                            Password = BCrypt.Net.BCrypt.HashPassword(randomPassword),
                            Now = DateTime.UtcNow
                        });
                        isNewUser = true;
                        await connection.ExecuteAsync(insertLinkSql, new { UserId = user.Id, google.Subject });
                    }
                    catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
                    {
                        // Concurrent sign-in created the user first; link to it.
                        user = await connection.QuerySingleAsync<Users>(userSql, new { Email = normalizedEmail });
                        await connection.ExecuteAsync(insertLinkSql, new { UserId = user.Id, google.Subject });
                    }
                }
            }

            if (!user.IsActive)
            {
                return (null, "This account is deactivated.", StatusCodes.Status403Forbidden);
            }

            var authResponse = await IssueTokensAsync(connection, user);
            authResponse.IsNewUser = isNewUser;
            return (authResponse, null, StatusCodes.Status200OK);
        }

        public async Task<(AuthResponse? Response, string? Error, int StatusCode)> CompleteGoogleRoleAsync(string idToken, string role)
        {
            if (string.IsNullOrWhiteSpace(idToken))
            {
                return (null, "Google ID token is required.", StatusCodes.Status400BadRequest);
            }

            var allowedRoles = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "Customer", "Provider" };
            if (!allowedRoles.Contains(role.Trim()))
            {
                return (null, "Role must be either 'Customer' or 'Provider'.", StatusCodes.Status400BadRequest);
            }

            var google = await _googleTokenVerifier.VerifyAsync(idToken);
            if (google is null)
            {
                return (null, "Invalid or expired Google credential.", StatusCodes.Status401Unauthorized);
            }

            var canonicalRole = allowedRoles.First(r => r.Equals(role.Trim(), StringComparison.OrdinalIgnoreCase));
            using var connection = _context.CreateConnection();

            const string linkedUserSql = """
                SELECT u.id, u.name, u.email, u.phone_number AS PhoneNumber, u.photo_url AS PhotoUrl, u.password, u.role,
                       u.is_active AS IsActive, u.oauth_role_pending AS OauthRolePending,
                       u.created_at_utc AS CreatedAtUtc, u.updated_at_utc AS UpdatedAtUtc
                FROM oauth_accounts oa
                INNER JOIN users u ON u.id = oa.user_id
                WHERE oa.provider = 'Google' AND oa.provider_user_id = @Subject
                LIMIT 1;
                """;

            var user = await connection.QuerySingleOrDefaultAsync<OAuthPendingUser>(linkedUserSql, new { google.Subject });
            if (user is null)
            {
                return (null, "Google account link not found.", StatusCodes.Status404NotFound);
            }
            if (!user.OauthRolePending)
            {
                return (null, "Role has already been selected for this account.", StatusCodes.Status409Conflict);
            }

            const string updateSql = """
                UPDATE users
                SET role = @Role, oauth_role_pending = FALSE, updated_at_utc = @Now
                WHERE id = @UserId
                RETURNING id, name, email, phone_number AS PhoneNumber, photo_url AS PhotoUrl, password, role,
                          is_active AS IsActive, created_at_utc AS CreatedAtUtc, updated_at_utc AS UpdatedAtUtc;
                """;

            var updated = await connection.QuerySingleOrDefaultAsync<Users>(updateSql, new
            {
                Role = canonicalRole,
                UserId = user.Id,
                Now = DateTime.UtcNow
            });
            if (updated is null)
            {
                return (null, "User not found.", StatusCodes.Status404NotFound);
            }

            var authResponse = await IssueTokensAsync(connection, updated);
            return (authResponse, null, StatusCodes.Status200OK);
        }

        private sealed class OAuthPendingUser : Users
        {
            public bool OauthRolePending { get; set; }
        }

        public async Task<(AuthResponse? Response, string? Error, int StatusCode)> RefreshAsync(string refreshToken)
        {
            var tokenHash = HashToken(refreshToken);
            using var connection = _context.CreateConnection();

            const string tokenSql = """
                SELECT id, user_id AS UserId, expires_at_utc AS ExpiresAtUtc, revoked_at_utc AS RevokedAtUtc
                FROM refresh_tokens
                WHERE token_hash = @TokenHash
                LIMIT 1;
                """;

            var existing = await connection.QueryFirstOrDefaultAsync<RefreshTokenRecord>(tokenSql, new { TokenHash = tokenHash });

            // A revoked token being replayed means it was either rotated or logged
            // out already. Revoke the whole family so a stolen token cannot keep
            // minting new access tokens.
            if (existing is not null && existing.RevokedAtUtc.HasValue)
            {
                const string revokeFamilySql = """
                    UPDATE refresh_tokens
                    SET revoked_at_utc = @Now
                    WHERE user_id = @UserId AND revoked_at_utc IS NULL;
                    """;

                await connection.ExecuteAsync(revokeFamilySql, new
                {
                    Now = DateTime.UtcNow,
                    existing.UserId
                });

                return (null, "Invalid or expired refresh token.", StatusCodes.Status401Unauthorized);
            }

            if (existing is null || existing.ExpiresAtUtc <= DateTime.UtcNow)
            {
                return (null, "Invalid or expired refresh token.", StatusCodes.Status401Unauthorized);
            }

            const string userSql = """
                SELECT id, name, email, phone_number AS PhoneNumber, photo_url AS PhotoUrl, password, role, is_active AS IsActive, created_at_utc AS CreatedAtUtc, updated_at_utc AS UpdatedAtUtc
                FROM users
                WHERE id = @UserId
                LIMIT 1;
                """;

            var user = await connection.QueryFirstOrDefaultAsync<Users>(userSql, new { existing.UserId });
            if (user is null || !user.IsActive)
            {
                return (null, "User account is unavailable.", StatusCodes.Status401Unauthorized);
            }

            var (newRawRefresh, newTokenId) = await CreateRefreshTokenAsync(connection, user.Id);

            const string revokeSql = """
                UPDATE refresh_tokens
                SET revoked_at_utc = @Now, replaced_by_token_id = @ReplacedByTokenId
                WHERE id = @Id;
                """;

            await connection.ExecuteAsync(revokeSql, new
            {
                Now = DateTime.UtcNow,
                ReplacedByTokenId = newTokenId,
                existing.Id
            });

            var (accessToken, expiresAtUtc) = GenerateJwtToken(user);
            return (BuildAuthResponse(user, accessToken, newRawRefresh, expiresAtUtc), null, StatusCodes.Status200OK);
        }

        public async Task<bool> LogoutAsync(string refreshToken)
        {
            var tokenHash = HashToken(refreshToken);
            using var connection = _context.CreateConnection();

            const string sql = """
                UPDATE refresh_tokens
                SET revoked_at_utc = @Now
                WHERE token_hash = @TokenHash AND revoked_at_utc IS NULL;
                """;

            var affected = await connection.ExecuteAsync(sql, new { Now = DateTime.UtcNow, TokenHash = tokenHash });
            return affected > 0;
        }

        public async Task<UserDto?> GetCurrentUserAsync(int userId)
        {
            using var connection = _context.CreateConnection();

            const string sql = """
                SELECT id, name, email, phone_number AS PhoneNumber, photo_url AS PhotoUrl, role, is_active AS IsActive, created_at_utc AS CreatedAtUtc
                FROM users
                WHERE id = @UserId
                LIMIT 1;
                """;

            return await connection.QueryFirstOrDefaultAsync<UserDto>(sql, new { UserId = userId });
        }

        public async Task<(UserDto? User, string? Error, int StatusCode)> UpdateCurrentUserAsync(int userId, UpdateUserRequest request)
        {
            using var connection = _context.CreateConnection();

            // Email and role are deliberately not part of this update.
            const string sql = """
                UPDATE users
                SET name = @Name, phone_number = @PhoneNumber, updated_at_utc = @Now
                WHERE id = @UserId
                RETURNING id, name, email, phone_number AS PhoneNumber, photo_url AS PhotoUrl, role, is_active AS IsActive, created_at_utc AS CreatedAtUtc;
                """;

            var updated = await connection.QueryFirstOrDefaultAsync<UserDto>(sql, new
            {
                UserId = userId,
                Name = request.Name.Trim(),
                PhoneNumber = request.PhoneNumber?.Trim(),
                Now = DateTime.UtcNow
            });

            return updated is null
                ? (null, "User not found.", StatusCodes.Status404NotFound)
                : (updated, null, StatusCodes.Status200OK);
        }

        private async Task<AuthResponse> IssueTokensAsync(System.Data.IDbConnection connection, Users user)
        {
            var (accessToken, expiresAtUtc) = GenerateJwtToken(user);
            var (rawRefreshToken, _) = await CreateRefreshTokenAsync(connection, user.Id);
            return BuildAuthResponse(user, accessToken, rawRefreshToken, expiresAtUtc);
        }

        private async Task<(string RawToken, int TokenId)> CreateRefreshTokenAsync(System.Data.IDbConnection connection, int userId)
        {
            var rawToken = Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));
            var tokenHash = HashToken(rawToken);
            var refreshDays = _configuration.GetValue<int?>("Jwt:RefreshTokenDays") ?? 7;

            const string sql = """
                INSERT INTO refresh_tokens (user_id, token_hash, expires_at_utc, created_at_utc)
                VALUES (@UserId, @TokenHash, @ExpiresAtUtc, @Now)
                RETURNING id;
                """;

            var tokenId = await connection.ExecuteScalarAsync<int>(sql, new
            {
                UserId = userId,
                TokenHash = tokenHash,
                ExpiresAtUtc = DateTime.UtcNow.AddDays(refreshDays),
                Now = DateTime.UtcNow
            });

            return (rawToken, tokenId);
        }

        private (string Token, DateTime ExpiresAtUtc) GenerateJwtToken(Users user)
        {
            var jwtKey = _configuration["Jwt:Key"]
                ?? throw new InvalidOperationException("Jwt:Key is not configured.");
            var issuer = _configuration["Jwt:Issuer"] ?? "AppointmentBooking.API";
            var audience = _configuration["Jwt:Audience"] ?? "AppointmentBooking.Client";
            var accessMinutes = _configuration.GetValue<int?>("Jwt:AccessTokenMinutes") ?? 15;

            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));
            var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
            var expiresAtUtc = DateTime.UtcNow.AddMinutes(accessMinutes);

            var claims = new[]
            {
                new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
                new Claim(JwtRegisteredClaimNames.Email, user.Email),
                new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new Claim(ClaimTypes.Name, user.Name),
                new Claim(ClaimTypes.Role, user.Role),
                new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
            };

            var token = new JwtSecurityToken(
                issuer: issuer,
                audience: audience,
                claims: claims,
                expires: expiresAtUtc,
                signingCredentials: credentials);

            return (new JwtSecurityTokenHandler().WriteToken(token), expiresAtUtc);
        }

        private static string HashToken(string rawToken)
        {
            var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(rawToken));
            return Convert.ToHexString(bytes);
        }

        private static AuthResponse BuildAuthResponse(Users user, string accessToken, string refreshToken, DateTime expiresAtUtc)
        {
            return new AuthResponse
            {
                AccessToken = accessToken,
                RefreshToken = refreshToken,
                ExpiresAtUtc = expiresAtUtc,
                User = MapToUserDto(user)
            };
        }

        private static UserDto MapToUserDto(Users user) => new()
        {
            Id = user.Id,
            Name = user.Name,
            Email = user.Email,
            PhoneNumber = user.PhoneNumber,
            PhotoUrl = user.PhotoUrl,
            Role = user.Role,
            IsActive = user.IsActive,
            CreatedAtUtc = user.CreatedAtUtc
        };

        private sealed class RefreshTokenRecord
        {
            public int Id { get; set; }
            public int UserId { get; set; }
            public DateTime ExpiresAtUtc { get; set; }
            public DateTime? RevokedAtUtc { get; set; }
        }
    }
}
