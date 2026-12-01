using Backend.Data;
using Microsoft.EntityFrameworkCore;
using Backend.Features.UrbanSense;
using System.Net.Http.Json;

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


            // Configuratie voor het koppelen van externe API-devices aan kaszones.
            group.MapGet("/configuratie", async (
                SmartEnvironmentDbContext db,
                IUrbanServices urbanServices,
                ILoggerFactory loggerFactory,
                CancellationToken cancellationToken) =>
            {
                var logger = loggerFactory.CreateLogger("MetingenEndpoints");
                // Haal de actuele catalogus op via de backend. De subscription key blijft
                // daarmee uitsluitend op de server en de UI is niet afhankelijk van de poller.
                using var response = await urbanServices.GetDevicesResponseAsync(cancellationToken);
                if (!response.IsSuccessStatusCode)
                {
                    var status = (int)response.StatusCode;
                    logger.LogWarning("Urban Sense GET /devices failed with HTTP {StatusCode}.", status);
                    return Results.Problem(
                        title: status == 429
                            ? "De limiet voor sensor-API-aanvragen is bereikt. Probeer het later opnieuw."
                            : "De sensor-API kon de device-lijst niet ophalen.",
                        statusCode: status == 429 ? 429 : 502);
                }

                DeviceCatalog? catalog;
                try
                {
                    catalog = await response.Content.ReadFromJsonAsync<DeviceCatalog>(
                        cancellationToken: cancellationToken);
                }
                catch (System.Text.Json.JsonException exception)
                {
                    logger.LogWarning(exception, "Urban Sense returned an invalid GET /devices response.");
                    return Results.Problem(
                        title: "De sensor-API gaf een ongeldige device-lijst terug.",
                        statusCode: 502);
                }

                if (catalog?.Devices is null)
                {
                    return Results.Problem(
                        title: "De sensor-API response bevat geen devices-lijst.",
                        statusCode: 502);
                }

                // Zorg dat elk device direct beschikbaar is voor zonekoppeling,
                // ook wanneer de achtergrondpoller nog niet heeft gedraaid.
                foreach (var item in catalog.Devices)
                {
                    var id = item.DeviceId?.Trim();
                    if (string.IsNullOrWhiteSpace(id)) continue;

                    var device = await db.Devices.SingleOrDefaultAsync(
                        existing => existing.Id == id, cancellationToken);
                    var name = string.IsNullOrWhiteSpace(item.DeviceName) ? id : item.DeviceName.Trim();
                    if (device is null)
                        db.Devices.Add(new Device { Id = id, Name = name });
                    else if (device.Name == device.Id && name != id)
                        device.Name = name;
                }

                await db.SaveChangesAsync(cancellationToken);

                var zones = await db.Zones.AsNoTracking()
                    .OrderBy(zone => zone.Name)
                    .Select(zone => new ZoneDeviceDto(zone.Id, zone.Name, zone.GreenhouseName))
                    .ToListAsync(cancellationToken);
                var devices = await db.Devices.AsNoTracking()
                    .OrderBy(device => device.Name)
                    .Select(device => new ApiDeviceDto(device.Id, device.Name, device.ZoneId,
                        device.ZoneId == null ? null : db.Zones.Where(zone => zone.Id == device.ZoneId).Select(zone => zone.Name).FirstOrDefault()))
                    .ToListAsync(cancellationToken);
                return Results.Ok(new DeviceConfigurationDto(zones, devices));
            });

            group.MapPut("/devices/{deviceId}/zone", async (
                string deviceId,
                AssignDeviceZoneRequest request,
                SmartEnvironmentDbContext db,
                CancellationToken cancellationToken) =>
            {
                var device = await db.Devices.SingleOrDefaultAsync(item => item.Id == deviceId, cancellationToken);
                if (device is null) return Results.NotFound(new { message = "API-device niet gevonden." });

                var zoneName = request.ZoneName?.Trim();
                if (string.IsNullOrWhiteSpace(zoneName))
                {
                    device.ZoneId = null;
                    await db.SaveChangesAsync(cancellationToken);
                    return Results.NoContent();
                }

                if (zoneName.Length > 80)
                    return Results.BadRequest(new { message = "De zonenaam mag maximaal 80 tekens bevatten." });

                var zone = await db.Zones.SingleOrDefaultAsync(item => item.Name == zoneName, cancellationToken);
                if (zone is null)
                {
                    zone = new Zone { Name = zoneName };
                    db.Zones.Add(zone);
                    await db.SaveChangesAsync(cancellationToken);
                }

                var zoneAlreadyHasDevice = await db.Devices.AnyAsync(
                    other => other.Id != deviceId && other.ZoneId == zone.Id,
                    cancellationToken);
                if (zoneAlreadyHasDevice)
                    return Results.Conflict(new { message = $"Zone {zoneName} heeft al een API-sensor gekoppeld." });

                device.ZoneId = zone.Id;
                await db.SaveChangesAsync(cancellationToken);
                return Results.Ok(new ApiDeviceDto(device.Id, device.Name, device.ZoneId, zone.Name));
            });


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

            group.MapGet("/{deviceId}", async (
                string deviceId,
                SmartEnvironmentDbContext db,
                CancellationToken cancellationToken) =>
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
                status)
            {
                StaleAfterMinutes = staleAfter.TotalMinutes
            };
        }

        private sealed record DeviceLocation(
            string DeviceId,
            string DeviceName,
            string? ZoneName,
            string? GreenhouseName);
    }
}

namespace Backend.Features.Metingen
{
    public sealed record ZoneDeviceDto(int Id, string Name, string? GreenhouseName);
    public sealed record ApiDeviceDto(string Id, string Name, int? ZoneId, string? ZoneName);
    public sealed record DeviceConfigurationDto(IReadOnlyList<ZoneDeviceDto> Zones, IReadOnlyList<ApiDeviceDto> Devices);
    public sealed record AssignDeviceZoneRequest(string? ZoneName);
    public sealed record DeviceCatalog(int Count, IReadOnlyList<DeviceCatalogItem>? Devices);
    public sealed record DeviceCatalogItem(string? DeviceId, string? DeviceName);
}
