using Microsoft.AspNetCore.Diagnostics;

namespace EducationGamePlatform.Features.Game;

public sealed class GameRuleException(int status, string code, string message) : Exception(message)
{
    public Guid? TopicId { get; init; }
    public int Status { get; } = status;
    public string Code { get; } = code;
}

public sealed class GameRuleExceptionHandler(IProblemDetailsService problems) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not GameRuleException rule) return false;
        context.Response.StatusCode = rule.Status;
        var details = new Microsoft.AspNetCore.Mvc.ProblemDetails
        {
            Status = rule.Status, Title = rule.Message, Extensions = { ["code"] = rule.Code }
        };
        if (rule.TopicId is { } topicId) details.Extensions["topicId"] = topicId;
        return await problems.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context,
            ProblemDetails = details
        });
    }
}
