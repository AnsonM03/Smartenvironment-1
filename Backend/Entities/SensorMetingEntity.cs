using System;

namespace Backend.Entities
{
    public class SensorMetingEntity
    {
        public Guid Id { get; set; }
        public string DeviceId { get; set; } = string.Empty;
        public DeviceEntity? Device { get; set; }
        public DateTime TimestampUtc { get; set; }
        public double Temperature { get; set; } // °C
        public double Humidity { get; set; }    // %
        public double Pressure { get; set; }    // hPa
    }
}
