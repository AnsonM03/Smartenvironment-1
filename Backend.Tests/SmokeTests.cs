using System.Net;

namespace Backend.Tests;

public sealed class SmokeTests
{
    [Fact]
    public async Task Root_endpoint_reports_the_test_backend_is_running()
    {
        await using var factory = new TestAppFactory();
        await factory.InitializeDatabaseAsync();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}
