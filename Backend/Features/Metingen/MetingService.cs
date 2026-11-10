using System;
using Backend.Data;
using Backend.Entities;
using Microsoft.EntityFrameworkCore;

namespace Backend.Features.Metingen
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

            var meting = new SensorMetingEntity
            {
                DeviceId = dto.DeviceId,
                TimestampUtc = utcTimestamp,
                MsgCount = dto.MsgCount,
                Temperature = dto.Temperature,
                TemperatureUnit = dto.TemperatureUnit,
                Humidity = dto.Humidity,
                HumidityUnit = dto.HumidityUnit,
                Pressure = dto.Pressure,
                PressureUnit = dto.PressureUnit
            };

            _dbContext.Metingen.Add(meting);
            await _dbContext.SaveChangesAsync(cancellationToken);
        }
    }
}
