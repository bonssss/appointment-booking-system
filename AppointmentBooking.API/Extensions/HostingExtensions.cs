namespace AppointmentBooking.API.Extensions
{
    public static class HostingExtensions
    {
        /// <summary>
        /// True on hosts such as Vercel that pause the API between requests. Nothing may then run
        /// in the background: emails go out before the response, and a daily job sends reminders.
        /// </summary>
        public static bool IsServerless(this IConfiguration configuration) =>
            configuration.GetValue("Hosting:Serverless", false);

        /// <summary>How long before an appointment its reminder may be sent.</summary>
        public static double ReminderLeadHours(this IConfiguration configuration)
        {
            var hours = Math.Clamp(configuration.GetValue("Reminders:LeadHours", 24d), 0.25, 168);
            // One run a day: with less than this, some visits would be reminded only minutes ahead.
            return configuration.IsServerless() ? Math.Max(hours, 36) : hours;
        }
    }
}
