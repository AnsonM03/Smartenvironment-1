using System.Net;
using System.Net.Http.Json;
using Backend.Tests.Accounts;
using Backend.Tests.Fixtures;

namespace Backend.Tests.UrbanSense;

public sealed class UrbanEndpointsTests
{
    [Fact]
    public async Task Devices_and_latest_routes_forward_successful_json()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");

        var devices = await owner.GetAsync("/api/devices");
        var latest = await owner.GetAsync("/api/devices/sensor-001/latest");
        var devicesJson = await devices.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.OK, devices.StatusCode);
        Assert.Contains("sensor-api-1", devicesJson);
        Assert.Equal(HttpStatusCode.OK, latest.StatusCode);
        Assert.Contains("temperature", await latest.Content.ReadAsStringAsync());
        Assert.Contains("latest:sensor-001", factory.UrbanServices.Requests);
    }

    [Theory]
    [InlineData(HttpStatusCode.BadRequest, HttpStatusCode.BadRequest)]
    [InlineData(HttpStatusCode.Unauthorized, HttpStatusCode.BadGateway)]
    [InlineData(HttpStatusCode.NotFound, HttpStatusCode.NotFound)]
    [InlineData(HttpStatusCode.BadGateway, HttpStatusCode.BadGateway)]
    public async Task Urban_errors_are_mapped_to_backend_statuses(
        HttpStatusCode upstreamStatus,
        HttpStatusCode expectedStatus)
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        factory.UrbanServices.DevicesHandler = _ => Task.FromResult(
            TestAppFactory.MockUrbanServices.JsonResponse("{}", upstreamStatus));
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");

        var response = await owner.GetAsync("/api/devices");

        Assert.Equal(expectedStatus, response.StatusCode);
    }

    [Fact]
    public async Task Rate_limit_preserves_retry_after_and_configuration_rejects_invalid_json()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        factory.UrbanServices.DevicesHandler = _ =>
        {
            var response = TestAppFactory.MockUrbanServices.JsonResponse(
                "{}", HttpStatusCode.TooManyRequests);
            response.Headers.RetryAfter = new System.Net.Http.Headers.RetryConditionHeaderValue(TimeSpan.FromSeconds(42));
            return Task.FromResult(response);
        };
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");

        var limited = await owner.GetAsync("/api/devices");
        Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
        Assert.Equal(TimeSpan.FromSeconds(42), limited.Headers.RetryAfter?.Delta);

        factory.UrbanServices.DevicesHandler = _ => Task.FromResult(
            TestAppFactory.MockUrbanServices.JsonResponse("{ not-json"));
        var invalid = await owner.GetAsync("/api/metingen/configuratie");
        Assert.Equal(HttpStatusCode.BadGateway, invalid.StatusCode);
    }

    [Fact]
    public async Task Urban_timeout_is_reported_as_gateway_timeout()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        factory.UrbanServices.DevicesHandler = _ =>
            Task.FromException<HttpResponseMessage>(new OperationCanceledException("upstream timeout"));
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");

        var response = await owner.GetAsync("/api/devices");

        Assert.Equal(HttpStatusCode.GatewayTimeout, response.StatusCode);
    }

    [Fact]
    public async Task Configuration_maps_empty_device_list_and_rejects_missing_list()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");

        factory.UrbanServices.DevicesHandler = _ => Task.FromResult(
            TestAppFactory.MockUrbanServices.JsonResponse("""{"count":0,"devices":[]}"""));
        var empty = await owner.GetFromJsonAsync<System.Text.Json.JsonElement>("/api/metingen/configuratie");
        Assert.Equal(3, empty.GetProperty("devices").GetArrayLength());
        Assert.DoesNotContain(empty.GetProperty("devices").EnumerateArray(),
            device => device.GetProperty("id").GetString() == "sensor-api-1");

        factory.UrbanServices.DevicesHandler = _ => Task.FromResult(
            TestAppFactory.MockUrbanServices.JsonResponse("""{"count":1}"""));
        var invalid = await owner.GetAsync("/api/metingen/configuratie");
        Assert.Equal(HttpStatusCode.BadGateway, invalid.StatusCode);
    }

}
