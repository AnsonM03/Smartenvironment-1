using Backend.Features.Accounts;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Backend.Data;

public sealed class SmartEnvironmentDbContext(DbContextOptions<SmartEnvironmentDbContext> options)
    : IdentityUserContext<DashboardUser>(options)
{
    public DbSet<Zone> Zones => Set<Zone>();
    public DbSet<Device> Devices => Set<Device>();
    public DbSet<Meting> Metingen => Set<Meting>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.Entity<Zone>().ToTable("Zones");

        modelBuilder.Entity<Device>(device =>
        {
            device.ToTable("Devices");
            device.Property(x => x.Id).HasMaxLength(450);
            device.HasOne<Zone>()
                .WithMany()
                .HasForeignKey(x => x.ZoneId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Meting>(meting =>
        {
            meting.ToTable("Metingen");
            meting.Property(x => x.DeviceId).HasMaxLength(450);
            meting.HasIndex(x => new { x.DeviceId, x.TimestampUtc }).IsUnique();
            meting.HasOne<Device>()
                .WithMany()
                .HasForeignKey(x => x.DeviceId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}

public sealed class Zone
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public string? GreenhouseName { get; set; }
    public string? CropName { get; set; }
    public string? MapImage { get; set; }
    public string? LimitsJson { get; set; }
}

public sealed class Device
{
    public required string Id { get; set; }
    public required string Name { get; set; }
    public int? ZoneId { get; set; }
    public double? PositionX { get; set; }
    public double? PositionY { get; set; }
}

public sealed class Meting
{
    public Guid Id { get; set; }
    public required string DeviceId { get; set; }
    public DateTime TimestampUtc { get; set; }
    public double? Temperature { get; set; }
    public double? Humidity { get; set; }
    public double? Pressure { get; set; }
}
