using System.Net.Http.Json;
using System.Text.Json;
using Backend.Data;
using Microsoft.EntityFrameworkCore;

namespace Backend.Features.UrbanSense;

public sealed class UrbanTelemetryImportService(
    IUrbanServices urbanSense,
    SmartEnvironmentDbContext db) : IUrbanTelemetryImportService
{
    public async Task<UrbanTelemetryImportResult> ImportAsync(
        string deviceId,
        int limit,
        CancellationToken cancellationToken)
    {
        using var response = await urbanSense.GetDeviceTelemetryResponseAsync(
            deviceId,
            limit,
            cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            return new UrbanTelemetryImportResult(
                (int)response.StatusCode,
                0,
                0,
                GetRetryAfter(response),
                "Urban Sense kon de historische metingen niet leveren.");
        }

        Telemetry? telemetry;
        try
        {
            telemetry = await response.Content.ReadFromJsonAsync<Telemetry>(
                cancellationToken: cancellationToken);
        }
        catch (JsonException)
        {
            return InvalidResponse();
        }

        if (telemetry is null
            || !string.Equals(telemetry.DeviceId, deviceId, StringComparison.Ordinal)
            || telemetry.Measurements is null
            || telemetry.Measurements.Any(measurement => measurement.Timestamp is null))
        {
            return InvalidResponse();
        }

        var device = await db.Devices.SingleOrDefaultAsync(
            item => item.Id == deviceId,
            cancellationToken);
        if (device is null)
        {
            device = new Device
            {
                Id = deviceId,
                Name = string.IsNullOrWhiteSpace(telemetry.DeviceName)
                    ? deviceId
                    : telemetry.DeviceName
            };
            db.Devices.Add(device);
        }
        else if (device.Name == device.Id && !string.IsNullOrWhiteSpace(telemetry.DeviceName))
        {
            device.Name = telemetry.DeviceName;
        }

        var measurements = telemetry.Measurements;
        var timestamps = measurements
            .Select(measurement => measurement.Timestamp!.Value.UtcDateTime)
            .Distinct()
            .ToArray();
        var storedTimestamps = timestamps.Length == 0
            ? new HashSet<DateTime>()
            : (await db.Metingen
                .Where(measurement =>
                    measurement.DeviceId == deviceId
                    && timestamps.Contains(measurement.TimestampUtc))
                .Select(measurement => measurement.TimestampUtc)
                .ToListAsync(cancellationToken))
                .ToHashSet();

        var added = 0;
        foreach (var measurement in measurements)
        {
            var timestampUtc = measurement.Timestamp!.Value.UtcDateTime;
            if (!storedTimestamps.Add(timestampUtc))
            {
                continue;
            }

            db.Metingen.Add(new Meting
            {
                Id = Guid.NewGuid(),
                DeviceId = deviceId,
                TimestampUtc = timestampUtc,
                Temperature = measurement.Temperature,
                Humidity = measurement.Humidity,
                Pressure = measurement.Pressure
            });
            added++;
        }

        if (db.ChangeTracker.HasChanges())
        {
            await db.SaveChangesAsync(cancellationToken);
        }

        return new UrbanTelemetryImportResult(
            StatusCodes.Status200OK,
            added,
            measurements.Length - added,
            null,
            null);
    }

    private static UrbanTelemetryImportResult InvalidResponse() =>
        new(
            StatusCodes.Status502BadGateway,
            0,
            0,
            null,
            "Urban Sense gaf een ongeldige telemetry-response terug.");

    private static TimeSpan? GetRetryAfter(HttpResponseMessage response)
    {
        var retryAfter = response.Headers.RetryAfter;
        if (retryAfter?.Delta is { } delta)
        {
            return delta > TimeSpan.Zero ? delta : TimeSpan.Zero;
        }

        if (retryAfter?.Date is { } date)
        {
            var remaining = date - DateTimeOffset.UtcNow;
            return remaining > TimeSpan.Zero ? remaining : TimeSpan.Zero;
        }

        return null;
    }

    private sealed record Telemetry(
        string? DeviceId,
        string? DeviceName,
        Measurement[]? Measurements);

    private sealed record Measurement(
        DateTimeOffset? Timestamp,
        double? Temperature,
        double? Humidity,
        double? Pressure);
}
