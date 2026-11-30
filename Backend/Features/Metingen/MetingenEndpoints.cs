using Backend.Data;
using Microsoft.EntityFrameworkCore;

namespace Backend.Features.Metingen
{
    public static class MetingenEndpoints
    {
        public static void MapSmartEnvEndpoints(
            this IEndpointRouteBuilder app)
        {
            var group = app.MapGroup("/api/metingen");

            // Meetpunten en zones uit de database ophalen.
            group.MapGet("/catalogus", async (
                SmartEnvironmentDbContext db,
                CancellationToken cancellationToken) =>
            {
                var devices = await db.Devices
                    .AsNoTracking()
                    .OrderBy(device => device.Id)
                    .Select(device => new
                    {
                        device.Id,
                        device.Name,
                        device.ZoneId
                    })
                    .ToListAsync(cancellationToken);

                var zones = await db.Zones
                    .AsNoTracking()
                    .OrderBy(zone => zone.Id)
                    .Select(zone => new
                    {
                        zone.Id,
                        zone.Name
                    })
                    .ToListAsync(cancellationToken);

                return Results.Ok(new { devices, zones });
            });

            // De laatste 100 opgeslagen metingen ophalen.
            group.MapGet("/{deviceId}", async (
                string deviceId,
                SmartEnvironmentDbContext db,
                CancellationToken cancellationToken) =>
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
                    .AsNoTracking()
                    .Where(meting => meting.DeviceId == deviceId)
                    .OrderByDescending(meting => meting.TimestampUtc)
                    .Take(100)
                    .Join(
                        db.Devices,
                        meting => meting.DeviceId,
                        device => device.Id,
                        (meting, device) => new
                        {
                            Meting = meting,
                            Device = device
                        })
                    .OrderByDescending(row => row.Meting.TimestampUtc)
                    .Select(row => new GetMetingDto(
                        row.Meting.Id,
                        row.Meting.DeviceId,
                        row.Device.Name,
                        DateTime.SpecifyKind(
                            row.Meting.TimestampUtc,
                            DateTimeKind.Utc),
                        row.Meting.Temperature,
                        "C",
                        row.Meting.Humidity,
                        "percent",
                        row.Meting.Pressure,
                        "hPa"
                    ))
                    .ToListAsync(cancellationToken);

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