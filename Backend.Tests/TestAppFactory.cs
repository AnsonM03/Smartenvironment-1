using Backend.Data;
using Backend.Features.UrbanSense;
using Backend.Tests.Fixtures;
using Backend.Features.Accounts;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;

namespace Backend.Tests;

public sealed class TestAppFactory : WebApplicationFactory<Program>, IAsyncDisposable
{
    private readonly SqliteConnection _connection = new($"Data Source=tests-{Guid.NewGuid():N};Mode=Memory;Cache=Shared;Pooling=False");
    private readonly MockUrbanServices _urbanServices = new();

    public TestAppFactory()
    {
        _connection.Open();
    }

    public MockUrbanServices UrbanServices => _urbanServices;

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.ConfigureAppConfiguration((_, configuration) =>
        {
            configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["URBAN_SENSE_BASE_URL"] = "https://urban-sense.invalid/",
                ["URBAN_SENSE_API_KEY"] = "test-key",
                ["UrbanSensePolling:IntervalSeconds"] = "3600",
                ["UrbanSensePolling:DeviceRefreshMinutes"] = "60",
                ["UrbanSensePolling:RequestsPerMinute"] = "100",
                ["ConnectionStrings:SmartEnvironmentDatabase"] = "Data Source=:memory:",
            });
        });

        builder.ConfigureServices(services =>
        {
            foreach (var poller in services.Where(d => d.ServiceType == typeof(IHostedService) && d.ImplementationType == typeof(UrbanSensePollingService)).ToArray())
                services.Remove(poller);
            services.RemoveAll<DbContextOptions>();
            services.RemoveAll<DbContextOptions<SmartEnvironmentDbContext>>();
            foreach (var descriptor in services
                         .Where(descriptor =>
                             descriptor.ServiceType.FullName?.Contains("DbContextOptions", StringComparison.Ordinal) == true
                             || descriptor.ServiceType.FullName?.Contains("DbContextOptionsConfiguration", StringComparison.Ordinal) == true)
                         .ToList())
            {
                services.Remove(descriptor);
            }
            services.RemoveAll<SmartEnvironmentDbContext>();
            services.RemoveAll<IUrbanServices>();

            // Keep the database alive, but give concurrent HTTP requests separate connections.
            services.AddDbContext<SmartEnvironmentDbContext>(options =>
                options.UseSqlite(_connection.ConnectionString));
            services.AddSingleton(_urbanServices);
            services.AddSingleton<IUrbanServices>(provider => provider.GetRequiredService<MockUrbanServices>());
        });
    }

    public async Task InitializeDatabaseAsync(DateTime? utcNow = null)
    {
        await using var scope = Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<SmartEnvironmentDbContext>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<DashboardUser>>();
        await db.Database.EnsureCreatedAsync();
        await TestDataSeeder.SeedAsync(db, utcNow);
        await TestDataSeeder.SeedUsersAsync(users);
    }

    public HttpClient CreateDashboardClient()
    {
        var client = CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            HandleCookies = true,
        });
        client.DefaultRequestHeaders.Add("X-Dashboard-Request", "1");
        return client;
    }

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        await _connection.DisposeAsync();
    }

    public sealed class MockUrbanServices : IUrbanServices
    {
        private readonly System.Collections.Concurrent.ConcurrentQueue<string> _requests = new();
        public IReadOnlyCollection<string> Requests => _requests.ToArray();

        public Func<CancellationToken, Task<HttpResponseMessage>> DevicesHandler { get; set; } =
            _ => Task.FromResult(JsonResponse("""{"count":1,"devices":[{"deviceId":"sensor-api-1","deviceName":"API Sensor"}]}"""));
        public Func<string, CancellationToken, Task<HttpResponseMessage>> LatestHandler { get; set; } =
            (deviceId, _) => Task.FromResult(JsonResponse(
                $$"""{"deviceId":"{{deviceId}}","deviceName":"API Sensor","timestamp":"2026-01-15T12:00:00Z","temperature":22.5,"humidity":70,"pressure":1013}"""));
        public Func<string, int, CancellationToken, Task<HttpResponseMessage>> TelemetryHandler { get; set; } =
            (deviceId, _, _) => Task.FromResult(JsonResponse(
                $$"""{"deviceId":"{{deviceId}}","deviceName":"API Sensor","measurements":[]}"""));

        public Task<HttpResponseMessage> GetDevicesResponseAsync(CancellationToken cancellationToken)
        {
            _requests.Enqueue("devices");
            return DevicesHandler(cancellationToken);
        }

        public Task<HttpResponseMessage> GetDeviceLatestResponseAsync(string deviceId, CancellationToken cancellationToken)
        {
            _requests.Enqueue($"latest:{deviceId}");
            return LatestHandler(deviceId, cancellationToken);
        }

        public Task<HttpResponseMessage> GetDeviceTelemetryResponseAsync(string deviceId, int limit, CancellationToken cancellationToken)
        {
            _requests.Enqueue($"telemetry:{deviceId}:{limit}");
            return TelemetryHandler(deviceId, limit, cancellationToken);
        }

        public static HttpResponseMessage JsonResponse(string json, System.Net.HttpStatusCode statusCode = System.Net.HttpStatusCode.OK)
        {
            var response = new HttpResponseMessage(statusCode)
            {
                Content = new StringContent(json, System.Text.Encoding.UTF8, "application/json")
            };
            return response;
        }
    }
}
