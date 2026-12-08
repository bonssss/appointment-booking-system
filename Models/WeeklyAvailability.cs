namespace AppointmentBooking.API.Models
{
    public class WeeklyAvailability
    {
        public int Id { get; set; }
        public int ProviderProfileId { get; set; }
        public int DayOfWeek { get; set; }
        public TimeSpan StartLocalTime { get; set; }
        public TimeSpan EndLocalTime { get; set; }
        public DateTime? EffectiveFrom { get; set; }
        public DateTime? EffectiveTo { get; set; }
    }
}
