using System;
using Backend.Data;
using Backend.Entities;
using Backend.Features.SmartEnvironment.Dtos;
using Microsoft.EntityFrameworkCore;

namespace Backend.Features.SmartEnvironment.Services
{
    public class MetingService : IMetingService
    {

        private readonly SmartEnvContext _dbContext;

        public MetingService(SmartEnvContext dbContext)
        {
            _dbContext = dbContext;
        }
        public async Task ProcessMetingAsync(CreateMetingDto dto, CancellationToken cancellationToken = default)
        {
            if (dto.Temperature < -40 || dto.Temperature > 80) return;

            var utcTimestamp = dto.Timestamp.Kind == DateTimeKind.Utc 
                ? dto.Timestamp 
                : dto.Timestamp.ToUniversalTime();

            // 3. Dubbele metingen voorkomen
            bool exists = await _dbContext.Metingen
                .AnyAsync(m => m.DeviceId == dto.DeviceId && m.TimestampUtc == utcTimestamp, cancellationToken);

            if (exists) return;

            var meting = new SensorMetingEntity
            {
                DeviceId = dto.DeviceId,
                TimestampUtc = utcTimestamp,
                Temperature = dto.Temperature,
                Humidity = dto.Humidity,
                Pressure = dto.Pressure
            };

            _dbContext.Metingen.Add(meting);
            await _dbContext.SaveChangesAsync(cancellationToken);
        }
    }
}
