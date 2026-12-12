import { coinUnit } from "../ui.js";
import { api } from "../api.js";
import { refreshProfile } from "../state.js";
import { escapeHtml as e, render } from "../ui.js";
import { cyberSegmentsBar } from "../components/topic-row.js";
import { companionCharacter } from "../assets.js";
import { mascotPanel, mountMascot } from "../mascot.js";
import { publicShell } from "../components/public-shell.js";

function completionStatTile({ label, value, accent = "" }) {
  return `
    <article class="cv-reward-tile">
      <span class="cv-reward-tile__label">${e(label)}</span>
      <strong class="cv-reward-tile__val${accent ? ` cv-reward-tile__val--${accent}` : ""}">${e(value)}</strong>
    </article>`;
}

// Итог курса: все темы пройдены, учебные материалы и разборы остаются доступны.
export async function renderCompletion(courseId) {
  const [courses, user] = await Promise.all([
    api.courses(),
    refreshProfile().catch(() => null)
  ]);
  const course = courseId
    ? courses.find(item => item.id === courseId)
    : courses.find(item => item.progressPercent === 100);

  if (!course || course.progressPercent < 100) {
    return publicShell(`
      <div class="cv-showcase cv-consent-declined">
        <div class="cv-cyber-panel cv-state-card">
          <div class="cv-cyber-panel__body">
            <div class="cv-panel-head">
              <span class="cv-tag cv-tag--blue">В процессе</span>
            </div>
            <h1 class="cv-panel-title">Итог курса</h1>
            <p class="cv-page-lead">Итог появится после прохождения всех тем курса.</p>
            <div class="cv-btn-row">
              <a class="cv-btn cv-btn--primary" href="#/topics">К темам курса</a>
            </div>
          </div>
        </div>
      </div>
    `, { completion: true, authenticated: Boolean(user), userName: user?.displayName ?? "" });
  }

  const journey = await api.journey(course.id);
  const summary = journey.summary;
  const profile = user ?? await refreshProfile();

  // Курс завершён — спутник радуется вместе с игроком.
  const mascot = mascotPanel({
    label: "Курс завершён",
    character: companionCharacter(profile)
  });

  const root = publicShell(`
    <div class="cv-showcase cv-completion">
      <header class="cv-showcase__top cv-profile-head">
        <div>
          <span class="cv-eyebrow">${e(course.title)}</span>
          <h1 class="cv-page-title">Курс завершён</h1>
          ${profile.topicsWon >= 8 ? '<a href="#/shop" class="cv-inline-link">В магазине доступен бесплатный образ «Мастер цепей»</a>' : ""}
          <p class="cv-page-lead">Пройдены все темы курса. Учебные материалы и разборы остаются доступны.</p>
        </div>
        <div class="cv-btn-row">
          ${journey.completionPending
            ? `<button type="button" class="cv-btn cv-btn--primary" data-claim>Забрать итог курса</button>`
            : `<span class="cv-tag cv-tag--blue">Итог курса уже получен</span>`}
        </div>
      </header>

      <div class="cv-theory-grid">
        <div class="cv-theory-main">
          <section class="cv-cyber-panel" aria-label="Итоговые показатели">
            <div class="cv-cyber-panel__body cv-completion-body">
              <div class="cv-completion-stats" data-reward-grid>
                ${completionStatTile({ label: "Опыт профиля", value: `${profile.totalXp} XP`, accent: "pink" })}
                ${completionStatTile({ label: "Баланс монет", value: `${profile.coinsBalance} ${coinUnit(profile.coinsBalance)}`, accent: "blue" })}
                ${completionStatTile({ label: "Разряд", value: String(profile.rank) })}
              </div>

              <div class="cv-hp cv-completion-bar">
                <span class="cv-hp__label">Прогресс курса</span>
                ${cyberSegmentsBar(100, "Прогресс курса")}
                <strong class="cv-hp__value">100%</strong>
              </div>

              ${summary ? `<p class="cv-completion-summary">Попыток в курсе — ${e(summary.attempts)}. За курс получено ${e(summary.courseXp)} XP и ${e(summary.courseCoinsEarned)} ${coinUnit(summary.courseCoinsEarned)}.</p>` : ""}

              <div class="cv-btn-row">
                <a class="cv-btn cv-btn--outline" href="#/topics">К темам курса</a>
                <a class="cv-btn cv-btn--outline" href="#/profile">В профиль</a>
              </div>
              <p data-claim-status class="cv-settings-status" role="status" hidden></p>
            </div>
          </section>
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
  `, { completion: true, authenticated: true, userName: profile.displayName ?? "" });

  mountMascot(root.querySelector(".mascot-column"), mascot);

  const claim = root.querySelector("[data-claim]");
  if (claim) {
    claim.onclick = async () => {
      claim.disabled = true;
      const status = root.querySelector("[data-claim-status]");
      status.hidden = true;
      status.textContent = "";
      status.className = "cv-settings-status";
      status.setAttribute("role", "status");
      try {
        const result = await api.claimCompletion(course.id);
        await refreshProfile();
        if (!result) {
          status.textContent = "Итог курса уже получен: повторный вызов ничего не начисляет.";
          status.className = "cv-shop-notice is-error";
          status.setAttribute("role", "alert");
          status.hidden = false;
          claim.disabled = true;
          claim.textContent = "Итог курса уже получен";
          return;
        }
        render(root.querySelector("[data-reward-grid]"), `
          ${completionStatTile({ label: "Опыт профиля", value: `${result.totalXp} XP`, accent: "pink" })}
          ${completionStatTile({ label: "Баланс монет", value: `${result.coinsBalance} ${coinUnit(result.coinsBalance)}`, accent: "blue" })}
          ${completionStatTile({ label: "Разряд", value: result.rank })}`);
        claim.remove();
        status.textContent = "Итог курса сохранён.";
        status.hidden = false;
      } catch (problem) {
        status.textContent = problem.message;
        status.className = "cv-shop-notice is-error";
        status.setAttribute("role", "alert");
        status.hidden = false;
        claim.disabled = false;
      }
    };
  }

  root.dispose = () => mascot.dispose?.();
  return root;
}
