using Backend.Data;
using Backend.Features.UrbanSense;
using Backend.Tests.Accounts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Backend.Tests.UrbanSense;

public sealed class UrbanTelemetryImportServiceTests
{
    [Fact]
    public async Task Reimporting_the_same_telemetry_does_not_duplicate_measurements()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        var timestamp = DateTimeOffset.UtcNow.AddHours(-1);
        factory.UrbanServices.TelemetryHandler = (deviceId, limit, _) =>
        {
            Assert.Equal(500, limit);
            return Task.FromResult(TestAppFactory.MockUrbanServices.JsonResponse(
                $$"""{"deviceId":"{{deviceId}}","deviceName":"Telemetry Sensor","measurements":[{"timestamp":"{{timestamp:O}}","temperature":22.5,"humidity":65,"pressure":1011}]}"""));
        };

        await using var scope = factory.Services.CreateAsyncScope();
        var importer = scope.ServiceProvider.GetRequiredService<IUrbanTelemetryImportService>();
        var firstImport = await importer.ImportAsync("telemetry-sensor", 500, CancellationToken.None);
        var secondImport = await importer.ImportAsync("telemetry-sensor", 500, CancellationToken.None);
        var db = scope.ServiceProvider.GetRequiredService<SmartEnvironmentDbContext>();

        Assert.True(firstImport.Succeeded);
        Assert.Equal(1, firstImport.Added);
        Assert.Equal(0, firstImport.Skipped);
        Assert.True(secondImport.Succeeded);
        Assert.Equal(0, secondImport.Added);
        Assert.Equal(1, secondImport.Skipped);
        Assert.Equal(1, await db.Metingen.CountAsync(measurement =>
            measurement.DeviceId == "telemetry-sensor"));
    }
}
