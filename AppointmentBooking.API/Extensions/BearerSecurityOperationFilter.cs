using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.OpenApi;
using Swashbuckle.AspNetCore.SwaggerGen;

namespace AppointmentBooking.API.Extensions
{
    /// <summary>
    /// Applies the Bearer security requirement only to actions that are not
    /// decorated with [AllowAnonymous] on the action or its controller.
    /// </summary>
    public sealed class BearerSecurityOperationFilter : IOperationFilter
    {
        public void Apply(OpenApiOperation operation, OperationFilterContext context)
        {
            var isAnonymous = context.ApiDescription.CustomAttributes()
                .Any(attribute => attribute is AllowAnonymousAttribute);

            if (isAnonymous)
            {
                return;
            }

            operation.Security ??= [];
            operation.Security.Add(new OpenApiSecurityRequirement
            {
                [new OpenApiSecuritySchemeReference("Bearer")] = []
            });
        }
    }
}
