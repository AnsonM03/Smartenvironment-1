using Backend.Data;
using Backend.Tests.Fixtures;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Backend.Tests.Metingen;

public sealed class DatabaseIntegrationTests
{
    [Fact]
    public async Task Seed_CreatesZonesDevicesAndMeasurements()
    {
        // Arrange
        using var db = new TestDb();

        // Act
        await TestDataSeeder.SeedAsync(db.Context);

        // Assert
        Assert.Equal(2, await db.Context.Zones.CountAsync());
        Assert.Equal(2, await db.Context.Devices.CountAsync());
        Assert.Equal(3, await db.Context.Metingen.CountAsync());

        var linkedDevice = await db.Context.Devices.SingleAsync(d => d.Id == "sensor-001");
        var unlinkedDevice = await db.Context.Devices.SingleAsync(d => d.Id == "sensor-002");

        Assert.NotNull(linkedDevice.ZoneId);
        Assert.Null(unlinkedDevice.ZoneId);
    }

    [Fact]
    public async Task DeletingZone_SetsDeviceZoneIdToNull()
    {
        // Arrange
        using var db = new TestDb();
        await TestDataSeeder.SeedAsync(db.Context);

        var zoneA = await db.Context.Zones.SingleAsync(z => z.Name == "Kas A");

        // Act
        db.Context.Zones.Remove(zoneA);
        await db.Context.SaveChangesAsync();

        // Assert 
        db.Context.ChangeTracker.Clear();
        var device = await db.Context.Devices.SingleAsync(d => d.Id == "sensor-001");
        Assert.Null(device.ZoneId);
    }

    [Fact]
    public async Task DuplicateMeasurementTimestamp_ForSameDevice_ThrowsDbUpdateException()
    {
        // Arrange
        using var db = new TestDb();
        await TestDataSeeder.SeedAsync(db.Context);

        // Act 
        db.Context.Metingen.Add(new Meting
        {
            Id = Guid.NewGuid(),
            DeviceId = "sensor-001",
            TimestampUtc = TestDataSeeder.FixedUtcNow,
            Temperature = 25.0
        });

        // Assert 
        await Assert.ThrowsAsync<DbUpdateException>(() => db.Context.SaveChangesAsync());
    }
}
