using AppointmentBooking.API.Context;
using Dapper;

namespace AppointmentBooking.API.Services.ImageServices
{
    /// <summary>
    /// Checks uploads, stores them in the cloud and links them to their owner. Replacing
    /// or removing an image also deletes the old file.
    /// </summary>
    public class ImageService : IImageService
    {
        public const int MaxBytes = 5 * 1024 * 1024;

        /// <summary>Where an image is linked. Names are constants, never user input.</summary>
        private sealed record Slot(string Table, string UrlColumn, string IdColumn, string Folder);

        private static readonly Slot UserPhoto = new("users", "photo_url", "photo_public_id", "users");
        private static readonly Slot ProviderPhoto = new("provider_profiles", "photo_url", "photo_public_id", "providers");
        private static readonly Slot ServiceImage = new("services", "image_url", "image_public_id", "services");

        private readonly DapperContext _context;
        private readonly IImageStorage _storage;

        public ImageService(DapperContext context, IImageStorage storage)
        {
            _context = context;
            _storage = storage;
        }

        public Task<(string? Url, string? Error, int StatusCode)> SetUserPhotoAsync(int userId, IFormFile file, CancellationToken cancellationToken)
            => ReplaceAsync(UserPhoto, userId, file, cancellationToken);

        public async Task<(string? Url, string? Error, int StatusCode)> SetProviderPhotoAsync(int userId, IFormFile file, CancellationToken cancellationToken)
        {
            var profileId = await FindProviderProfileIdAsync(userId);
            return profileId is null
                ? (null, "Create a provider profile before adding a photo.", StatusCodes.Status404NotFound)
                : await ReplaceAsync(ProviderPhoto, profileId.Value, file, cancellationToken);
        }

        public async Task<(string? Url, string? Error, int StatusCode)> SetServiceImageAsync(int userId, bool isAdmin, int serviceId, IFormFile file, CancellationToken cancellationToken)
        {
            var (error, statusCode) = await CheckServiceAccessAsync(userId, isAdmin, serviceId);
            return error is not null
                ? (null, error, statusCode)
                : await ReplaceAsync(ServiceImage, serviceId, file, cancellationToken);
        }

        public async Task<(bool Success, string? Error, int StatusCode)> RemoveUserPhotoAsync(int userId)
        {
            await LinkAsync(UserPhoto, userId, null);
            return (true, null, StatusCodes.Status204NoContent);
        }

        public async Task<(bool Success, string? Error, int StatusCode)> RemoveProviderPhotoAsync(int userId)
        {
            var profileId = await FindProviderProfileIdAsync(userId);
            if (profileId is null)
            {
                return (false, "Provider profile not found.", StatusCodes.Status404NotFound);
            }

            await LinkAsync(ProviderPhoto, profileId.Value, null);
            return (true, null, StatusCodes.Status204NoContent);
        }

        public async Task<(bool Success, string? Error, int StatusCode)> RemoveServiceImageAsync(int userId, bool isAdmin, int serviceId)
        {
            var (error, statusCode) = await CheckServiceAccessAsync(userId, isAdmin, serviceId);
            if (error is not null)
            {
                return (false, error, statusCode);
            }

            await LinkAsync(ServiceImage, serviceId, null);
            return (true, null, StatusCodes.Status204NoContent);
        }

        private async Task<(string? Url, string? Error, int StatusCode)> ReplaceAsync(Slot slot, int rowId, IFormFile file, CancellationToken cancellationToken)
        {
            if (!_storage.IsConfigured)
            {
                return (null, "Image uploads are not set up on this server yet.", StatusCodes.Status503ServiceUnavailable);
            }

            if (file.Length == 0)
            {
                return (null, "The image is empty.", StatusCodes.Status400BadRequest);
            }

            if (file.Length > MaxBytes)
            {
                return (null, "The image must be 5 MB or smaller.", StatusCodes.Status413PayloadTooLarge);
            }

            using var buffer = new MemoryStream((int)file.Length);
            await file.CopyToAsync(buffer, cancellationToken);
            var content = buffer.ToArray();

            var contentType = DetectImageType(content);
            if (contentType is null)
            {
                return (null, "Choose a JPG, PNG or WebP image.", StatusCodes.Status415UnsupportedMediaType);
            }

            var stored = await _storage.UploadAsync(content, contentType, slot.Folder, cancellationToken);
            if (stored is null)
            {
                return (null, "The image could not be stored. Please try again.", StatusCodes.Status502BadGateway);
            }

            try
            {
                if (!await LinkAsync(slot, rowId, stored))
                {
                    await _storage.DeleteAsync(stored.PublicId);
                    return (null, "The item this image belongs to no longer exists.", StatusCodes.Status404NotFound);
                }
            }
            catch
            {
                // Nothing points at the new file, so do not leave it behind.
                await _storage.DeleteAsync(stored.PublicId);
                throw;
            }

            return (stored.Url, null, StatusCodes.Status200OK);
        }

        /// <summary>
        /// Points the row at a new image, or at none, and deletes the file it replaced.
        /// The row lock makes simultaneous uploads each clean up exactly one old file.
        /// </summary>
        private async Task<bool> LinkAsync(Slot slot, int rowId, StoredImage? image)
        {
            using var connection = _context.CreateConnection();
            var sql = $"""
                WITH old AS (SELECT id, {slot.IdColumn} AS public_id FROM {slot.Table} WHERE id = @RowId FOR UPDATE)
                UPDATE {slot.Table} t
                SET {slot.UrlColumn} = @Url, {slot.IdColumn} = @PublicId, updated_at_utc = @Now
                FROM old
                WHERE t.id = old.id
                RETURNING t.id AS Id, old.public_id AS OldPublicId;
                """;

            var updated = await connection.QuerySingleOrDefaultAsync<LinkedRow>(sql, new
            {
                RowId = rowId,
                image?.Url,
                image?.PublicId,
                Now = DateTime.UtcNow
            });

            if (updated is null)
            {
                return false;
            }

            if (!string.IsNullOrEmpty(updated.OldPublicId))
            {
                await _storage.DeleteAsync(updated.OldPublicId);
            }

            return true;
        }

        private async Task<int?> FindProviderProfileIdAsync(int userId)
        {
            using var connection = _context.CreateConnection();
            return await connection.ExecuteScalarAsync<int?>(
                "SELECT id FROM provider_profiles WHERE user_id = @UserId LIMIT 1;",
                new { UserId = userId });
        }

        private async Task<(string? Error, int StatusCode)> CheckServiceAccessAsync(int userId, bool isAdmin, int serviceId)
        {
            using var connection = _context.CreateConnection();
            const string sql = """
                SELECT p.user_id
                FROM services s
                INNER JOIN provider_profiles p ON p.id = s.provider_profile_id
                WHERE s.id = @ServiceId AND s.is_active = TRUE
                LIMIT 1;
                """;

            var ownerUserId = await connection.ExecuteScalarAsync<int?>(sql, new { ServiceId = serviceId });
            if (ownerUserId is null)
            {
                return ("Service not found.", StatusCodes.Status404NotFound);
            }

            return isAdmin || ownerUserId == userId
                ? (null, StatusCodes.Status200OK)
                : ("You do not have permission to update this service.", StatusCodes.Status403Forbidden);
        }

        /// <summary>
        /// Identifies the format from the file's first bytes. The name and content type
        /// sent by the browser are not trusted.
        /// </summary>
        private static string? DetectImageType(ReadOnlySpan<byte> content)
        {
            if (content.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF]))
            {
                return "image/jpeg";
            }

            if (content.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))
            {
                return "image/png";
            }

            return content.Length > 12 && content.StartsWith("RIFF"u8) && content[8..].StartsWith("WEBP"u8)
                ? "image/webp"
                : null;
        }

        private sealed class LinkedRow
        {
            public int Id { get; set; }
            public string? OldPublicId { get; set; }
        }
    }
}
