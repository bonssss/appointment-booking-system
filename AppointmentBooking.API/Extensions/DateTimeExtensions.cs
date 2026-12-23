namespace AppointmentBooking.API.Extensions
{
    /// <summary>
    /// Helpers for normalizing incoming timestamps and converting local wall-clock
    /// times to UTC without throwing on daylight-saving transitions.
    /// </summary>
    public static class DateTimeExtensions
    {
        /// <summary>
        /// Converts any incoming value to true UTC. Unspecified values are treated as
        /// UTC (the API wire contract); Local values, including offset-bearing JSON
        /// values, are converted with <see cref="DateTime.ToUniversalTime"/>.
        /// </summary>
        public static DateTime ToUtc(this DateTime value) => value.Kind switch
        {
            DateTimeKind.Utc => value,
            DateTimeKind.Local => value.ToUniversalTime(),
            _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
        };

        /// <summary>
        /// Converts a local wall-clock time to UTC. Invalid times (the DST
        /// spring-forward gap) return null so callers can skip them. Ambiguous times
        /// (the fall-back overlap) resolve deterministically to standard time, i.e.
        /// the first occurrence.
        /// </summary>
        public static DateTime? ToUtcSafe(this DateTime local, TimeZoneInfo timeZone)
        {
            if (timeZone.IsInvalidTime(local))
            {
                return null;
            }

            if (timeZone.IsAmbiguousTime(local))
            {
                var offsets = timeZone.GetAmbiguousTimeOffsets(local);
                var standardOffset = offsets.FirstOrDefault(
                    offset => !timeZone.IsDaylightSavingTime(DateTime.SpecifyKind(local - offset, DateTimeKind.Utc)),
                    offsets[0]);

                return DateTime.SpecifyKind(local - standardOffset, DateTimeKind.Utc);
            }

            return TimeZoneInfo.ConvertTimeToUtc(local, timeZone);
        }

        /// <summary>
        /// Converts a day boundary to UTC. When midnight falls inside a DST gap the
        /// first valid minute of the day is used instead of throwing.
        /// </summary>
        public static DateTime ToUtcDayBoundary(this DateTime local, TimeZoneInfo timeZone)
        {
            var converted = local.ToUtcSafe(timeZone);
            if (converted.HasValue)
            {
                return converted.Value;
            }

            for (var minutes = 1; minutes < 60; minutes++)
            {
                converted = local.AddMinutes(minutes).ToUtcSafe(timeZone);
                if (converted.HasValue)
                {
                    return converted.Value;
                }
            }

            // A DST gap is always shorter than an hour; this is only a defensive fallback.
            return DateTime.SpecifyKind(local.AddHours(1), DateTimeKind.Utc);
        }
    }
}
