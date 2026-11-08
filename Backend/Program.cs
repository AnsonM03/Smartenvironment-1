using Backend.Data;
using Backend.Features.SmartEnvironment;
using Backend.Features.SmartEnvironment.Services;
using Backend.Features.UrbanSense;
using Microsoft.EntityFrameworkCore;

DotNetEnv.Env.Load();

var builder = WebApplication.CreateBuilder(args);

var baseUrl = builder.Configuration["URBAN_SENSE_BASE_URL"];
var apiKey = builder.Configuration["URBAN_SENSE_API_KEY"];
var connectionString = builder.Configuration["DB_CONNECTION"];

if (!Uri.TryCreate(baseUrl, UriKind.Absolute, out var apiUri)
    || apiUri.Scheme != "https"
    || string.IsNullOrWhiteSpace(apiKey))
{
    throw new InvalidOperationException(
        "Stel URBAN_SENSE_BASE_URL (https) en URBAN_SENSE_API_KEY in.");
}

// Verbinding met PostgreSQL Database
builder.Services.AddDbContext<SmartEnvContext>(options =>
    options.UseNpgsql(connectionString));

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

// Pas dit adres aan als je frontend op een andere poort draait.
builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        policy
            .WithOrigins("http://localhost:3000")
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var app = builder.Build();

app.UseCors("Frontend");

app.MapGet("/", () => Results.Ok(new
{
    bericht = "Smart Environment backend werkt!"
}));

app.MapUrbanEndpoints();
app.MapSmartEnvEndpoints();
app.Run();

