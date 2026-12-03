using System;

namespace Backend.Entities
{
    public class ZoneEntity
    {
        public required int Id { get; set; }
        public required string Name { get; set; } = string.Empty;
    }
}
