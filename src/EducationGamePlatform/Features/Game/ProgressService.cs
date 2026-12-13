using EducationGamePlatform.Domain;
using EducationGamePlatform.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationGamePlatform.Features.Game;

public sealed record TopicState(Guid Id, string Title, string Description, int SortOrder, int LessonCount,
    int CompletedLessons, string Status, bool IsRead, string? Subtitle, string? IconKey, DateTimeOffset? CompletedAt);

public sealed class ProgressService(AppDbContext database)
{
    public async Task<List<TopicState>> GetTopicsAsync(Guid courseId, Guid userId, CancellationToken token)
    {
        if (!await database.Courses.AnyAsync(course => course.Id == courseId && course.IsPublished, token))
            throw new GameRuleException(404, "NotFound", "Курс не найден.");
        var topics = await database.Topics.AsNoTracking().Where(topic => topic.CourseId == courseId && topic.IsPublished)
            .OrderBy(topic => topic.SortOrder).ThenBy(topic => topic.Id)
            .Select(topic => new { topic.Id, topic.Title, topic.Description, topic.SortOrder, topic.Subtitle, topic.IconKey,
                Lessons = topic.Lessons.Count(lesson => lesson.IsPublished),
                HasAssessments = topic.Assessments.Any(assessment => assessment.IsPublished &&
                    assessment.Versions.Any(version => version.PublishedAt != null)),
                FirstAssessmentAt = topic.Assessments.SelectMany(assessment => assessment.Versions)
                    .Min(version => version.PublishedAt),
                LastReadAt = database.LessonProgress.Where(progress => progress.UserId == userId &&
                    progress.Lesson.TopicId == topic.Id && progress.Lesson.IsPublished)
                    .Max(progress => (DateTimeOffset?)progress.CompletedAt),
                Read = database.LessonProgress.Count(progress => progress.UserId == userId &&
                    progress.Lesson.TopicId == topic.Id && progress.Lesson.IsPublished) }).ToListAsync(token);
        var completed = await database.TopicProgress.Where(progress => progress.UserId == userId &&
            progress.Topic.CourseId == courseId).ToDictionaryAsync(p => p.TopicId, p => p.CompletedAt, token);
        var previousPassed = true;
        var result = new List<TopicState>();
        foreach (var topic in topics)
        {
            // Preserve reading completions earned before the topic's first assessment was published.
            var read = topic.Lessons > 0 && topic.Read == topic.Lessons;
            DateTimeOffset? completedAt = completed.TryGetValue(topic.Id, out var wonAt) ? wonAt : null;
            if (read && (!topic.HasAssessments || topic.LastReadAt < topic.FirstAssessmentAt) &&
                (completedAt is null || topic.LastReadAt < completedAt))
                completedAt = topic.LastReadAt;
            var passed = completedAt.HasValue;
            result.Add(new(topic.Id, topic.Title, topic.Description, topic.SortOrder, topic.Lessons, topic.Read,
                passed ? "Completed" : previousPassed ? "Available" : "Locked", read, topic.Subtitle, topic.IconKey, completedAt));
            previousPassed &= passed;
        }
        return result;
    }

    // An acknowledgement of a shorter course must not hide completion of newly added topics.
    public async Task<bool> IsAcknowledgedAsync(Guid courseId, Guid userId, List<TopicState> topics, CancellationToken token)
    {
        var completedAt = topics.Max(topic => topic.CompletedAt);
        return await database.CourseCompletionReceipts.AnyAsync(item => item.UserId == userId &&
            item.CourseId == courseId && item.AcknowledgedAt >= completedAt, token);
    }

    public async Task<TopicState> RequireTopicAsync(Guid topicId, Guid userId, bool requireRead, CancellationToken token)
    {
        var courseId = await database.Topics.Where(topic => topic.Id == topicId && topic.IsPublished && topic.Course.IsPublished)
            .Select(topic => (Guid?)topic.CourseId).SingleOrDefaultAsync(token);
        if (courseId is null) throw new GameRuleException(404, "NotFound", "Тема не найдена.");
        var state = (await GetTopicsAsync(courseId.Value, userId, token)).Single(topic => topic.Id == topicId);
        if (state.Status == "Locked")
            throw new GameRuleException(409, "TopicLocked", "Сначала пройди предыдущую тему.") { TopicId = topicId };
        if (requireRead && !state.IsRead) throw new GameRuleException(409, "LectureRequired", "Сначала отметь лекцию как прочитанную.");
        return state;
    }
}
