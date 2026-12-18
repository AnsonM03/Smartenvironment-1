using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Backend.Data;
using Backend.Tests.Accounts;
using Microsoft.Extensions.DependencyInjection;

namespace Backend.Tests.Metingen;

public sealed class MeasurementHistoryTests
{
    [Fact]
    public async Task Available_days_only_include_dates_with_values_for_the_selected_metric()
    {
        var now = DateTime.UtcNow.Date.AddDays(-10).AddHours(12);
        var timeZone = TimeZoneInfo.FindSystemTimeZoneById("Europe/Amsterdam");
        var currentLocalDate = TimeZoneInfo.ConvertTimeFromUtc(now, timeZone)
            .ToString("yyyy-MM-dd");
        var olderLocalDate = TimeZoneInfo.ConvertTimeFromUtc(now.AddDays(-2), timeZone)
            .ToString("yyyy-MM-dd");
        await using var factory = await TestClients.CreateInitializedFactoryAsync(now);
        await using (var scope = factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SmartEnvironmentDbContext>();
            db.Metingen.Add(new Meting
            {
                Id = Guid.NewGuid(),
                DeviceId = "sensor-001",
                TimestampUtc = now.AddDays(-2),
                Temperature = null,
                Humidity = 61,
                Pressure = null
            });
            await db.SaveChangesAsync();
        }

        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");
        var temperatureResponse = await owner.GetFromJsonAsync<JsonElement>(
            "/api/metingen/sensor-001/beschikbare-dagen?metric=temperature");
        var humidityResponse = await owner.GetFromJsonAsync<JsonElement>(
            "/api/metingen/sensor-001/beschikbare-dagen?metric=humidity");
        var invalidMetric = await owner.GetAsync(
            "/api/metingen/sensor-001/beschikbare-dagen?metric=unknown");
        var unknownDevice = await owner.GetAsync(
            "/api/metingen/unknown/beschikbare-dagen?metric=temperature");

        Assert.Equal(
            new[] { currentLocalDate },
            temperatureResponse.GetProperty("dates")
                .EnumerateArray()
                .Select(date => date.GetString()));
        Assert.Equal(
            new[] { olderLocalDate, currentLocalDate },
            humidityResponse.GetProperty("dates")
                .EnumerateArray()
                .Select(date => date.GetString()));
        Assert.Equal(HttpStatusCode.BadRequest, invalidMetric.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, unknownDevice.StatusCode);
    }

    [Fact]
    public async Task History_endpoint_returns_only_measurements_in_a_valid_six_month_range()
    {
        var now = DateTime.UtcNow.Date.AddDays(-10).AddHours(12);
        await using var factory = await TestClients.CreateInitializedFactoryAsync(now);
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");
        var startUtc = Uri.EscapeDataString(new DateTimeOffset(now.AddMinutes(-20)).ToString("O"));
        var endUtc = Uri.EscapeDataString(new DateTimeOffset(now).ToString("O"));
        var history = await owner.GetFromJsonAsync<JsonElement>(
            $"/api/metingen/sensor-001/historie?startUtc={startUtc}&endUtc={endUtc}");
        var tooOldStart = Uri.EscapeDataString(
            new DateTimeOffset(now.AddMonths(-6).AddMinutes(-1)).ToString("O"));
        var outsideRange = await owner.GetAsync(
            $"/api/metingen/sensor-001/historie?startUtc={tooOldStart}&endUtc={endUtc}");
        var invalidRange = await owner.GetAsync(
            $"/api/metingen/sensor-001/historie?startUtc={endUtc}&endUtc={startUtc}");

        Assert.Equal(2, history.GetArrayLength());
        Assert.Equal(HttpStatusCode.BadRequest, outsideRange.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, invalidRange.StatusCode);
    }
}
