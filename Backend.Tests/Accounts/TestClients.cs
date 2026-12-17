using System.Net;
using System.Net.Http.Json;
using Backend.Tests.Fixtures;

namespace Backend.Tests.Accounts;

internal static class TestClients
{
    public static async Task<HttpClient> LoginAsync(TestAppFactory factory, string email, string? password = null)
    {
        var client = factory.CreateDashboardClient();
        var response = await client.PostAsJsonAsync("/api/auth/login", new
        {
            email,
            password = password ?? TestDataSeeder.DefaultPassword
        });

        if (response.StatusCode != HttpStatusCode.NoContent)
        {
            client.Dispose();
            throw new InvalidOperationException($"Login failed for test account {email}: {(int)response.StatusCode}.");
        }

        return client;
    }

    public static async Task<TestAppFactory> CreateInitializedFactoryAsync(DateTime? utcNow = null)
    {
        var factory = new TestAppFactory();
        await factory.InitializeDatabaseAsync(utcNow);
        return factory;
    }
}
