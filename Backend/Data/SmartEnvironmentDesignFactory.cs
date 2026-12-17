using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Backend.Data;

public sealed class SmartEnvironmentDesignFactory : IDesignTimeDbContextFactory<SmartEnvironmentDbContext>
{
    public SmartEnvironmentDbContext CreateDbContext(string[] args)
    {
        DotNetEnv.Env.Load();
        var builder = WebApplication.CreateBuilder(args);
        var connection = builder.Configuration.GetConnectionString("SmartEnvironmentDatabase")
            ?? throw new InvalidOperationException("SmartEnvironmentDatabase ontbreekt.");
        var options = new DbContextOptionsBuilder<SmartEnvironmentDbContext>().UseSqlServer(connection);
        return new SmartEnvironmentDbContext(options.Options);
    }
}
