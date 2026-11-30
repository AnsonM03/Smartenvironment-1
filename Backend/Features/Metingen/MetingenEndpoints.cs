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
    }
}