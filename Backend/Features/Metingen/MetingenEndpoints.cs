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
    }
}
