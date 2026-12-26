using System.Net;
using System.Net.Http.Json;
using System.Text.RegularExpressions;

namespace AppointmentBooking.Tests;

public sealed class AuthTests(ApiFactory factory) : ApiTest(factory)
{
    [Fact]
    public async Task Email_is_unique_regardless_of_case()
    {
        var user = await NewUserAsync();
        var response = await NewClient().PostAsJsonAsync("/api/v1/auth/register",
            new { name = "Copy", email = user.Email.ToUpperInvariant(), password = Password });
        await AssertProblemAsync(response, HttpStatusCode.Conflict, "already exists");
    }

    [Fact]
    public async Task Nobody_can_register_as_admin()
    {
        var response = await NewClient().PostAsJsonAsync("/api/v1/auth/register",
            new { name = "Sneaky", email = $"{Guid.NewGuid():N}@app.test", password = Password, role = "Admin" });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Wrong_password_and_suspended_accounts_cannot_sign_in()
    {
        var user = await NewUserAsync();
        Assert.Equal(HttpStatusCode.Unauthorized, (await LoginAsync(user.Email, "wrong-password")).StatusCode);

        await SqlAsync("UPDATE users SET is_active = FALSE WHERE id = @Id;", new { user.Id });
        Assert.Equal(HttpStatusCode.Forbidden, (await LoginAsync(user.Email)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await RefreshAsync(user.RefreshToken)).StatusCode);
    }

    [Fact]
    public async Task Replaying_an_old_refresh_token_ends_every_session()
    {
        var user = await NewUserAsync();
        var renewed = (await JsonAsync(await RefreshAsync(user.RefreshToken))).GetProperty("refreshToken").GetString()!;

        Assert.Equal(HttpStatusCode.Unauthorized, (await RefreshAsync(user.RefreshToken)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await RefreshAsync(renewed)).StatusCode);
    }

    [Fact]
    public async Task Password_reset_works_once_and_signs_out_everywhere()
    {
        var user = await NewUserAsync();
        var token = await RequestResetAsync(user.Email);

        Assert.Equal(HttpStatusCode.BadRequest, (await ResetAsync(token, "short")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await ResetAsync(token, "Another-pass-1")).StatusCode);
        await AssertProblemAsync(await ResetAsync(token, "Another-pass-2"), HttpStatusCode.BadRequest, "expired");

        Assert.Equal(HttpStatusCode.Unauthorized, (await LoginAsync(user.Email)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await LoginAsync(user.Email, "Another-pass-1")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await RefreshAsync(user.RefreshToken)).StatusCode);
        await Factory.Emails.WaitForAsync(user.Email, "password was changed");
    }

    [Fact]
    public async Task Expired_reset_link_is_refused()
    {
        var user = await NewUserAsync();
        var token = await RequestResetAsync(user.Email);
        await SqlAsync("UPDATE password_reset_tokens SET expires_at_utc = NOW() - INTERVAL '1 second' WHERE user_id = @Id;", new { user.Id });
        await AssertProblemAsync(await ResetAsync(token, "Another-pass-1"), HttpStatusCode.BadRequest, "expired");
    }

    [Fact]
    public async Task Asking_for_a_reset_does_not_reveal_who_has_an_account()
    {
        var user = await NewUserAsync();
        var known = await ForgotAsync(user.Email);
        var unknown = await ForgotAsync($"{Guid.NewGuid():N}@app.test");

        Assert.Equal(HttpStatusCode.Accepted, known.StatusCode);
        Assert.Equal(known.StatusCode, unknown.StatusCode);
        Assert.Equal(await known.Content.ReadAsStringAsync(), await unknown.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Too_many_attempts_only_block_the_address_that_made_them()
    {
        var noisy = NewClient(address: "203.0.113.7");
        var statuses = new List<HttpStatusCode>();
        for (var i = 0; i < 21; i++)
        {
            statuses.Add((await noisy.PostAsJsonAsync("/api/v1/auth/login", new { email = "x@app.test", password = "nope" })).StatusCode);
        }

        // 21 requests can straddle two one-minute windows, so only the total matters here.
        if (!statuses.Contains(HttpStatusCode.TooManyRequests))
        {
            for (var i = 0; i < 21; i++)
            {
                statuses.Add((await noisy.PostAsJsonAsync("/api/v1/auth/login", new { email = "x@app.test", password = "nope" })).StatusCode);
            }
        }

        Assert.Contains(HttpStatusCode.TooManyRequests, statuses);
        var other = await NewClient(address: "203.0.113.8").PostAsJsonAsync("/api/v1/auth/login", new { email = "x@app.test", password = "nope" });
        Assert.Equal(HttpStatusCode.Unauthorized, other.StatusCode);
    }

    private Task<HttpResponseMessage> RefreshAsync(string refreshToken) =>
        NewClient().PostAsJsonAsync("/api/v1/auth/refresh", new { refreshToken });

    private Task<HttpResponseMessage> ForgotAsync(string email) =>
        NewClient().PostAsJsonAsync("/api/v1/auth/forgot-password", new { email });

    private Task<HttpResponseMessage> ResetAsync(string token, string password) =>
        NewClient().PostAsJsonAsync("/api/v1/auth/reset-password", new { token, password });

    private async Task<string> RequestResetAsync(string email)
    {
        await ForgotAsync(email);
        var mail = await Factory.Emails.WaitForAsync(email, "reset your");
        return Regex.Match(mail.Body, @"https://app\.test/reset-password#token=([\w-]+)").Groups[1].Value;
    }
}
