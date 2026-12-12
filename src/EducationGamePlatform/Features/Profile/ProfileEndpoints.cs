using System.Security.Claims;
using EducationGamePlatform.Infrastructure;
using EducationGamePlatform.Persistence;
using EducationGamePlatform.Features.Game;
using EducationGamePlatform.Features.Cosmetics;
using EducationGamePlatform.Features.Auth;
using Microsoft.EntityFrameworkCore;

namespace EducationGamePlatform.Features.Profile;

public sealed record ProfileResponse(Guid UserId, string DisplayName, string AvatarKey, long TotalXp, long CoinsBalance)
{
    public int TopicsWon { get; init; }
    public int? NextRankTopics { get; init; }
    public int Rank { get; init; }
    public long RankStartXp { get; init; }
    public long? NextRankXp { get; init; }
    public int RankProgressPercent { get; init; }
    public SkinReference? CharacterSkin { get; init; }
    public MascotResponse? Mascot { get; init; }
    public string? Email { get; init; }
    public HeroOption? Hero { get; init; }
    public string? ConsentVersion { get; init; }
    public DateTimeOffset? ConsentAcceptedAt { get; init; }
    public long? XpToNextRank { get; init; }
}

public static class ProfileEndpoints
{
    public static void MapProfileEndpoints(this IEndpointRouteBuilder routes)
    {
        routes.MapGet("/api/me/statistics", LearningStatistics.GetAsync).RequireAuthorization().WithTags("Profile");
        routes.MapGet("/api/me", async (ClaimsPrincipal user, AppDbContext database, RankCalculator ranks, CosmeticsService cosmetics, CancellationToken cancellationToken) =>
        {
            var userId = user.GetUserId();
            var profile = await database.PlayerProfiles.AsNoTracking().Where(profile => profile.UserId == userId)
                .Select(profile => new
                {
                    Value = new ProfileResponse(profile.UserId, profile.DisplayName, profile.AvatarKey,
                        profile.TotalXp, profile.CoinsBalance),
                    TopicsWon = database.TopicProgress.Count(t => t.UserId == userId),
                    profile.HeroKey, profile.User.Email, profile.User.ConsentVersion, profile.User.ConsentAcceptedAt
                }).SingleOrDefaultAsync(cancellationToken);
            if (profile is null) return Results.NotFound();
            var rank = ranks.Calculate(profile.Value.TotalXp, profile.TopicsWon);
            var appearance = await cosmetics.AppearanceAsync(userId, cancellationToken);
            return Results.Ok(profile.Value with { Rank = rank.Rank, RankStartXp = rank.RankStartXp,
                NextRankXp = rank.NextRankXp, RankProgressPercent = rank.RankProgressPercent,
                CharacterSkin = appearance.CharacterSkin, Mascot = appearance.Mascot,
                Email = profile.Email, Hero = AccountRules.Hero(profile.HeroKey) ?? AccountRules.Heroes[0],
                ConsentVersion = profile.ConsentVersion, ConsentAcceptedAt = profile.ConsentAcceptedAt,
                TopicsWon = profile.TopicsWon, NextRankTopics = rank.NextRankTopics,
                XpToNextRank = rank.NextRankXp is long next ? Math.Max(0, next - profile.Value.TotalXp) : null });
        }).RequireAuthorization().WithTags("Profile").WithSummary("Read the current user's profile.")
            .Produces<ProfileResponse>().ProducesProblem(StatusCodes.Status401Unauthorized);
    }
}
