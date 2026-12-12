using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace EducationGamePlatform.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ProgressionAndWardrobe : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "CoursePercentAfter",
                table: "RewardGrants",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "NewRank",
                table: "RewardGrants",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "RequiredTopics",
                table: "CharacterSkins",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.UpdateData(
                table: "CharacterSkins",
                keyColumn: "Id",
                keyValue: new Guid("60000000-0000-4000-8000-000000000001"),
                column: "RequiredTopics",
                value: 0);

            migrationBuilder.UpdateData(
                table: "CharacterSkins",
                keyColumn: "Id",
                keyValue: new Guid("60000000-0000-4000-8000-000000000002"),
                columns: new[] { "Description", "RequiredTopics" },
                values: new object[] { "Тёплый медный оттенок и бронзовая подсветка.", 0 });

            migrationBuilder.UpdateData(
                table: "CharacterSkins",
                keyColumn: "Id",
                keyValue: new Guid("60000000-0000-4000-8000-000000000003"),
                columns: new[] { "Description", "RequiredTopics" },
                values: new object[] { "Контрастный портрет с холодным неоновым свечением.", 0 });

            migrationBuilder.InsertData(
                table: "CharacterSkins",
                columns: new[] { "Id", "AssetKey", "Description", "IsForSale", "IsStarter", "Key", "Name", "PriceCoins", "RequiredTopics", "SortOrder" },
                values: new object[,]
                {
                    { new Guid("60000000-0000-4000-8000-000000000004"), "characters/engineer/mint", "Мягкий зелёный свет лаборатории.", true, false, "mint-engineer", "Малахит", 65, 3, 3 },
                    { new Guid("60000000-0000-4000-8000-000000000005"), "characters/engineer/polar", "Ледяной синий свет и серебристые контуры.", true, false, "polar-engineer", "Полярная дуга", 95, 4, 4 },
                    { new Guid("60000000-0000-4000-8000-000000000006"), "characters/engineer/plasma", "Фиолетовое свечение газового разряда.", true, false, "plasma-engineer", "Плазма", 125, 5, 5 },
                    { new Guid("60000000-0000-4000-8000-000000000007"), "characters/engineer/solar", "Яркое золото и янтарная подсветка.", true, false, "solar-engineer", "Солнечный импульс", 170, 6, 6 },
                    { new Guid("60000000-0000-4000-8000-000000000008"), "characters/engineer/master", "Награда за победу во всех восьми темах.", true, false, "master-engineer", "Мастер цепей", 0, 8, 7 }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "CharacterSkins",
                keyColumn: "Id",
                keyValue: new Guid("60000000-0000-4000-8000-000000000004"));

            migrationBuilder.DeleteData(
                table: "CharacterSkins",
                keyColumn: "Id",
                keyValue: new Guid("60000000-0000-4000-8000-000000000005"));

            migrationBuilder.DeleteData(
                table: "CharacterSkins",
                keyColumn: "Id",
                keyValue: new Guid("60000000-0000-4000-8000-000000000006"));

            migrationBuilder.DeleteData(
                table: "CharacterSkins",
                keyColumn: "Id",
                keyValue: new Guid("60000000-0000-4000-8000-000000000007"));

            migrationBuilder.DeleteData(
                table: "CharacterSkins",
                keyColumn: "Id",
                keyValue: new Guid("60000000-0000-4000-8000-000000000008"));

            migrationBuilder.DropColumn(
                name: "CoursePercentAfter",
                table: "RewardGrants");

            migrationBuilder.DropColumn(
                name: "NewRank",
                table: "RewardGrants");

            migrationBuilder.DropColumn(
                name: "RequiredTopics",
                table: "CharacterSkins");

            migrationBuilder.UpdateData(
                table: "CharacterSkins",
                keyColumn: "Id",
                keyValue: new Guid("60000000-0000-4000-8000-000000000002"),
                column: "Description",
                value: "Демонстрационный скин. Цена предварительная.");

            migrationBuilder.UpdateData(
                table: "CharacterSkins",
                keyColumn: "Id",
                keyValue: new Guid("60000000-0000-4000-8000-000000000003"),
                column: "Description",
                value: "Демонстрационный скин. Цена предварительная.");
        }
    }
}
