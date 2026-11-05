namespace Backend.Features.UrbanSense;

public class UrbanServices : IUrbanServices
{
    private readonly IHttpClientFactory _httpClientFactory;

    public UrbanServices(IHttpClientFactory httpClientFactory)
    {
        _httpClientFactory = httpClientFactory;
    }

    public async Task<HttpResponseMessage> GetDevicesResponseAsync(CancellationToken cancellationToken)
    {
        var client = _httpClientFactory.CreateClient("UrbanSense");
        return await client.GetAsync("devices", cancellationToken);
    }

    public async Task<HttpResponseMessage> GetDeviceLatestResponseAsync(string deviceId, CancellationToken cancellationToken)
    {
        var client = _httpClientFactory.CreateClient("UrbanSense");
        var id = Uri.EscapeDataString(deviceId);
        return await client.GetAsync($"devices/{id}/latest", cancellationToken);
    }

    public async Task<HttpResponseMessage> GetDeviceTelemetryResponseAsync(string deviceId, int limit, CancellationToken cancellationToken)
    {
        var client = _httpClientFactory.CreateClient("UrbanSense");
        var id = Uri.EscapeDataString(deviceId);
        return await client.GetAsync($"devices/{id}/telemetry?limit={limit}", cancellationToken);
    }
}