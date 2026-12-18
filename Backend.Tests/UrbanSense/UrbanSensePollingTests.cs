using System.Diagnostics;
using Backend.Data;
using Backend.Tests.Accounts;
using Backend.Tests.Fixtures;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Backend.Tests.UrbanSense;

public sealed class UrbanSensePollingTests
{
    [Fact]
    public async Task Poller_refreshes_devices_uses_latest_endpoint_and_persists_measurement()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        var timestamp = DateTimeOffset.UtcNow;
        factory.UrbanServices.DevicesHandler = _ => Task.FromResult(
            TestAppFactory.MockUrbanServices.JsonResponse(
                """{"count":1,"devices":[{"deviceId":"poll-sensor"}]}"""));
        var historicalTimestamp = timestamp.AddMinutes(-10);
        factory.UrbanServices.TelemetryHandler = (deviceId, limit, _) =>
        {
            Assert.Equal(500, limit);
            return Task.FromResult(TestAppFactory.MockUrbanServices.JsonResponse(
                $$"""{"deviceId":"{{deviceId}}","deviceName":"Polled Sensor","measurements":[{"timestamp":"{{historicalTimestamp:O}}","temperature":21.5,"humidity":66,"pressure":1010}]}"""));
        };
        factory.UrbanServices.LatestHandler = (deviceId, _) => Task.FromResult(
            TestAppFactory.MockUrbanServices.JsonResponse(
                $$"""{"deviceId":"{{deviceId}}","deviceName":"Polled Sensor","timestamp":"{{timestamp:O}}","temperature":23.25,"humidity":68,"pressure":1012}"""));

        var poller = new Backend.Features.UrbanSense.UrbanSensePollingService(
            factory.Services.GetRequiredService<IServiceScopeFactory>(),
            factory.Services.GetRequiredService<Microsoft.Extensions.Configuration.IConfiguration>(),
            factory.Services.GetRequiredService<ILogger<Backend.Features.UrbanSense.UrbanSensePollingService>>());
        await poller.StartAsync(CancellationToken.None);
        try
        {
            await WaitForMeasurementCountAsync(factory, "poll-sensor", 2, TimeSpan.FromSeconds(5));
        }
        finally
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(5));
            await poller.StopAsync(timeout.Token);
        }

        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<SmartEnvironmentDbContext>();
        var savedDevice = await db.Devices.SingleAsync(device => device.Id == "poll-sensor");
        var savedMeasurements = await db.Metingen
            .Where(measurement => measurement.DeviceId == "poll-sensor")
            .OrderBy(measurement => measurement.TimestampUtc)
            .ToListAsync();
        Assert.Equal("Polled Sensor", savedDevice.Name);
        Assert.Equal(2, savedMeasurements.Count);
        Assert.Equal(21.5, savedMeasurements[0].Temperature);
        Assert.Equal(23.25, savedMeasurements[1].Temperature);
        Assert.Contains("devices", factory.UrbanServices.Requests);
        Assert.Contains("telemetry:poll-sensor:500", factory.UrbanServices.Requests);
        Assert.Contains("latest:poll-sensor", factory.UrbanServices.Requests);
    }

    private static async Task WaitForMeasurementCountAsync(
        TestAppFactory factory,
        string deviceId,
        int expectedCount,
        TimeSpan timeout)
    {
        var timer = Stopwatch.StartNew();
        while (timer.Elapsed < timeout)
        {
            await using var scope = factory.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<SmartEnvironmentDbContext>();
            if (await db.Metingen.CountAsync(measurement => measurement.DeviceId == deviceId) >= expectedCount)
            {
                return;
            }

            await Task.Delay(25);
        }

        throw new TimeoutException($"Poller did not persist a measurement for {deviceId}.");
    }
}
