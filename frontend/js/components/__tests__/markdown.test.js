import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { markdown, tex } from "../../markdown.js";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../../..");

test("markdown renders inline code without escaping tags", () => {
  const html = markdown("Используйте `I = U / R` и `<script>` внутри кода.");
  assert.ok(html.includes("<code>I = U / R</code>"));
  assert.ok(html.includes("<code>&lt;script&gt;</code>"));
  assert.ok(!html.includes("&lt;code&gt;"));
});

test("markdown separates consecutive display math lines without leaking $$$$", () => {
  const html = markdown("$$u(t) = U_m \\sin(\\omega t)$$\n$$i(t) = I_m \\sin(\\omega t - \\varphi)$$");
  const blocks = html.match(/class="math math-display"/g) ?? [];
  assert.equal(blocks.length, 2);
  assert.ok(!html.includes("$$$$"));
});

test("tex parses nested formulas inside \\mathbf and renders radical sign", () => {
  const html = tex("\\mathbf{P = \\sqrt{3} \\cdot U_л \\cdot \\cos\\varphi}");
  assert.ok(html.includes('<strong class="mbold">'));
  assert.ok(html.includes("√"));
  assert.ok(html.includes("·"));
  assert.ok(html.includes("φ"));
  assert.ok(!html.includes("\\sqrt"));
  assert.ok(!html.includes("\\cdot"));
});

test("tex supports \\dot, \\underline, \\tilde, \\circ, \\Phi and aligned environments", () => {
  const html = markdown([
    "$$\\begin{aligned}",
    "\\dot{U}_{AB} &= \\underline{Z} \\cdot \\dot{I} \\\\",
    "\\tilde{S} &= U I e^{j 120^\\circ} + \\Phi",
    "\\end{aligned}$$"
  ].join("\n"));
  assert.ok(html.includes('class="maligned"'));
  assert.ok(html.includes('class="maccent mdot"'));
  assert.ok(html.includes('class="munderline"'));
  assert.ok(html.includes('class="maccent mtilde"'));
  assert.ok(html.includes("<sup><span class=\"sym\">∘</span></sup>"));
  assert.ok(html.includes("Φ"));
  assert.ok(!html.includes(">begin<"));
  assert.ok(!html.includes(">aligned<"));
  assert.ok(!html.includes(">dot<"));
  assert.ok(!html.includes(">underline<"));
  assert.ok(!html.includes(">circ<"));
});

test("markdown renders GFM tables with inline math containing pipe symbols", () => {
  const html = markdown([
    "| Параметр | Формула |",
    "| :--- | :---: |",
    "| Модуль импеданса | $|\\underline{Z}| = \\sqrt{R^2 + X^2}$ |"
  ].join("\n"));
  assert.ok(html.includes("<table>"));
  assert.ok(html.includes("<th>Параметр</th>"));
  assert.ok(html.includes('<th style="text-align:center">Формула</th>'));
  assert.ok(html.includes("√"));
});

test("markdown keeps ordered list continuous across indented display math and sub-lists", () => {
  const html = markdown([
    "1. Первый пункт",
    "2. Второй пункт:",
    "   $$T = \\frac{1}{f}$$",
    "   * Подпункт А",
    "   * Подпункт Б",
    "3. Третий пункт"
  ].join("\n"));
  assert.equal((html.match(/<ol>/g) ?? []).length, 1);
  assert.equal((html.match(/<ul>/g) ?? []).length, 1);
});

test("markdown hides broken local file:/// image paths while preserving caption", () => {
  const html = markdown("![Векторная диаграмма](file:///C:/Users/Miron/figures/lec4.png)");
  assert.ok(html.includes("lesson-figure--placeholder"));
  assert.ok(html.includes("Векторная диаграмма"));
  assert.ok(!html.includes("file:///C:/Users/Miron"));
});

test("real course lectures render without broken TeX tokens or leaked local paths", () => {
  for (let order = 4; order <= 8; order++) {
    const file = resolve(repoRoot, `src/EducationGamePlatform/Persistence/Content/Lectures/topic${order}_lecture.md`);
    const content = readFileSync(file, "utf8");
    const html = markdown(content);
    assert.ok(!content.includes("file:///"));
    const figures = [...html.matchAll(/<img src="(\/assets\/lectures\/[^"]+\.svg)"/g)];
    assert.equal(figures.length, order === 8 ? 4 : 2);
    for (const [, url] of figures) {
      assert.match(readFileSync(resolve(repoRoot, "frontend" + url), "utf8"), /<svg [^>]+viewBox=/);
    }
    assert.ok(!html.includes("$$$$"), `topic ${order} should not contain $$$$`);
    assert.ok(!html.includes("file:///"), `topic ${order} should not leak file:/// paths`);
    assert.ok(!html.includes(">dot<"), `topic ${order} should not leak unparsed \\dot`);
    assert.ok(!html.includes(">underline<"), `topic ${order} should not leak unparsed \\underline`);
    assert.ok(!html.includes(">circ<"), `topic ${order} should not leak unparsed \\circ`);
    assert.ok(!html.includes(">tilde<"), `topic ${order} should not leak unparsed \\tilde`);
    assert.ok(!html.includes("\\sqrt"), `topic ${order} should not leak raw \\sqrt inside \\mathbf`);
  }
  const topic4Html = markdown(readFileSync(resolve(repoRoot, "src/EducationGamePlatform/Persistence/Content/Lectures/topic4_lecture.md"), "utf8"));
  assert.ok(topic4Html.includes("<table>"), "topic 4 summary table should render as <table>");

  const analyst = JSON.parse(readFileSync(resolve(repoRoot, "src/EducationGamePlatform/Persistence/Content/AnalystCourse.json"), "utf8"));
  for (const topic of analyst.topics) {
    const html = markdown(topic.lecture);
    assert.ok(!html.includes("$$$$"), `analyst topic ${topic.order} should not contain $$$$`);
    assert.ok(!html.includes("\\sqrt"), `analyst topic ${topic.order} should not leak raw \\sqrt`);
  }
});
