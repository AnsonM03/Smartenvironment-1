using System;
using Backend.Data;
using Backend.Features.SmartEnvironment.Dtos;
using Backend.Features.SmartEnvironment.Services;
using Microsoft.EntityFrameworkCore;

namespace Backend.Features.SmartEnvironment
{
    public static class SmartEnvEndpoints
    {
        public static void MapSmartEnvEndpoints(this IEndpointRouteBuilder app)
        {
            var group = app.MapGroup("/api/metingen");



            group.MapPost("/", async (CreateMetingDto dto, IMetingService processor) =>
            {
                await processor.ProcessMetingAsync(dto);
    
                return Results.Ok(new { Message = "Meting succesvol verwerkt." });
            });



            group.MapGet("/{deviceId}", async (string deviceId, SmartEnvContext db) =>
            {
                var metingen = await db.Metingen
                    .Where(m => m.DeviceId == deviceId)
                    .OrderByDescending(m => m.TimestampUtc)
                    .Take(100)
                    .Select(m => new GetMetingDto(
                        m.Id,
                        m.DeviceId,
                        m.TimestampUtc,
                        m.Temperature,
                        m.Humidity,
                        m.Pressure
                    ))
                    .ToListAsync();

                return Results.Ok(metingen);
            });
        }
    }
}
