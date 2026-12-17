using Backend.Data;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace Backend.Tests;

public sealed class TestDb : IDisposable
{
    private readonly SqliteConnection _connection;
    public SmartEnvironmentDbContext Context { get; }

    public TestDb()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<SmartEnvironmentDbContext>()
            .UseSqlite(_connection)
            .Options;

        Context = new SmartEnvironmentDbContext(options);
        Context.Database.EnsureCreated();
    }

    public void Dispose()
    {
        Context.Dispose();
        _connection.Dispose();
    }
}
