using System;
using Backend.Entities;
using Microsoft.EntityFrameworkCore;

namespace Backend.Features.Metingen
{
    public class MetingService : IMetingService
    {

        private readonly SmarEnvironmentDbContext _dbContext;

        public MetingService(SmarEnvironmentDbContext dbContext)
        {
            _dbContext = dbContext;
        }
        public async Task ProcessMetingAsync(CreateMetingDto dto, CancellationToken cancellationToken = default)
        {
            if (dto.Temperature < -40 || dto.Temperature > 80) return;

            var utcTimestamp = dto.Timestamp.Kind == DateTimeKind.Utc 
                ? dto.Timestamp 
                : dto.Timestamp.ToUniversalTime();

            bool exists = await _dbContext.Metingen
                .AnyAsync(m => m.DeviceId == dto.DeviceId && m.TimestampUtc == utcTimestamp, cancellationToken);

            if (exists) return;

            var deviceExists = await _dbContext.Devices
                .AnyAsync(d => d.Id == dto.DeviceId, cancellationToken);

            if (!deviceExists)
            {
                var newDevice = new DeviceEntity
                {
                    Id = dto.DeviceId,
                    Name = dto.DeviceName ?? "Onbekend meetpunt"
                };
                _dbContext.Devices.Add(newDevice);
                await _dbContext.SaveChangesAsync(cancellationToken);
            }

            var meting = new MetingEntity
            {
                DeviceId = dto.DeviceId,
                TimestampUtc = utcTimestamp,
                Temperature = dto.Temperature,
                Humidity = dto.Humidity,
                Pressure = dto.Pressure,
            };

            _dbContext.Metingen.Add(meting);
            await _dbContext.SaveChangesAsync(cancellationToken);
        }
    }
}
