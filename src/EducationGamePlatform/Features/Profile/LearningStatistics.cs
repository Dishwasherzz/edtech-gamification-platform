using System.Security.Claims;
using EducationGamePlatform.Domain;
using EducationGamePlatform.Infrastructure;
using EducationGamePlatform.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationGamePlatform.Features.Profile;

internal static class LearningStatistics
{
    private sealed record Result(Guid TopicId, string Title, int Order, AssessmentMode Mode, AttemptStatus Status,
        DateTimeOffset Start, DateTimeOffset End, int Correct, int Errors, int Timeouts, int Xp, bool FirstPass);

    private static object Totals(IEnumerable<Result> results)
    {
        var rows = results.ToArray();
        var correct = rows.Sum(r => r.Correct);
        var errors = rows.Sum(r => r.Errors);
        var wins = rows.Count(r => r.Status == AttemptStatus.Passed);
        return new
        {
            attempts = rows.Length, wins,
            winRate = rows.Length == 0 ? (int?)null : (int)Math.Round(100.0 * wins / rows.Length, MidpointRounding.AwayFromZero),
            timeouts = rows.Sum(r => r.Timeouts),
            correct, errors,
            accuracy = correct + errors == 0 ? (int?)null : (int)Math.Round(100.0 * correct / (correct + errors), MidpointRounding.AwayFromZero),
            averageSeconds = rows.Length == 0 ? (int?)null :
                (int)Math.Round(rows.Average(r => Math.Max(0, (r.End - r.Start).TotalSeconds)))
        };
    }

    public static async Task<IResult> GetAsync(ClaimsPrincipal principal, AppDbContext db, CancellationToken token)
    {
        var userId = principal.GetUserId();
        var closed = db.Attempts.AsNoTracking().Where(a => a.UserId == userId &&
            a.BegunAt != null && a.FinishedAt != null && a.Status != AttemptStatus.Active);
        var rows = await (from a in closed
            join grant in db.RewardGrants on a.Id equals grant.AttemptId into grants
            from grant in grants.DefaultIfEmpty()
            orderby a.BegunAt, a.Id
            select new Result(a.TopicId, a.Topic.Title, a.Topic.SortOrder, a.AssessmentVersion.Assessment.Mode,
                a.Status, a.BegunAt!.Value, a.FinishedAt!.Value, a.CorrectAnswers, a.ErrorCount,
                a.Questions.Count(q => q.Status == AttemptQuestionStatus.TimedOut),
                grant == null ? 0 : grant.XpAmount, grant != null && grant.Reason == RewardReason.FirstPass))
            .ToListAsync(token);
        var repeated = await db.AttemptChoices.Where(c => !c.IsCorrect && closed.Any(a => a.Id == c.AttemptId))
            .GroupBy(c => new { c.QuestionId, c.AttemptQuestion.Question.Prompt })
            .Where(g => g.Select(c => c.AttemptId).Distinct().Count() > 1)
            .Select(g => new { g.Key.Prompt, attempts = g.Select(c => c.AttemptId).Distinct().Count() })
            .OrderByDescending(r => r.attempts).ThenBy(r => r.Prompt).Take(5).ToListAsync(token);
        var lessonXp = await db.LessonProgress.Where(l => l.UserId == userId).SumAsync(l => (long)l.AwardedXp, token);
        return Results.Ok(new
        {
            total = Totals(rows), lessonXp, firstXp = rows.Where(r => r.FirstPass).Sum(r => (long)r.Xp),
            repeatXp = rows.Where(r => !r.FirstPass).Sum(r => (long)r.Xp),
            modes = rows.GroupBy(r => r.Mode).Select(g => new { mode = g.Key, totals = Totals(g) }),
            topics = rows.GroupBy(r => new { r.TopicId, r.Title, r.Order }).OrderBy(g => g.Key.Order)
                .Select(g => new { g.Key.TopicId, g.Key.Title, totals = Totals(g),
                    firstWinAt = g.Any(r => r.Status == AttemptStatus.Passed)
                        ? g.TakeWhile(r => r.Status != AttemptStatus.Passed).Count() + 1 : (int?)null }),
            recent = rows.TakeLast(8).Select(r => new { r.Title, r.Mode, r.Status, r.Correct, r.Errors, r.Timeouts }),
            repeated
        });
    }
}
