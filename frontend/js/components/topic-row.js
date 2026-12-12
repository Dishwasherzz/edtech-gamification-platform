import { courseHref } from "../course-links.js";
import { escapeHtml as e, statusName as defaultStatusName } from "../ui.js";
import { buttonAction } from "./button.js";

// Строка темы в маршруте курса: номер, название, статус и действие справа.
// Общая для dashboard.js и topics.js: раньше дублировалась в обоих файлах.
export function topicRow(topic, index, { statusName = defaultStatusName } = {}) {
  const status = topic.status ?? "Available";
  const locked = status === "Locked";
  const action = status === "Completed" ? "Повторить тему"
    : status === "Available" ? "Открыть тему"
      : "Недоступно";
  const hint = locked
    ? `Сначала завершите тему ${index}`
    : topic.subtitle ?? topic.description;
  const href = courseHref("topic", topic.id);
  const statusText = statusName ? statusName(status) : status;
  const aside = locked
    ? `<span class="status">${e(statusText)}</span>
       ${buttonAction({ label: action, kind: "small-button", disabled: true })}`
    : `<span class="status strong">${e(statusText)}</span>
       <a class="link action-link" href="${href}">${e(action)}</a>`;
  const title = locked
    ? `<h3 class="topic-title">${e(topic.title)}</h3>`
    : `<h3 class="topic-title"><a class="topic-row-link" href="${href}">${e(topic.title)}</a></h3>`;

  return `
    <div class="topic-row${locked ? " locked" : ""}"${locked ? ' aria-disabled="true"' : ""}>
      <span class="num subtle">${topic.sortOrder ?? index + 1}</span>
      <div>
        ${title}
        <p class="small">${e(hint ?? "")}</p>
      </div>
      <div class="topic-aside">${aside}</div>
    </div>`;
}

// 10-сегментная полоса прогресса в стиле cv-hp из public-design-guide.
export function cyberSegmentsBar(percent, label) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const filled = Math.round(clamped / 10);
  const segments = Array.from({ length: 10 }, (_, i) =>
    `<i class="${i < filled ? "is-filled" : ""}"></i>`
  ).join("");
  return `
    <div class="cv-hp__bar" role="meter" aria-label="${e(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${clamped}">
      ${segments}
    </div>`;
}

// Строка темы для экранов в стиле public-design (dashboard, topics).
export function cyberTopicRow(topic, index, { statusName = defaultStatusName } = {}) {
  const status = topic.status ?? "Available";
  const locked = status === "Locked";
  const completed = status === "Completed";
  const action = completed ? "Повторить тему" : status === "Available" ? "Открыть тему" : "Недоступно";
  const hint = locked ? `Сначала завершите тему ${index}` : (topic.subtitle ?? topic.description);
  const href = courseHref("topic", topic.id);
  const statusText = statusName ? statusName(status) : status;
  const tagClass = locked ? "cv-tag--muted" : completed ? "cv-tag--blue" : "cv-tag--pink";
  const order = String(topic.sortOrder ?? index + 1).padStart(2, "0");

  return `
    <div class="cv-topic-row${locked ? " is-locked" : ""}"${locked ? ' aria-disabled="true"' : ""}>
      <span class="cv-topic-row__num">${e(order)}</span>
      <div class="cv-topic-row__main">
        <div class="cv-topic-row__head">
          ${locked
            ? `<h3 class="cv-topic-row__title">${e(topic.title)}</h3>`
            : `<h3 class="cv-topic-row__title"><a class="cv-topic-row__link" href="${href}">${e(topic.title)}</a></h3>`}
          <span class="cv-tag ${tagClass}">${e(statusText)}</span>
        </div>
        ${hint ? `<p class="cv-topic-row__hint">${e(hint)}</p>` : ""}
      </div>
      <div class="cv-topic-row__aside">
        ${locked
          ? `<button type="button" class="cv-btn cv-btn--outline cv-topic-row__btn" disabled>${e(action)}</button>`
          : `<a class="cv-btn cv-btn--outline cv-topic-row__btn" href="${href}">${e(action)}</a>`}
      </div>
    </div>`;
}
