using System.Net;
using System.Net.Http.Headers;
using System.Text;

namespace Backend.Features.UrbanSense;

public class UrbanServices : IUrbanServices
{
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly UrbanSenseRequestLimiter _requestLimiter;

    public UrbanServices(
        IHttpClientFactory httpClientFactory,
        UrbanSenseRequestLimiter requestLimiter)
    {
        _httpClientFactory = httpClientFactory;
        _requestLimiter = requestLimiter;
    }

    public Task<HttpResponseMessage> GetDevicesResponseAsync(CancellationToken cancellationToken) =>
        GetResponseAsync("devices", cancellationToken);

    public Task<HttpResponseMessage> GetDeviceLatestResponseAsync(
        string deviceId,
        CancellationToken cancellationToken)
    {
        var id = Uri.EscapeDataString(deviceId);
        return GetResponseAsync($"devices/{id}/latest", cancellationToken);
    }

    public Task<HttpResponseMessage> GetDeviceTelemetryResponseAsync(
        string deviceId,
        int limit,
        CancellationToken cancellationToken)
    {
        var id = Uri.EscapeDataString(deviceId);
        return GetResponseAsync($"devices/{id}/telemetry?limit={limit}", cancellationToken);
    }

    private async Task<HttpResponseMessage> GetResponseAsync(
        string requestUri,
        CancellationToken cancellationToken)
    {
        using var lease = await _requestLimiter.AcquireAsync(cancellationToken);
        if (!lease.IsAcquired)
        {
            var limitedResponse = new HttpResponseMessage(HttpStatusCode.TooManyRequests)
            {
                Content = new StringContent(
                    "{\"title\":\"The Urban Sense request budget is exhausted.\"}",
                    Encoding.UTF8,
                    "application/problem+json")
            };
            limitedResponse.Headers.RetryAfter =
                new RetryConditionHeaderValue(TimeSpan.FromSeconds(60));
            return limitedResponse;
        }

        var client = _httpClientFactory.CreateClient("UrbanSense");
        return await client.GetAsync(requestUri, cancellationToken);
    }
}
