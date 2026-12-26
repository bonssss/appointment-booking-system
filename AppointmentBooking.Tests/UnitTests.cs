using AppointmentBooking.API.Extensions;
using AppointmentBooking.API.Services.AiServices;
using AppointmentBooking.API.Services.EmailServices;

namespace AppointmentBooking.Tests;

public sealed class UnitTests
{
    private static readonly TimeZoneInfo NewYork = TimeZoneInfo.FindSystemTimeZoneById("America/New_York");

    [Fact]
    public void Clock_changes_are_handled_without_errors()
    {
        Assert.Equal(new DateTime(2026, 1, 5, 14, 0, 0), new DateTime(2026, 1, 5, 9, 0, 0).ToUtcSafe(NewYork));
        Assert.Equal(new DateTime(2026, 7, 6, 13, 0, 0), new DateTime(2026, 7, 6, 9, 0, 0).ToUtcSafe(NewYork));
        // 02:30 does not exist on the night clocks go forward.
        Assert.Null(new DateTime(2026, 3, 8, 2, 30, 0).ToUtcSafe(NewYork));
    }

    [Theory]
    [InlineData("How do I cancel my booking?", "notice")]
    [InlineData("How do I reset my password?", "/forgot-password")]
    [InlineData("Where is the privacy policy?", "/privacy")]
    public void Assistant_answers_common_questions_without_the_model(string question, string expected) =>
        Assert.Contains(expected, AssistantKnowledge.FindAnswer(question, 24));

    [Fact]
    public void Emails_escape_what_people_typed()
    {
        var (_, html) = EmailTemplateBuilder.Build(new AppointmentEmailInfo { ServiceName = "<script>alert(1)</script>" });
        Assert.DoesNotContain("<script>", html);
    }
}
