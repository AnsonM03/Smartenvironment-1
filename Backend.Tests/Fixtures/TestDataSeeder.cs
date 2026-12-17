using Backend.Data;

namespace Backend.Tests.Fixtures;

public static class TestDataSeeder
{
    public const string DefaultPassword = "TestPassword123!";
    public static readonly DateTime FixedUtcNow = new(2026, 1, 15, 12, 0, 0, DateTimeKind.Utc);

    public static async Task SeedAsync(SmartEnvironmentDbContext db, DateTime? utcNow = null)
    {
        if (db.Zones.Any()) return;
        var referenceTime = utcNow ?? FixedUtcNow;

        // Twee zones met verschillende grenswaarden
        var zoneA = new Zone
        {
            Name = "Kas A",
            GreenhouseName = "Noordkas",
            CropName = "Tomaat",
            MapImage = "/maps/kas-a.png",
            LimitsJson = """{"temperature":[15,18,26,30],"humidity":[50,60,80,90],"pressure":[990,1000,1025,1035]}"""
        };

        var zoneB = new Zone
        {
            Name = "Kas B",
            GreenhouseName = "Zuidkas",
            CropName = "Komkommer",
            MapImage = "/maps/kas-b.png",
            LimitsJson = """{"temperature":[16,20,28,32],"humidity":[55,65,85,95],"pressure":[995,1005,1020,1030]}"""
        };

        db.Zones.AddRange(zoneA, zoneB);
        await db.SaveChangesAsync();

        // Eén gekoppeld meetpunt (aan Kas A) en één niet-gekoppeld meetpunt
        var linkedDevice = new Device
        {
            Id = "sensor-001",
            Name = "Sensor Noord 1",
            ZoneId = zoneA.Id,
            PositionX = 25,
            PositionY = 50
        };

        var unlinkedDevice = new Device
        {
            Id = "sensor-002",
            Name = "Sensor Los",
            ZoneId = null,
            PositionX = null,
            PositionY = null
        };

        db.Devices.AddRange(linkedDevice, unlinkedDevice);

        // Metingen
        db.Metingen.AddRange(
            // Actuele meting
            new Meting
            {
                Id = Guid.NewGuid(),
                DeviceId = linkedDevice.Id,
                TimestampUtc = referenceTime,
                Temperature = 22.5,
                Humidity = 70.0,
                Pressure = 1013.2
            },
            // Verouderde meting (6 uur geleden)
            new Meting
            {
                Id = Guid.NewGuid(),
                DeviceId = unlinkedDevice.Id,
                TimestampUtc = referenceTime.AddHours(-6),
                Temperature = 19.0,
                Humidity = 65.0,
                Pressure = 1010.0
            },
            // Ontbrekende meting (geen waarden)
            new Meting
            {
                Id = Guid.NewGuid(),
                DeviceId = linkedDevice.Id,
                TimestampUtc = referenceTime.AddMinutes(-15),
                Temperature = null,
                Humidity = null,
                Pressure = null
            }
        );

        await db.SaveChangesAsync();
    }
}
