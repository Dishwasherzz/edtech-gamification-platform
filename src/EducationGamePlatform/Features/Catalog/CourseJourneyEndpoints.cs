using System.Security.Claims;
using EducationGamePlatform.Domain;
using EducationGamePlatform.Features.Auth;
using EducationGamePlatform.Features.Game;
using EducationGamePlatform.Infrastructure;
using EducationGamePlatform.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationGamePlatform.Features.Catalog;

public sealed record PublicTopicCard(Guid Id, string Title, string Description, int SortOrder, bool RequiresSignIn,
    string? Subtitle, string? IconKey);
public sealed record CourseSummary(long TotalXp, long CoinsBalance, int Rank, int Attempts)
{
    public long CourseXp { get; init; }
    public long CourseCoinsEarned { get; init; }
}
public sealed record CourseJourney(string Destination, Guid? TopicId = null, Guid? LessonId = null,
    Guid? AttemptId = null, bool CompletionPending = false, CourseSummary? Summary = null);

public static class CourseJourneyEndpoints
{
    public static void MapCourseJourneyEndpoints(this IEndpointRouteBuilder routes)
    {
        var catalog = routes.MapGroup("/api/public").WithTags("Public catalog");
        catalog.MapGet("/courses", async (AppDbContext database, CancellationToken token) =>
            Results.Ok(await database.Courses.AsNoTracking().Where(course => course.IsPublished)
                .OrderBy(course => course.Title).ThenBy(course => course.Id)
                .Select(course => new { course.Id, course.Slug, course.Title, course.Description })
                .ToListAsync(token)));
        catalog.MapGet("/courses/{courseId:guid}/topics", async (Guid courseId, AppDbContext database, CancellationToken token) =>
        {
            if (!await database.Courses.AnyAsync(course => course.Id == courseId && course.IsPublished, token))
                return Results.NotFound();
            return Results.Ok(await database.Topics.AsNoTracking()
                .Where(topic => topic.CourseId == courseId && topic.IsPublished)
                .OrderBy(topic => topic.SortOrder).ThenBy(topic => topic.Id)
                .Select(topic => new PublicTopicCard(topic.Id, topic.Title, topic.Description, topic.SortOrder, true, topic.Subtitle, topic.IconKey))
                .ToListAsync(token));
        });

        var group = routes.MapGroup("/api/me/courses/{courseId:guid}").RequireAuthorization().WithTags("Learning");
        group.MapGet("/journey", JourneyAsync).Produces<CourseJourney>();
        group.MapPost("/completion/claim", ClaimCompletionAsync).Produces<CourseSummary>().Produces(204);
    }

    private static async Task<IResult> JourneyAsync(Guid courseId, ClaimsPrincipal principal, AppDbContext database,
        ProgressService progress, GameService game, RankCalculator ranks, CancellationToken token)
    {
        var userId = principal.GetUserId();
        var active = await game.ActiveAsync(userId, token);
        var topics = await progress.GetTopicsAsync(courseId, userId, token);
        var resume = active is not null && topics.Any(topic => topic.Id == active.TopicId)
            ? new CourseJourney("Attempt", active.TopicId, AttemptId: active.Id) : null;
        if (resume is not null && topics.Any(topic => topic.Status != "Completed")) return Results.Ok(resume);
        if (topics.Count == 0) return Results.Ok(new CourseJourney("Topics"));

        var next = topics.FirstOrDefault(topic => topic.Status == "Available");
        if (next is not null)
        {
            var lesson = await database.Lessons.AsNoTracking()
                .Where(lesson => lesson.TopicId == next.Id && lesson.IsPublished &&
                    !database.LessonProgress.Any(item => item.UserId == userId && item.LessonId == lesson.Id))
                .OrderBy(lesson => lesson.SortOrder).ThenBy(lesson => lesson.Id)
                .Select(lesson => (Guid?)lesson.Id).FirstOrDefaultAsync(token);
            return Results.Ok(lesson is null ? new CourseJourney("Topic", next.Id) : new CourseJourney("Lesson", next.Id, lesson));
        }
        if (!topics.All(topic => topic.Status == "Completed")) return Results.Ok(new CourseJourney("Topics"));
        var claimed = await progress.IsAcknowledgedAsync(courseId, userId, topics, token);
        var summary = await GetSummaryAsync(courseId, userId, database, ranks, token);
        return summary is null ? Results.NotFound() : Results.Ok((resume ?? new CourseJourney("Completed")) with { CompletionPending = !claimed, Summary = summary });
    }

    private static async Task<IResult> ClaimCompletionAsync(Guid courseId, ClaimsPrincipal principal,
        AppDbContext database, ProgressService progress, RankCalculator ranks, TimeProvider clock, CancellationToken token)
    {
        var userId = principal.GetUserId();
        await using var transaction = await database.Database.BeginTransactionAsync(token);
        await AccountRules.LockProfileAsync(database, userId, token);
        var topics = await progress.GetTopicsAsync(courseId, userId, token);
        if (topics.Count == 0 || topics.Any(topic => topic.Status != "Completed"))
            return Results.Conflict(new { code = "CourseIncomplete" });

        if (await progress.IsAcknowledgedAsync(courseId, userId, topics, token))
            return Results.NoContent();
        var summary = await GetSummaryAsync(courseId, userId, database, ranks, token);
        if (summary is null) return Results.NotFound();

        var receipt = await database.CourseCompletionReceipts.FindAsync([userId, courseId], token);
        if (receipt is null)
        {
            receipt = new CourseCompletionReceipt { UserId = userId, CourseId = courseId };
            database.CourseCompletionReceipts.Add(receipt);
        }
        receipt.AcknowledgedAt = GameTime.Now(clock);
        await database.SaveChangesAsync(token);
        await transaction.CommitAsync(token);
        return Results.Ok(summary);
    }

    private static async Task<CourseSummary?> GetSummaryAsync(Guid courseId, Guid userId, AppDbContext database,
        RankCalculator ranks, CancellationToken token)
    {
        var profile = await database.PlayerProfiles.AsNoTracking().Where(item => item.UserId == userId)
            .Select(item => new { item.TotalXp, item.CoinsBalance }).SingleOrDefaultAsync(token);
        if (profile is null) return null;
        var attempts = await database.Attempts.CountAsync(attempt =>
            attempt.UserId == userId && attempt.Topic.CourseId == courseId && attempt.BegunAt != null, token);
        var lectures = await database.LessonProgress.Where(p => p.UserId == userId && p.Lesson.Topic.CourseId == courseId)
            .SumAsync(p => (long)p.AwardedXp, token);
        var rewards = await database.RewardGrants.Where(g => g.UserId == userId && g.Attempt.Topic.CourseId == courseId)
            .GroupBy(g => g.UserId)
            .Select(g => new { Xp = g.Sum(r => (long)r.XpAmount), Coins = g.Sum(r => (long)r.CoinsAmount) })
            .SingleOrDefaultAsync(token);
        return new(profile.TotalXp, profile.CoinsBalance, ranks.Calculate(profile.TotalXp,
            await database.TopicProgress.CountAsync(t => t.UserId == userId, token)).Rank, attempts)
        {
            CourseXp = lectures + (rewards?.Xp ?? 0), CourseCoinsEarned = rewards?.Coins ?? 0
        };
    }
}
