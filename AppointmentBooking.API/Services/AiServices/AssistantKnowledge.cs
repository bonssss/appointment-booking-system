using System.Text.RegularExpressions;

namespace AppointmentBooking.API.Services.AiServices
{
    /// <summary>
    /// What the assistant knows about Appointly. It is the only source for "how does
    /// this work" answers, so update it whenever the behaviour of the app changes.
    /// </summary>
    public static class AssistantKnowledge
    {
        private sealed record Topic(string Title, string[] Keywords, string Text);

        private static readonly Topic[] Topics =
        [
            new("About Appointly", ["appointly", "about", "platform", "website", "this app", "this project"],
                "Appointly is an appointment booking platform. Customers find service providers, see live open times and request appointments. Providers manage services, hours and bookings. Administrators approve providers and manage users and categories."),
            new("Technology", ["technology", "tech stack", "built with", "framework", "database", "gemini", "which ai"],
                "Appointly is built with a Next.js and React website, an ASP.NET Core (.NET) API and a PostgreSQL database. This assistant uses Google Gemini."),
            new("Accounts", ["account", "sign up", "signup", "register", "log in", "login", "sign in", "google", "password", "email address", "change my name", "phone number"],
                "Create an account at /register as a Customer or a Provider, with an email and a password of at least 8 characters, or with Google. Sign in at /login. At /account, change your name, phone number and profile photo. To reset a forgotten password or change your current one, go to /forgot-password: a link is emailed to you that works once and expires after 30 minutes. There is currently no way to change your email address."),
            new("Photos", ["photo", "photos", "picture", "image", "images", "avatar", "upload", "logo"],
                "Everyone can add a profile photo at /account. Providers can also add a provider photo in the Profile tab and an image for each service in the Services tab, both at /provider. JPG, PNG and WebP images work."),
            new("Booking", ["book", "booking", "request", "find a provider", "make an appointment"],
                "Open /providers, search by provider or service name, filter by category or sort by rating. Open a provider, choose a service, a day and an open time (or Next available), add an optional note and press Request booking. Customers can also ask this assistant for a time and press Book on a card. Signing in is required to book. The request starts as Pending until the provider confirms it."),
            new("Appointment statuses", ["status", "pending", "confirmed", "rejected", "no-show", "completed", "accepted"],
                "Pending: waiting for the provider. Confirmed: accepted by the provider. Rejected: declined by the provider. Cancelled: ended by the customer, the provider or an administrator. Rescheduled: replaced by a new request. Completed: the visit took place. No-show: the customer did not attend."),
            new("Cancelling", ["cancel", "cancel my", "cancel a", "cancel an", "cancelling", "canceling", "cancellation"],
                "A Pending or Confirmed appointment can be cancelled. Customers do it at /appointments; providers do it from their dashboard. The other side is notified and the time becomes free again. A provider can require notice, such as 24 hours: after that, a customer can no longer cancel or move a Confirmed appointment in the app and should contact the provider. A Pending request can always be cancelled. The deadline is shown on the provider's page and on the appointment."),
            new("Rescheduling", ["reschedule", "rescheduling", "change the time", "move my", "another time", "different time"],
                "Customers can move a Pending or Confirmed appointment at /appointments: press Reschedule, choose a new day and time, then Confirm New Time. This creates a new request that the provider must confirm again. The provider's cancellation notice also applies to moving a Confirmed appointment."),
            new("Managing appointments", ["my appointments", "calendar", "ics", "upcoming", "history"],
                "/appointments shows a customer's upcoming and past appointments, a countdown to the next one and the history of each. Appointments can be added to Google Calendar or downloaded as an .ics file."),
            new("Time zones", ["time zone", "timezone", "local time"],
                "Open times are shown in the provider's time zone, which is named next to the times."),
            new("Notifications and reminders", ["notification", "notifications", "reminder", "reminders", "remind", "alert", "alerts"],
                "Both sides are notified in the app, and by email when email is set up, when an appointment is requested, confirmed, rejected, rescheduled or cancelled. The bell shows unread items and /notifications lists them all. {REMINDERS}"),
            new("Reviews", ["review", "reviews", "rating", "ratings", "stars", "feedback"],
                "After an appointment is marked Completed, its customer can leave one review with 1 to 5 stars and a comment at /appointments. Ratings appear on the provider's page and in the provider list. Administrators can hide inappropriate reviews, which then no longer count towards the rating."),
            new("Prices and payment", ["pay", "payment", "payments", "price", "prices", "cost", "refund", "fee"],
                "Each service shows its price, set by the provider. Appointly does not take payments online, so payment is arranged directly with the provider."),
            new("Becoming a provider", ["become a provider", "provider account", "approval", "approved", "offer my services", "as a provider"],
                "Register as a Provider, then in the dashboard at /provider fill in the profile (including the time zone), add services with a duration and price, and set weekly hours. An administrator must approve the profile before customers can find it."),
            new("Provider dashboard", ["dashboard", "working hours", "weekly hours", "block", "blocked", "day off", "earnings", "add a service"],
                "At /provider, providers confirm or reject requests, and mark a confirmed appointment Completed or No-show once its start time has passed. The Services tab manages services, Hours & Blocks sets weekly hours and blocks time off, Profile edits the public profile, the free minutes kept between appointments and the cancellation notice, and Overview shows the schedule and earnings figures."),
            new("Admin dashboard", ["admin", "administrator", "suspend", "categories", "roles"],
                "At /admin, administrators change user roles, activate or suspend accounts, approve or suspend providers, hide or restore reviews, and manage service categories. The Activity tab lists every such change and who made it."),
            new("Privacy and terms", ["privacy", "terms", "my data", "personal data", "cookies"],
                "The privacy policy is at /privacy and the terms of use are at /terms."),
            new("Display and search", ["dark mode", "theme", "light mode", "shortcut", "command menu"],
                "The sun or moon button switches between light and dark themes. Ctrl+K (or Cmd+K on a Mac) opens a quick search for pages and providers."),
        ];

        private static readonly Regex HelpQuestion = new(
            @"\b(how|why|where|who|explain|what('s| is| are| does| do| happens| if)|tell me about|can i|do i|do you|does|is there|is it|am i)\b",
            RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);

        /// <summary>Every topic, as text for the model's instructions.</summary>
        public static string ToPromptText(double? reminderLeadHours) =>
            string.Join("\n", Topics.Select(t => $"- {t.Title}: {Render(t, reminderLeadHours)}"));

        /// <summary>
        /// Answers a "how does this work" question without the model. Returns null when
        /// the message is not such a question or no topic fits.
        /// </summary>
        public static string? FindAnswer(string message, double? reminderLeadHours)
        {
            if (!HelpQuestion.IsMatch(message))
            {
                return null;
            }

            // Longer keywords are more specific, so "become a provider" beats "book".
            var best = Topics
                .Select(topic => (Topic: topic, Score: topic.Keywords
                    .Where(k => Regex.IsMatch(message, $@"\b{Regex.Escape(k)}\b", RegexOptions.IgnoreCase))
                    .Sum(k => k.Length)))
                .MaxBy(match => match.Score);

            return best.Score > 0 ? Render(best.Topic, reminderLeadHours) : null;
        }

        private static string Render(Topic topic, double? reminderLeadHours) =>
            topic.Text.Replace("{REMINDERS}", reminderLeadHours is { } hours
                ? $"Customers also get one reminder within the {hours} hours before a confirmed appointment."
                : "Automatic reminders before an appointment are currently turned off.");
    }
}
