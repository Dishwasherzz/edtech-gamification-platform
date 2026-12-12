import { courseHref } from "../course-links.js";
﻿import { api } from "../api.js";
import { refreshProfile } from "../state.js";
import { element, escapeHtml as e, render, markdown, showError, askDialog } from "../ui.js";
import { companionCharacter } from "../assets.js";
import { mascotPanel, mountMascot } from "../mascot.js";
import { metricRow } from "../components/metric-row.js";
import { pageHead } from "../components/page-head.js";
import { panel } from "../components/panel.js";
import { buttonLink, buttonAction } from "../components/button.js";
import { backLink } from "../components/back-link.js";
import { trialArt } from "../components/trial-art.js";
import { publicShell } from "../components/public-shell.js";

function renderAccessSection(topic, read, active, nextTopic = null) {
  if (!topic.assessments.length) {
    return `
      <div class="cv-cyber-panel">
        <div class="cv-cyber-panel__body cv-theory-aside-card">
          <div class="cv-panel-head">
            <span class="cv-tag ${read ? "cv-tag--blue" : "cv-tag--pink"}">${read ? "Завершено" : "Чтение"}</span>
          </div>
          <h3 class="cv-panel-title">${read ? "Лекция прочитана" : "Тема для чтения"}</h3>
          <p class="cv-theory-aside-card__text">${read ? "Тема завершена." : "Отметьте все лекции прочитанными, чтобы завершить тему. Испытание не требуется."}</p>
          ${read ? `<div class="cv-btn-row"><a class="cv-btn cv-btn--primary" href="${nextTopic ? courseHref("topic", nextTopic.id) : courseHref("completion", topic.courseId)}">${nextTopic ? "К следующей теме" : "К итогу курса"}</a></div>` : ""}
        </div>
      </div>`;
  }
  return `
    <div class="cv-cyber-panel">
      <div class="cv-cyber-panel__body cv-theory-aside-card">
        <div class="cv-panel-head">
          <span class="cv-tag ${read ? "cv-tag--blue" : "cv-tag--muted"}">${read ? "Доступ открыт" : "Требуется чтение"}</span>
        </div>
        <h3 class="cv-panel-title">Допуск к испытанию</h3>
        <p class="cv-theory-aside-card__text">${read
          ? "Выберите тест или аварию. Победа в любом режиме засчитывает тему пройденной."
          : "Отметьте лекцию как прочитанную, чтобы открыть испытания."}</p>

        ${active ? `
          <div class="cv-dash-alert" role="status">
            <span>Идёт другое испытание.</span>
            <a class="cv-inline-link" href="#/attempt/${e(active.id)}">Вернуться к попытке</a>
          </div>
        ` : ""}

        <div class="cv-btn-row cv-theory-aside-card__actions">
          ${topic.assessments.length
            ? (!read
                ? `<button type="button" class="cv-btn cv-btn--outline cv-theory-aside-card__btn" disabled>Действие недоступно</button>`
                : `<a class="cv-btn cv-btn--primary cv-theory-aside-card__btn" href="${courseHref("topic", topic.id, "assessment")}">Выбрать испытание</a>`)
            : `<p class="cv-empty-note">Испытания ещё не опубликованы.</p>`}
          ${topic.assessments.length > 1
            ? `<button type="button" class="cv-btn cv-btn--outline cv-theory-aside-card__btn" data-compare>Сравнить испытания</button>`
            : ""}
        </div>
      </div>
    </div>`;
}

// Экран закрытой темы: прямой переход не выдаёт доступ.
async function lockedTopic(topic, previous, courseTitle) {
  const user = await refreshProfile().catch(() => null);
  const mascot = user ? mascotPanel({
    label: "Тема закрыта",
    character: companionCharacter(user)
  }) : null;

  const root = publicShell(`
    <div class="cv-showcase cv-theory">
      <header class="cv-showcase__top">
        <a class="cv-back" href="#/topics">← Все темы</a>
        ${courseTitle ? `<span class="cv-eyebrow">${e(courseTitle)}</span>` : ""}
        <h1 class="cv-page-title">${e(topic?.title ?? "Тема закрыта")}</h1>
      </header>

      <div class="cv-theory-grid">
        <div class="cv-cyber-panel">
          <div class="cv-cyber-panel__body cv-state-card__body">
            <div class="cv-panel-head">
              <span class="cv-tag cv-tag--pink">Тема закрыта</span>
            </div>
            <h2 class="cv-panel-title">Сначала завершите предыдущую тему</h2>
            <p class="cv-page-lead">Чтобы открыть эту тему, завершите предыдущую${previous ? ` «${e(previous.title)}»` : ""}: победите в испытании или прочитайте все лекции, если испытаний нет.</p>
            <div class="cv-btn-row">
              ${previous ? `<a class="cv-btn cv-btn--primary" href="${courseHref("topic", previous.id)}">Открыть предыдущую тему</a>` : ""}
              <a class="cv-btn cv-btn--outline" href="#/topics">Все темы</a>
            </div>
          </div>
        </div>

        <aside class="cv-theory-aside">
          <div class="cv-cyber-panel">
            <div class="cv-cyber-panel__body">
              <div class="mascot-column"></div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  `, { theory: true, authenticated: Boolean(user), userName: user?.displayName ?? "" });

  if (mascot) {
    mountMascot(root.querySelector(".mascot-column"), mascot);
    root.dispose = () => mascot.dispose?.();
  }
  return root;
}

export async function renderTopic(id) {
  let topic;
  try {
    topic = await api.topic(id);
  } catch (error) {
    if (error.code !== "TopicLocked") throw error;
    // Тема закрыта: находим её в каталоге, чтобы показать предыдущую.
    const courses = await api.courses();
    const lists = await Promise.all(courses.map(course => api.topics(course.id)));
    let found = null;
    let previous = null;
    let courseTitle = null;
    for (let index = 0; index < courses.length; index++) {
      const position = lists[index].findIndex(item => item.id === id);
      if (position < 0) continue;
      found = lists[index][position];
      previous = lists[index][position - 1] ?? null;
      courseTitle = courses[index].title;
    }
    return lockedTopic(found, previous, courseTitle);
  }

  const [user, topics, active, lessons, rules] = await Promise.all([
    refreshProfile(),
    api.topics(topic.courseId),
    api.active(),
    Promise.all(topic.lessons.map(lesson => api.lesson(lesson.id))),
    api.instructions()
  ]);
  const current = topics.find(item => item.id === id);
  const position = topics.findIndex(item => item.id === id);
  const nextTopic = topics[position + 1] ?? null;

  // На странице темы показываем первую непрочитанную лекцию целиком, остальные — списком.
  const isLessonRead = item => Boolean(item?.completedAt) || item?.awardedXp > 0;
  const lesson = lessons.find(item => !isLessonRead(item)) ?? lessons[0] ?? null;
  const lessonDone = lesson?.awardedXp > 0;
  const read = Boolean(current?.isRead) || (lessons.length > 0 && lessons.every(isLessonRead));

  const mascot = mascotPanel({
    label: read ? "Лекция" : "Готов к занятию",
    message: read ? (topic.assessments.length ? "Лекция прочитана. Теперь доступны тест и авария." : "Лекция прочитана. Тема завершена.") : null,
    character: companionCharacter(user)
  });

  const root = publicShell(`
    <div class="cv-showcase cv-theory">
      <header class="cv-showcase__top">
        <a class="cv-back" href="#/topics">← Все темы</a>
        <span class="cv-eyebrow">Тема ${position + 1} из ${topics.length}</span>
        <h1 class="cv-page-title">${e(topic.title)}</h1>
        ${topic.subtitle ? `<p class="cv-page-lead">${e(topic.subtitle)}</p>` : ""}
      </header>

      <ol class="cv-pipeline cv-theory-pipeline" aria-label="Этапы прохождения темы">
        <li class="cv-pipeline__item cv-pipeline__item--active"><b>01</b> Лекция</li>
        <li class="cv-pipeline__item"><b>02</b> ${topic.assessments.length ? "Испытание" : "Отметка о чтении"}</li>
        <li class="cv-pipeline__item"><b>03</b> Следующая тема</li>
      </ol>

      <div class="cv-theory-grid">
        <div class="cv-theory-main">
          ${lesson ? `
            <article class="cv-cyber-panel">
              <div class="cv-cyber-panel__body">
                <div class="cv-panel-head">
                  <span class="cv-tag ${lessonDone ? "cv-tag--blue" : "cv-tag--pink"}" data-lesson-badge>${lessonDone ? "Прочитано" : "Материал лекции"}</span>
                </div>
                ${lessons.length > 1 ? `<h2 class="cv-panel-title">${e(lesson.title)}</h2>` : ""}
                <div class="lesson-content cv-lesson-body">${lessonBody(lesson.contentMarkdown)}</div>
                <p data-error class="cv-shop-notice is-error" role="alert" hidden></p>
                <div class="cv-btn-row cv-theory-actions">
                  <button type="button" class="cv-btn cv-btn--primary${lessonDone ? " is-disabled" : ""}" data-complete ${lessonDone ? "disabled" : ""}>
                    ${lessonDone ? "Прочитано" : `Отметить прочитанной · +${rules.lessonXp} XP`}
                  </button>
                </div>
                <p class="cv-settings-status" data-reward role="status"></p>
              </div>
            </article>
          ` : `
            <div class="cv-cyber-panel">
              <div class="cv-cyber-panel__body"><p class="cv-empty-note">Лекции пока не опубликованы.</p></div>
            </div>
          `}

          ${lessons.length > 1 ? `
            <section class="cv-cyber-panel" aria-labelledby="all-lessons-title">
              <div class="cv-cyber-panel__body">
                <h2 class="cv-panel-title" id="all-lessons-title">Все лекции темы</h2>
                <div class="cv-theory-list">
                  ${lessons.map(item => `
                    <div class="cv-theory-list__row">
                      <span>${e(item.title)}</span>
                      <a class="cv-inline-link" data-lesson-link="${e(item.id)}" href="${courseHref("lesson", item.id)}">${isLessonRead(item) ? "Прочитано" : "Читать"}</a>
                    </div>
                  `).join("")}
                </div>
              </div>
            </section>
          ` : ""}

          <section class="cv-cyber-panel">
            <div class="cv-cyber-panel__body cv-theory-next">
              ${nextTopic ? `
                <h2 class="cv-panel-title">Следующая тема</h2>
                <p class="cv-theory-next__title">${e(nextTopic.title)}</p>
                <p class="cv-theory-aside-card__text">${nextTopic.status === "Locked" ? (topic.assessments.length ? "Откроется после победы в этом испытании." : "Откроется после прочтения лекции.") : "Тема уже доступна."}</p>
                ${nextTopic.status !== "Locked" ? `<div class="cv-btn-row"><a class="cv-btn cv-btn--outline" href="${courseHref("topic", nextTopic.id)}">Открыть тему</a></div>` : ""}
              ` : `
                <h2 class="cv-panel-title">Это последняя тема курса</h2>
                <p class="cv-theory-aside-card__text">После завершения темы доступен итог курса.</p>
              `}
            </div>
          </section>
        </div>

        <aside class="cv-theory-aside">
          <div data-access-section>
            ${renderAccessSection(topic, read, active, nextTopic)}
          </div>

          <div class="cv-cyber-panel">
            <div class="cv-cyber-panel__body">
              <div class="mascot-column"></div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  `, { theory: true, authenticated: true, userName: user.displayName ?? "" });

  mountMascot(root.querySelector(".mascot-column"), mascot);

  const complete = root.querySelector("[data-complete]");
  if (complete) {
    complete.onclick = async () => {
      complete.disabled = true;
      try {
        const result = await api.complete(lesson.id);
        await refreshProfile();
        lesson.completedAt = result.completedAt ?? new Date().toISOString();
        const allRead = lessons.every(isLessonRead);
        if (allRead) mascot.update({ label: "Лекция", message: topic.assessments.length
          ? "Лекция прочитана. Теперь доступны тест и авария." : "Лекция прочитана. Тема завершена." });
        complete.textContent = "Прочитано";
        complete.classList.add("is-disabled");
        complete.disabled = true;
        const badge = root.querySelector("[data-lesson-badge]");
        if (badge) {
          badge.textContent = "Прочитано";
          badge.className = "cv-tag cv-tag--blue";
        }
        const listLink = root.querySelector(`[data-lesson-link="${CSS.escape(String(lesson.id))}"]`);
        if (listLink) listLink.textContent = "Прочитано";
        root.querySelector("[data-reward]").textContent = result.xpAwarded
          ? `Начислено ${result.xpAwarded} XP. ${allRead ? (topic.assessments.length ? "Испытания доступны." : "Тема завершена.") : "Прочитайте оставшиеся лекции темы."}`
          : "XP за лекцию уже начислялись при первом прочтении.";
        // F01 fix: перерисовываем допуск явно, а не полагаемся на повторное присваивание того же hash.
        const accessContainer = root.querySelector("[data-access-section]");
        if (accessContainer) {
          render(accessContainer, renderAccessSection(topic, allRead, active, nextTopic));
          const compare = accessContainer.querySelector("[data-compare]");
          if (compare) {
            compare.onclick = () => askDialog({
              title: "Сравнение испытаний",
              body: `<div class="compare">
                <article><h3>Тест · бой с боссом</h3><p>До 7 расчётных вопросов по 4 варианта. На вопрос 45–60 секунд. Верный ответ снимает 20% HP. Пять верных — победа, три ошибки — поражение.</p></article>
                <article><h3>Авария · QTE</h3><p>4 шага, по 3 варианта. Общий отсчёт 60 секунд после запуска. Чтение вводного экрана в них не входит. Верный выбор даёт +10 секунд, неверный отнимает 10 секунд и блокирует выбранный вариант.</p></article>
              </div>`,
              actions: [{ label: "Понятно", value: "ok", kind: "" }]
            });
          }
        }
      } catch (error) {
        showError(root, error);
        complete.disabled = false;
      }
    };
  }

  const compare = root.querySelector("[data-compare]");
  if (compare) {
    compare.onclick = () => askDialog({
      title: "Сравнение испытаний",
      body: `<div class="compare">
        <article><h3>Тест · бой с боссом</h3><p>До 7 расчётных вопросов по 4 варианта. На вопрос 45–60 секунд. Верный ответ снимает 20% HP. Пять верных — победа, три ошибки — поражение.</p></article>
        <article><h3>Авария · QTE</h3><p>4 шага, по 3 варианта. Общий отсчёт 60 секунд после запуска. Чтение вводного экрана в них не входит. Верный выбор даёт +10 секунд, неверный отнимает 10 секунд и блокирует выбранный вариант.</p></article>
      </div>`,
      actions: [{ label: "Понятно", value: "ok", kind: "" }]
    });
  }

  root.dispose = () => mascot.dispose?.();
  return root;
}

// Экран перед боем: условия испытания и запуск отсчёта по подтверждению.
export async function renderAssessmentBrief(topicId, assessmentId) {
  const [topic, user] = await Promise.all([api.topic(topicId), refreshProfile()]);
  const assessment = topic.assessments.find(item => item.id === assessmentId);
  if (!assessment) throw new Error("Испытание не найдено.");

  const boss = assessment.mode === "Boss";
  const mascot = mascotPanel({
    label: boss ? "Готов к бою" : "Готов к действию",
    message: boss
      ? "Условия расчётных задач будут показаны по одному. Проверьте формулу, единицы и оставшееся время."
      : "После старта общий отсчёт идёт и во время чтения условия шага.",
    character: companionCharacter(user),
    mood: "focus"
  });

  const root = element(`
    ${backLink({ href: courseHref("topic", topic.id, "assessment"), label: "Назад к выбору" })}

    ${pageHead({
      title: boss ? "Бой с боссом" : "Подготовка к аварии",
      description: `${topic.title} · ${boss ? "тест" : "авария (QTE)"}`
    })}

    <div class="grid-main">
      <div class="stack">
        ${panel({
          title: boss ? "Перед боем" : "Сценарий аварии",
          children: `
            <div class="trial-art" aria-hidden="true">${trialArt(boss)}</div>
            <p class="muted">${e(boss
              ? "Условия расчётных задач будут показаны по одному. Проверьте формулу, единицы и оставшееся время."
              : "После запуска откроются условия аварийного сценария. Выберите безопасный порядок действий.")}</p>
            <p data-error class="error" role="alert" hidden></p>
            <div class="actions">
              ${buttonAction({ label: boss ? "В бой" : "Открыть сценарий", dataset: { start: assessment.id } })}
            </div>
          `
        })}
      </div>

      <div class="stack">
        ${panel({
          title: "Условия испытания",
          children: `
            <div class="metric-list">
              ${(boss ? [
                { label: "Вопросов", value: "7" },
                { label: "Варианты на вопрос", value: "4" },
                { label: "Время на вопрос", value: "45–60 с" },
                { label: "Для победы", value: "5 верных" }
              ] : [
                { label: "Шаги", value: "4" },
                { label: "Варианты на шаг", value: "3" },
                { label: "Стартовый отсчёт", value: "60 с" },
                { label: "Верно / неверно", value: "+10 / −10 с" }
              ]).map(item => metricRow(item)).join("")}
            </div>
            <p class="small" style="margin-top:16px">${boss
              ? "Третья ошибка завершает бой."
              : "После старта время идёт и при чтении."}</p>
          `
        })}

        <div class="mascot-column"></div>
      </div>
    </div>
  `);

  mountMascot(root.querySelector(".mascot-column"), mascot);

  const start = root.querySelector("[data-start]");
  start.onclick = async () => {
    start.disabled = true;
    try {
      const attempt = await api.start(assessment.id);
      window.location.hash = `#/attempt/${attempt.id}`;
    } catch (error) {
      showError(root, error);
      start.disabled = false;
    }
  };

  root.dispose = () => mascot.dispose?.();
  return root;
}

function lessonBody(markdownText) {
  return markdown(markdownText.replace(/^\uFEFF?#\s+Тема\s+\d+:[^\n]*\n/i, ""));
}

export async function renderLesson(id) {
  const [lesson, rules, user] = await Promise.all([api.lesson(id), api.instructions(), refreshProfile()]);
  const lessonDone = lesson.awardedXp > 0;
  const mascot = mascotPanel({
    label: "Лекция",
    message: lessonDone ? "Лекция прочитана. Вернитесь к теме, чтобы продолжить обучение." : null,
    character: companionCharacter(user)
  });

  const root = publicShell(`
    <div class="cv-showcase cv-theory">
      <header class="cv-showcase__top">
        <a class="cv-back" href="${courseHref("topic", lesson.topicId)}">← К теме и испытаниям</a>
        <span class="cv-eyebrow">Материал лекции</span>
        <h1 class="cv-page-title">${e(lesson.title)}</h1>
      </header>

      <div class="cv-theory-grid">
        <div class="cv-theory-main">
          <article class="cv-cyber-panel">
            <div class="cv-cyber-panel__body">
              <div class="lesson-content cv-lesson-body">${lessonBody(lesson.contentMarkdown)}</div>
              <p data-error class="cv-shop-notice is-error" role="alert" hidden></p>
              <div class="cv-btn-row cv-theory-actions">
                <button type="button" class="cv-btn cv-btn--primary${lessonDone ? " is-disabled" : ""}" data-complete ${lessonDone ? "disabled" : ""}>
                  ${lessonDone ? "Прочитано" : `Отметить прочитанной · +${rules.lessonXp} XP`}
                </button>
                <a class="cv-btn cv-btn--outline" href="${courseHref("topic", lesson.topicId)}">К теме</a>
              </div>
              <p class="cv-settings-status" data-reward role="status"></p>
            </div>
          </article>
        </div>

        <aside class="cv-theory-aside">
          <div class="cv-cyber-panel">
            <div class="cv-cyber-panel__body">
              <div class="mascot-column"></div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  `, { theory: true, authenticated: true, userName: user.displayName ?? "" });

  mountMascot(root.querySelector(".mascot-column"), mascot);

  const button = root.querySelector("[data-complete]");
  button.onclick = async () => {
    button.disabled = true;
    try {
      const result = await api.complete(id);
      await refreshProfile();
      mascot.update({ message: "Лекция прочитана. Вернитесь к теме, чтобы продолжить обучение." });
      button.textContent = "Прочитано";
      button.classList.add("is-disabled");
      root.querySelector("[data-reward]").textContent = result.xpAwarded
        ? `Получено ${result.xpAwarded} XP. Вернитесь к теме, чтобы продолжить обучение.`
        : "Отметка уже сохранена.";
    } catch (error) {
      showError(root, error);
      button.disabled = false;
    }
  };

  root.dispose = () => mascot.dispose?.();
  return root;
}

// Экран выбора испытания: две карточки — тест и авария.
export async function renderAssessmentSelect(topicId) {
  const topic = await api.topic(topicId);
  const [topics, user, active] = await Promise.all([
    api.topics(topic.courseId),
    refreshProfile(),
    api.active().catch(() => null)
  ]);
  const current = topics.find(item => item.id === topicId);
  const read = Boolean(current?.isRead);

  const boss = topic.assessments.find(item => item.mode === "Boss");
  const crisis = topic.assessments.find(item => item.mode === "Crisis");


  function card(assessment) {
    if (!assessment) return "";
    const isBoss = assessment.mode === "Boss";
    const title = isBoss ? "Тест · бой с боссом" : "Авария · QTE";
    const text = isBoss
      ? "Расчётные задачи: 4 варианта, до 7 вопросов, 45–60 секунд на вопрос."
      : "4 шага по 3 варианта. Общий отсчёт — 60 секунд после запуска. Чтение вводного экрана в них не входит.";
    const label = isBoss ? "Выбрать тест" : "Выбрать аварию";
    const isCurrent = active?.assessmentId === assessment.id;
    let button = "";
    if (!read) {
      button = `<span class="status">Действие недоступно</span>`;
    } else if (isCurrent) {
      button = `<a class="button" href="#/attempt/${e(active.id)}">Продолжить</a>`;
    } else if (active && active.assessmentId !== assessment.id) {
      button = `<span class="status">Действие недоступно</span>`;
    } else {
      button = buttonLink({ href: courseHref("topic", topic.id, "assessment", assessment.id), label, kind: isBoss ? "blue" : "outline" });
    }
    return panel({
      title: title,
      children: `
        <div class="trial-art" aria-hidden="true">${trialArt(isBoss)}</div>
        <p class="muted">${e(text)}</p>
        <div class="actions">${button}</div>
      `
    });
  }

  const root = element(`
    ${backLink({ href: courseHref("topic", topic.id), label: "К лекции" })}

    ${pageHead({
      title: "Выберите испытание",
      description: topic.title
    })}

    <div class="step-line">
      <span>Лекция</span>
      <span aria-hidden="true">→</span>
      <span class="selected">Испытание</span>
      <span aria-hidden="true">→</span>
      <span>Следующая тема</span>
    </div>

    <div class="gap"></div>

    <div class="grid2">
      ${card(boss)}
      ${card(crisis)}
    </div>

    <div class="gap"></div>

    <div class="notice">
      <h3>Одна победа на тему</h3>
      <p>Первая победа в любом испытании открывает следующую тему. Между попытками тип можно менять.</p>
    </div>
  `);

  return root;
}
