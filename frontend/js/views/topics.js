import { api } from "../api.js";
import { refreshProfile } from "../state.js";
import { escapeHtml as e, statusName } from "../ui.js";
import { cyberSegmentsBar, cyberTopicRow } from "../components/topic-row.js";
import { companionCharacter } from "../assets.js";
import { mascotPanel, mountMascot } from "../mascot.js";
import { publicShell } from "../components/public-shell.js";

// Полный каталог тем. Главная показывает маршрут, здесь — все курсы и темы.
export async function renderTopics() {
  const [user, courses] = await Promise.all([refreshProfile(), api.courses()]);
  const lists = await Promise.all(courses.map(course => api.topics(course.id)));

  const totals = courses.reduce((acc, course) => ({
    topics: acc.topics + course.totalTopics,
    done: acc.done + course.completedTopics
  }), { topics: 0, done: 0 });
  const percent = totals.topics ? Math.floor(totals.done * 100 / totals.topics) : 0;

  const mascot = mascotPanel({
    label: percent === 100 ? "Курс завершён" : "Готов к занятию",
    character: companionCharacter(user)
  });

  const root = publicShell(`
    <div class="cv-showcase cv-topics">
      <header class="cv-showcase__top">
        <span class="cv-eyebrow">Каталог программы</span>
        <h1 class="cv-page-title">Темы курса</h1>
        <p class="cv-page-lead">${totals.done ? `Пройдено тем — ${e(totals.done)} из ${e(totals.topics)}` : `Всего ${e(totals.topics)} тем`} · ${e(percent)}%</p>
      </header>

      <div class="cv-topics-grid">
        <div class="cv-topics-main">
          ${courses.length ? courses.map((course, index) => `
            <section class="cv-topics-course" aria-labelledby="course-${e(course.id)}">
              <div class="cv-topics-course__head">
                <h2 class="cv-section-title" id="course-${e(course.id)}">${e(course.title)}</h2>
                <span class="cv-topics-course__pct">${e(course.progressPercent)}%</span>
              </div>
              ${course.description ? `<p class="cv-topics-course__desc">${e(course.description)}</p>` : ""}
              <div class="cv-hp cv-topics-course__progress">
                <span class="cv-hp__label">Тем пройдено: ${e(course.completedTopics)} из ${e(course.totalTopics)}</span>
                ${cyberSegmentsBar(course.progressPercent, `Прогресс курса ${course.title}`)}
              </div>
              <div class="cv-cyber-panel">
                <div class="cv-cyber-panel__body">
                  ${lists[index]?.length
                    ? `<div class="cv-topic-list">${lists[index].map((topic, itemIndex) => cyberTopicRow(topic, itemIndex, { statusName })).join("")}</div>`
                    : `<p class="cv-empty-note">В этом курсе пока нет опубликованных тем.</p>`}
                </div>
              </div>
            </section>
          `).join("") : `
            <div class="cv-cyber-panel">
              <div class="cv-cyber-panel__body">
                <p class="cv-empty-note">Пока нет опубликованных тем.</p>
              </div>
            </div>
          `}
        </div>

        <aside class="cv-topics-aside" aria-label="Наставник">
          <div class="cv-cyber-panel">
            <div class="cv-cyber-panel__body">
              <div class="mascot-column"></div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  `, { topics: true, authenticated: true, userName: user.displayName ?? "" });

  mountMascot(root.querySelector(".mascot-column"), mascot);
  root.dispose = () => mascot.dispose?.();
  return root;
}
