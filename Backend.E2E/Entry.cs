using Backend.Data;
using Backend.Features.Accounts;
using Backend.Tests;
using Backend.Tests.Fixtures;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

internal static class Entry
{
    static async Task Main()
    {
        Directory.SetCurrentDirectory(AppContext.BaseDirectory);
        await using var factory = new TestAppFactory();
        factory.UseKestrel(new Uri(Environment.GetEnvironmentVariable("E2E_API")!).Port);
        await factory.InitializeDatabaseAsync();
        await using (var scope = factory.Services.CreateAsyncScope())
        {
            var services = scope.ServiceProvider;
            await TestDataSeeder.SeedAsync(services.GetRequiredService<SmartEnvironmentDbContext>(), DateTime.UtcNow);
            var users = services.GetRequiredService<UserManager<DashboardUser>>();
            var email = Environment.GetEnvironmentVariable("E2E_EMAIL") ?? throw new InvalidOperationException();
            var result = await users.CreateAsync(new DashboardUser {
                UserName = email, Email = email, DisplayName = "Test Viewer", DashboardRole = "Viewer"
            }, Environment.GetEnvironmentVariable("E2E_PASSWORD") ?? throw new InvalidOperationException());
            if (!result.Succeeded) throw new InvalidOperationException("Testaccount aanmaken mislukt.");
        }
        Console.WriteLine("E2E_DATABASE_READY");
        var lifetime = factory.Services.GetRequiredService<IHostApplicationLifetime>();
        await Task.Delay(Timeout.Infinite, lifetime.ApplicationStopping).ConfigureAwait(ConfigureAwaitOptions.SuppressThrowing);
    }
}
