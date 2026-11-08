namespace Backend.Features.SmartEnvironment.Dtos
{
    public record CreateMetingDto
    (
        string DeviceId,
        DateTime Timestamp,
        double Temperature,
        double Humidity,
        double Pressure
    );
}
