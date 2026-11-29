using System;
using Microsoft.EntityFrameworkCore;
using Backend.Data;

namespace Backend.Features.Metingen
{
    public static class MetingenEndpoints
    {
        public static void MapSmartEnvEndpoints(this IEndpointRouteBuilder app)
        {
            var group = app.MapGroup("/api/metingen");

            group.MapGet("/actueel", async (
                SmartEnvironmentDbContext db,
                IConfiguration configuration,
                CancellationToken cancellationToken) =>
            {
                var staleAfterMinutes = configuration.GetValue(
                    "SensorReadings:StaleAfterMinutes",
                    15);
                if (staleAfterMinutes < 1)
                {
                    throw new InvalidOperationException(
                        "SensorReadings:StaleAfterMinutes must be greater than zero.");
                }

                var devices = await (
                    from device in db.Devices.AsNoTracking()
                    join zone in db.Zones.AsNoTracking()
                        on device.ZoneId equals (int?)zone.Id into deviceZones
                    from zone in deviceZones.DefaultIfEmpty()
                    select new DeviceLocation(
                        device.Id,
                        device.Name,
                        zone == null ? null : zone.Name,
                        zone == null ? null : zone.GreenhouseName))
                    .ToListAsync(cancellationToken);

                if (devices.Count == 0)
                {
                    return Results.Ok(Array.Empty<LatestSensorMeasurementDto>());
                }

                var deviceIds = devices.Select(device => device.DeviceId).ToArray();
                var latestReadings = await db.Metingen
                    .AsNoTracking()
                    .Where(meting => deviceIds.Contains(meting.DeviceId))
                    .Where(meting => !db.Metingen.Any(newer =>
                        newer.DeviceId == meting.DeviceId
                        && newer.TimestampUtc > meting.TimestampUtc))
                    .ToListAsync(cancellationToken);
                var readingsByDevice = latestReadings.ToDictionary(
                    meting => meting.DeviceId,
                    StringComparer.Ordinal);

                var nowUtc = DateTime.UtcNow;
                var staleAfter = TimeSpan.FromMinutes(staleAfterMinutes);
                var result = devices
                    .SelectMany(device =>
                    {
                        readingsByDevice.TryGetValue(device.DeviceId, out var latest);
                        return new[]
                        {
                            CreateLatestReading(
                                device, latest, "temperature", latest?.Temperature, "°C", nowUtc, staleAfter),
                            CreateLatestReading(
                                device, latest, "humidity", latest?.Humidity, "%", nowUtc, staleAfter),
                            CreateLatestReading(
                                device, latest, "pressure", latest?.Pressure, "hPa", nowUtc, staleAfter)
                        };
                    })
                    .ToList();

                return Results.Ok(result);
            });

            group.MapGet("/{deviceId}", async (string deviceId, SmartEnvironmentDbContext db) =>
            {
                var metingen = await db.Metingen
                    .Where(m => m.DeviceId == deviceId)
                    .OrderByDescending(m => m.TimestampUtc)
                    .Take(100)
                    .Join(db.Devices, m => m.DeviceId, d => d.Id, (m, d) => new { Meting = m, Device = d })
                    .OrderByDescending(row => row.Meting.TimestampUtc)
                    .Select(row => new GetMetingDto(
                        row.Meting.Id,
                        row.Meting.DeviceId,
                        row.Device.Name,
                        DateTime.SpecifyKind(row.Meting.TimestampUtc, DateTimeKind.Utc),
                        row.Meting.Temperature,
                        "C",
                        row.Meting.Humidity,
                        "percent",
                        row.Meting.Pressure,
                        "hPa"
                    ))
                    .ToListAsync();

                return Results.Ok(metingen);
            });
        }

        private static LatestSensorMeasurementDto CreateLatestReading(
            DeviceLocation device,
            Meting? latest,
            string measurementType,
            double? value,
            string unit,
            DateTime nowUtc,
            TimeSpan staleAfter)
        {
            var timestampUtc = value.HasValue && latest is not null
                ? DateTime.SpecifyKind(latest.TimestampUtc, DateTimeKind.Utc)
                : (DateTime?)null;
            var status = timestampUtc is null
                ? "missing"
                : nowUtc - timestampUtc.Value > staleAfter
                    ? "stale"
                    : "current";

            return new LatestSensorMeasurementDto(
                device.DeviceId,
                device.DeviceName,
                measurementType,
                value,
                unit,
                timestampUtc,
                device.GreenhouseName,
                device.ZoneName,
                status);
        }

        private sealed record DeviceLocation(
            string DeviceId,
            string DeviceName,
            string? ZoneName,
            string? GreenhouseName);
    }
}
