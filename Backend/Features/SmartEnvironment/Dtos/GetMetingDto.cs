namespace Backend.Features.SmartEnvironment.Dtos
{
    public record GetMetingDto
    (
        Guid Id,
        string DeviceId,
        DateTime TimestampUtc,
        double Temperature,
        double Humidity,
        double Pressure
    );
}
