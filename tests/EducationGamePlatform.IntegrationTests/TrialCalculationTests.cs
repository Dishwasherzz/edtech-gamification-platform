using System.Globalization;
using System.Numerics;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace EducationGamePlatform.IntegrationTests;

public sealed class TrialCalculationTests
{
    public static IEnumerable<object[]> ScalarAnswers()
    {
        yield return ["T6-B01", 1 / Math.Sqrt(.01 * 10e-6), 1d];
        yield return ["T6-B02", 1 / (2 * Math.PI * Math.Sqrt(.0253 * 1e-6)), 1d];
        yield return ["T6-B03", Math.Sqrt(.1 / 10e-6), .01d];
        yield return ["T6-B04", 100d / 5, .01d];
        yield return ["T6-B05", 10d / 5 * 100, .01d];
        yield return ["T6-B06", 50d / 10, .01d];
        yield return ["T6-B07", 1000d / 20, .01d];
        yield return ["T6-B08", 1 / (Math.Pow(2 * Math.PI * 50, 2) * 20e-6), .001d];
        yield return ["T6-B10", Math.Sqrt((10000d - 3600) / (10000 - 6400)), .005d];
        yield return ["T6-B12", 80 * (Math.Tan(Math.Acos(.8)) - Math.Tan(Math.Acos(.96))), .05d];
        yield return ["T6-B13", 10000 / (2 * Math.PI * 50 * 220 * 220) * 1e6, 1d];
        yield return ["T6-B14", Math.Pow(1 / .5, 2), .01d];
        yield return ["T7-B01", (120d - 40) / 4, .01d];
        yield return ["T7-B02", .16 / Math.Sqrt(.1 * .4), .001d];
        yield return ["T7-B03", 50d + 30 + 2 * 20, .01d];
        yield return ["T7-B04", .2 + .3 - 2 * .1, .001d];
        yield return ["T7-B05", 2 * Math.PI * 50 * .03183, .01d];
        yield return ["T7-B06", 100d * .1 * 2 - 100 * .05 * 1, .01d];
        yield return ["T7-B07", Complex.Abs(new Complex(2 + 4, 5 + 3)), .01d];
        yield return ["T7-B10", 100 / Complex.Abs(new Complex(6, 8)), .01d];
        yield return ["T7-B11", 8d * 5 / 10, .01d];
        yield return ["T7-B13", 10d * 10 * 6, .01d];
        yield return ["T7-B14", (100 / new Complex(6, -8)).Imaginary, .01d];
        yield return ["T8-B01", Math.Sqrt(3) * 127, .05d];
        yield return ["T8-B02", 660 / Math.Sqrt(3), .06d];
        yield return ["T8-B03", Math.Sqrt(3) * 10, .03d];
        yield return ["T8-B04", Math.Sqrt(3) * 380 * 10 * .8 / 1000, .01d];
        yield return ["T8-B05", 3d * 220 * 5, .01d];
        yield return ["T8-B06", 3d * 380 * 10 / 1000, .01d];
        yield return ["T8-B07", Math.Pow(Math.Sqrt(3), 2), .01d];
        yield return ["T8-B08", 0d, .01d];
        yield return ["T8-B09", Complex.Abs(10 + Complex.FromPolarCoordinates(10, -2 * Math.PI / 3)), .01d];
        yield return ["T8-B11", 220 * Math.Sqrt(3), .06d];
        yield return ["T8-B12", 380d / 2, .01d];
        yield return ["T8-B13", 380d * 33 / (11 + 33), .01d];
        yield return ["T8-B14", 5200 / (Math.Sqrt(3) * 380 * .8), .05d];
    }

    [Theory]
    [MemberData(nameof(ScalarAnswers))]
    public void SelectedAnswerMatchesCalculation(string sourceId, double calculated, double tolerance)
    {
        var answer = CorrectAnswer(sourceId);
        var number = Regex.Match(answer, @"\d+(?:[,.]\d+)?").Value.Replace(',', '.');
        Assert.InRange(Math.Abs(double.Parse(number, CultureInfo.InvariantCulture) - calculated), 0, tolerance);
    }

    [Fact]
    public void BoundaryAndComplexAnswersMatchCircuitEquations()
    {
        Assert.True((100d - 25) / (100 - 400) < 0);
        Assert.StartsWith("Нет", CorrectAnswer("T6-B09"));
        Assert.Contains("I_L = 2 А, I_вх = 0", CorrectAnswer("T6-B11"));
        Assert.Equal(2, 100d / 50);
        var reflected = 100 / new Complex(6, 8);
        Assert.Equal(new Complex(6, -8), reflected);
        Assert.Equal(new Complex(10, 4), new Complex(4, 12) + reflected);
        Assert.StartsWith("6 − j8", CorrectAnswer("T7-B08"));
        Assert.StartsWith("10 + j4", CorrectAnswer("T7-B09"));
        Assert.StartsWith("j15", CorrectAnswer("T7-B06"));
        Assert.StartsWith("+8", CorrectAnswer("T7-B14"));
        Assert.StartsWith("Больше", CorrectAnswer("T6-B10"));
        Assert.StartsWith($"{80 - 30} мГн, {50 - 30} мГн, +30 мГн", CorrectAnswer("T7-B12"));
        // Equal nonzero branch losses also yield the Thomson frequency; the degenerate rho case is separate.
        Assert.Equal(1, Math.Sqrt((10000d - 3600) / (10000 - 3600)));
    }

    private static string CorrectAnswer(string sourceId)
    {
        using var stream = typeof(Program).Assembly.GetManifestResourceStream("AdditionalTrials.json")!;
        using var document = JsonDocument.Parse(stream);
        var question = document.RootElement.GetProperty("topics").EnumerateArray()
            .SelectMany(topic => topic.GetProperty("boss").EnumerateArray())
            .Single(item => item.GetProperty("sourceId").GetString() == sourceId);
        return question.GetProperty("options")[question.GetProperty("correctIndex").GetInt32()].GetString()!;
    }

    [Fact]
    public void ThreePhaseAnglesNeutralShiftAndPhaseIndicatorMatchEquations()
    {
        var a = Complex.FromPolarCoordinates(1, 2 * Math.PI / 3);
        var ea = new Complex(220, 0);
        var eb = ea * a * a;
        var ec = ea * a;
        Assert.InRange(Complex.Abs(ea + eb + ec), 0, 1e-10);
        Assert.InRange(Math.Abs(ec.Real + 110), 0, 1e-10);
        Assert.InRange(Math.Abs(ec.Imaginary - 190.5256), 0, .001);
        Assert.StartsWith("−110 + j190,5", CorrectAnswer("T8-B10"));
        Assert.InRange(Math.Abs((ea - eb).Phase - Math.PI / 6), 0, 1e-10);
        Assert.Contains("j30°", CorrectAnswer("T8-B11"));

        var un = (ea / 11 + eb / 22 + ec / 110) / (1d / 11 + 1d / 22 + 1d / 110);
        Assert.InRange(Complex.Abs(ea - un), 132.5, 132.7);
        Assert.InRange(Complex.Abs(eb - un), 250.8, 251.0);
        Assert.InRange(Complex.Abs(ec - un), 314.9, 315.1);
        var balancedNeutral = (ea / 22 + eb / 22 + ec / 22) / (3d / 22);
        Assert.InRange(Complex.Abs(balancedNeutral), 0, 1e-10);
        Assert.InRange(Complex.Abs(ea - balancedNeutral), 219.999, 220.001);
        Assert.Contains("220 В во всех", CorrectStepAnswer("T8-Q2.4"));
        Assert.NotEqual(Complex.Abs(ea - un), Complex.Abs(ea - balancedNeutral));

        var indicatorNeutral = (1 + a * a + Complex.ImaginaryOne * a) / (2 + Complex.ImaginaryOne);
        Assert.InRange(indicatorNeutral.Magnitude, .6324, .6325);
        Assert.InRange(Complex.Abs(1 - indicatorNeutral), 1.4963, 1.4965);
        Assert.InRange(Complex.Abs(a * a - indicatorNeutral), .4009, .4011);
        Assert.InRange(Complex.Abs(a - indicatorNeutral), 1.3415, 1.3418);
        Assert.Equal("Ярко", CorrectStepAnswer("T8-Q3.4"));
    }

    private static string CorrectStepAnswer(string sourceId)
    {
        using var stream = typeof(Program).Assembly.GetManifestResourceStream("AdditionalTrials.json")!;
        using var document = JsonDocument.Parse(stream);
        var question = document.RootElement.GetProperty("topics").EnumerateArray()
            .SelectMany(topic => topic.GetProperty("scenarios").EnumerateArray())
            .SelectMany(scenario => scenario.GetProperty("steps").EnumerateArray())
            .Single(item => item.GetProperty("sourceId").GetString() == sourceId);
        return question.GetProperty("options")[question.GetProperty("correctIndex").GetInt32()].GetString()!;
    }
}
