namespace Backend.Features.Metingen
{
    // Alles wat in de database wordt gezet
    public record CreateMetingDto
    (
        string DeviceId,
        string DeviceName,
        int MsgCount,
        DateTime Timestamp,
        double? Temperature,
        string TemperatureUnit,
        double? Pressure,
        string PressureUnit,
        double? Humidity,
        string HumidityUnit
    );
    // Alles wat kan worden opgehaald uit de database

    public record GetMetingDto
    (
        Guid Id,
        string DeviceId,
        string DeviceName,
        DateTime TimestampUtc,
        double? Temperature,
        string TemperatureUnit,
        double? Humidity,
        string HumidityUnit,
        double? Pressure,
        string PressureUnit
    );

    public record LatestSensorMeasurementDto
    (
        string DeviceId,
        string SensorName,
        string MeasurementType,
        double? Value,
        string Unit,
        DateTime? TimestampUtc,
        string? GreenhouseName,
        string? ZoneName,
        string Status
    )
    {
        public double? StaleAfterMinutes { get; init; }
    }
}
