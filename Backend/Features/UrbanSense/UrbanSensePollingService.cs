using System.Data.Common;
using System.Net.Http.Json;
using System.Text.Json;
using Backend.Data;
using Backend.Features.Metingen;
using Microsoft.EntityFrameworkCore;

namespace Backend.Features.UrbanSense;

public sealed class UrbanSensePollingService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<UrbanSensePollingService> _logger;
    private readonly TimeSpan _pollInterval;
    private readonly TimeSpan _deviceRefreshInterval;
    private readonly HashSet<string> _telemetryBackfillPending = new(StringComparer.Ordinal);
    private readonly HashSet<string> _telemetryBackfillCompleted = new(StringComparer.Ordinal);
    private DateTimeOffset _cooldownUntil = DateTimeOffset.MinValue;
    private int _nextDeviceIndex;

    public UrbanSensePollingService(
        IServiceScopeFactory scopeFactory,
        IConfiguration configuration,
        ILogger<UrbanSensePollingService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;

        var intervalSeconds = configuration.GetValue("UrbanSensePolling:IntervalSeconds", 60);
        var deviceRefreshMinutes = configuration.GetValue("UrbanSensePolling:DeviceRefreshMinutes", 5);
        if (intervalSeconds < 1 || deviceRefreshMinutes < 1)
        {
            throw new InvalidOperationException(
                "UrbanSense polling intervals must be greater than zero.");
        }

        _pollInterval = TimeSpan.FromSeconds(intervalSeconds);
        _deviceRefreshInterval = TimeSpan.FromMinutes(deviceRefreshMinutes);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var deviceIds = Array.Empty<string>();
        var nextDeviceRefresh = DateTimeOffset.MinValue;

        using var timer = new PeriodicTimer(_pollInterval);
        do
        {
            var now = DateTimeOffset.UtcNow;
            if (now < _cooldownUntil)
            {
                _logger.LogInformation(
                    "Urban Sense polling is paused until {RetryAtUtc}.",
                    _cooldownUntil);
            }
            else
            {
                var canPoll = true;
                if (now >= nextDeviceRefresh)
                {
                    var refreshedDeviceIds = await TryGetDeviceIdsAsync(stoppingToken);
                    if (refreshedDeviceIds is null)
                    {
                        nextDeviceRefresh = now.Add(_pollInterval);
                    }
                    else
                    {
                        deviceIds = refreshedDeviceIds;
                        nextDeviceRefresh = now.Add(_deviceRefreshInterval);
                        try
                        {
                            await EnsureDevicesExistAsync(deviceIds, stoppingToken);
                            TrackBackfillDevices(deviceIds);
                            _logger.LogInformation(
                                "Urban Sense device list refreshed; {DeviceCount} devices found.",
                                deviceIds.Length);
                            await BackfillTelemetryGapsAsync(stoppingToken);
                        }
                        catch (DbUpdateException exception)
                        {
                            _logger.LogError(exception, "Could not save the Urban Sense device list.");
                            nextDeviceRefresh = now.Add(_pollInterval);
                            canPoll = false;
                        }
                        catch (DbException exception)
                        {
                            _logger.LogError(exception, "Could not read the Urban Sense device list from the database.");
                            nextDeviceRefresh = now.Add(_pollInterval);
                            canPoll = false;
                        }
                    }
                }

                if (canPoll && DateTimeOffset.UtcNow >= _cooldownUntil)
                {
                    await PollDevicesAsync(deviceIds, stoppingToken);
                }
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private async Task<string[]?> TryGetDeviceIdsAsync(CancellationToken cancellationToken)
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var urbanSense = scope.ServiceProvider.GetRequiredService<IUrbanServices>();
            using var response = await urbanSense.GetDevicesResponseAsync(cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning(
                    "Urban Sense device list request failed with HTTP {StatusCode}.",
                    (int)response.StatusCode);
                if ((int)response.StatusCode == 429)
                {
                    PauseUntilRetryAfter(response);
                }

                return null;
            }

            var catalog = await response.Content.ReadFromJsonAsync<DeviceCatalog>(
                cancellationToken: cancellationToken);
            if (catalog?.Devices is null)
            {
                _logger.LogWarning("Urban Sense returned a device list without a devices array.");
                return null;
            }

            var deviceIds = catalog.Devices
                .Select(device => device.DeviceId)
                .Where(deviceId => !string.IsNullOrWhiteSpace(deviceId))
                .Select(deviceId => deviceId!)
                .Distinct(StringComparer.Ordinal)
                .ToArray();

            if (catalog.Count != deviceIds.Length)
            {
                _logger.LogWarning(
                    "Urban Sense reported {ReportedCount} devices but returned {DeviceCount} valid device IDs.",
                    catalog.Count,
                    deviceIds.Length);
            }

            return deviceIds;
        }
        catch (HttpRequestException exception)
        {
            _logger.LogWarning(exception, "Could not retrieve the Urban Sense device list.");
            return null;
        }
        catch (JsonException exception)
        {
            _logger.LogWarning(exception, "Urban Sense returned an invalid device list response.");
            return null;
        }
    }

    private async Task EnsureDevicesExistAsync(
        IReadOnlyCollection<string> deviceIds,
        CancellationToken cancellationToken)
    {
        if (deviceIds.Count == 0)
        {
            return;
        }

        await using var scope = _scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<SmartEnvironmentDbContext>();
        var existingIds = await db.Devices
            .Where(device => deviceIds.Contains(device.Id))
            .Select(device => device.Id)
            .ToListAsync(cancellationToken);
        var existingIdSet = existingIds.ToHashSet(StringComparer.Ordinal);

        foreach (var deviceId in deviceIds)
        {
            if (existingIdSet.Add(deviceId))
            {
                db.Devices.Add(new Device { Id = deviceId, Name = deviceId });
            }
        }

        if (db.ChangeTracker.HasChanges())
        {
            await db.SaveChangesAsync(cancellationToken);
        }
    }

    private void TrackBackfillDevices(IReadOnlyCollection<string> deviceIds)
    {
        var currentDeviceIds = deviceIds.ToHashSet(StringComparer.Ordinal);
        _telemetryBackfillCompleted.RemoveWhere(id => !currentDeviceIds.Contains(id));
        _telemetryBackfillPending.RemoveWhere(id => !currentDeviceIds.Contains(id));

        foreach (var deviceId in deviceIds)
        {
            if (!_telemetryBackfillCompleted.Contains(deviceId))
            {
                _telemetryBackfillPending.Add(deviceId);
            }
        }
    }

    private async Task BackfillTelemetryGapsAsync(CancellationToken cancellationToken)
    {
        foreach (var deviceId in _telemetryBackfillPending.ToArray())
        {
            cancellationToken.ThrowIfCancellationRequested();

            try
            {
                await using var scope = _scopeFactory.CreateAsyncScope();
                var db = scope.ServiceProvider.GetRequiredService<SmartEnvironmentDbContext>();
                var latestStoredTimestamp = await db.Metingen
                    .AsNoTracking()
                    .Where(measurement => measurement.DeviceId == deviceId)
                    .Select(measurement => (DateTime?)measurement.TimestampUtc)
                    .MaxAsync(cancellationToken);

                var backfillThreshold = DateTime.UtcNow
                    .Subtract(TimeSpan.FromTicks(_pollInterval.Ticks * 2));
                if (latestStoredTimestamp >= backfillThreshold)
                {
                    _telemetryBackfillPending.Remove(deviceId);
                    _telemetryBackfillCompleted.Add(deviceId);
                    continue;
                }

                var importer = scope.ServiceProvider.GetRequiredService<IUrbanTelemetryImportService>();
                var result = await importer.ImportAsync(deviceId, 500, cancellationToken);
                if (result.Succeeded)
                {
                    _logger.LogInformation(
                        "Imported {AddedCount} historical measurements for device {DeviceId}; {SkippedCount} duplicates skipped.",
                        result.Added,
                        deviceId,
                        result.Skipped);
                    _telemetryBackfillPending.Remove(deviceId);
                    _telemetryBackfillCompleted.Add(deviceId);
                    continue;
                }

                _logger.LogWarning(
                    "Telemetry backfill for device {DeviceId} failed with HTTP {StatusCode}: {Error}",
                    deviceId,
                    result.StatusCode,
                    result.Error);

                if (result.StatusCode == StatusCodes.Status429TooManyRequests)
                {
                    PauseUntilRetryAfter(result.RetryAfter);
                    return;
                }
            }
            catch (HttpRequestException exception)
            {
                _logger.LogWarning(
                    exception,
                    "Could not retrieve telemetry history for device {DeviceId}.",
                    deviceId);
            }
            catch (DbUpdateException exception)
            {
                _logger.LogError(
                    exception,
                    "Could not store telemetry history for device {DeviceId}.",
                    deviceId);
            }
            catch (DbException exception)
            {
                _logger.LogError(
                    exception,
                    "Could not read or write telemetry history for device {DeviceId}.",
                    deviceId);
            }
        }
    }

    private async Task PollDevicesAsync(
        IReadOnlyList<string> deviceIds,
        CancellationToken cancellationToken)
    {
        if (deviceIds.Count == 0)
        {
            return;
        }

        var startIndex = _nextDeviceIndex % deviceIds.Count;
        for (var offset = 0; offset < deviceIds.Count; offset++)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var deviceIndex = (startIndex + offset) % deviceIds.Count;
            var deviceId = deviceIds[deviceIndex];

            try
            {
                await using var scope = _scopeFactory.CreateAsyncScope();
                var urbanSense = scope.ServiceProvider.GetRequiredService<IUrbanServices>();
                using var response = await urbanSense.GetDeviceLatestResponseAsync(
                    deviceId,
                    cancellationToken);

                if (!response.IsSuccessStatusCode)
                {
                    _logger.LogWarning(
                        "Latest measurement request for device {DeviceId} failed with HTTP {StatusCode}.",
                        deviceId,
                        (int)response.StatusCode);

                    if ((int)response.StatusCode == 429)
                    {
                        PauseUntilRetryAfter(response);
                        _nextDeviceIndex = (deviceIndex + 1) % deviceIds.Count;
                        return;
                    }

                    continue;
                }

                var latest = await response.Content.ReadFromJsonAsync<LatestMeasurement>(
                    cancellationToken: cancellationToken);
                if (latest?.Timestamp is null
                    || !string.Equals(latest.DeviceId, deviceId, StringComparison.Ordinal))
                {
                    _logger.LogWarning(
                        "Urban Sense returned an incomplete or mismatched latest measurement for device {DeviceId}.",
                        deviceId);
                    continue;
                }

                var metingService = scope.ServiceProvider.GetRequiredService<IMetingService>();
                await metingService.ProcessMetingAsync(
                    new CreateMetingDto(
                        deviceId,
                        string.IsNullOrWhiteSpace(latest.DeviceName) ? deviceId : latest.DeviceName,
                        latest.MsgCount ?? 0,
                        latest.Timestamp.Value.UtcDateTime,
                        latest.Temperature,
                        latest.TemperatureUnit ?? "C",
                        latest.Pressure,
                        latest.PressureUnit ?? "hPa",
                        latest.Humidity,
                        latest.HumidityUnit ?? "percent"),
                    cancellationToken);
            }
            catch (HttpRequestException exception)
            {
                _logger.LogWarning(
                    exception,
                    "Could not retrieve the latest measurement for device {DeviceId}.",
                    deviceId);
            }
            catch (JsonException exception)
            {
                _logger.LogWarning(
                    exception,
                    "Urban Sense returned an invalid latest measurement for device {DeviceId}.",
                    deviceId);
            }
            catch (ArgumentOutOfRangeException exception)
            {
                _logger.LogWarning(
                    exception,
                    "Rejected an invalid latest measurement for device {DeviceId}.",
                    deviceId);
            }
            catch (DbUpdateException exception)
            {
                _logger.LogError(
                    exception,
                    "Could not store the latest measurement for device {DeviceId}.",
                    deviceId);
            }
            catch (DbException exception)
            {
                _logger.LogError(
                    exception,
                    "Could not read or write the database for device {DeviceId}.",
                    deviceId);
            }
        }

        _nextDeviceIndex = (startIndex + 1) % deviceIds.Count;
    }

    private void PauseUntilRetryAfter(HttpResponseMessage response)
    {
        var now = DateTimeOffset.UtcNow;
        var retryAfter = response.Headers.RetryAfter;
        var retryAt = retryAfter?.Date
            ?? now.Add(retryAfter?.Delta ?? _pollInterval);

        _cooldownUntil = retryAt > now ? retryAt : now.Add(_pollInterval);
    }

    private void PauseUntilRetryAfter(TimeSpan? retryAfter)
    {
        var delay = retryAfter is { } requestedDelay && requestedDelay > TimeSpan.Zero
            ? requestedDelay
            : _pollInterval;
        _cooldownUntil = DateTimeOffset.UtcNow.Add(delay);
    }

    private sealed record DeviceCatalog(int Count, DeviceSummary[]? Devices);

    private sealed record DeviceSummary(string? DeviceId);

    private sealed record LatestMeasurement(
        string? DeviceId,
        string? DeviceName,
        int? MsgCount,
        DateTimeOffset? Timestamp,
        double? Temperature,
        string? TemperatureUnit,
        double? Pressure,
        string? PressureUnit,
        double? Humidity,
        string? HumidityUnit);
}
