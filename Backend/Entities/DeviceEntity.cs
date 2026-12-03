using System;

namespace Backend.Entities
{
    public class DeviceEntity
    {
        public required string Id { get; set; } = string.Empty;
        public required string Name { get; set; } = string.Empty;
        public int ZoneId { get; set; }
    }
}
