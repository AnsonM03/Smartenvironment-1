using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Backend.Data;
using Backend.Tests.Accounts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Backend.Tests.Metingen;

public sealed class MeasurementsAndZonesTests
{
    [Fact]
    public async Task Catalog_and_configuration_include_zone_positions_and_remote_devices()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");

        var catalogResponse = await owner.GetAsync("/api/metingen/catalogus");
        var catalog = await catalogResponse.Content.ReadFromJsonAsync<JsonElement>();
        var configurationResponse = await owner.GetAsync("/api/metingen/configuratie");
        var configuration = await configurationResponse.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.OK, catalogResponse.StatusCode);
        Assert.Equal(3, catalog.GetProperty("devices").GetArrayLength());
        Assert.Equal(2, catalog.GetProperty("zones").GetArrayLength());
        Assert.Equal(HttpStatusCode.OK, configurationResponse.StatusCode);
        Assert.Contains(configuration.GetProperty("devices").EnumerateArray(),
            device => device.GetProperty("id").GetString() == "sensor-api-1"
                      && device.GetProperty("name").GetString() == "API Sensor");
        var assignedDevice = configuration.GetProperty("devices").EnumerateArray()
            .Single(device => device.GetProperty("id").GetString() == "sensor-001");
        Assert.Equal(25, assignedDevice.GetProperty("positionX").GetDouble());
        Assert.Equal("Kas A", assignedDevice.GetProperty("zoneName").GetString());
        Assert.Contains("devices", factory.UrbanServices.Requests);
    }

    [Fact]
    public async Task Latest_measurements_report_current_stale_and_missing_per_type_in_utc()
    {
        var now = DateTime.UtcNow;
        await using var factory = await TestClients.CreateInitializedFactoryAsync(now);
        await using (var scope = factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SmartEnvironmentDbContext>();
            db.Devices.Add(new Device { Id = "sensor-missing", Name = "No Readings" });
            await db.SaveChangesAsync();
        }
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");

        var response = await owner.GetAsync("/api/metingen/actueel");
        var readings = await response.Content.ReadFromJsonAsync<JsonElement>();
        var current = readings.EnumerateArray().Single(row =>
            row.GetProperty("deviceId").GetString() == "sensor-001"
            && row.GetProperty("measurementType").GetString() == "temperature");
        var stale = readings.EnumerateArray().Single(row =>
            row.GetProperty("deviceId").GetString() == "sensor-002"
            && row.GetProperty("measurementType").GetString() == "humidity");
        var missing = readings.EnumerateArray().Single(row =>
            row.GetProperty("deviceId").GetString() == "sensor-missing"
            && row.GetProperty("measurementType").GetString() == "pressure");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("current", current.GetProperty("status").GetString());
        Assert.Equal("Kas A", current.GetProperty("zoneName").GetString());
        Assert.Equal("stale", stale.GetProperty("status").GetString());
        Assert.Equal("missing", missing.GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, missing.GetProperty("value").ValueKind);
        Assert.Equal(DateTimeKind.Utc, current.GetProperty("timestampUtc").GetDateTime().Kind);
    }

    [Fact]
    public async Task Device_history_returns_saved_measurements_and_distinguishes_unknown_devices()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync(DateTime.UtcNow);
        await using (var scope = factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SmartEnvironmentDbContext>();
            db.Devices.Add(new Device { Id = "sensor-no-readings", Name = "No Readings" });
            await db.SaveChangesAsync();
        }
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");

        var known = await owner.GetFromJsonAsync<JsonElement>("/api/metingen/sensor-001");
        var unknownResponse = await owner.GetAsync("/api/metingen/unknown-device");
        var noReadingsResponse = await owner.GetAsync("/api/metingen/sensor-no-readings");
        var noReadings = await noReadingsResponse.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(2, known.GetArrayLength());
        Assert.True(known[0].GetProperty("timestampUtc").GetDateTime()
            >= known[1].GetProperty("timestampUtc").GetDateTime());
        Assert.Equal(DateTimeKind.Utc, known[0].GetProperty("timestampUtc").GetDateTime().Kind);
        Assert.Equal(HttpStatusCode.NotFound, unknownResponse.StatusCode);
        Assert.Equal(HttpStatusCode.OK, noReadingsResponse.StatusCode);
        Assert.Empty(noReadings.EnumerateArray());
    }

    [Fact]
    public async Task Zone_update_validates_fields_and_persists_valid_settings()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");
        const string path = "/api/metingen/zones/Test%20Zone";
        var valid = new
        {
            greenhouseName = "Greenhouse",
            cropName = "Tomato",
            mapImage = "/img/glazen-kas-isometrisch.svg",
            limits = new Dictionary<string, double[]>
            {
                ["temperature"] = new[] { 10d, 15d, 25d, 30d },
                ["humidity"] = new[] { 40d, 50d, 70d, 80d },
                ["pressure"] = new[] { 980d, 990d, 1020d, 1040d }
            }
        };
        var missingCrop = await owner.PutAsJsonAsync(path, new
        {
            greenhouseName = "Greenhouse",
            cropName = " ",
            mapImage = valid.mapImage,
            limits = valid.limits
        });
        var invalidMap = await owner.PutAsJsonAsync(path, new
        {
            valid.greenhouseName,
            valid.cropName,
            mapImage = "https://example.invalid/map.png",
            valid.limits
        });
        var unorderedLimits = await owner.PutAsJsonAsync(path, new
        {
            valid.greenhouseName,
            valid.cropName,
            valid.mapImage,
            limits = new Dictionary<string, double[]>
            {
                ["temperature"] = new[] { 10d, 15d, 14d, 30d },
                ["humidity"] = valid.limits["humidity"],
                ["pressure"] = valid.limits["pressure"]
            }
        });
        var created = await owner.PutAsJsonAsync(path, valid);
        var createdZone = await created.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.BadRequest, missingCrop.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, invalidMap.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, unorderedLimits.StatusCode);
        Assert.Equal(HttpStatusCode.OK, created.StatusCode);
        Assert.Equal("Test Zone", createdZone.GetProperty("name").GetString());
        Assert.Equal(4, createdZone.GetProperty("limits").GetProperty("pressure").GetArrayLength());
    }

    [Fact]
    public async Task Device_assignment_validates_position_supports_two_devices_and_unlinks_cleanly()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        factory.UrbanServices.DevicesHandler = _ => Task.FromResult(
            TestAppFactory.MockUrbanServices.JsonResponse(
                """{"count":1,"devices":[{"deviceId":"sensor-api-new","deviceName":"New API Sensor"}]}"""));
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");
        await owner.GetAsync("/api/metingen/configuratie");
        var invalidPosition = await owner.PutAsJsonAsync("/api/metingen/devices/sensor-002/zone",
            new { zoneName = "Kas A", positionX = 101, positionY = 50 });
        var assigned = await owner.PutAsJsonAsync("/api/metingen/devices/sensor-002/zone",
            new { zoneName = "Kas A", positionX = 0, positionY = 100 });
        var assignedSecond = await owner.PutAsJsonAsync("/api/metingen/devices/sensor-api-new/zone",
            new { zoneName = "Kas A", positionX = 35, positionY = 60 });
        var unlinked = await owner.PutAsJsonAsync("/api/metingen/devices/sensor-002/zone",
            new { zoneName = (string?)null, positionX = (double?)null, positionY = (double?)null });

        Assert.Equal(HttpStatusCode.BadRequest, invalidPosition.StatusCode);
        Assert.Equal(HttpStatusCode.OK, assigned.StatusCode);
        Assert.Equal(HttpStatusCode.OK, assignedSecond.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, unlinked.StatusCode);
        var config = await (await owner.GetAsync("/api/metingen/catalogus")).Content.ReadFromJsonAsync<JsonElement>();
        var device = config.GetProperty("devices").EnumerateArray()
            .Single(item => item.GetProperty("id").GetString() == "sensor-002");
        Assert.Equal(JsonValueKind.Null, device.GetProperty("zoneId").ValueKind);
        Assert.Equal(JsonValueKind.Null, device.GetProperty("positionX").ValueKind);
    }

    [Fact]
    public async Task Zone_with_assigned_devices_cannot_be_deleted_but_empty_zone_can()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");

        var linkedDelete = await owner.DeleteAsync("/api/metingen/zones/Kas%20A");
        var created = await owner.PutAsJsonAsync("/api/metingen/zones/Empty%20Zone", new
        {
            greenhouseName = "Greenhouse",
            cropName = "Crop",
            mapImage = "/img/foliekas-isometrisch.svg",
            limits = new Dictionary<string, double[]>
            {
                ["temperature"] = new[] { 10d, 15d, 20d, 25d },
                ["humidity"] = new[] { 40d, 50d, 60d, 70d },
                ["pressure"] = new[] { 980d, 990d, 1000d, 1010d }
            }
        });
        var emptyDelete = await owner.DeleteAsync("/api/metingen/zones/Empty%20Zone");

        Assert.Equal(HttpStatusCode.Conflict, linkedDelete.StatusCode);
        Assert.Equal(HttpStatusCode.OK, created.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, emptyDelete.StatusCode);
    }

    [Fact]
    public async Task Final_zone_cannot_be_deleted()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");
        var unlinked = await owner.PutAsJsonAsync("/api/metingen/devices/sensor-001/zone",
            new { zoneName = (string?)null, positionX = (double?)null, positionY = (double?)null });
        var deleteFirstZone = await owner.DeleteAsync("/api/metingen/zones/Kas%20B");
        var deleteFinalZone = await owner.DeleteAsync("/api/metingen/zones/Kas%20A");
        var catalog = await owner.GetFromJsonAsync<JsonElement>("/api/metingen/catalogus");

        Assert.Equal(HttpStatusCode.NoContent, unlinked.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, deleteFirstZone.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, deleteFinalZone.StatusCode);
        Assert.Single(catalog.GetProperty("zones").EnumerateArray());
        Assert.Equal("Kas A", catalog.GetProperty("zones")[0].GetProperty("name").GetString());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(501)]
    public async Task Urban_telemetry_rejects_out_of_range_limit_without_calling_service(int limit)
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var client = await TestClients.LoginAsync(factory, "owner@test.local");

        var response = await client.GetAsync($"/api/devices/sensor-001/telemetry?limit={limit}");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty(factory.UrbanServices.Requests);
    }

    [Fact]
    public async Task Urban_telemetry_accepts_valid_limit_and_forwards_response()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");

        var response = await owner.GetAsync("/api/devices/sensor-001/telemetry?limit=25");
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("measurements", body);
        Assert.Contains("telemetry:sensor-001:25", factory.UrbanServices.Requests);
    }
}
