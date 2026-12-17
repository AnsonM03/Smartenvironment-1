using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Backend.Tests.Fixtures;

namespace Backend.Tests.Accounts;

public sealed class AuthProfileTests
{
    [Fact]
    public async Task Login_sets_session_cookie_and_me_returns_profile_and_role()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var client = factory.CreateDashboardClient();

        var login = await client.PostAsJsonAsync("/api/auth/login", new
        {
            email = "owner@test.local",
            password = TestDataSeeder.DefaultPassword
        });
        var me = await client.GetAsync("/api/auth/me");
        var profile = JsonDocument.Parse(await me.Content.ReadAsStringAsync()).RootElement;

        Assert.Equal(HttpStatusCode.NoContent, login.StatusCode);
        Assert.Contains(login.Headers.GetValues("Set-Cookie"), value => value.Contains("SmartEnvironment.Session"));
        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
        Assert.Equal("Owner", profile.GetProperty("role").GetString());
        Assert.Equal("Test Eigenaar", profile.GetProperty("name").GetString());
        Assert.False(profile.GetProperty("mustChangePassword").GetBoolean());
    }

    [Theory]
    [InlineData("", "not-empty")]
    [InlineData("owner@test.local", "wrong")]
    public async Task Invalid_login_is_unauthorized(string email, string password)
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var client = factory.CreateDashboardClient();

        var response = await client.PostAsJsonAsync("/api/auth/login", new { email, password });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Auth_me_requires_session_and_logout_invalidates_it()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var anonymous = factory.CreateDashboardClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/auth/me")).StatusCode);

        using var client = await TestClients.LoginAsync(factory, "owner@test.local");
        Assert.Equal(HttpStatusCode.NoContent, (await client.PostAsync("/api/auth/logout", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Temporary_viewer_can_only_reach_dashboard_after_changing_password()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var client = await TestClients.LoginAsync(factory, "tempviewer@test.local");

        var meBefore = await client.GetFromJsonAsync<JsonElement>("/api/auth/me");
        Assert.True(meBefore.GetProperty("mustChangePassword").GetBoolean());
        Assert.Equal(HttpStatusCode.Forbidden,
            (await client.GetAsync("/api/metingen/catalogus")).StatusCode);

        var samePassword = await client.PostAsJsonAsync("/api/auth/first-password", new
        {
            currentPassword = TestDataSeeder.DefaultPassword,
            newPassword = TestDataSeeder.DefaultPassword
        });
        var weakPassword = await client.PostAsJsonAsync("/api/auth/first-password", new
        {
            currentPassword = TestDataSeeder.DefaultPassword,
            newPassword = "short"
        });
        Assert.Equal(HttpStatusCode.BadRequest, samePassword.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, weakPassword.StatusCode);

        var changed = await client.PostAsJsonAsync("/api/auth/first-password", new
        {
            currentPassword = TestDataSeeder.DefaultPassword,
            newPassword = "NewViewerPassword123!"
        });

        Assert.Equal(HttpStatusCode.NoContent, changed.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/metingen/catalogus")).StatusCode);
        var meAfter = await client.GetFromJsonAsync<JsonElement>("/api/auth/me");
        Assert.False(meAfter.GetProperty("mustChangePassword").GetBoolean());
    }

    [Fact]
    public async Task Profile_requires_current_password_for_email_change_and_rejects_duplicate_email()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var client = await TestClients.LoginAsync(factory, "owner@test.local");

        var missingPassword = await client.PutAsJsonAsync("/api/account/profile", new
        {
            name = "Updated Owner",
            email = "owner-new@test.local"
        });
        var wrongPassword = await client.PutAsJsonAsync("/api/account/profile", new
        {
            name = "Updated Owner",
            email = "owner-new@test.local",
            currentPassword = "wrong"
        });
        var duplicateEmail = await client.PutAsJsonAsync("/api/account/profile", new
        {
            name = "Updated Owner",
            email = "admin@test.local",
            currentPassword = TestDataSeeder.DefaultPassword
        });
        var updated = await client.PutAsJsonAsync("/api/account/profile", new
        {
            name = "Updated Owner",
            email = "owner-new@test.local",
            currentPassword = TestDataSeeder.DefaultPassword
        });

        Assert.Equal(HttpStatusCode.BadRequest, missingPassword.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, wrongPassword.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, duplicateEmail.StatusCode);
        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        var me = await client.GetFromJsonAsync<JsonElement>("/api/auth/me");
        Assert.Equal("owner-new@test.local", me.GetProperty("email").GetString());
        Assert.Equal("Updated Owner", me.GetProperty("name").GetString());
    }

    [Fact]
    public async Task Profile_and_password_reject_invalid_profile_or_password_input()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var client = await TestClients.LoginAsync(factory, "viewer@test.local");

        var invalidProfile = await client.PutAsJsonAsync("/api/account/profile", new
        {
            name = " ",
            email = "not-an-email"
        });
        var invalidPassword = await client.PostAsJsonAsync("/api/account/password", new
        {
            currentPassword = TestDataSeeder.DefaultPassword,
            newPassword = "weak"
        });
        var changed = await client.PostAsJsonAsync("/api/account/password", new
        {
            currentPassword = TestDataSeeder.DefaultPassword,
            newPassword = "ChangedViewerPassword123!"
        });

        Assert.Equal(HttpStatusCode.BadRequest, invalidProfile.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, invalidPassword.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, changed.StatusCode);
    }
}
