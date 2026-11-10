using System;

namespace Backend.Entities
{
    public class SensorMetingEntity
    {
       public Guid Id { get; set; }
        public string DeviceId { get; set; } = string.Empty;
        public DeviceEntity? Device { get; set; }
        public DateTime TimestampUtc { get; set; }
        
        public int MsgCount { get; set; }

        public double Temperature { get; set; }
        public string TemperatureUnit { get; set; } = string.Empty;

        public double Humidity { get; set; }
        public string HumidityUnit { get; set; } = string.Empty;

        public double Pressure { get; set; }
        public string PressureUnit { get; set; } = string.Empty; 
    }
}
