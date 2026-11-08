using System;
using Backend.Entities;
using Microsoft.EntityFrameworkCore;

namespace Backend.Data
{
    public class SmartEnvContext(DbContextOptions<SmartEnvContext> options) : DbContext (options)
    {
        public DbSet<ZoneEntity> Zones { get; set; }
        public DbSet<DeviceEntity> Devices { get; set; }
        public DbSet<SensorMetingEntity> Metingen { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // Alle DataBase regels staan hier beschreven
            
            modelBuilder.Entity<SensorMetingEntity>()
                .HasIndex(m => new { m.DeviceId, m.TimestampUtc })
                .IsUnique();

            modelBuilder.Entity<SensorMetingEntity>()
                .HasOne(m => m.Device)
                .WithMany(d => d.Measurements)
                .HasForeignKey(m => m.DeviceId)
                .OnDelete(DeleteBehavior.Cascade);

            modelBuilder.Entity<DeviceEntity>()
                .HasOne(d => d.Zone)
                .WithMany(z => z.Devices)
                .HasForeignKey(d => d.ZoneId)
                .OnDelete(DeleteBehavior.SetNull); 
        }
    }
}
