using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace AppointmentBooking.Tests;

public sealed class AdminTests(ApiFactory factory) : ApiTest(factory)
{
    [Fact]
    public async Task Hiding_a_review_removes_it_from_the_page_and_the_rating()
    {
        var provider = await NewProviderAsync();
        var admin = await NewUserAsync("Admin");
        var customer = await NewUserAsync();
        await ReviewedAsync(customer, provider, 5, "Lovely");
        var rude = await ReviewedAsync(await NewUserAsync(), provider, 1, "Something rude");
        Assert.Equal((3, 2), await RatingAsync(provider));

        await HideAsync(admin, rude, true, "Insulting");
        Assert.Equal((5, 1), await RatingAsync(provider));
        var reviews = await JsonAsync(await customer.Client.GetAsync($"/api/v1/providers/{provider.Id}/reviews"));
        Assert.DoesNotContain("rude", reviews.GetRawText());
        var hidden = await JsonAsync(await admin.Client.GetAsync($"/api/v1/admin/reviews?isVisible=false&search={Uri.EscapeDataString(provider.User.Name)}"));
        Assert.Equal(rude, Assert.Single(hidden.GetProperty("items").EnumerateArray()).GetProperty("id").GetInt32());

        await HideAsync(admin, rude, false);
        Assert.Equal((3, 2), await RatingAsync(provider));

        var log = await AuditAsync(admin);
        Assert.Contains(log, e => Is(e, "ReviewHidden", rude) && e.GetProperty("details").GetString() == "Insulting");
        Assert.Contains(log, e => Is(e, "ReviewRestored", rude));
    }

    [Fact]
    public async Task Reviews_need_a_completed_visit_and_only_count_once()
    {
        var provider = await NewProviderAsync();
        var customer = await NewUserAsync();
        var id = await BookedAsync(customer, provider, At(10));
        await AssertProblemAsync(await ReviewAsync(customer, id, 5, null), HttpStatusCode.Conflict, "completed");
        await CompleteAsync(provider, id);
        Assert.Equal(HttpStatusCode.Forbidden, (await ReviewAsync(await NewUserAsync(), id, 5, null)).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await ReviewAsync(customer, id, 5, null)).StatusCode);
        await AssertProblemAsync(await ReviewAsync(customer, id, 1, null), HttpStatusCode.Conflict, "already");
    }

    [Fact]
    public async Task Admin_changes_are_logged_once_with_who_and_what()
    {
        var admin = await NewUserAsync("Admin");
        var user = await NewUserAsync();
        var provider = await NewProviderAsync();

        for (var i = 0; i < 2; i++) // Repeating a change changes nothing, so it adds no entry.
        {
            await PatchAsync(admin, $"users/{user.Id}/role", new { role = "provider" });
            await PatchAsync(admin, $"users/{user.Id}/status", new { isActive = false });
            await PatchAsync(admin, $"providers/{provider.Id}/approval", new { isApproved = false });
        }

        var category = await JsonAsync(await admin.Client.PostAsJsonAsync("/api/v1/service-categories",
            new { name = $"New {Guid.NewGuid():N}" }), HttpStatusCode.Created);
        await admin.Client.DeleteAsync($"/api/v1/service-categories/{category.GetProperty("id").GetInt32()}");

        var mine = (await AuditAsync(admin)).Where(e => e.GetProperty("adminName").GetString() == admin.Name).ToList();
        Assert.Equal(
            ["CategoryDeactivated", "CategoryCreated", "ProviderSuspended", "UserSuspended", "UserRoleChanged"],
            mine.Select(e => e.GetProperty("action").GetString()));
        Assert.Equal("Customer → Provider", mine[^1].GetProperty("details").GetString());
        Assert.Equal(user.Name, mine[^1].GetProperty("targetName").GetString());
    }

    [Theory]
    [InlineData("users")]
    [InlineData("reviews")]
    [InlineData("audit-log")]
    public async Task Admin_pages_are_for_admins_only(string path)
    {
        var provider = await NewUserAsync("Provider");
        Assert.Equal(HttpStatusCode.Forbidden, (await provider.Client.GetAsync($"/api/v1/admin/{path}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await NewClient().GetAsync($"/api/v1/admin/{path}")).StatusCode);
    }

    private static bool Is(JsonElement entry, string action, int targetId) =>
        entry.GetProperty("action").GetString() == action && entry.GetProperty("targetId").GetInt32() == targetId;

    private static async Task<JsonElement[]> AuditAsync(TestUser admin) =>
        (await JsonAsync(await admin.Client.GetAsync("/api/v1/admin/audit-log?pageSize=100"))).GetProperty("items").EnumerateArray().ToArray();

    private static async Task PatchAsync(TestUser admin, string path, object body) =>
        await JsonAsync(await admin.Client.PatchAsJsonAsync($"/api/v1/admin/{path}", body));

    private static async Task HideAsync(TestUser admin, int reviewId, bool hide, string? reason = null) =>
        await JsonAsync(await admin.Client.PatchAsJsonAsync($"/api/v1/admin/reviews/{reviewId}/visibility",
            new { isVisible = !hide, reason }), HttpStatusCode.NoContent);

    private async Task<(double Average, int Count)> RatingAsync(TestProvider provider)
    {
        var profile = await JsonAsync(await NewClient().GetAsync($"/api/v1/providers/{provider.Id}"));
        return (profile.GetProperty("averageRating").GetDouble(), profile.GetProperty("reviewCount").GetInt32());
    }

    private static Task<HttpResponseMessage> ReviewAsync(TestUser customer, int appointmentId, int rating, string? comment) =>
        customer.Client.PostAsJsonAsync($"/api/v1/appointments/{appointmentId}/review", new { rating, comment });

    private async Task CompleteAsync(TestProvider provider, int appointmentId)
    {
        await JsonAsync(await ChangeAsync(provider.User, appointmentId, "confirm"));
        await MoveAppointmentAsync(appointmentId, TimeSpan.FromHours(-Random.Shared.Next(2, 5000)));
        await JsonAsync(await ChangeAsync(provider.User, appointmentId, "complete"));
    }

    private async Task<int> ReviewedAsync(TestUser customer, TestProvider provider, int rating, string comment)
    {
        var id = await BookedAsync(customer, provider, At(10));
        await CompleteAsync(provider, id);
        return (await JsonAsync(await ReviewAsync(customer, id, rating, comment), HttpStatusCode.Created)).GetProperty("id").GetInt32();
    }
}
