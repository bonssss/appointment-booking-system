using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace AppointmentBooking.API.Middleware
{
    /// <summary>
    /// Catches unhandled exceptions and returns a consistent RFC 7807 ProblemDetails response.
    /// </summary>
    public class GlobalExceptionMiddleware
    {
        private readonly RequestDelegate _next;
        private readonly ILogger<GlobalExceptionMiddleware> _logger;
        private readonly IHostEnvironment _environment;

        public GlobalExceptionMiddleware(
            RequestDelegate next,
            ILogger<GlobalExceptionMiddleware> logger,
            IHostEnvironment environment)
        {
            _next = next;
            _logger = logger;
            _environment = environment;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            try
            {
                await _next(context);
            }
            catch (PostgresException ex) when (
                ex.SqlState == PostgresErrorCodes.UniqueViolation ||
                ex.SqlState == PostgresErrorCodes.ExclusionViolation)
            {
                _logger.LogWarning(ex, "Conflict processing {Method} {Path}", context.Request.Method, context.Request.Path);

                var isDuplicate = ex.SqlState == PostgresErrorCodes.UniqueViolation;
                context.Response.StatusCode = StatusCodes.Status409Conflict;
                context.Response.ContentType = "application/problem+json";

                var problem = new ProblemDetails
                {
                    Status = StatusCodes.Status409Conflict,
                    Title = isDuplicate ? "Duplicate resource." : "Scheduling conflict.",
                    Detail = isDuplicate
                        ? "A record with the same unique value already exists. Please use a different value."
                        : "The requested time overlaps an existing booking. Please choose a different time.",
                    Instance = context.Request.Path
                };

                await context.Response.WriteAsJsonAsync(problem);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Unhandled exception processing {Method} {Path}", context.Request.Method, context.Request.Path);
                if (ex is PostgresException { SqlState: PostgresErrorCodes.UndefinedColumn or PostgresErrorCodes.UndefinedTable })
                {
                    _logger.LogError("The database is missing an update. Run the scripts in the Database folder in order; they are safe to run again.");
                }

                context.Response.StatusCode = StatusCodes.Status500InternalServerError;
                context.Response.ContentType = "application/problem+json";

                var problem = new ProblemDetails
                {
                    Status = StatusCodes.Status500InternalServerError,
                    Title = "An unexpected error occurred.",
                    Detail = _environment.IsDevelopment() ? ex.Message : "Please try again later.",
                    Instance = context.Request.Path
                };

                await context.Response.WriteAsJsonAsync(problem);
            }
        }
    }
}
