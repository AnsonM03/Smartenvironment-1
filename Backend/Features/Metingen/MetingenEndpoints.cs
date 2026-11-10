using System;
using Backend.Data;
using Microsoft.EntityFrameworkCore;

namespace Backend.Features.Metingen
{
    public static class MetingenEndpoints
    {
        public static void MapSmartEnvEndpoints(this IEndpointRouteBuilder app)
        {
            var group = app.MapGroup("/api/metingen");

            group.MapGet("/{deviceId}", async (string deviceId, SmartEnvContext db) =>
            {
                var metingen = await db.Metingen
                    .Where(m => m.DeviceId == deviceId)
                    .OrderByDescending(m => m.TimestampUtc)
                    .Take(100)
                    .Select(m => new GetMetingDto(
                        m.Id,
                        m.DeviceId,
                        m.Device != null ? m.Device.Name : "Onbekend",
                        m.TimestampUtc,
                        m.Temperature,
                        m.TemperatureUnit,
                        m.Humidity,
                        m.HumidityUnit,
                        m.Pressure,
                        m.PressureUnit
                    ))
                    .ToListAsync();

                return Results.Ok(metingen);
            });
        }
    }
}
