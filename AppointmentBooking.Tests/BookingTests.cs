using System.Net;
using System.Net.Http.Json;

namespace AppointmentBooking.Tests;

public sealed class BookingTests(ApiFactory factory) : ApiTest(factory)
{
    [Fact]
    public async Task Booking_takes_the_slot_and_emails_both_sides()
    {
        var provider = await NewProviderAsync();
        var customer = await NewUserAsync();
        Assert.Contains("10:00", await SlotsAsync(customer.Client, provider, At(0)));

        await BookedAsync(customer, provider, At(10));

        var slots = await SlotsAsync(customer.Client, provider, At(0));
        Assert.DoesNotContain("10:00", slots);
        Assert.Contains("10:30", slots);
        await Factory.Emails.WaitForAsync(provider.User.Email, "new appointment request");
        await Factory.Emails.WaitForAsync(customer.Email, "received your booking");
    }

    [Fact]
    public async Task Only_one_of_many_simultaneous_bookings_wins()
    {
        var provider = await NewProviderAsync();
        var customers = await Task.WhenAll(Enumerable.Range(0, 6).Select(_ => NewUserAsync()));

        var statuses = await Task.WhenAll(customers.Select(async c => (await BookAsync(c, provider, At(11))).StatusCode));

        Assert.Single(statuses, HttpStatusCode.Created);
        Assert.Equal(5, statuses.Count(s => s == HttpStatusCode.Conflict));
    }

    [Fact]
    public async Task Times_that_are_not_open_are_refused()
    {
        var provider = await NewProviderAsync();
        var customer = await NewUserAsync();
        await JsonAsync(await provider.User.Client.PostAsJsonAsync("/api/v1/blocked-times",
            new { startAtUtc = At(12), endAtUtc = At(13), reason = "Lunch" }), HttpStatusCode.Created);

        await AssertProblemAsync(await BookAsync(customer, provider, DateTime.UtcNow.AddHours(-1)), HttpStatusCode.BadRequest, "past");
        await AssertProblemAsync(await BookAsync(customer, provider, At(8, 45)), HttpStatusCode.Conflict, "availability");
        await AssertProblemAsync(await BookAsync(customer, provider, At(16, 45)), HttpStatusCode.Conflict, "availability");
        await AssertProblemAsync(await BookAsync(customer, provider, At(12, 30)), HttpStatusCode.Conflict, "blocked");
        Assert.Equal(HttpStatusCode.Forbidden, (await BookAsync(provider.User, provider, At(10))).StatusCode);
        Assert.DoesNotContain("12:30", await SlotsAsync(customer.Client, provider, At(0)));
    }

    [Fact]
    public async Task Opening_hours_follow_the_providers_time_zone()
    {
        var provider = await NewProviderAsync(timeZone: "Africa/Addis_Ababa"); // UTC+3 all year
        var customer = await NewUserAsync();
        await AssertProblemAsync(await BookAsync(customer, provider, At(15)), HttpStatusCode.Conflict, "availability");
        await BookedAsync(customer, provider, At(6));
    }

    [Fact]
    public async Task Buffer_keeps_time_free_around_each_appointment()
    {
        var provider = await NewProviderAsync(bufferMinutes: 15);
        var customer = await NewUserAsync();
        Assert.Equal(["09:00", "09:45", "10:30"], (await SlotsAsync(customer.Client, provider, At(0))).Take(3));

        await BookedAsync(customer, provider, At(9, 45));

        await AssertProblemAsync(await BookAsync(customer, provider, At(10, 20)), HttpStatusCode.Conflict, "15 minutes");
        await AssertProblemAsync(await BookAsync(customer, provider, At(9, 10)), HttpStatusCode.Conflict, "15 minutes");
        Assert.Equal(["09:00", "10:30"], (await SlotsAsync(customer.Client, provider, At(0))).Take(2));
        await BookedAsync(customer, provider, At(10, 30));
        await BookedAsync(customer, provider, At(9));
    }

    [Fact]
    public async Task Saving_a_profile_without_the_rules_keeps_them()
    {
        var provider = await NewProviderAsync(bufferMinutes: 15, noticeHours: 24);
        var saved = await JsonAsync(await provider.User.Client.PutAsJsonAsync("/api/v1/providers/me",
            new { displayName = "Renamed", timeZoneId = "UTC" }));
        Assert.Equal(15, saved.GetProperty("bufferMinutes").GetInt32());
        Assert.Equal(24, saved.GetProperty("cancellationNoticeHours").GetInt32());

        var invalid = await provider.User.Client.PutAsJsonAsync("/api/v1/providers/me",
            new { displayName = "Renamed", timeZoneId = "UTC", bufferMinutes = 241 });
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
    }

    [Fact]
    public async Task Customers_cannot_change_a_confirmed_appointment_after_the_deadline()
    {
        var provider = await NewProviderAsync(noticeHours: 24);
        var customer = await NewUserAsync();
        var id = await BookedAsync(customer, provider, At(10));
        await JsonAsync(await ChangeAsync(provider.User, id, "confirm"));
        await MoveAppointmentAsync(id, TimeSpan.FromHours(23));

        await AssertProblemAsync(await ChangeAsync(customer, id, "cancel"), HttpStatusCode.Conflict, "24 hours before");
        await AssertProblemAsync(await customer.Client.PostAsJsonAsync($"/api/v1/appointments/{id}/reschedule",
            new { newStartAtUtc = At(14) }), HttpStatusCode.Conflict, "24 hours before");

        var cancelled = await JsonAsync(await ChangeAsync(provider.User, id, "cancel"));
        Assert.Equal("CancelledByProvider", cancelled.GetProperty("status").GetString());
    }

    [Fact]
    public async Task Customers_can_cancel_before_the_deadline_and_always_withdraw_a_request()
    {
        var provider = await NewProviderAsync(noticeHours: 24);
        var customer = await NewUserAsync();
        var confirmed = await BookedAsync(customer, provider, At(10));
        await JsonAsync(await ChangeAsync(provider.User, confirmed, "confirm"));
        await MoveAppointmentAsync(confirmed, TimeSpan.FromHours(25));
        await JsonAsync(await ChangeAsync(customer, confirmed, "cancel"));

        var pending = await BookedAsync(customer, provider, At(11));
        await MoveAppointmentAsync(pending, TimeSpan.FromHours(1));
        await JsonAsync(await ChangeAsync(customer, pending, "cancel"));
    }

    [Fact]
    public async Task A_stricter_policy_does_not_affect_existing_bookings()
    {
        var provider = await NewProviderAsync();
        var customer = await NewUserAsync();
        var id = await BookedAsync(customer, provider, At(10));
        await JsonAsync(await ChangeAsync(provider.User, id, "confirm"));
        await JsonAsync(await provider.User.Client.PutAsJsonAsync("/api/v1/providers/me",
            new { displayName = "Strict", timeZoneId = "UTC", cancellationNoticeHours = 168 }));

        await JsonAsync(await ChangeAsync(customer, id, "cancel"));
    }

    [Fact]
    public async Task Outcome_can_only_be_recorded_once_the_visit_has_started()
    {
        var provider = await NewProviderAsync();
        var customer = await NewUserAsync();
        var id = await BookedAsync(customer, provider, At(10));
        Assert.Equal(HttpStatusCode.Forbidden, (await ChangeAsync(customer, id, "confirm")).StatusCode);
        await JsonAsync(await ChangeAsync(provider.User, id, "confirm"));
        await AssertProblemAsync(await ChangeAsync(provider.User, id, "complete"), HttpStatusCode.Conflict, "not started");

        await MoveAppointmentAsync(id, TimeSpan.FromHours(-1));
        await AssertProblemAsync(await ChangeAsync(customer, id, "cancel"), HttpStatusCode.Conflict, "already started");
        await JsonAsync(await ChangeAsync(provider.User, id, "complete"));
        Assert.Equal(HttpStatusCode.Conflict, (await ChangeAsync(provider.User, id, "cancel")).StatusCode);
    }

    [Fact]
    public async Task Moving_an_appointment_frees_the_old_time_and_needs_a_new_confirmation()
    {
        var provider = await NewProviderAsync();
        var customer = await NewUserAsync();
        var id = await BookedAsync(customer, provider, At(10));
        await JsonAsync(await ChangeAsync(provider.User, id, "confirm"));

        var moved = await JsonAsync(await customer.Client.PostAsJsonAsync($"/api/v1/appointments/{id}/reschedule",
            new { newStartAtUtc = At(14) }), HttpStatusCode.Created);

        Assert.Equal("Pending", moved.GetProperty("status").GetString());
        var slots = await SlotsAsync(customer.Client, provider, At(0));
        Assert.Contains("10:00", slots);
        Assert.DoesNotContain("14:00", slots);
    }

    [Fact]
    public async Task Strangers_cannot_see_or_change_an_appointment()
    {
        var provider = await NewProviderAsync();
        var id = await BookedAsync(await NewUserAsync(), provider, At(10));
        var stranger = await NewUserAsync();
        Assert.Equal(HttpStatusCode.Forbidden, (await stranger.Client.GetAsync($"/api/v1/appointments/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await ChangeAsync(stranger, id, "cancel")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await NewClient().GetAsync($"/api/v1/appointments/{id}")).StatusCode);
    }
}
