using System.Text.Json;
using Superpower.Model;

namespace Backend.Features.UrbanSense;

public static class UrbanEndpoints
{
    public static IEndpointRouteBuilder MapUrbanEndpoints(this IEndpointRouteBuilder endpoints)
    {
        // Hier kan je alle beschikbare meetpunten ophalen
        endpoints.MapGet("/api/devices", async (IUrbanServices service, HttpContext context) =>
        {
            return await VoerVerzoekUitAsync(() => service.GetDevicesResponseAsync(context.RequestAborted), context);
        });

        // laatse meting van gekozen meetpunt
        endpoints.MapGet("/api/devices/{deviceId}/latest", async (
            string deviceId,
            IUrbanServices service,
            HttpContext context) =>
        {
            return await VoerVerzoekUitAsync(
                () => service.GetDeviceLatestResponseAsync(deviceId, context.RequestAborted), 
                context);
        });
        // Historische meetingen limit maximaal 500
        endpoints.MapGet("/api/devices/{deviceId}/telemetry", async (
            string deviceId,
            int? limit,
            IUrbanServices service,
            HttpContext context) => 
        {
            var aantal = limit ?? 100;
            if(aantal < 1 || aantal > 500)
                {
                    return Results.BadRequest(new { bericht = "limit moet tussen 1 en 500 liggen"});
                }
            return await VoerVerzoekUitAsync(() => service.GetDeviceTelemetryResponseAsync(deviceId, aantal, context.RequestAborted), context);
        });

        return endpoints;
    }
    
    // Centrale helper voor foutafhandeling (404, 429, etc.)
    private static async Task<IResult> VoerVerzoekUitAsync(
        Func<Task<HttpResponseMessage>> apiCall,
        HttpContext context)
    {
        try
        {
            using var response = await apiCall();

            if (!response.IsSuccessStatusCode)
            {
                var status = (int)response.StatusCode;

                // Geef aan de frontend door hoelang deze moet wachten,
                // wanneer Urban Sense deze informatie meestuurt.
                if (status == 429 && response.Headers.RetryAfter is not null)
                {
                    context.Response.Headers["Retry-After"] = response.Headers.RetryAfter.ToString();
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

                return Results.Problem(title: bericht, statusCode: eigenStatus);
            }

            var json = await response.Content.ReadAsStringAsync(context.RequestAborted);

            //Behoud de oorspronkelijke JSON en UTC-timestamps.
            return Results.Content(json, "application/json");
        }
        catch (OperationCanceledException) when (!context.RequestAborted.IsCancellationRequested)
        {
            return Results.Problem(title: "Urban Sense reageert niet op tijd.", statusCode: 504);
        }
        catch (HttpRequestException)
        {
            return Results.Problem(title: "Kan geen verbinding maken met Urban Sense.", statusCode: 502);
        }
    }
}