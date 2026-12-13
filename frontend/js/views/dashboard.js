import { courseHref } from "../course-links.js";
import { accountLinks } from "../navigation.js";
import { publicHome, publicShell } from "../components/public-shell.js";
import { coinUnit, remainingRank } from "../ui.js";
import { api } from "../api.js";
import { state, refreshProfile } from "../state.js";
import { element, escapeHtml as e } from "../ui.js";
import { cyberSegmentsBar, cyberTopicRow } from "../components/topic-row.js";
import { buttonLink } from "../components/button.js";
import { companionCharacter } from "../assets.js";
import { mascotPanel, mountMascot } from "../mascot.js";
import { statusName } from "../ui.js";

// Гостевая главная: механика курса, пример уровня и маршрут без аккаунта.
async function renderGuestHome() {
  return publicHome();
}

// Гость открыл личный раздел: главная страница под затемнением и входом.
export async function renderGuestGate(next) {
  const view = await renderGuestHome();
  const links = accountLinks(next);
  view.append(element(`
    <dialog class="cv-dialog" data-guest-gate aria-labelledby="guest-gate-title">
      <section class="cv-cyber-panel cv-guest-modal">
        <div class="cv-cyber-panel__body">
          <div class="cv-panel-head">
            <span class="cv-tag cv-tag--pink">Требуется вход</span>
          </div>
          <h2 class="cv-panel-title" id="guest-gate-title">Войдите, чтобы начать курс</h2>
          <p class="cv-page-lead">Лекции, испытания и личный прогресс доступны после входа. Пример уровня можно посмотреть без аккаунта.</p>
          <div class="cv-btn-row">
            <a class="cv-btn cv-btn--primary" autofocus href="${links.login}">Войти</a>
            <a class="cv-btn cv-btn--outline" href="${links.register}">Регистрация</a>
            <a class="cv-inline-link" href="#/demo">Остаться в демо</a>
          </div>
        </div>
      </section>
    </dialog>
  `));
  view.querySelector("[data-guest-gate]").oncancel = () => { window.location.hash = "#/"; };
  return view;
}

export async function renderDashboard() {
  if (!state.isAuth) return renderGuestHome();

  const [user, courses, active, rules] = await Promise.all([
    refreshProfile(),
    api.courses(),
    api.active(),
    api.instructions().catch(() => ({}))
  ]);
  const ranks = rules.rankThresholds?.length ?? 0;
  const lists = await Promise.all(courses.map(course => api.topics(course.id)));
  const course = courses[0];
  const topics = lists[0] ?? [];

  const totals = courses.reduce((acc, item) => ({
    topics: acc.topics + item.totalTopics,
    done: acc.done + item.completedTopics
  }), { topics: 0, done: 0 });
  const overall = totals.topics ? Math.floor(totals.done * 100 / totals.topics) : 0;

  // Куда продолжать: сервер знает про активную попытку, лекцию и следующую тему.
  let ctaHref = "#/topics";
  let ctaLabel = "Продолжить обучение";
  let headline = "Мой курс";
  let description = `Следующая тема: ${topics.find(topic => topic.status === "Available")?.title ?? "—"}.`;
  let pending = false;
  let journeyStep = active ? "attempt" : "lesson";

  if (active) {
    ctaHref = `#/attempt/${active.id}`;
    description = active.isReady
      ? "Сценарий открыт. Игровой таймер запустится после подтверждения."
      : "Незавершённое испытание ждёт. Отсчёт идёт на сервере.";
  } else if (course) {
    try {
      const journey = await api.journey(course.id);
      pending = journey.completionPending;
      if (journey.destination === "Attempt" && journey.attemptId) {
        ctaHref = `#/attempt/${journey.attemptId}`;
        journeyStep = "attempt";
      } else if (journey.destination === "Lesson" && journey.lessonId) {
        ctaHref = courseHref("lesson", journey.lessonId);
        journeyStep = "lesson";
      } else if (journey.destination === "Topic" && journey.topicId) {
        ctaHref = courseHref("topic", journey.topicId);
        journeyStep = "attempt";
      } else if (journey.destination === "Completed") {
        ctaHref = courseHref("completion", course.id);
        journeyStep = "next";
      }
    } catch {
      // Маршрут не обязателен: остаёмся на общем списке тем.
    }
  }
  if (overall >= 100 && course && !active && journeyStep !== "attempt") {
    ctaHref = courseHref("completion", course.id);
    ctaLabel = "Итог курса";
    description = pending ? "Курс пройден. Заберите итог и посмотрите разборы." : "Курс пройден. Итоги и разборы доступны в профиле и на странице курса.";
    journeyStep = "next";
  }

  // На главной показываем только актуальный фокус (текущую доступную и ближайшую следующую тему),
  // а полный каталог остаётся на странице «Темы курса» (#/topics).
  const availableIndex = topics.findIndex(topic => topic.status === "Available");
  const focusTopics = availableIndex >= 0
    ? topics.slice(availableIndex, availableIndex + 2)
    : topics.slice(-2);

  // Событие и подсказка связаны: панель сама берёт настроение и реплику персонажа.
  const mascot = mascotPanel({
    label: active ? "Идёт испытание" : overall === 100 ? "Курс завершён" : "Готов к занятию",
    message: active ? description : overall === 100 ? "Все темы пройдены. Можно повторить материал или разобрать ошибки." :
      journeyStep === "attempt" ? "Лекция прочитана. Выберите испытание по теме." : null,
    character: companionCharacter(user)
  });

  const rankBlock = user.nextRankXp
    ? `
      <div class="cv-panel-head">
        <span class="cv-tag cv-tag--blue">Разряд ${e(user.rank)}</span>
        <span class="cv-dash-rank__next">до разряда ${e(user.rank + 1)}</span>
      </div>
      <h3 class="cv-panel-title">До следующего разряда</h3>
      <div class="cv-dash-rank__value"><strong>${e(remainingRank(user))}</strong></div>
      <div class="cv-hp cv-dash-rank__bar">
        ${cyberSegmentsBar(user.rankProgressPercent ?? 0, "Прогресс до следующего разряда")}
        <strong class="cv-hp__value">${e(user.rankProgressPercent ?? 0)}%</strong>
      </div>
      <p class="cv-dash-rank__hint">Опыт ${e(user.totalXp)} / ${e(user.nextRankXp)} XP · темы с победой ${e(user.topicsWon)} / ${e(user.nextRankTopics)}</p>
    `
    : `
      <div class="cv-panel-head">
        <span class="cv-tag cv-tag--pink">Разряд ${e(user.rank)}</span>
      </div>
      <h3 class="cv-panel-title">Высший разряд</h3>
      <p class="cv-dash-rank__hint">Достигнут максимальный разряд курса.</p>
    `;

  const root = publicShell(`
    <div class="cv-showcase cv-dash">
      <section class="cv-dash-hero" aria-labelledby="dash-title">
        <div class="cv-dash-hero__copy">
          <span class="cv-eyebrow">${e(course?.title ?? "Личный кабинет курса")}</span>
          <h1 class="cv-page-title" id="dash-title">${e(headline)}</h1>
          <p class="cv-page-lead">${e(description)}</p>
          ${active ? `
            <div class="cv-dash-alert" role="status">
              <span class="cv-tag cv-tag--pink">Активная попытка</span>
              <span>Незавершённое испытание ждёт.</span>
              <a class="cv-inline-link" href="#/attempt/${e(active.id)}">Вернуться к попытке</a>
            </div>
          ` : ""}
          <div class="cv-btn-row">
            <a class="cv-btn cv-btn--primary" href="${e(ctaHref)}">${e(ctaLabel)}</a>
            <a class="cv-btn cv-btn--outline" href="#/topics">Все темы</a>
          </div>
        </div>

        <div class="cv-cyber-panel cv-dash-hero__mascot">
          <div class="cv-cyber-panel__body">
            <div class="mascot-column"></div>
          </div>
        </div>
      </section>

      <section class="cv-dash-stats" aria-label="Показатели прогресса">
        <article class="cv-reward-tile">
          <span class="cv-reward-tile__label">Прогресс курса</span>
          <strong class="cv-reward-tile__val cv-reward-tile__val--pink">${e(overall)}%</strong>
          <span class="cv-reward-tile__note">${e(totals.done)} из ${e(totals.topics)} тем</span>
        </article>
        <article class="cv-reward-tile">
          <span class="cv-reward-tile__label">Текущий разряд</span>
          <strong class="cv-reward-tile__val">${e(user.rank)}</strong>
          <span class="cv-reward-tile__note">${ranks ? `из ${e(ranks)}` : "уровень допуска"}</span>
        </article>
        <article class="cv-reward-tile">
          <span class="cv-reward-tile__label">Опыт</span>
          <strong class="cv-reward-tile__val cv-reward-tile__val--pink">${e(user.totalXp)}</strong>
          <span class="cv-reward-tile__note">XP за лекции и бои</span>
        </article>
        <article class="cv-reward-tile">
          <span class="cv-reward-tile__label">Баланс</span>
          <strong class="cv-reward-tile__val cv-reward-tile__val--blue">${e(user.coinsBalance)}</strong>
          <span class="cv-reward-tile__note">${coinUnit(user.coinsBalance)} на скины</span>
        </article>
      </section>

      <div class="cv-dash-grid">
        <section class="cv-dash-route" aria-labelledby="dash-route-title">
          <h2 class="cv-section-title" id="dash-route-title">Маршрут курса</h2>

          <ol class="cv-pipeline" aria-label="Этапы прохождения темы">
            <li class="cv-pipeline__item${journeyStep === "lesson" ? " cv-pipeline__item--active" : ""}">
              <b>01 · Лекция</b>
              <span>Изучите теорию и отметьте чтение</span>
            </li>
            <li class="cv-pipeline__item${journeyStep === "attempt" ? " cv-pipeline__item--active" : ""}">
              <b>02 · Испытание</b>
              <span>Босс-тест или аварийный сценарий</span>
            </li>
            <li class="cv-pipeline__item${journeyStep === "next" ? " cv-pipeline__item--active" : ""}">
              <b>03 · Следующая тема</b>
              <span>Победа открывает следующий этап</span>
            </li>
          </ol>

          <div class="cv-cyber-panel cv-dash-topics-panel">
            <div class="cv-cyber-panel__body">
              <div class="cv-panel-head">
                <span class="cv-tag cv-tag--blue">${overall === 100 ? "Повторение" : "Ближайшие шаги"}</span>
                <span class="cv-dash-rank__next">${e(totals.done)} из ${e(totals.topics)} пройдено</span>
              </div>
              ${focusTopics.length
                ? `<div class="cv-topic-list">${focusTopics.map((topic, idx) => cyberTopicRow(topic, (availableIndex >= 0 ? availableIndex : Math.max(0, topics.length - focusTopics.length)) + idx, { statusName })).join("")}</div>`
                : `<p class="cv-empty-note">Пока нет опубликованных тем.</p>`}
              ${topics.length > focusTopics.length ? `
                <div class="cv-dash-topics-foot">
                  <a class="cv-inline-link" href="#/topics">Смотреть все темы курса (${e(topics.length)})</a>
                </div>
              ` : ""}
            </div>
          </div>
        </section>

        <aside class="cv-dash-aside" aria-label="Прогресс разряда">
          <div class="cv-cyber-panel">
            <div class="cv-cyber-panel__body cv-dash-rank">
              ${rankBlock}
            </div>
          </div>
        </aside>
      </div>
    </div>
  `, { dashboard: true, authenticated: true, userName: user.displayName ?? "" });

  mountMascot(root.querySelector(".mascot-column"), mascot);
  root.dispose = () => mascot.dispose?.();
  return root;
}
