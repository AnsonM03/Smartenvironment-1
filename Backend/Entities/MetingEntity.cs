using System;

namespace Backend.Entities
{
    public class MetingEntity
    {
       public Guid Id { get; set; }
        public required string  DeviceId { get; set; } = string.Empty;
        public DeviceEntity? Device { get; set; }
        public DateTime TimestampUtc { get; set; }

        public double Temperature { get; set; }

        public double Humidity { get; set; }

        public double Pressure { get; set; }
    }
}
