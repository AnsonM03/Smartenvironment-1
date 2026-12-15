using Backend.Features.Metingen;
using Backend.Features.UrbanSense;
using Microsoft.Data.SqlClient;
using Backend.Data;
using Microsoft.EntityFrameworkCore;

DotNetEnv.Env.Load();

var builder = WebApplication.CreateBuilder(args);

var isTesting = builder.Environment.IsEnvironment("Testing");
var baseUrl = isTesting
    ? "https://urban-sense.invalid"
    : builder.Configuration["URBAN_SENSE_BASE_URL"];
var apiKey = isTesting
    ? "test-key"
    : builder.Configuration["URBAN_SENSE_API_KEY"];

if (!isTesting && (!Uri.TryCreate(baseUrl, UriKind.Absolute, out var apiUri)
    || apiUri.Scheme != "https"
    || string.IsNullOrWhiteSpace(apiKey)))
{
    throw new InvalidOperationException(
        "Stel URBAN_SENSE_BASE_URL (https) en URBAN_SENSE_API_KEY in.");
}

// Verbinding met de externe sensor-API.
builder.Services.AddHttpClient("UrbanSense", client =>
{
    client.BaseAddress = new Uri(baseUrl!.TrimEnd('/') + "/");

    client.DefaultRequestHeaders.Add(
        "Ocp-Apim-Subscription-Key",
        apiKey);

    client.Timeout = TimeSpan.FromSeconds(15);
});

//Registreer de UrbanSense-services voor dependency injection.
builder.Services.AddScoped<IUrbanServices, UrbanServices>();

//Registreer de SmartEnviroment-services voor dependency injection.
builder.Services.AddScoped<IMetingService, MetingService>();

var urbanSenseRequestsPerMinute = builder.Configuration.GetValue(
    "UrbanSensePolling:RequestsPerMinute",
    45);
builder.Services.AddSingleton(new UrbanSenseRequestLimiter(urbanSenseRequestsPerMinute));
builder.Services.AddHostedService<UrbanSensePollingService>();

// Pas dit adres aan als je frontend op een andere poort draait.
builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        policy
            .WithOrigins("http://localhost:3000", "http://localhost:5173")
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var databaseConnection = isTesting
    ? "Data Source=:memory:"
    : builder.Configuration.GetConnectionString("SmartEnvironmentDatabase")
        ?? throw new InvalidOperationException(
            "De verbindingsstring SmartEnvironmentDatabase ontbreekt.");

builder.Services.AddDbContext<SmartEnvironmentDbContext>(options =>
    options.UseSqlServer(databaseConnection));

var app = builder.Build();

app.UseCors("Frontend");

app.MapGet("/", () => Results.Ok(new
{
    bericht = "Smart Environment backend werkt!"
}))
.AllowAnonymous();

if (app.Environment.IsDevelopment())
{
    app.MapGet("/api/health/database", async (
        IConfiguration configuration,
        ILogger<Program> logger,
        CancellationToken cancellationToken) =>
    {
        var connectionString =
            configuration.GetConnectionString("SmartEnvironmentDatabase");

        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return Results.Problem(
                title: "De verbindingsstring SmartEnvironmentDatabase ontbreekt.",
                statusCode: 503);
        }

        try
        {
            await using var connection = new SqlConnection(connectionString);
            await connection.OpenAsync(cancellationToken);

            await using var command = new SqlCommand("SELECT 1", connection);
            await command.ExecuteScalarAsync(cancellationToken);

            return Results.Ok(new { status = "verbonden" });
        }
        catch (SqlException exception)
        {
            logger.LogWarning(exception, "Azure SQL-verbindingstest mislukt.");

            return Results.Problem(
                title: "Verbinding met Azure SQL mislukt. Bekijk de backendterminal.",
                statusCode: 503);
        }
    });
}

app.MapUrbanEndpoints();
app.MapSmartEnvEndpoints();

if (app.Environment.IsDevelopment())
{
    app.MapUrbanImportEndpoints();
}

app.Run();

    public partial class Program;

