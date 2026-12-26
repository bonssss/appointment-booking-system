using AppointmentBooking.API.DTOS.Images;
using AppointmentBooking.API.Extensions;
using AppointmentBooking.API.Services.ImageServices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace AppointmentBooking.API.Controllers
{
    /// <summary>Uploads are sent as multipart/form-data with the image in a "file" field.</summary>
    [ApiController]
    [Route("api/v1")]
    [Authorize]
    [EnableRateLimiting("images")]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public class ImagesController : ControllerBase
    {
        // Room for the multipart wrapper around the largest accepted image.
        private const int MaxRequestBytes = ImageService.MaxBytes + 1024 * 1024;

        private readonly IImageService _imageService;

        public ImagesController(IImageService imageService)
        {
            _imageService = imageService;
        }

        [HttpPut("users/me/photo")]
        [RequestSizeLimit(MaxRequestBytes)]
        [ProducesResponseType(typeof(ImageResponse), StatusCodes.Status200OK)]
        public async Task<IActionResult> SetMyPhoto(IFormFile file, CancellationToken cancellationToken)
            => User.TryGetUserId(out var userId)
                ? ToResult(await _imageService.SetUserPhotoAsync(userId, file, cancellationToken))
                : Unauthorized();

        [HttpDelete("users/me/photo")]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        public async Task<IActionResult> RemoveMyPhoto()
            => User.TryGetUserId(out var userId)
                ? ToResult(await _imageService.RemoveUserPhotoAsync(userId))
                : Unauthorized();

        [HttpPut("providers/me/photo")]
        [Authorize(Roles = "Provider,Admin")]
        [RequestSizeLimit(MaxRequestBytes)]
        [ProducesResponseType(typeof(ImageResponse), StatusCodes.Status200OK)]
        public async Task<IActionResult> SetProviderPhoto(IFormFile file, CancellationToken cancellationToken)
            => User.TryGetUserId(out var userId)
                ? ToResult(await _imageService.SetProviderPhotoAsync(userId, file, cancellationToken))
                : Unauthorized();

        [HttpDelete("providers/me/photo")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        public async Task<IActionResult> RemoveProviderPhoto()
            => User.TryGetUserId(out var userId)
                ? ToResult(await _imageService.RemoveProviderPhotoAsync(userId))
                : Unauthorized();

        [HttpPut("services/{id:int}/image")]
        [Authorize(Roles = "Provider,Admin")]
        [RequestSizeLimit(MaxRequestBytes)]
        [ProducesResponseType(typeof(ImageResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> SetServiceImage(int id, IFormFile file, CancellationToken cancellationToken)
            => User.TryGetUserId(out var userId)
                ? ToResult(await _imageService.SetServiceImageAsync(userId, User.IsAdmin(), id, file, cancellationToken))
                : Unauthorized();

        [HttpDelete("services/{id:int}/image")]
        [Authorize(Roles = "Provider,Admin")]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> RemoveServiceImage(int id)
            => User.TryGetUserId(out var userId)
                ? ToResult(await _imageService.RemoveServiceImageAsync(userId, User.IsAdmin(), id))
                : Unauthorized();

        private IActionResult ToResult((string? Url, string? Error, int StatusCode) result)
            => result.Url is null
                ? Problem(detail: result.Error, statusCode: result.StatusCode)
                : Ok(new ImageResponse { Url = result.Url });

        private IActionResult ToResult((bool Success, string? Error, int StatusCode) result)
            => result.Success
                ? NoContent()
                : Problem(detail: result.Error, statusCode: result.StatusCode);
    }
}
