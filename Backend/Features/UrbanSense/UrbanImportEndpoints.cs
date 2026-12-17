using System.Net;
using System.Net.Http.Json;
using Backend.Data;
using Microsoft.EntityFrameworkCore;

namespace Backend.Features.UrbanSense;

public static class UrbanImportEndpoints
{
    public static void MapUrbanImportEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapPost("/api/import/urban-sense/{deviceId}", ImportAsync).RequireAuthorization("Management");
    }

    private static async Task<IResult> ImportAsync(
        string deviceId,
        int? limit,
        IUrbanServices urbanSense,
        SmartEnvironmentDbContext db,
        HttpContext context,
        CancellationToken cancellationToken)
    {
        var aantal = limit ?? 10;
        if (aantal is < 1 or > 500)
            return Results.BadRequest(new { bericht = "Gebruik een limit tussen 1 en 500." });

        using var response = await urbanSense.GetDeviceTelemetryResponseAsync(
            deviceId, aantal, cancellationToken);

        if (response.StatusCode == HttpStatusCode.NotFound)
            return Results.NotFound(new { bericht = "Meetpunt niet gevonden." });

        if (response.StatusCode == HttpStatusCode.TooManyRequests)
        {
            if (response.Headers.RetryAfter is not null)
            {
                context.Response.Headers["Retry-After"] = response.Headers.RetryAfter.ToString();
            }

            return Results.StatusCode(429);
        }

        if (!response.IsSuccessStatusCode)
            return Results.Problem("Urban Sense kon de metingen niet leveren.", statusCode: 502);

        var telemetry = await response.Content.ReadFromJsonAsync<Telemetry>(
            cancellationToken: cancellationToken);

        if (telemetry is null || telemetry.DeviceId != deviceId)
            return Results.Problem("Ongeldige reactie van Urban Sense.", statusCode: 502);

        if (!await db.Devices.AnyAsync(d => d.Id == deviceId, cancellationToken))
        {
            db.Devices.Add(new Device
            {
                Id = deviceId,
                Name = telemetry.DeviceName ?? deviceId
            });
        }

        var timestamps = telemetry.Measurements
            .Select(m => m.Timestamp.UtcDateTime)
            .Distinct()
            .ToArray();

        var opgeslagen = (await db.Metingen
            .Where(m => m.DeviceId == deviceId && timestamps.Contains(m.TimestampUtc))
            .Select(m => m.TimestampUtc)
            .ToListAsync(cancellationToken)).ToHashSet();

        var toegevoegd = 0;
        foreach (var meting in telemetry.Measurements)
        {
            if (!opgeslagen.Add(meting.Timestamp.UtcDateTime))
                continue;

            db.Metingen.Add(new Meting
            {
                Id = Guid.NewGuid(),
                DeviceId = deviceId,
                TimestampUtc = meting.Timestamp.UtcDateTime,
                Temperature = meting.Temperature,
                Humidity = meting.Humidity,
                Pressure = meting.Pressure
            });
            toegevoegd++;
        }

        await db.SaveChangesAsync(cancellationToken);
        return Results.Ok(new
        {
            deviceId,
            toegevoegd,
            overgeslagen = telemetry.Measurements.Length - toegevoegd
        });
    }

    private sealed record Telemetry(
        string DeviceId, string? DeviceName, Measurement[] Measurements);

    private sealed record Measurement(
        DateTimeOffset Timestamp, double Temperature, double Humidity, double Pressure);
}