using Backend.Data;
using Backend.Tests.Fixtures;
using Microsoft.Extensions.DependencyInjection;

namespace Backend.Tests;

public sealed class DatabaseIsolationTests
{
    [Fact]
    public async Task Test_hosts_have_independent_databases()
    {
        await using var first = new TestAppFactory();
        await using var second = new TestAppFactory();
        await first.InitializeDatabaseAsync();
        await second.InitializeDatabaseAsync();
        await using var a = first.Services.CreateAsyncScope();
        await using var b = second.Services.CreateAsyncScope();
        var db = a.ServiceProvider.GetRequiredService<SmartEnvironmentDbContext>();
        await TestDataSeeder.SeedAsync(db);
        Assert.Equal(2, db.Zones.Count());
        Assert.Empty(b.ServiceProvider.GetRequiredService<SmartEnvironmentDbContext>().Zones);
    }
}
