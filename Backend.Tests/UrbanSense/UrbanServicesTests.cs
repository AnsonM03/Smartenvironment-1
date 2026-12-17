using System.Net;
using System.Net.Http;
using System.Threading;
using Backend.Features.UrbanSense;

namespace Backend.Tests.UrbanSense;

public sealed class UrbanServicesTests
{
    [Fact]
    public async Task Request_limiter_blocks_requests_after_budget_and_returns_retry_after()
    {
        var handler = new CountingHandler();
        using var client = new HttpClient(handler) { BaseAddress = new Uri("https://urban.invalid/") };
        using var limiter = new UrbanSenseRequestLimiter(1);
        var service = new UrbanServices(new SingleClientFactory(client), limiter);

        using var first = await service.GetDevicesResponseAsync(CancellationToken.None);
        using var second = await service.GetDeviceLatestResponseAsync("sensor 1", CancellationToken.None);

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, second.StatusCode);
        Assert.Equal(TimeSpan.FromSeconds(60), second.Headers.RetryAfter?.Delta);
        Assert.Equal(1, handler.RequestCount);
        Assert.Equal("/devices", handler.LastPathAndQuery);
    }

    [Fact]
    public async Task Urban_service_escapes_device_ids_and_encodes_telemetry_limit()
    {
        var handler = new CountingHandler();
        using var client = new HttpClient(handler) { BaseAddress = new Uri("https://urban.invalid/") };
        using var limiter = new UrbanSenseRequestLimiter(5);
        var service = new UrbanServices(new SingleClientFactory(client), limiter);

        using var latest = await service.GetDeviceLatestResponseAsync("sensor / 1", CancellationToken.None);
        using var telemetry = await service.GetDeviceTelemetryResponseAsync("sensor / 1", 25, CancellationToken.None);

        Assert.Equal("/devices/sensor%20%2F%201/latest", handler.Paths[0]);
        Assert.Equal("/devices/sensor%20%2F%201/telemetry?limit=25", handler.Paths[1]);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(60)]
    public void Limiter_rejects_out_of_range_permit_limits(int permitLimit)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => new UrbanSenseRequestLimiter(permitLimit));
    }

    private sealed class SingleClientFactory(HttpClient client) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => client;
    }

    private sealed class CountingHandler : HttpMessageHandler
    {
        public int RequestCount { get; private set; }
        public string? LastPathAndQuery { get; private set; }
        public List<string> Paths { get; } = new();

        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            RequestCount++;
            LastPathAndQuery = request.RequestUri!.PathAndQuery;
            Paths.Add(LastPathAndQuery);
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK));
        }
    }
}
