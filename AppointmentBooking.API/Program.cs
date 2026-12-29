using System.Text;
using System.Threading.RateLimiting;
using AppointmentBooking.API.Context;
using AppointmentBooking.API.Extensions;
using AppointmentBooking.API.Health;
using AppointmentBooking.API.Middleware;
using AppointmentBooking.API.Services.AdminServices;
using AppointmentBooking.API.Services.AiServices;
using AppointmentBooking.API.Services.AppointmentServices;
using AppointmentBooking.API.Services.AuthServices;
using AppointmentBooking.API.Services.AvailabilityServices;
using AppointmentBooking.API.Services.CatalogServices;
using AppointmentBooking.API.Services.EmailServices;
using AppointmentBooking.API.Services.ImageServices;
using AppointmentBooking.API.Services.NotificationServices;
using AppointmentBooking.API.Services.ProviderServices;
using AppointmentBooking.API.Services.ReviewServices;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

builder.Services.AddControllers();

// Accept the comma-separated Cors__AllowedOrigins environment variable documented in
// .env.example as well as the JSON array form. The scalar value wins when present.
var corsValue = builder.Configuration["Cors:AllowedOrigins"];
var allowedOrigins = !string.IsNullOrWhiteSpace(corsValue)
    ? corsValue.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
    : builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
        ?? ["http://localhost:3000", "http://127.0.0.1:3000"];

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendPolicy", policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});
builder.Services.AddSingleton<DapperContext>();
builder.Services.AddScoped<IAuthServices, Authservices>();
builder.Services.AddScoped<IPasswordResetService, PasswordResetService>();
// Google Identity Services ID token verifier (OAuth 2.0 sign-in)
builder.Services.AddScoped<IGoogleTokenVerifier, GoogleTokenVerifier>();
builder.Services.AddScoped<IProviderService, ProviderService>();
builder.Services.AddScoped<IServiceCatalogService, ServiceCatalogService>();
builder.Services.AddScoped<IAvailabilityService, AvailabilityService>();
builder.Services.AddScoped<IAppointmentService, AppointmentService>();
builder.Services.AddScoped<IReviewService, ReviewService>();
// Emails are queued and sent in the background; the queue is one shared instance.
builder.Services.AddSingleton<IEmailSender, SmtpEmailService>();
builder.Services.AddSingleton<EmailQueue>();
builder.Services.AddSingleton<IEmailService>(services => services.GetRequiredService<EmailQueue>());
builder.Services.AddHostedService(services => services.GetRequiredService<EmailQueue>());
builder.Services.AddScoped<INotificationService, NotificationService>();
builder.Services.AddSingleton<AppointmentReminderService>();
builder.Services.AddHostedService(services => services.GetRequiredService<AppointmentReminderService>());
builder.Services.AddScoped<IAdminService, AdminService>();
builder.Services.AddHttpClient();
builder.Services.AddScoped<IAiAssistantService, GeminiAssistantService>();
builder.Services.AddSingleton<IImageStorage, CloudinaryImageStorage>();
builder.Services.AddScoped<IImageService, ImageService>();
builder.Services.AddHealthChecks()
    .AddCheck<DatabaseHealthCheck>("database");

var jwtKey = builder.Configuration["Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey))
{
    throw new InvalidOperationException("Jwt:Key is not configured.");
}

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "AppointmentBooking.API",
            ValidAudience = builder.Configuration["Jwt:Audience"] ?? "AppointmentBooking.Client",
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.Zero
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    // Partition per client: a single shared window would let one noisy client lock
    // every other user out of signing in.
    options.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(
        ClientKey(context),
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    options.AddPolicy("ai", context => RateLimitPartition.GetFixedWindowLimiter(
        ClientKey(context),
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 15, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));

    options.AddPolicy("images", context => RateLimitPartition.GetFixedWindowLimiter(
        ClientKey(context),
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));

    static string ClientKey(HttpContext context) =>
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
});
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Version = "v1",
        Title = "AppointmentBooking.API",
        Description = "API for appointment booking",
        TermsOfService = new Uri("https://example.com/terms"),
        Contact = new OpenApiContact
        {
            Name = "AppointmentBooking.API",

        },
        License = new OpenApiLicense
        {
            Name = "Apache 2.0",
            Url = new Uri("https://www.apache.org/licenses/LICENSE-2.0.html"),
        }
    });

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter your JWT access token."
    });

    // Only protected endpoints advertise the Bearer requirement; [AllowAnonymous]
    // actions are left alone by the operation filter.
    options.OperationFilter<BearerSecurityOperationFilter>();
});

// Behind a proxy or load balancer every request seems to come from the proxy, so all visitors
// would share one rate limit. Set this to the number of proxies in front of the API to use the
// address they report. Leave it at 0 without a proxy: anyone could fake the header.
var proxyCount = builder.Configuration.GetValue("ReverseProxy:Count", 0);
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.ForwardLimit = Math.Max(1, proxyCount);
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

var app = builder.Build();

if (proxyCount > 0)
{
    app.UseForwardedHeaders();
}

app.UseMiddleware<GlobalExceptionMiddleware>();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseHttpsRedirection();
}

app.UseCors("FrontendPolicy");

app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health");

app.MapControllers();

app.Run();

// Lets the test project start the API.
public partial class Program;
