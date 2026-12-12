import { test } from "node:test";
import assert from "node:assert/strict";
import { courseHref, resolveCourseRoute } from "../../course-links.js";
import { cyberTopicRow } from "../topic-row.js";

const topic = "20000000-0000-4000-8000-000000000001";
const testId = "40000000-0000-4000-8000-000000000001";

test("the original Ohm's law bookmark opens the test and gets its public URL", () => {
  const parts = ["topic", topic, "assessment", testId];
  const href = "#/topic/zakon-oma/test";
  assert.equal(courseHref(...parts), href);
  assert.deepEqual(resolveCourseRoute(parts), { parts, redirect: href });
  assert.deepEqual(resolveCourseRoute(["topic", "zakon-oma", "test"]), { parts, redirect: null });
  const html = cyberTopicRow({ id: topic, title: "Закон Ома" }, 0);
  assert.ok(html.includes('href="#/topic/zakon-oma"'));
  assert.ok(!html.includes(topic));
});

test("eight topics, lessons, trial menus, tests, QTEs and course completion have distinct reversible links", () => {
  const paths = [["completion", "10000000-0000-4000-8000-000000000001"]];
  for (let i = 1; i <= 8; i++) {
    const id = "20000000-0000-4000-8000-00000000000" + i;
    const trial = ["topic", id, "assessment"];
    paths.push(["topic", id], ["lesson", "30000000-0000-4000-8000-00000000000" + i], trial);
    for (const [mode, index] of [["test", 2 * i - 1], ["qte", 2 * i]]) {
      const parts = [...trial, "40000000-0000-4000-8000-" + String(index).padStart(12, "0")];
      assert.equal(courseHref(...parts), courseHref("topic", id) + "/" + mode);
      paths.push(parts);
    }
  }
  const links = new Set();
  for (const parts of paths) {
    const href = courseHref(...parts);
    assert.match(href, /^#\/[a-z/-]+$/);
    assert.equal(resolveCourseRoute(parts).redirect, href);
    assert.deepEqual(resolveCourseRoute(href.slice(2).split("/")), { parts, redirect: null });
    links.add(href);
  }
  assert.equal(links.size, 41);
});

test("other courses and individual attempts retain their own identifiers", () => {
  for (const parts of [["topic", "other"], ["topic", topic, "assessment", "other"], ["attempt", testId]]) {
    assert.equal(courseHref(...parts), "#/" + parts.join("/"));
    assert.deepEqual(resolveCourseRoute(parts), { parts, redirect: null });
  }
});
