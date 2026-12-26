using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace AppointmentBooking.API.Services.ImageServices
{
    /// <summary>
    /// Stores images in Cloudinary through its signed REST API, so the secret stays on
    /// the server. Configure Cloudinary:CloudName, Cloudinary:ApiKey and Cloudinary:ApiSecret.
    /// </summary>
    public class CloudinaryImageStorage : IImageStorage
    {
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly ILogger<CloudinaryImageStorage> _logger;
        private readonly string? _cloudName;
        private readonly string? _apiKey;
        private readonly string? _apiSecret;
        private readonly string _rootFolder;

        public CloudinaryImageStorage(IHttpClientFactory httpClientFactory, IConfiguration configuration, ILogger<CloudinaryImageStorage> logger)
        {
            _httpClientFactory = httpClientFactory;
            _logger = logger;
            _cloudName = configuration["Cloudinary:CloudName"]?.Trim();
            _apiKey = configuration["Cloudinary:ApiKey"]?.Trim();
            _apiSecret = configuration["Cloudinary:ApiSecret"]?.Trim();
            var folder = configuration["Cloudinary:Folder"]?.Trim().Trim('/');
            _rootFolder = string.IsNullOrEmpty(folder) ? "appointly" : folder;
        }

        public bool IsConfigured =>
            !string.IsNullOrEmpty(_cloudName) && !string.IsNullOrEmpty(_apiKey) && !string.IsNullOrEmpty(_apiSecret);

        public async Task<StoredImage?> UploadAsync(byte[] content, string contentType, string folder, CancellationToken cancellationToken)
        {
            using var form = SignedForm(new SortedDictionary<string, string>(StringComparer.Ordinal)
            {
                ["allowed_formats"] = "jpg,png,webp",
                ["folder"] = $"{_rootFolder}/{folder}",
                // Applied before saving: caps the stored size and drops metadata such as GPS.
                ["transformation"] = "c_limit,fl_force_strip,h_1600,w_1600"
            });

            var file = new ByteArrayContent(content);
            file.Headers.ContentType = new MediaTypeHeaderValue(contentType);
            form.Add(file, "file", "upload");

            using var response = await SendAsync("upload", form, cancellationToken);
            if (response is null)
            {
                return null;
            }

            using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
            return new StoredImage(
                json.RootElement.GetProperty("secure_url").GetString()!,
                json.RootElement.GetProperty("public_id").GetString()!);
        }

        public async Task DeleteAsync(string publicId)
        {
            if (!IsConfigured)
            {
                _logger.LogWarning("Cannot delete image {PublicId}: Cloudinary is not configured.", publicId);
                return;
            }

            using var form = SignedForm(new SortedDictionary<string, string>(StringComparer.Ordinal)
            {
                // Also clears copies already cached on the CDN.
                ["invalidate"] = "true",
                ["public_id"] = publicId
            });

            using var response = await SendAsync("destroy", form, CancellationToken.None);
        }

        /// <summary>Signs the parameters as Cloudinary requires: sorted, joined, secret appended, SHA-1.</summary>
        private MultipartFormDataContent SignedForm(SortedDictionary<string, string> parameters)
        {
            parameters["timestamp"] = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();
            var toSign = string.Join('&', parameters.Select(p => $"{p.Key}={p.Value}")) + _apiSecret;
            var signature = Convert.ToHexStringLower(SHA1.HashData(Encoding.UTF8.GetBytes(toSign)));

            var form = new MultipartFormDataContent();
            foreach (var (name, value) in parameters)
            {
                form.Add(new StringContent(value), name);
            }

            form.Add(new StringContent(_apiKey!), "api_key");
            form.Add(new StringContent(signature), "signature");
            return form;
        }

        private async Task<HttpResponseMessage?> SendAsync(string action, HttpContent content, CancellationToken cancellationToken)
        {
            try
            {
                var client = _httpClientFactory.CreateClient();
                client.Timeout = TimeSpan.FromSeconds(30);
                var response = await client.PostAsync($"https://api.cloudinary.com/v1_1/{_cloudName}/image/{action}", content, cancellationToken);
                if (response.IsSuccessStatusCode)
                {
                    return response;
                }

                _logger.LogWarning("Cloudinary {Action} returned {StatusCode}: {Body}",
                    action, response.StatusCode, await response.Content.ReadAsStringAsync(cancellationToken));
                response.Dispose();
                return null;
            }
            catch (Exception ex) when (ex is HttpRequestException || (ex is TaskCanceledException && !cancellationToken.IsCancellationRequested))
            {
                _logger.LogWarning(ex, "Cloudinary {Action} could not be completed.", action);
                return null;
            }
        }
    }
}
