using Backend.Features.Accounts;
using Backend.Tests;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

internal static class Entry
{
    static async Task Main()
    {
        Directory.SetCurrentDirectory(AppContext.BaseDirectory);
        await using var factory = new TestAppFactory();
        factory.UrbanServices.DevicesHandler = _ => Task.FromResult(
            TestAppFactory.MockUrbanServices.JsonResponse("""{"count":0,"devices":[]}"""));
        factory.UseKestrel(new Uri(Environment.GetEnvironmentVariable("E2E_API")!).Port);
        await factory.InitializeDatabaseAsync(DateTime.UtcNow);
        await using (var scope = factory.Services.CreateAsyncScope())
        {
            var services = scope.ServiceProvider;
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
