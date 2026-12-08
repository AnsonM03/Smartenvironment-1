using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Backend.Features.Accounts;

public sealed class DashboardUser : IdentityUser
{
    public bool MustChangePassword { get; set; }
    [MaxLength(60)] public string DisplayName { get; set; } = "";
    [MaxLength(10)] public string DashboardRole { get; set; } = "Viewer";
}

public sealed class DashboardClaims(UserManager<DashboardUser> users, IOptions<IdentityOptions> options)
    : UserClaimsPrincipalFactory<DashboardUser>(users, options)
{
    protected override async Task<ClaimsIdentity> GenerateClaimsAsync(DashboardUser user)
    {
        var identity = await base.GenerateClaimsAsync(user);
        identity.AddClaim(new Claim(Options.ClaimsIdentity.RoleClaimType, user.DashboardRole));
        if (!user.MustChangePassword)
            identity.AddClaim(new Claim(AccountEndpoints.PasswordReady, "true"));
        return identity;
    }
}

public static class AccountEndpoints
{
    internal const string PasswordReady = "dashboard:password-ready";
    public sealed record ProfileInput(string Name, string Email, string? CurrentPassword);
    public sealed record PasswordChange(string CurrentPassword, string NewPassword);
    public sealed record LoginInput(string Email, string Password);
    public sealed record UserInput(string Name, string Email, string Role, string? Password);
    public static void AddDashboardIdentity(this IServiceCollection services, IWebHostEnvironment env)
    {
        services.AddAuthentication(IdentityConstants.ApplicationScheme).AddIdentityCookies();
        services.AddIdentityCore<DashboardUser>(options =>
        {
            options.User.RequireUniqueEmail = true;
            options.Password.RequiredLength = 12;
        }).AddEntityFrameworkStores<Backend.Data.SmartEnvironmentDbContext>()
          .AddSignInManager().AddClaimsPrincipalFactory<DashboardClaims>();
        services.ConfigureApplicationCookie(options =>
        {
            options.Cookie.Name = "SmartEnvironment.Session";
            options.Cookie.HttpOnly = true;
            options.Cookie.SameSite = SameSiteMode.Strict;
            options.Cookie.SecurePolicy = env.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
            options.ExpireTimeSpan = TimeSpan.FromHours(8);
            options.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = 401; return Task.CompletedTask; };
            options.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = 403; return Task.CompletedTask; };
        });
        services.Configure<SecurityStampValidatorOptions>(o => o.ValidationInterval = TimeSpan.Zero);
        var dashboardAccess = new AuthorizationPolicyBuilder().RequireAuthenticatedUser()
            .RequireClaim(PasswordReady, "true").Build();
        services.AddAuthorizationBuilder()
            .SetDefaultPolicy(dashboardAccess)
            .AddPolicy("SignedIn", policy => policy.RequireAuthenticatedUser())
            .SetFallbackPolicy(dashboardAccess)
            .AddPolicy("Management", policy => policy.Combine(dashboardAccess).RequireRole("Owner", "Admin"));
    }

    private static object View(DashboardUser u) => new { u.Id, name = u.DisplayName, u.Email, u.MustChangePassword, role = u.DashboardRole, locked = u.DashboardRole == "Owner" };

    public static void MapDashboardAccounts(this WebApplication app)
    {
        var auth = app.MapGroup("/api/auth");
        auth.MapPost("/login", async (LoginInput input, SignInManager<DashboardUser> signIn) =>
        {
            if (string.IsNullOrWhiteSpace(input.Email) || string.IsNullOrEmpty(input.Password)) return Results.Unauthorized();
            var result = await signIn.PasswordSignInAsync(input.Email.Trim(), input.Password, false, lockoutOnFailure: true);
            return result.Succeeded ? Results.NoContent() : Results.Unauthorized();
        }).AllowAnonymous();
        auth.MapGet("/me", async (ClaimsPrincipal actor, UserManager<DashboardUser> users) =>
            await users.GetUserAsync(actor) is { } user ? Results.Ok(View(user)) : Results.Unauthorized()).RequireAuthorization("SignedIn");
        auth.MapPost("/logout", async (ClaimsPrincipal actor, UserManager<DashboardUser> users, SignInManager<DashboardUser> signIn) =>
        {
            var user = await users.GetUserAsync(actor);
            if (user is not null && !(await users.UpdateSecurityStampAsync(user)).Succeeded)
                return Results.Conflict();
            await signIn.SignOutAsync();
            return Results.NoContent();
        }).RequireAuthorization("SignedIn");

        auth.MapPost("/first-password", ChangeFirstPassword).RequireAuthorization("SignedIn");

        var profile = app.MapGroup("/api/account").RequireAuthorization();
        profile.MapPut("/profile", UpdateProfile);
        profile.MapPost("/password", async (PasswordChange input, ClaimsPrincipal actor,
            UserManager<DashboardUser> users, SignInManager<DashboardUser> signIn) =>
        {
            var user = await users.GetUserAsync(actor);
            return user is null ? Results.Unauthorized() : await ChangePassword(user, input, users, signIn);
        });

        var accounts = app.MapGroup("/api/management/users").RequireAuthorization("Management");
        accounts.MapGet("/", async (UserManager<DashboardUser> users, CancellationToken ct) =>
            Results.Ok((await users.Users.AsNoTracking().OrderBy(u => u.DisplayName).ToListAsync(ct)).Select(View)));
        accounts.MapPost("/", (UserInput input, ClaimsPrincipal actor, UserManager<DashboardUser> users) =>
            Save(null, input, actor, users));
        accounts.MapPut("/{id}", (string id, UserInput input, ClaimsPrincipal actor, UserManager<DashboardUser> users) =>
            Save(id, input, actor, users));
        accounts.MapDelete("/{id}", async (string id, ClaimsPrincipal actor, UserManager<DashboardUser> users) =>
        {
            var user = await users.FindByIdAsync(id);
            if (user is null) return Results.NotFound();
            if (!Editable(actor, user)) return Results.Forbid();
            return (await users.DeleteAsync(user)).Succeeded ? Results.NoContent() : Results.Conflict();
        });
    }

    private static async Task<IResult> UpdateProfile(ProfileInput input, ClaimsPrincipal actor,
        UserManager<DashboardUser> users, SignInManager<DashboardUser> signIn)
    {
        var user = await users.GetUserAsync(actor);
        if (user is null) return Results.Unauthorized();
        var name = input.Name?.Trim();
        var email = input.Email?.Trim();
        if (string.IsNullOrEmpty(name) || name.Length > 60 || string.IsNullOrEmpty(email)
            || email.Length > 120 || !new EmailAddressAttribute().IsValid(email))
            return Results.BadRequest(new { message = "Controleer je naam en e-mailadres." });

        if (!string.Equals(user.Email, email, StringComparison.Ordinal))
        {
            if (string.IsNullOrEmpty(input.CurrentPassword) || !await users.CheckPasswordAsync(user, input.CurrentPassword))
                return Results.BadRequest(new { message = "Vul je juiste huidige wachtwoord in om je e-mailadres te wijzigen." });

            user.Email = user.UserName = email;
            user.EmailConfirmed = false;
            user.SecurityStamp = Guid.NewGuid().ToString();
        }

        user.DisplayName = name;
        var result = await users.UpdateAsync(user);
        if (!result.Succeeded)
            return Results.Conflict(new { message = "Opslaan mislukt. Controleer of het e-mailadres beschikbaar is en vernieuw zo nodig de pagina." });

        await signIn.RefreshSignInAsync(user);
        return Results.Ok(View(user));
    }

    private static async Task<IResult> ChangeFirstPassword(PasswordChange input, ClaimsPrincipal actor,
        UserManager<DashboardUser> users, SignInManager<DashboardUser> signIn)
    {
        var user = await users.GetUserAsync(actor);
        if (user is null) return Results.Unauthorized();
        if (!user.MustChangePassword) return Results.Conflict();
        return await ChangePassword(user, input, users, signIn);
    }

    private static async Task<IResult> ChangePassword(DashboardUser user, PasswordChange input,
        UserManager<DashboardUser> users, SignInManager<DashboardUser> signIn)
    {
        if (string.IsNullOrEmpty(input.CurrentPassword) || string.IsNullOrEmpty(input.NewPassword)
            || input.CurrentPassword == input.NewPassword)
            return Results.BadRequest(new { message = "Kies een nieuw wachtwoord dat verschilt van je huidige wachtwoord." });

        // Identity saves the flag, new hash and security stamp together on success.
        user.MustChangePassword = false;
        var result = await users.ChangePasswordAsync(user, input.CurrentPassword, input.NewPassword);
        if (!result.Succeeded)
            return Results.BadRequest(new { message = "Controleer je huidige wachtwoord en de eisen voor je nieuwe wachtwoord." });

        await signIn.RefreshSignInAsync(user);
        return Results.NoContent();
    }

    private static bool Editable(ClaimsPrincipal actor, DashboardUser user) =>
        user.DashboardRole != "Owner" && (actor.IsInRole("Owner") || user.DashboardRole == "Viewer");

    private static async Task<IResult> Save(string? id, UserInput input, ClaimsPrincipal actor, UserManager<DashboardUser> users)
    {
        if (input.Role is not ("Admin" or "Viewer") || (input.Role == "Admin" && !actor.IsInRole("Owner")))
            return Results.Forbid();
        var email = input.Email?.Trim();
        if (string.IsNullOrWhiteSpace(input.Name) || input.Name.Trim().Length > 60 || string.IsNullOrEmpty(email)
            || email.Length > 120 || !new EmailAddressAttribute().IsValid(email))
            return Results.BadRequest(new { message = "Controleer de naam en het e-mailadres." });
        var user = id is null ? new DashboardUser { MustChangePassword = input.Role == "Viewer" } : await users.FindByIdAsync(id);
        if (user is null) return Results.NotFound();
        if (!Editable(actor, user)) return Results.Forbid();
        user.DisplayName = input.Name.Trim();
        user.Email = user.UserName = email;
        user.DashboardRole = input.Role;
        user.SecurityStamp = Guid.NewGuid().ToString();
        var result = id is null ? await users.CreateAsync(user, input.Password ?? "") : await users.UpdateAsync(user);
        return result.Succeeded ? Results.NoContent() : Results.BadRequest(new { message = "Opslaan mislukt. Controleer het e-mailadres, de wachtwoordeisen en of iemand het account intussen heeft gewijzigd." });
    }

    public static async Task CreateOwnerAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<DashboardUser>>();
        var email = Environment.GetEnvironmentVariable("OWNER_EMAIL")?.Trim();
        var password = Environment.GetEnvironmentVariable("OWNER_PASSWORD");
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrEmpty(password))
            throw new InvalidOperationException("Stel OWNER_EMAIL en OWNER_PASSWORD eenmalig in.");
        if (await users.Users.AnyAsync(u => u.DashboardRole == "Owner"))
            throw new InvalidOperationException("Er bestaat al een Owner.");
        var owner = new DashboardUser { Id = "dashboard-owner", UserName = email, Email = email, DisplayName = "Eigenaar", DashboardRole = "Owner" };
        var result = await users.CreateAsync(owner, password);
        if (!result.Succeeded) throw new InvalidOperationException(string.Join(", ", result.Errors.Select(e => e.Code)));
        Console.WriteLine("Owner aangemaakt.");
    }
}
