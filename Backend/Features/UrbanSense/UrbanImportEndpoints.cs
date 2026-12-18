using System.Globalization;

namespace Backend.Features.UrbanSense;

public static class UrbanImportEndpoints
{
    public static void MapUrbanImportEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapPost(
            "/api/import/urban-sense/{deviceId}",
            ImportAsync).RequireAuthorization("Management");
    }

    private static async Task<IResult> ImportAsync(
        string deviceId,
        int? limit,
        IUrbanTelemetryImportService importer,
        HttpContext context,
        CancellationToken cancellationToken)
    {
        var amount = limit ?? 10;
        if (amount is < 1 or > 500)
        {
            return Results.BadRequest(new { bericht = "Gebruik een limit tussen 1 en 500." });
        }

        var result = await importer.ImportAsync(deviceId, amount, cancellationToken);
        if (result.Succeeded)
        {
            return Results.Ok(new
            {
                deviceId,
                toegevoegd = result.Added,
                overgeslagen = result.Skipped
            });
        }

        if (result.RetryAfter is { } retryAfter)
        {
            context.Response.Headers.RetryAfter = Math.Ceiling(retryAfter.TotalSeconds)
                .ToString(CultureInfo.InvariantCulture);
        }

        return result.StatusCode switch
        {
            StatusCodes.Status404NotFound =>
                Results.NotFound(new { bericht = "Meetpunt niet gevonden." }),
            StatusCodes.Status429TooManyRequests =>
                Results.StatusCode(StatusCodes.Status429TooManyRequests),
            _ => Results.Problem(result.Error, statusCode: StatusCodes.Status502BadGateway)
        };
    }
}
