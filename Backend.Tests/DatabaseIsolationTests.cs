using Backend.Data;
using Microsoft.EntityFrameworkCore;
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
        var dbA = a.ServiceProvider.GetRequiredService<SmartEnvironmentDbContext>();
        var dbB = b.ServiceProvider.GetRequiredService<SmartEnvironmentDbContext>();

        // Beide hosts starten met dezelfde voorbeeldzones. Alleen A krijgt deze extra zone.
        var marker = $"Isolatie-{Guid.NewGuid():N}";
        dbA.Zones.Add(new Zone { Name = marker });
        await dbA.SaveChangesAsync();

        Assert.True(await dbA.Zones.AnyAsync(zone => zone.Name == marker));
        Assert.False(await dbB.Zones.AnyAsync(zone => zone.Name == marker));
    }
}
