using Microsoft.Extensions.Options;

namespace EducationGamePlatform.Features.Game;

public sealed class GameOptions
{
    public int LessonXp { get; set; } = 20;
    public int FirstWinXp { get; set; } = 100;
    public int FirstWinCoins { get; set; } = 30;
    public int PerfectBonusXp { get; set; } = 50;
    public int PerfectBonusCoins { get; set; } = 20;
    public int RepeatWinPercent { get; set; } = 25;
    public int PaidRepeatWinLimit { get; set; } = 3;
    public int RepeatWinXp => (int)((long)FirstWinXp * RepeatWinPercent / 100);
    public int RepeatWinCoins => (int)((long)FirstWinCoins * RepeatWinPercent / 100);
    // ConfigurationBinder appends array values; start empty so configured thresholds are not duplicated.
    public int[] RankThresholds { get; set; } = [];
    public int[] RankTopicMinimums { get; set; } = [];
    public bool EnableExpiryWorker { get; set; } = true;

    public static bool IsValid(GameOptions value) => value.LessonXp > 0 && value.FirstWinXp >= 0 &&
        value.FirstWinCoins >= 0 && value.PerfectBonusXp >= 0 && value.PerfectBonusCoins >= 0 &&
        value.RepeatWinPercent is >= 0 and <= 100 && value.PaidRepeatWinLimit >= 0 &&
        value.RankThresholds.Length > 0 && value.RankTopicMinimums.Length == value.RankThresholds.Length &&
        value.RankTopicMinimums[0] == 0 &&
        value.RankTopicMinimums.Zip(value.RankTopicMinimums.Skip(1)).All(pair => pair.First <= pair.Second) && value.RankThresholds[0] == 0 &&
        value.RankThresholds.Zip(value.RankThresholds.Skip(1)).All(pair => pair.First < pair.Second);
}

public sealed record RankResponse(int Rank, long RankStartXp, long? NextRankXp, int RankProgressPercent, int? NextRankTopics);

public sealed class RankCalculator(IOptions<GameOptions> options)
{
    public RankResponse Calculate(long xp, int topicsWon)
    {
        var thresholds = options.Value.RankThresholds;
        var required = options.Value.RankTopicMinimums;
        var index = 0;
        while (index + 1 < thresholds.Length && xp >= thresholds[index + 1] && topicsWon >= required[index + 1])
            index++;
        if (index == thresholds.Length - 1) return new(index + 1, thresholds[index], null, 100, null);
        var next = thresholds[index + 1];
        var xpProgress = xp >= next ? 100 : (int)((xp - thresholds[index]) * 100 / (next - thresholds[index]));
        var topicProgress = topicsWon >= required[index + 1] ? 100 :
            (topicsWon - required[index]) * 100 / (required[index + 1] - required[index]);
        return new(index + 1, thresholds[index], next, (xpProgress + topicProgress) / 2, required[index + 1]);
    }
}
