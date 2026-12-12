import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const report = readFileSync(new URL("../scripts/Pilot-Report.sql", import.meta.url), "utf8");
// Only temporary tables, scoped to this psql process. No application data required.
const fixture = `
SET search_path = pg_temp;
SET TIME ZONE 'America/New_York';
CREATE TEMP TABLE "Courses" ("Id" int, "Slug" text, "IsPublished" bool);
CREATE TEMP TABLE "Topics" ("Id" int, "CourseId" int, "Title" text, "IsPublished" bool);
CREATE TEMP TABLE "Lessons" ("Id" int, "TopicId" int, "IsPublished" bool);
CREATE TEMP TABLE "LessonProgress" ("LessonId" int, "UserId" int, "CompletedAt" timestamptz, "AwardedXp" int);
CREATE TEMP TABLE "Assessments" ("Id" int, "Mode" text);
CREATE TEMP TABLE "AssessmentVersions" ("Id" int, "VersionNumber" int);
CREATE TEMP TABLE "Attempts" ("Id" int, "TopicId" int, "UserId" int, "AssessmentId" int,
  "AssessmentVersionId" int, "BegunAt" timestamptz, "FinishedAt" timestamptz, "Status" text, "FinishReason" text);
CREATE TEMP TABLE "AttemptQuestions" ("AttemptId" int, "PresentedAt" timestamptz, "Status" text);
CREATE TEMP TABLE "RewardGrants" ("TopicId" int, "UserId" int, "GrantedAt" timestamptz,
  "Reason" text, "XpAmount" int, "CoinsAmount" int);
CREATE TEMP TABLE "SkinPurchases" ("UserId" int, "CreatedAt" timestamptz, "PricePaid" int);
INSERT INTO "Courses" VALUES (1,'course',true);
INSERT INTO "Topics" VALUES (1,1,'AC',true);
INSERT INTO "Lessons" VALUES (1,1,true),(2,1,true),(3,1,false);
INSERT INTO "LessonProgress" VALUES (1,1,'2024-03-01 00:00Z',20),(2,1,'2024-03-05 00:00Z',20),
  (1,2,'2024-03-05 00:00Z',0),(2,2,'2024-03-05 00:00Z',20),(1,3,'2024-03-06 00:00Z',20),
  (1,4,now(),0),(2,4,now(),0);
INSERT INTO "Assessments" VALUES (1,'Boss'),(2,'Crisis');
INSERT INTO "AssessmentVersions" VALUES (1,3),(2,2);
INSERT INTO "Attempts" VALUES
  (1,1,1,2,2,null,'2024-03-06 00:00Z','Failed','TimeExpired'),
  (2,1,1,1,1,'2024-03-11 23:59Z','2024-03-12 00:01Z','Passed','Passed'),
  (3,1,1,1,1,'2024-03-15 00:00Z','2024-03-15 00:03Z','Abandoned','Abandoned'),
  (4,1,2,2,2,'2024-03-12 00:00Z','2024-03-12 00:01Z','Failed','TimeExpired'),
  (5,1,3,1,1,'2024-02-29 23:45Z','2024-02-29 23:46Z','Passed','Passed'),
  (6,1,3,1,1,'2024-03-16 00:00Z','2024-03-16 00:01Z','Failed','ThreeErrors');
INSERT INTO "AttemptQuestions" VALUES (2,'2024-03-11 23:59Z','TimedOut'),(2,null,'Pending'),
  (3,'2024-03-15 00:00Z','Presented');
INSERT INTO "RewardGrants" VALUES (1,1,'2024-03-12 00:01Z','FirstPass',150,50);
INSERT INTO "SkinPurchases" VALUES (1,'2024-03-15 00:00Z',30),(1,'2024-04-01 00:00Z',10);
`;

function run(min, to = "2024-04-01T00:00:00Z") {
  return spawnSync("psql", ["-XqAt", "-v", "ON_ERROR_STOP=1", "-v", "course_slug=course",
    "-v", "from=2024-03-01T00:00:00Z", "-v", "to=" + to, "-v", "min_group=" + min],
    { input: fixture + report, encoding: "utf8" });
}

test("all five result sets respect actual starts, history, DST and period boundaries", () => {
  const result = run(1);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.stdout.trim().split(/\r?\n/), [
    "AC|2|1", "AC|Boss|3|1|1|1", "AC|Crisis|2|1|1|0",
    "AC|Boss|3|2|3|1|1|1|2|1|0", "AC|Crisis|2|1|1|0|1|0|||1",
    "AC|FirstPass|1|1|150|50", "AC|Lesson|3|4|80|0", "1|1|30"
  ]);
});

test("replays do not inflate group size and incomplete windows are excluded", () => {
  const result = run(3, "infinity");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), "AC|Lesson|3|4|80|0");
});

test("a zero group threshold or reversed period fails before any output", () => {
  for (const result of [run(0), run(1, "2024-02-01")]) {
    assert.equal(result.status, 3, result.stderr);
    assert.equal(result.stdout, "");
  }
});
