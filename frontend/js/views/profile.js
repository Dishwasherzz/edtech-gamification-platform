import { statisticsPanel } from "../components/statistics.js";
import { api } from "../api.js";
import { refreshProfile } from "../state.js";
import { escapeHtml as e, coinUnit, remainingRank } from "../ui.js";
import { historyTable } from "../components/history-table.js";
import { cyberSegmentsBar } from "../components/topic-row.js";
import { mascotMini } from "../mascot.js";
import { heroDisplayName, companionCharacter, fullAsset, skinAsset, skinClass } from "../assets.js";
import { publicShell } from "../components/public-shell.js";

export async function renderProfile(page = 1) {
  const active = await api.active();
  const [user, history, courses, rules, statistics] = await Promise.all([
    refreshProfile(),
    api.history(page),
    api.courses(),
    api.instructions().catch(() => ({})),
    api.statistics().catch(() => null)
  ]);
  const ranks = rules.rankThresholds?.length ?? 0;

  const totals = courses.reduce((acc, course) => ({
    topics: acc.topics + course.totalTopics,
    done: acc.done + course.completedTopics
  }), { topics: 0, done: 0 });
  const percent = totals.topics ? Math.floor(totals.done * 100 / totals.topics) : 0;
  const nextCourse = courses.find(course => course.progressPercent < 100);

  const character = companionCharacter(user);
  const mascot = mascotMini({
    label: active ? "Спутник · Идёт испытание" : percent === 100 ? "Спутник · Курс завершён" : "Спутник · Готов к занятию",
    character,
    mood: active ? "focus" : "calm"
  });
  const skinImage = user.characterSkin ? skinAsset(user.characterSkin) : null;
  const heroImage = skinImage ?? fullAsset(character, "front");

  const root = publicShell(`
    <div class="cv-showcase cv-profile">
      <header class="cv-showcase__top cv-profile-head">
        <div>
          <span class="cv-eyebrow">Разряд ${e(user.rank)}${ranks ? ` из ${e(ranks)}` : ""}${user.hero ? ` · ${e(heroDisplayName(user.hero))}` : ""}</span>
          <h1 class="cv-page-title">Профиль</h1>
        </div>
        <div class="cv-btn-row">
          <a class="cv-btn cv-btn--primary" href="${nextCourse ? "#/" : "#/topics"}">${nextCourse ? "Продолжить обучение" : "Повторить темы"}</a>
          <a class="cv-btn cv-btn--outline" href="#/settings">Настройки профиля</a>
        </div>
      </header>

      <div class="cv-profile-grid">
        <div class="cv-profile-main">
          <section class="cv-cyber-panel" aria-label="Карточка игрока">
            <div class="cv-cyber-panel__body">
              <div class="cv-profile-card">
                <div class="cv-profile-card__art ${e(character)}">
                  <img class="${skinClass(user.characterSkin)}" src="${e(heroImage)}" alt="${e(user.displayName)}" width="80" height="88">
                </div>
                <div class="cv-profile-card__info">
                  <h2 class="cv-profile-card__name">${e(user.displayName)}</h2>
                  ${user.email ? `<p class="cv-profile-card__email">${e(user.email)}</p>` : ""}
                </div>
                <div class="cv-profile-card__links">
                  <a class="cv-inline-link" href="#/shop">Магазин скинов</a>
                  <a class="cv-inline-link" href="#/character">Сменить персонажа</a>
                </div>
              </div>

              <div class="cv-dash-stats cv-profile-stats">
                <article class="cv-reward-tile">
                  <span class="cv-reward-tile__label">Прогресс курса</span>
                  <strong class="cv-reward-tile__val cv-reward-tile__val--pink">${e(percent)}%</strong>
                </article>
                <article class="cv-reward-tile">
                  <span class="cv-reward-tile__label">Текущий разряд</span>
                  <strong class="cv-reward-tile__val">${e(user.rank)}${ranks ? ` <small>/ ${e(ranks)}</small>` : ""}</strong>
                </article>
                <article class="cv-reward-tile">
                  <span class="cv-reward-tile__label">Опыт</span>
                  <strong class="cv-reward-tile__val cv-reward-tile__val--pink">${e(user.totalXp)} <small>XP</small></strong>
                </article>
                <article class="cv-reward-tile">
                  <span class="cv-reward-tile__label">Баланс</span>
                  <strong class="cv-reward-tile__val cv-reward-tile__val--blue">${e(user.coinsBalance)} <small>${coinUnit(user.coinsBalance)}</small></strong>
                </article>
              </div>
            </div>
          </section>

          ${statisticsPanel(statistics)}

          <section aria-labelledby="profile-history-title">
            <h2 class="cv-section-title" id="profile-history-title">История испытаний</h2>
            <div class="cv-cyber-panel">
              <div class="cv-cyber-panel__body cv-table-wrap">
                ${historyTable({ history })}
                ${page > 1 || history.length === 20 ? `
                  <div class="cv-btn-row cv-profile-pager">
                    ${page > 1 ? `<a class="cv-btn cv-btn--outline" href="#/profile?page=${page - 1}">Назад</a>` : ""}
                    ${history.length === 20 ? `<a class="cv-btn cv-btn--outline" href="#/profile?page=${page + 1}">Дальше</a>` : ""}
                  </div>
                ` : ""}
              </div>
            </div>
          </section>
        </div>

        <aside class="cv-profile-aside" aria-label="Разряд и спутник">
          ${user.nextRankXp ? `
            <div class="cv-cyber-panel">
              <div class="cv-cyber-panel__body cv-dash-rank">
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
              </div>
            </div>
          ` : ""}

          <div class="cv-cyber-panel">
            <div class="cv-cyber-panel__body">
              <div class="mascot-column"></div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  `, { profile: true, authenticated: true, userName: user.displayName ?? "" });

  const column = root.querySelector(".mascot-column");
  column.replaceChildren(mascot);
  root.dispose = () => mascot.dispose?.();
  return root;
}
