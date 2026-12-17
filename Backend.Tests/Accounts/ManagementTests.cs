using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Backend.Tests.Fixtures;

namespace Backend.Tests.Accounts;

public sealed class ManagementTests
{
    [Fact]
    public async Task Management_requires_owner_or_admin_session()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var anonymous = factory.CreateDashboardClient();
        using var viewer = await TestClients.LoginAsync(factory, "viewer@test.local");

        Assert.Equal(HttpStatusCode.Unauthorized,
            (await anonymous.GetAsync("/api/management/users/")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden,
            (await viewer.GetAsync("/api/management/users/")).StatusCode);
    }

    [Fact]
    public async Task Owner_can_create_admin_and_viewer_but_not_owner_accounts()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");

        var admin = await owner.PostAsJsonAsync("/api/management/users/", new
        {
            name = "New Admin",
            email = "new-admin@test.local",
            role = "Admin",
            password = "NewAdminPassword123!"
        });
        var viewer = await owner.PostAsJsonAsync("/api/management/users/", new
        {
            name = "New Viewer",
            email = "new-viewer@test.local",
            role = "Viewer",
            password = "NewViewerPassword123!"
        });
        var ownerRole = await owner.PostAsJsonAsync("/api/management/users/", new
        {
            name = "Second Owner",
            email = "second-owner@test.local",
            role = "Owner",
            password = "NewOwnerPassword123!"
        });

        Assert.Equal(HttpStatusCode.NoContent, admin.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, viewer.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, ownerRole.StatusCode);
        var accounts = await owner.GetFromJsonAsync<JsonElement>("/api/management/users/");
        Assert.Contains(accounts.EnumerateArray(), account => account.GetProperty("email").GetString() == "new-admin@test.local");
        Assert.Contains(accounts.EnumerateArray(), account => account.GetProperty("email").GetString() == "new-viewer@test.local");
    }

    [Fact]
    public async Task Admin_can_manage_viewers_but_not_admins_and_invalid_input_is_rejected()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var admin = await TestClients.LoginAsync(factory, "admin@test.local");

        var createViewer = await admin.PostAsJsonAsync("/api/management/users/", new
        {
            name = "Managed Viewer",
            email = "managed-viewer@test.local",
            role = "Viewer",
            password = "ManagedViewerPassword123!"
        });
        var createAdmin = await admin.PostAsJsonAsync("/api/management/users/", new
        {
            name = "Forbidden Admin",
            email = "forbidden-admin@test.local",
            role = "Admin",
            password = "ForbiddenAdminPassword123!"
        });
        var invalidEmail = await admin.PostAsJsonAsync("/api/management/users/", new
        {
            name = "Invalid",
            email = "invalid",
            role = "Viewer",
            password = "ValidPassword123!"
        });
        var weakPassword = await admin.PostAsJsonAsync("/api/management/users/", new
        {
            name = "Weak",
            email = "weak@test.local",
            role = "Viewer",
            password = "weak"
        });
        var adminId = await FindAccountIdAsync(admin, "admin@test.local");
        var selfEdit = await admin.PutAsJsonAsync($"/api/management/users/{adminId}", new
        {
            name = "Attempted Edit",
            email = "admin@test.local",
            role = "Viewer",
            password = (string?)null
        });

        Assert.Equal(HttpStatusCode.NoContent, createViewer.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, createAdmin.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, invalidEmail.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, weakPassword.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, selfEdit.StatusCode);

        var viewerId = await FindAccountIdAsync(admin, "managed-viewer@test.local");
        var updateViewer = await admin.PutAsJsonAsync($"/api/management/users/{viewerId}", new
        {
            name = "Updated Viewer",
            email = "managed-viewer@test.local",
            role = "Viewer",
            password = (string?)null
        });
        var deleteViewer = await admin.DeleteAsync($"/api/management/users/{viewerId}");
        Assert.Equal(HttpStatusCode.NoContent, updateViewer.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, deleteViewer.StatusCode);
    }

    [Fact]
    public async Task Owner_cannot_be_edited_or_deleted()
    {
        await using var factory = await TestClients.CreateInitializedFactoryAsync();
        using var owner = await TestClients.LoginAsync(factory, "owner@test.local");
        var ownerId = await FindAccountIdAsync(owner, "owner@test.local");

        var update = await owner.PutAsJsonAsync($"/api/management/users/{ownerId}", new
        {
            name = "Changed Owner",
            email = "owner@test.local",
            role = "Viewer",
            password = (string?)null
        });
        var delete = await owner.DeleteAsync($"/api/management/users/{ownerId}");

        Assert.Equal(HttpStatusCode.Forbidden, update.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, delete.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync("/api/auth/me")).StatusCode);
    }

    private static async Task<string> FindAccountIdAsync(HttpClient client, string email)
    {
        var accounts = await client.GetFromJsonAsync<JsonElement>("/api/management/users/");
        return accounts.EnumerateArray()
            .Single(account => account.GetProperty("email").GetString() == email)
            .GetProperty("id").GetString()!;
    }
}
