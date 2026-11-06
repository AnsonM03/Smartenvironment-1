namespace Backend.Features.UrbanSense;

public interface IUrbanServices
{
    Task<HttpResponseMessage> GetDevicesResponseAsync(CancellationToken cancellationToken);
    Task<HttpResponseMessage> GetDeviceLatestResponseAsync(string deviceId, CancellationToken cancellationToken);
    Task<HttpResponseMessage> GetDeviceTelemetryResponseAsync(string deviceId, int limit, CancellationToken cancellationToken);
}