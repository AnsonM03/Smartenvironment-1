using Backend.Data;
using Backend.Features.Accounts;
using Microsoft.AspNetCore.Identity;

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

        var missingDevice = new Device
        {
            Id = "sensor-003",
            Name = "Sensor Zonder Meting",
            ZoneId = null,
            PositionX = null,
            PositionY = null
        };

        db.Devices.AddRange(linkedDevice, unlinkedDevice, missingDevice);

        // Metingen
        db.Metingen.AddRange(
            // Actuele metingen
            new Meting
            {
                Id = Guid.NewGuid(),
                DeviceId = linkedDevice.Id,
                TimestampUtc = referenceTime,
                Temperature = 22.5,
                Humidity = 70.0,
                Pressure = 1013.2
            },
            // Verouderde metingen
            new Meting
            {
                Id = Guid.NewGuid(),
                DeviceId = unlinkedDevice.Id,
                TimestampUtc = referenceTime.AddHours(-6),
                Temperature = 19.0,
                Humidity = 65.0,
                Pressure = 1010.0
            },
            // Ontbrekende metingen
            new Meting
            {
                Id = Guid.NewGuid(),
                DeviceId = linkedDevice.Id,
                TimestampUtc = referenceTime.AddMinutes(-15),
                Temperature = null,
                Humidity = null,
                Pressure = null
            },
            new Meting
            {
                Id = Guid.NewGuid(),
                DeviceId = missingDevice.Id,
                TimestampUtc = referenceTime,
                Temperature = null,
                Humidity = null,
                Pressure = null
            }
        );

        await db.SaveChangesAsync();
    }

    public static async Task SeedUsersAsync(UserManager<DashboardUser> users)
    {
        await EnsureUserAsync(users, "owner@test.local", "Test Eigenaar", "Owner", mustChangePassword: false);
        await EnsureUserAsync(users, "admin@test.local", "Test Admin", "Admin", mustChangePassword: false);
        await EnsureUserAsync(users, "viewer@test.local", "Test Viewer", "Viewer", mustChangePassword: false);
        await EnsureUserAsync(users, "tempviewer@test.local", "Tijdelijke Viewer", "Viewer", mustChangePassword: true);
    }

    private static async Task EnsureUserAsync(
        UserManager<DashboardUser> users,
        string email,
        string displayName,
        string role,
        bool mustChangePassword)
    {
        if (await users.FindByEmailAsync(email) is not null) return;

        var user = new DashboardUser
        {
            UserName = email,
            Email = email,
            DisplayName = displayName,
            DashboardRole = role,
            MustChangePassword = mustChangePassword
        };

        var result = await users.CreateAsync(user, DefaultPassword);
        if (!result.Succeeded)
            throw new InvalidOperationException(
                $"Kan {email} niet aanmaken: {string.Join(", ", result.Errors.Select(e => e.Description))}");
    }
}
