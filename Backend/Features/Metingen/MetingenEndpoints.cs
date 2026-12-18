using Backend.Data;
using Microsoft.EntityFrameworkCore;
using Backend.Features.UrbanSense;
using System.Net.Http.Json;
using System.Text.Json;
using System.Globalization;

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
                        device.ZoneId,
                        device.PositionX,
                        device.PositionY
                    })
                    .ToListAsync(cancellationToken);

                var zoneEntities = await db.Zones
                    .AsNoTracking()
                    .OrderBy(zone => zone.Id)
                    .ToListAsync(cancellationToken);
                var zones = zoneEntities.Select(ToZoneDeviceDto).ToList();

                return Results.Ok(new { devices, zones });
            });

            // De laatste 100 opgeslagen metingen ophalen.


            // Configuratie voor externe API-devices en hun sensorposities.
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

                // Zorg dat elk device direct beschikbaar is voor configuratie,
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
                    .ToListAsync(cancellationToken);
                var zoneDtos = zones.Select(ToZoneDeviceDto).ToList();
                var devices = await db.Devices.AsNoTracking()
                    .OrderBy(device => device.Name)
                    .Select(device => new ApiDeviceDto(device.Id, device.Name, device.ZoneId,
                        device.ZoneId == null ? null : db.Zones.Where(zone => zone.Id == device.ZoneId).Select(zone => zone.Name).FirstOrDefault(),
                        device.PositionX, device.PositionY))
                    .ToListAsync(cancellationToken);
                return Results.Ok(new DeviceConfigurationDto(zoneDtos, devices));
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
                    device.PositionX = null;
                    device.PositionY = null;
                    await db.SaveChangesAsync(cancellationToken);
                    return Results.NoContent();
                }

                if (zoneName.Length > 80)
                    return Results.BadRequest(new { message = "De zonenaam mag maximaal 80 tekens bevatten." });
                if (!request.PositionX.HasValue || !request.PositionY.HasValue
                    || !double.IsFinite(request.PositionX.Value) || !double.IsFinite(request.PositionY.Value)
                    || request.PositionX.Value < 0 || request.PositionX.Value > 100
                    || request.PositionY.Value < 0 || request.PositionY.Value > 100)
                    return Results.BadRequest(new { message = "Vul een geldige sensorpositie tussen 0 en 100% in." });

                var zone = await db.Zones.SingleOrDefaultAsync(item => item.Name == zoneName, cancellationToken);
                if (zone is null)
                {
                    zone = new Zone { Name = zoneName };
                    db.Zones.Add(zone);
                    await db.SaveChangesAsync(cancellationToken);
                }

                device.ZoneId = zone.Id;
                device.PositionX = request.PositionX.Value;
                device.PositionY = request.PositionY.Value;
                await db.SaveChangesAsync(cancellationToken);
                return Results.Ok(new ApiDeviceDto(
                    device.Id, device.Name, device.ZoneId, zone.Name,
                    device.PositionX, device.PositionY));
            }).RequireAuthorization("Management");

            group.MapPut("/zones/{zoneName}", async (
                string zoneName,
                UpdateZoneRequest request,
                SmartEnvironmentDbContext db,
                CancellationToken cancellationToken) =>
            {
                var name = zoneName.Trim();
                if (string.IsNullOrWhiteSpace(name) || name.Length > 80)
                    return Results.BadRequest(new { message = "De zonenaam moet 1 tot 80 tekens bevatten." });
                if (string.IsNullOrWhiteSpace(request.GreenhouseName)
                    || request.GreenhouseName.Length > 80
                    || string.IsNullOrWhiteSpace(request.CropName)
                    || request.CropName.Length > 80)
                    return Results.BadRequest(new { message = "Vul een geldig type kas en gewas in (maximaal 80 tekens)." });
                if (request.MapImage is not ("/img/glazen-kas-isometrisch.svg" or "/img/foliekas-isometrisch.svg"))
                    return Results.BadRequest(new { message = "Selecteer een geldige kasplattegrond." });
                if (!IsValidLimits(request.Limits))
                    return Results.BadRequest(new { message = "Vul voor temperatuur, luchtvochtigheid en luchtdruk vier oplopende, geldige grenswaarden in." });

                var zone = await db.Zones.SingleOrDefaultAsync(
                    item => item.Name == name, cancellationToken);
                if (zone is null)
                {
                    zone = new Zone { Name = name };
                    db.Zones.Add(zone);
                }

                zone.GreenhouseName = request.GreenhouseName.Trim();
                zone.CropName = request.CropName.Trim();
                zone.MapImage = request.MapImage;
                zone.LimitsJson = JsonSerializer.Serialize(request.Limits);

                await db.SaveChangesAsync(cancellationToken);
                return Results.Ok(ToZoneDeviceDto(zone));
            }).RequireAuthorization("Management");

            group.MapDelete("/zones/{zoneName}", async (
                string zoneName,
                SmartEnvironmentDbContext db,
                CancellationToken cancellationToken) =>
            {
                var zone = await db.Zones.SingleOrDefaultAsync(
                    item => item.Name == zoneName, cancellationToken);
                if (zone is null) return Results.NoContent();

                if (await db.Devices.AnyAsync(device => device.ZoneId == zone.Id, cancellationToken))
                    return Results.Conflict(new { message = $"Zone {zoneName} heeft nog gekoppelde API-meetpunten." });

                if (await db.Zones.CountAsync(cancellationToken) <= 1)
                    return Results.Conflict(new { message = "De laatste zone kan niet worden verwijderd." });

                db.Zones.Remove(zone);
                await db.SaveChangesAsync(cancellationToken);
                return Results.NoContent();
            }).RequireAuthorization("Management");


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

            group.MapGet("/{deviceId}/beschikbare-dagen", async (
                string deviceId,
                string metric,
                SmartEnvironmentDbContext db,
                CancellationToken cancellationToken) =>
            {
                if (!IsMeasurementType(metric))
                {
                    return Results.BadRequest(new { message = "Kies een geldige meetwaarde." });
                }

                if (!await db.Devices.AnyAsync(device => device.Id == deviceId, cancellationToken))
                {
                    return Results.NotFound();
                }

                var nowUtc = DateTime.UtcNow;
                var earliestUtc = nowUtc.AddMonths(-6);
                var query = db.Metingen
                    .AsNoTracking()
                    .Where(measurement =>
                        measurement.DeviceId == deviceId
                        && measurement.TimestampUtc >= earliestUtc
                        && measurement.TimestampUtc <= nowUtc);
                query = metric switch
                {
                    "temperature" => query.Where(measurement => measurement.Temperature.HasValue),
                    "humidity" => query.Where(measurement => measurement.Humidity.HasValue),
                    "pressure" => query.Where(measurement => measurement.Pressure.HasValue),
                    _ => query
                };

                var timestamps = await query
                    .Select(measurement => measurement.TimestampUtc)
                    .ToListAsync(cancellationToken);
                var timeZone = TimeZoneInfo.FindSystemTimeZoneById("Europe/Amsterdam");
                var dates = timestamps
                    .Select(timestamp => TimeZoneInfo.ConvertTimeFromUtc(
                        DateTime.SpecifyKind(timestamp, DateTimeKind.Utc),
                        timeZone))
                    .Select(timestamp => timestamp.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture))
                    .Distinct(StringComparer.Ordinal)
                    .OrderBy(date => date, StringComparer.Ordinal)
                    .ToArray();

                return Results.Ok(new { dates });
            });

            group.MapGet("/{deviceId}/historie", async (
                string deviceId,
                DateTimeOffset? startUtc,
                DateTimeOffset? endUtc,
                SmartEnvironmentDbContext db,
                CancellationToken cancellationToken) =>
            {
                if (startUtc is null || endUtc is null)
                {
                    return Results.BadRequest(new { message = "Geef begin- en einddatum op." });
                }

                var nowUtc = DateTimeOffset.UtcNow;
                var earliestUtc = nowUtc.AddMonths(-6);
                if (endUtc <= startUtc || startUtc < earliestUtc || endUtc > nowUtc)
                {
                    return Results.BadRequest(new
                    {
                        message = "Kies een geldige periode binnen de afgelopen zes maanden."
                    });
                }

                if (!await db.Devices.AnyAsync(device => device.Id == deviceId, cancellationToken))
                {
                    return Results.NotFound();
                }

                var start = startUtc.Value.UtcDateTime;
                var end = endUtc.Value.UtcDateTime;
                var metingen = await db.Metingen
                    .AsNoTracking()
                    .Where(measurement =>
                        measurement.DeviceId == deviceId
                        && measurement.TimestampUtc >= start
                        && measurement.TimestampUtc <= end)
                    .Join(
                        db.Devices.AsNoTracking(),
                        measurement => measurement.DeviceId,
                        device => device.Id,
                        (measurement, device) => new
                        {
                            Measurement = measurement,
                            Device = device
                        })
                    .OrderBy(row => row.Measurement.TimestampUtc)
                    .Select(row => new GetMetingDto(
                        row.Measurement.Id,
                        row.Measurement.DeviceId,
                        row.Device.Name,
                        DateTime.SpecifyKind(row.Measurement.TimestampUtc, DateTimeKind.Utc),
                        row.Measurement.Temperature,
                        "C",
                        row.Measurement.Humidity,
                        "percent",
                        row.Measurement.Pressure,
                        "hPa"))
                    .ToListAsync(cancellationToken);

                return Results.Ok(metingen);
            });

            group.MapGet("/{deviceId}", async (
                string deviceId,
                SmartEnvironmentDbContext db,
                CancellationToken cancellationToken) =>
            {
                if (!await db.Devices.AnyAsync(device => device.Id == deviceId, cancellationToken))
                    return Results.NotFound();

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
        private static ZoneDeviceDto ToZoneDeviceDto(Zone zone)
        {
            var limits = string.IsNullOrWhiteSpace(zone.LimitsJson)
                ? new Dictionary<string, double[]>()
                : JsonSerializer.Deserialize<Dictionary<string, double[]>>(zone.LimitsJson)
                    ?? new Dictionary<string, double[]>();

            return new ZoneDeviceDto(
                zone.Id, zone.Name, zone.GreenhouseName, zone.CropName, zone.MapImage, limits);
        }

        private static bool IsValidLimits(Dictionary<string, double[]>? limits)
        {
            var expectedTypes = new[] { "temperature", "humidity", "pressure" };
            if (limits is null || limits.Count != expectedTypes.Length) return false;

            foreach (var type in expectedTypes)
            {
                if (!limits.TryGetValue(type, out var values)
                    || values.Length != 4
                    || values.Any(value => !double.IsFinite(value)))
                    return false;

                for (var index = 1; index < values.Length; index++)
                {
                    if (values[index] <= values[index - 1]) return false;
                }
            }

            return true;
        }

        private static bool IsMeasurementType(string metric) =>
            metric is "temperature" or "humidity" or "pressure";
    }
}

namespace Backend.Features.Metingen
{
    public sealed record ZoneDeviceDto(
        int Id,
        string Name,
        string? GreenhouseName,
        string? CropName,
        string? MapImage,
        Dictionary<string, double[]> Limits);
    public sealed record ApiDeviceDto(
        string Id, string Name, int? ZoneId, string? ZoneName,
        double? PositionX, double? PositionY);
    public sealed record DeviceConfigurationDto(IReadOnlyList<ZoneDeviceDto> Zones, IReadOnlyList<ApiDeviceDto> Devices);
    public sealed record AssignDeviceZoneRequest(
        string? ZoneName, double? PositionX, double? PositionY);
    public sealed record UpdateZoneRequest(
        string? GreenhouseName,
        string? CropName,
        string? MapImage,
        Dictionary<string, double[]>? Limits);
    public sealed record DeviceCatalog(int Count, IReadOnlyList<DeviceCatalogItem>? Devices);
    public sealed record DeviceCatalogItem(string? DeviceId, string? DeviceName);
}
