using System;

namespace Backend.Entities
{
    public class ZoneEntity
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public ICollection<DeviceEntity> Devices { get; set; } = new List<DeviceEntity>();
    }
}
