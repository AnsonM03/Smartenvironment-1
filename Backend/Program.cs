var builder = WebApplication.CreateBuilder(args);

var baseUrl = builder.Configuration["URBAN_SENSE_BASE_URL"];
var apiKey = builder.Configuration["URBAN_SENSE_API_KEY"];

if (!Uri.TryCreate(baseUrl, UriKind.Absolute, out var apiUri)
    || apiUri.Scheme != "https"
    || string.IsNullOrWhiteSpace(apiKey))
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

// Alle beschikbare meetpunten dynamisch ophalen.
app.MapGet("/api/devices", (
    IHttpClientFactory factory,
    HttpContext context) =>
{
    return HaalGegevensOp(factory, "devices", context);
});

// De laatste meting van een gekozen meetpunt.
app.MapGet("/api/devices/{deviceId}/latest", (
    string deviceId,
    IHttpClientFactory factory,
    HttpContext context) =>
{
    var id = Uri.EscapeDataString(deviceId);

    return HaalGegevensOp(
        factory,
        $"devices/{id}/latest",
        context);
});

// Historische metingen; standaard maximaal 100.
app.MapGet("/api/devices/{deviceId}/telemetry", (
    string deviceId,
    int? limit,
    IHttpClientFactory factory,
    HttpContext context) =>
{
    var aantal = limit ?? 100;

    if (aantal < 1 || aantal > 500)
    {
        return Task.FromResult<IResult>(
            Results.BadRequest(new
            {
                bericht = "Limit moet tussen 1 en 500 liggen."
            }));
    }

    var id = Uri.EscapeDataString(deviceId);

    return HaalGegevensOp(
        factory,
        $"devices/{id}/telemetry?limit={aantal}",
        context);
});

app.Run();

// Gemeenschappelijke afhandeling van externe requests.
static async Task<IResult> HaalGegevensOp(
    IHttpClientFactory factory,
    string pad,
    HttpContext context)
{
    var client = factory.CreateClient("UrbanSense");

    try
    {
        using var response = await client.GetAsync(
            pad,
            context.RequestAborted);

        if (!response.IsSuccessStatusCode)
        {
            var status = (int)response.StatusCode;

            // Geef aan de frontend door hoelang deze moet wachten,
            // wanneer Urban Sense deze informatie meestuurt.
            if (status == 429
                && response.Headers.RetryAfter is not null)
            {
                context.Response.Headers["Retry-After"] =
                    response.Headers.RetryAfter.ToString();
            }

            var bericht = status switch
            {
                400 => "Urban Sense heeft de aanvraag afgewezen.",
                401 => "De toegang tot Urban Sense is niet correct ingesteld.",
                404 => "Het meetpunt of de metingen zijn niet gevonden.",
                429 => "Te veel aanvragen. Probeer het later opnieuw.",
                _ => "Urban Sense is tijdelijk niet beschikbaar."
            };

            // Een externe authenticatiefout is een probleem
            // tussen onze backend en Urban Sense.
            var eigenStatus = status switch
            {
                400 => 400,
                404 => 404,
                429 => 429,
                _ => 502
            };

            return Results.Problem(
                title: bericht,
                statusCode: eigenStatus);
        }

        var json = await response.Content.ReadAsStringAsync(
            context.RequestAborted);

        // Behoud de oorspronkelijke JSON en UTC-timestamps.
        return Results.Content(
            json,
            contentType: "application/json");
    }
    catch (OperationCanceledException)
        when (!context.RequestAborted.IsCancellationRequested)
    {
        return Results.Problem(
            title: "Urban Sense reageert niet op tijd.",
            statusCode: 504);
    }
    catch (HttpRequestException)
    {
        return Results.Problem(
            title: "Kan geen verbinding maken met Urban Sense.",
            statusCode: 502);
    }
}