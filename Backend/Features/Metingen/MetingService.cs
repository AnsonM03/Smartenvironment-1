using System;
using Microsoft.EntityFrameworkCore;
using Backend.Data;

namespace Backend.Features.Metingen
{
    public class MetingService : IMetingService
    {

        private readonly SmartEnvironmentDbContext _dbContext;

        public MetingService(SmartEnvironmentDbContext dbContext)
        {
            _dbContext = dbContext;
        }
        public async Task ProcessMetingAsync(CreateMetingDto dto, CancellationToken cancellationToken = default)
        {
            if (dto.Temperature is < -40 or > 80)
            {
                throw new ArgumentOutOfRangeException(
                    nameof(dto.Temperature),
                    "Temperature must be between -40 and 80 degrees Celsius.");
            }

            var utcTimestamp = dto.Timestamp.Kind == DateTimeKind.Utc
                ? dto.Timestamp
                : dto.Timestamp.ToUniversalTime();

            bool exists = await _dbContext.Metingen
                .AnyAsync(m => m.DeviceId == dto.DeviceId && m.TimestampUtc == utcTimestamp, cancellationToken);

            if (exists) return;

            var device = await _dbContext.Devices
                .SingleOrDefaultAsync(d => d.Id == dto.DeviceId, cancellationToken);

            if (device is null)
            {
                _dbContext.Devices.Add(new Device
                {
                    Id = dto.DeviceId,
                    Name = dto.DeviceName ?? "Onbekend meetpunt"
                });
            }
            else if (!string.IsNullOrWhiteSpace(dto.DeviceName))
            {
                device.Name = dto.DeviceName;
            }

            var meting = new Meting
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
