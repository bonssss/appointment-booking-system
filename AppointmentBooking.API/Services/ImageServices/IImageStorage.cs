namespace AppointmentBooking.API.Services.ImageServices
{
    public sealed record StoredImage(string Url, string PublicId);

    /// <summary>
    /// Cloud file storage. Implement this to use a provider other than Cloudinary.
    /// </summary>
    public interface IImageStorage
    {
        bool IsConfigured { get; }

        /// <summary>Uploads an image and returns null when the storage refuses it or is unreachable.</summary>
        Task<StoredImage?> UploadAsync(byte[] content, string contentType, string folder, CancellationToken cancellationToken);

        /// <summary>Deletes an image. Failures are logged, never thrown.</summary>
        Task DeleteAsync(string publicId);
    }
}
