using System;

namespace Backend.Entities
{
    public class DeviceEntity
    {
        public string Id { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public int? ZoneId { get; set; }
        public ZoneEntity? Zone { get; set; }
        public ICollection<SensorMetingEntity> Measurements { get; set; } = new List<SensorMetingEntity>();
    }
}
