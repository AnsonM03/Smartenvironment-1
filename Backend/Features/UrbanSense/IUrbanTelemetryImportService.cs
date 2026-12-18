namespace Backend.Features.UrbanSense;

public interface IUrbanTelemetryImportService
{
    Task<UrbanTelemetryImportResult> ImportAsync(
        string deviceId,
        int limit,
        CancellationToken cancellationToken);
}

public sealed record UrbanTelemetryImportResult(
    int StatusCode,
    int Added,
    int Skipped,
    TimeSpan? RetryAfter,
    string? Error)
{
    public bool Succeeded => StatusCode == StatusCodes.Status200OK;
}
