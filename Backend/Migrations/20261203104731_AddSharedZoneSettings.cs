using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Backend.Migrations
{
    /// <inheritdoc />
    public partial class AddSharedZoneSettings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CropName",
                table: "Zones",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LimitsJson",
                table: "Zones",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MapImage",
                table: "Zones",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.Sql(
                """
                UPDATE [Zones]
                SET [GreenhouseName] = COALESCE(
                        [GreenhouseName],
                        CASE WHEN [Name] = N'Zuid' THEN N'Foliekas' ELSE N'Glazen kas' END),
                    [CropName] = COALESCE(
                        [CropName],
                        CASE
                            WHEN [Name] = N'Noord' THEN N'Tomaat'
                            WHEN [Name] = N'Zuid' THEN N'Komkommer'
                            ELSE N'Niet ingesteld'
                        END),
                    [MapImage] = COALESCE(
                        [MapImage],
                        CASE
                            WHEN [Name] = N'Zuid' OR [GreenhouseName] LIKE N'%folie%'
                                THEN N'/img/foliekas-isometrisch.svg'
                            ELSE N'/img/glazen-kas-isometrisch.svg'
                        END),
                    [LimitsJson] = COALESCE(
                        [LimitsJson],
                        CASE
                            WHEN [Name] = N'Zuid'
                                THEN N'{"temperature":[15,18,28,33],"humidity":[42,52,78,90],"pressure":[970,990,1040,1070]}'
                            ELSE N'{"temperature":[15,18,28,33],"humidity":[40,55,80,92],"pressure":[970,990,1040,1070]}'
                        END);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CropName",
                table: "Zones");

            migrationBuilder.DropColumn(
                name: "LimitsJson",
                table: "Zones");

            migrationBuilder.DropColumn(
                name: "MapImage",
                table: "Zones");
        }
    }
}
