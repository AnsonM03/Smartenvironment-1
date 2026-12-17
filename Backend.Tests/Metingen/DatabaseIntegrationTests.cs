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
        Assert.Equal(3, await db.Context.Devices.CountAsync());
        Assert.Equal(4, await db.Context.Metingen.CountAsync());

        var linkedDevice = await db.Context.Devices.SingleAsync(d => d.Id == "sensor-001");
        var unlinkedDevice = await db.Context.Devices.SingleAsync(d => d.Id == "sensor-002");
        var missingDevice = await db.Context.Devices.SingleAsync(d => d.Id == "sensor-003");
        var zone = await db.Context.Zones.SingleAsync(z => z.Name == "Kas A");
        var missingMeasurement = await db.Context.Metingen.SingleAsync(
            measurement => measurement.DeviceId == "sensor-003");

        Assert.NotNull(linkedDevice.ZoneId);
        Assert.Equal(25, linkedDevice.PositionX);
        Assert.Equal(50, linkedDevice.PositionY);
        Assert.Null(unlinkedDevice.ZoneId);
        Assert.Null(unlinkedDevice.PositionX);
        Assert.Null(missingDevice.ZoneId);
        Assert.Null(missingDevice.PositionX);
        Assert.Equal("Noordkas", zone.GreenhouseName);
        using var limits = System.Text.Json.JsonDocument.Parse(zone.LimitsJson!);
        Assert.Equal(15, limits.RootElement.GetProperty("temperature")[0].GetDouble());
        Assert.Null(missingMeasurement.Humidity);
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

    [Fact]
    public async Task Measurement_requires_an_existing_device()
    {
        using var db = new TestDb();
        db.Context.Metingen.Add(new Meting
        {
            Id = Guid.NewGuid(),
            DeviceId = "does-not-exist",
            TimestampUtc = TestDataSeeder.FixedUtcNow,
            Temperature = 20
        });

        await Assert.ThrowsAsync<DbUpdateException>(() => db.Context.SaveChangesAsync());
    }

    [Fact]
    public async Task Deleting_a_device_cascades_its_measurements()
    {
        using var db = new TestDb();
        await TestDataSeeder.SeedAsync(db.Context);
        var device = await db.Context.Devices.SingleAsync(item => item.Id == "sensor-001");

        db.Context.Devices.Remove(device);
        await db.Context.SaveChangesAsync();

        Assert.False(await db.Context.Metingen.AnyAsync(item => item.DeviceId == "sensor-001"));
    }
}
