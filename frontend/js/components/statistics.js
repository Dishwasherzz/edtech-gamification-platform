import { courseHref } from "../course-links.js";
import { escapeHtml as e, shortModeName, statusName } from "../ui.js";

function accuracy(t) {
  return t.accuracy == null ? "—" : e(t.accuracy) + "%";
}

function summaryRow(label, t, first) {
  return `<tr><td>${e(label)}</td><td>${e(t.wins)} / ${e(t.attempts)}</td>
    <td>${accuracy(t)}</td><td>${e(t.averageSeconds)} с</td>
    ${first === undefined ? "" : `<td>${e(first ?? "—")}</td>`}</tr>`;
}

function table(title, body, topics = false) {
  return `<div class="cv-table-wrap"><table class="cv-cyber-table">
    <thead><tr><th>${title}</th><th>Победы / попытки</th><th>Точность</th><th>Среднее время</th>
    ${topics ? "<th>Попытка первой победы</th>" : ""}</tr></thead><tbody>${body}</tbody></table></div>`;
}

export function statisticsPanel(stats) {
  if (!stats) return '<p role="status">Не удалось загрузить статистику. Попробуйте обновить страницу.</p>';
  const { total, topics, modes, repeated, recent } = stats;
  const hardest = topics.filter(row => row.totals.errors > 0)
    .sort((a, b) => a.totals.accuracy - b.totals.accuracy)[0];
  return `<section class="cv-cyber-panel" aria-labelledby="statistics-title">
    <div class="cv-cyber-panel__body cv-learning">
      <h2 class="cv-panel-title" id="statistics-title">Статистика обучения</h2>
      <p>Лекции · ${e(stats.lessonXp)} XP &nbsp; Первые победы · ${e(stats.firstXp)} XP &nbsp; Повторы · ${e(stats.repeatXp)} XP</p>
      ${!total.attempts ? "<p>После первого испытания здесь появится разбор результатов.</p>" : `
      <p>Точность <strong>${accuracy(total)}</strong> · верных ответов ${e(total.correct)} · ошибок ${e(total.errors)}</p>
      ${table("Режим", modes.map(row => summaryRow(shortModeName(row.mode), row.totals)).join(""))}
      <p class="muted">Учитываются завершённые и прерванные попытки с момента запуска таймера. Точность — доля верных ответов среди верных ответов и засчитанных ошибок.</p>
      ${hardest ? `<a class="cv-inline-link" href="${courseHref("topic", hardest.topicId)}">Повторить тему с самой низкой точностью · ${e(hardest.title)}</a>` : ""}
      <details><summary>Результаты по темам</summary>
        ${table("Тема", topics.map(row => summaryRow(row.title, row.totals, row.firstWinAt)).join(""), true)}
      </details>
      <details><summary>Последние попытки от ранних к поздним</summary>
        <ol>${recent.map(row => `<li>${e(row.title)} · ${e(shortModeName(row.mode))} · ${e(statusName(row.status))} · верных ${e(row.correct)}, ошибок ${e(row.errors)}</li>`).join("")}</ol>
      </details>
      ${repeated.length ? `<details><summary>Повторяющиеся ошибки</summary>
        <ul>${repeated.map(row => `<li>${e(row.prompt)} · попыток с ошибкой — ${e(row.attempts)}</li>`).join("")}</ul>
      </details>` : ""}`}
    </div></section>`;
}
