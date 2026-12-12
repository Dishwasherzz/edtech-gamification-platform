using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using EducationGamePlatform.Domain;
using EducationGamePlatform.Features.Auth;
using EducationGamePlatform.Features.Cosmetics;
using EducationGamePlatform.Features.Catalog;
using EducationGamePlatform.Features.Game;
using EducationGamePlatform.Features.Profile;
using EducationGamePlatform.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EducationGamePlatform.IntegrationTests;

[CollectionDefinition("Additional lectures", DisableParallelization = true)]
public sealed class AdditionalLectureCollection : ICollectionFixture<ApiFixture>;

[Collection("Additional lectures")]
public sealed class AdditionalLectureTests(ApiFixture fixture)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    [Fact]
    public async Task ContentImportPreservesHistoryAndTrialsUnlockTopicsAndCourseCompletion()
    {
        using var client = await fixture.CreateStudentAsync();
        var mark = await client.PutAsJsonAsync($"/api/me/lessons/{DemoData.LessonId}/completion", new { });
        mark.EnsureSuccessStatusCode();
        var oldMark = await mark.Content.ReadFromJsonAsync<CompletionResponse>();
        var attempt = await ReadAttempt(await client.PostAsJsonAsync($"/api/assessments/{DemoGameContent.BossId()}/attempts", new { }));

        await using var database = fixture.CreateDatabase();
        await DemoData.SeedAsync(database, includeAnalyst: true);
        var firstLesson = await database.Lessons.SingleAsync(l => l.Id == DemoData.LessonId);
        firstLesson.ContentMarkdown = "Предыдущая редакция";
        await database.SaveChangesAsync();
        await DemoData.SeedAsync(database, includeAnalyst: true);
        await database.Entry(firstLesson).ReloadAsync();
        Assert.StartsWith("# Тема 1: " + firstLesson.Title, firstLesson.ContentMarkdown);
        Assert.DoesNotContain(await database.Lessons.ToListAsync(), lesson => lesson.ContentMarkdown.Contains("file:///"));
        Assert.Equal(8, await database.Topics.CountAsync(topic => topic.CourseId == DemoData.CourseId && topic.IsPublished));
        Assert.Equal(8, await database.Lessons.CountAsync(lesson => lesson.Topic.CourseId == DemoData.CourseId));
        var resumed = await client.GetFromJsonAsync<AttemptResponse>($"/api/attempts/{attempt.Id}", Json);
        Assert.Equal(attempt.CurrentQuestion!.Id, resumed!.CurrentQuestion!.Id);
        Assert.Equal(oldMark!.CompletedAt, (await client.GetFromJsonAsync<LessonResponse>($"/api/lessons/{DemoData.LessonId}"))!.CompletedAt);
        (await client.PostAsJsonAsync($"/api/attempts/{attempt.Id}/abandon", new { })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await client.GetAsync($"/api/lessons/{DemoGameContent.LessonId(4)}")).StatusCode);

        Guid firstVictory = default;
        for (var order = 1; order <= 3; order++)
        {
            (await client.PutAsJsonAsync($"/api/me/lessons/{DemoGameContent.LessonId(order)}/completion", new { })).EnsureSuccessStatusCode();
            var game = await ReadAttempt(await client.PostAsJsonAsync($"/api/assessments/{DemoGameContent.BossId(order)}/attempts", new { }));
            while (game.Status == AttemptStatus.Active)
            {
                var option = await database.AttemptQuestions.Where(question => question.Id == game.CurrentQuestion!.Id)
                    .SelectMany(question => question.Question.Options).SingleAsync(option => option.IsCorrect);
                game = await ReadAttempt(await client.PutAsJsonAsync($"/api/attempts/{game.Id}/questions/{game.CurrentQuestion!.Id}/answer",
                    new AnswerRequest(option.Id, Guid.NewGuid())));
            }
            Assert.Equal(AttemptStatus.Passed, game.Status);
            Assert.Null(game.CompletedCourseId);
            if (order == 1) firstVictory = game.Id;
            Assert.Equal(order * 100 / 8, game.Reward!.CoursePercentAfter);
        }
        Assert.Equal(HttpStatusCode.Conflict, (await client.PostAsJsonAsync($"/api/me/courses/{DemoData.CourseId}/completion/claim", new { })).StatusCode);

        // Simulate a receipt from the original three-topic course.
        var student = (await client.GetFromJsonAsync<ProfileResponse>("/api/me"))!;
        Assert.Equal(4, student.Rank);
        var master = CosmeticDefaults.Skins().Single(s => s.RequiredTopics == 8);
        var rewardPath = $"/api/shop/skins/{master.Id}/purchase";
        Assert.Equal(HttpStatusCode.Conflict,
            (await client.PostAsJsonAsync(rewardPath, new PurchaseSkinRequest(Guid.NewGuid()))).StatusCode);
        database.CourseCompletionReceipts.Add(new CourseCompletionReceipt
        {
            UserId = student.UserId, CourseId = DemoData.CourseId, AcknowledgedAt = fixture.Clock.GetUtcNow()
        });
        await database.SaveChangesAsync();
        fixture.Clock.Advance(TimeSpan.FromSeconds(1));
        for (var order = 4; order <= 8; order++)
        {
            var topic = await client.GetFromJsonAsync<TopicDetails>($"/api/topics/{DemoGameContent.TopicId(order)}", Json);
            Assert.Equal(2, topic!.Assessments.Count);
            var lesson = await client.GetFromJsonAsync<LessonResponse>($"/api/lessons/{DemoGameContent.LessonId(order)}");
            Assert.StartsWith($"# Тема {order}:", lesson!.ContentMarkdown.TrimStart('\uFEFF'));
            Assert.True(lesson.ContentMarkdown.Length > 5000);
            var before = await client.GetFromJsonAsync<ProfileResponse>("/api/me");
            var response = await client.PutAsJsonAsync($"/api/me/lessons/{lesson.Id}/completion", new { });
            response.EnsureSuccessStatusCode();
            Assert.Equal(20, (await response.Content.ReadFromJsonAsync<CompletionResponse>())!.XpAwarded);
            response = await client.PutAsJsonAsync($"/api/me/lessons/{lesson.Id}/completion", new { });
            Assert.Equal(0, (await response.Content.ReadFromJsonAsync<CompletionResponse>())!.XpAwarded);
            var after = await client.GetFromJsonAsync<ProfileResponse>("/api/me");
            Assert.Equal(before!.TotalXp + 20, after!.TotalXp);
            Assert.Equal(Math.Min(order, 7), after.Rank);
            Assert.Equal(before.CoinsBalance, after.CoinsBalance);
            var beforeVictory = await client.GetFromJsonAsync<List<TopicResponse>>($"/api/courses/{DemoData.CourseId}/topics");
            Assert.Equal("Available", beforeVictory!.Single(item => item.SortOrder == order).Status);
            if (order < 8) Assert.Equal("Locked", beforeVictory!.Single(item => item.SortOrder == order + 1).Status);
            else Assert.Equal(HttpStatusCode.Conflict,
                (await client.PostAsJsonAsync($"/api/me/courses/{DemoData.CourseId}/completion/claim", new { })).StatusCode);
            var bossId = DemoGameContent.BossId(order);
            var bank = await database.AssessmentVersions.Where(version => version.AssessmentId == bossId)
                .Select(version => new { Questions = version.Questions.Count }).SingleAsync();
            Assert.Equal(14, bank.Questions);
            var boss = await PassAsync(client, database, await ReadAttempt(await client.PostAsJsonAsync($"/api/assessments/{bossId}/attempts", new { })));
            Assert.True(boss.Reward!.IsFirstPass);
            Assert.Equal(order == 8 ? DemoData.CourseId : (Guid?)null, boss.CompletedCourseId);
            var scenarioIds = new HashSet<Guid>();
            for (var repeat = 0; repeat < 3; repeat++)
            {
                var qte = await ReadAttempt(await client.PostAsJsonAsync($"/api/assessments/{DemoGameContent.CrisisId(order)}/attempts", new { }));
                scenarioIds.Add((await database.Attempts.SingleAsync(item => item.Id == qte.Id)).ScenarioId!.Value);
                var result = await PassAsync(client, database, qte);
                Assert.False(result.Reward!.IsFirstPass);
                Assert.Equal(4, result.Review!.Count);
            }
            Assert.Equal(3, scenarioIds.Count);
            var states = await client.GetFromJsonAsync<List<TopicResponse>>($"/api/courses/{DemoData.CourseId}/topics");
            Assert.Equal("Completed", states!.Single(item => item.SortOrder == order).Status);
            if (order < 8) Assert.Equal("Available", states!.Single(item => item.SortOrder == order + 1).Status);
        }
        var course = Assert.Single((await client.GetFromJsonAsync<List<CourseResponse>>("/api/courses"))!);
        Assert.Equal(100, course.ProgressPercent);
        var historical = await ReadAttempt(await client.GetAsync($"/api/attempts/{firstVictory}/result"));
        Assert.Equal(12, historical.Reward!.CoursePercentAfter);
        Assert.Equal(2, historical.Reward.NewRank);
        var stats = await client.GetFromJsonAsync<System.Text.Json.JsonElement>("/api/me/statistics");
        Assert.Equal(24, stats.GetProperty("total").GetProperty("attempts").GetInt32());
        Assert.Equal(160, stats.GetProperty("lessonXp").GetInt32());
        Assert.Equal(375, stats.GetProperty("repeatXp").GetInt32());
        Assert.Equal(8, stats.GetProperty("topics").GetArrayLength());
        var gift = await client.PostAsJsonAsync(rewardPath, new PurchaseSkinRequest(Guid.NewGuid()));
        gift.EnsureSuccessStatusCode();
        Assert.Equal(0, (await gift.Content.ReadFromJsonAsync<PurchaseResponse>())!.CoinsSpent);
        Assert.Equal(8, course.CompletedTopics);
        var replay = await ReadAttempt(await client.PostAsJsonAsync($"/api/assessments/{DemoGameContent.CrisisId(8)}/attempts", new { }));
        var journey = await client.GetFromJsonAsync<CourseJourney>($"/api/me/courses/{course.Id}/journey");
        Assert.Equal(replay.Id, journey!.AttemptId);
        Assert.True(journey.CompletionPending);
        var summary = journey.Summary!;
        Assert.Equal(8, summary.Rank);
        Assert.Equal(24, summary.Attempts); // one abandoned boss, eight wins, fifteen QTE replays
        Assert.Equal(8 * (20 + 150) + 15 * 25, summary.CourseXp);
        Assert.Equal(8 * 50 + 15 * 7, summary.CourseCoinsEarned);
        var claim = await client.PostAsJsonAsync($"/api/me/courses/{course.Id}/completion/claim", new { });
        Assert.Equal(summary, await claim.Content.ReadFromJsonAsync<CourseSummary>());
        Assert.Equal(HttpStatusCode.NoContent,
            (await client.PostAsJsonAsync($"/api/me/courses/{course.Id}/completion/claim", new { })).StatusCode);
        (await client.PostAsJsonAsync($"/api/attempts/{replay.Id}/abandon", new { })).EnsureSuccessStatusCode();
        await DemoData.SeedAsync(database, includeAnalyst: true);
        Assert.Equal(100, Assert.Single((await client.GetFromJsonAsync<List<CourseResponse>>("/api/courses"))!).ProgressPercent);

        // Delete a completed account with a receipt, purchases and an unfinished QTE.
        (await client.PostAsJsonAsync($"/api/shop/skins/{CosmeticDefaults.CopperSkinId}/purchase",
            new PurchaseSkinRequest(Guid.NewGuid()))).EnsureSuccessStatusCode();
        var active = await ReadAttempt(await client.PostAsJsonAsync($"/api/assessments/{DemoGameContent.CrisisId(1)}/attempts", new { }));
        (await client.PostAsJsonAsync($"/api/attempts/{active.Id}/begin", new { })).EnsureSuccessStatusCode();
        using var deletion = new HttpRequestMessage(HttpMethod.Delete, "/api/me")
        {
            Content = JsonContent.Create(new DeleteAccountRequest("Development123!"))
        };
        Assert.Equal(HttpStatusCode.NoContent, (await client.SendAsync(deletion)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/me")).StatusCode);
        database.ChangeTracker.Clear();
        Assert.False(await database.Users.AnyAsync(u => u.Id == student.UserId));
        Assert.False(await database.CourseCompletionReceipts.AnyAsync(r => r.UserId == student.UserId));
        Assert.False(await database.Attempts.AnyAsync(a => a.UserId == student.UserId));
        Assert.False(await database.RewardGrants.AnyAsync(g => g.UserId == student.UserId));
        Assert.False(await database.SkinPurchases.AnyAsync(p => p.UserId == student.UserId));

        // A student who read the former lecture-only topics before trials were published keeps their completion.
        using var legacy = await fixture.CreateStudentAsync();
        var legacyProfile = (await legacy.GetFromJsonAsync<ProfileResponse>("/api/me"))!;
        var beforeTrials = (await database.AssessmentVersions.Where(version => version.Assessment.Topic.SortOrder == 4)
            .MinAsync(version => version.PublishedAt))!.Value.AddDays(-1);
        foreach (var order in new[] { 4, 5, 6, 7, 8 })
            database.LessonProgress.Add(new LessonProgress { UserId = legacyProfile.UserId,
                LessonId = DemoGameContent.LessonId(order), CompletedAt = beforeTrials, AwardedXp = 20 });
        await database.SaveChangesAsync();
        await DemoData.SeedAsync(database, includeAnalyst: true);
        var legacyTopics = (await legacy.GetFromJsonAsync<List<TopicResponse>>($"/api/courses/{DemoData.CourseId}/topics"))!;
        Assert.All(legacyTopics.Where(item => item.SortOrder is >= 4 and <= 8), item => Assert.Equal("Completed", item.Status));
        Assert.Equal(legacyProfile.TotalXp, (await legacy.GetFromJsonAsync<ProfileResponse>("/api/me"))!.TotalXp);
    }

    private static async Task<AttemptResponse> PassAsync(HttpClient client, AppDbContext database, AttemptResponse game)
    {
        if (game.IsReady) game = await ReadAttempt(await client.PostAsJsonAsync($"/api/attempts/{game.Id}/begin", new { }));
        while (game.Status == AttemptStatus.Active)
        {
            var option = await database.AttemptQuestions.Where(question => question.Id == game.CurrentQuestion!.Id)
                .SelectMany(question => question.Question.Options).SingleAsync(option => option.IsCorrect);
            game = await ReadAttempt(await client.PutAsJsonAsync($"/api/attempts/{game.Id}/questions/{game.CurrentQuestion!.Id}/answer",
                new AnswerRequest(option.Id, Guid.NewGuid())));
        }
        Assert.Equal(AttemptStatus.Passed, game.Status);
        return game;
    }

    private static async Task<AttemptResponse> ReadAttempt(HttpResponseMessage response)
    {
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<AttemptResponse>(Json))!;
    }
}
