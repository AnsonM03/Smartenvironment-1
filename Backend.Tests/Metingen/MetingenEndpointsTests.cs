using System.Net;
using System.Net.Http.Json;
using Backend.Tests.Fixtures;
using Xunit;

namespace Backend.Tests.Metingen;

public sealed class MetingenEndpointTests : IClassFixture<TestAppFactory>
{
    private readonly TestAppFactory _factory;

    public MetingenEndpointTests(TestAppFactory factory)
    {
        _factory = factory;
    }

    private async Task<HttpClient> CreateAuthenticatedClientAsync()
    {
        await _factory.InitializeDatabaseAsync();
        var client = _factory.CreateDashboardClient();

        var loginResponse = await client.PostAsJsonAsync("/api/auth/login", new
        {
            email = "owner@test.local",
            password = TestDataSeeder.DefaultPassword
        });

        Assert.Equal(HttpStatusCode.NoContent, loginResponse.StatusCode);
        return client;
    }

    [Fact]
    public async Task GetCatalogus_WithoutSession_ReturnsUnauthorized()
    {
        using var client = _factory.CreateDashboardClient();
        var response = await client.GetAsync("/api/metingen/catalogus");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task GetCatalogus_ReturnsOk()
    {
        using var client = await CreateAuthenticatedClientAsync();
        var response = await client.GetAsync("/api/metingen/catalogus");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

}
