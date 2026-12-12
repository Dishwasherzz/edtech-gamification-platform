import { api } from "../api.js";
import { state, refreshProfile } from "../state.js";
import { escapeHtml as e } from "../ui.js";
import { publicShell } from "../components/public-shell.js";

const STEP_FRAME_SVG = `<svg class="cv-step__frame" viewBox="0 0 364 48" preserveAspectRatio="none" aria-hidden="true"><path d="M1 0v24l19 22h75l5-7h128l6 7h111l18-22V0"/></svg>`;

function routeStepCard({ number, iconSvg, title, body }) {
  return `
    <li class="cv-step">
      <div class="cv-step__head">
        <span class="cv-step__number">${e(number)}</span>
        <svg class="cv-step__icon" viewBox="0 0 48 48" aria-hidden="true">${iconSvg}</svg>
      </div>
      <h3>${e(title)}</h3>
      <p>${e(body)}</p>
      ${STEP_FRAME_SVG}
    </li>`;
}

// Пороги разрядов приходят с сервера: список отсортирован по возрастанию.
function rankTable(thresholds, minimums) {
  if (!Array.isArray(thresholds) || !thresholds.length) return "";
  const rows = thresholds.map((threshold, index) => {
    const isMax = index === thresholds.length - 1;
    return `
      <tr>
        <td><span class="cv-rank-badge${isMax ? " cv-rank-badge--max" : ""}">Разряд ${index + 1}</span></td>
        <td class="cv-table-num">${e(threshold)} XP</td>
        <td class="cv-table-muted">${e(minimums?.[index] ?? "—")}</td>
      </tr>`;
  }).join("");

  return `
    <section class="cv-cyber-panel" aria-labelledby="ranks-title">
      <div class="cv-cyber-panel__body">
        <div class="cv-panel-head">
          <span class="cv-tag cv-tag--blue">Прогрессия</span>
          <span class="cv-panel-head__meta">Всего разрядов: ${thresholds.length}</span>
        </div>
        <h3 class="cv-panel-title" id="ranks-title">Таблица разрядов</h3>
        <p>Для нового разряда нужны оба условия. Повторные победы дают опыт, но число пройденных тем не увеличивают.</p>
        <div class="cv-table-wrap">
          <table class="cv-cyber-table">
            <thead>
              <tr><th>Разряд</th><th>Порог опыта</th><th>Разных тем с победой</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    </section>`;
}

export async function renderInstructions() {
  const rules = await api.instructions();
  const guest = !state.isAuth;
  if (!guest) await refreshProfile();

  const root = publicShell(`
    <div class="cv-showcase cv-instructions">
      <section class="cv-inst-hero" aria-labelledby="inst-title">
        <div class="cv-inst-hero__copy">
          <p class="cv-eyebrow">Инструкция · правила и механика</p>
          <h1 class="cv-page-title" id="inst-title">Как устроен <span>учебный курс</span></h1>
          <p class="cv-page-lead">${guest
            ? "Изучайте конспекты со схемами, побеждайте боссов в расчётных задачах и ликвидируйте аварии на время. До регистрации доступен демонстрационный уровень."
            : "Ваш маршрут от первой лекции до завершения курса, наград, скинов и высшего разряда."}</p>

          <ol class="cv-pipeline" aria-label="Этапы прохождения темы">
            <li class="cv-pipeline__item cv-pipeline__item--active"><b>01</b> Лекция</li>
            <li class="cv-pipeline__item"><b>02</b> Испытание</li>
            <li class="cv-pipeline__item"><b>03</b> Следующая тема</li>
          </ol>

          <p class="cv-inst-hero__note">В темах с испытаниями прочитайте лекцию и победите в тесте или аварии. Темы без испытаний завершаются отметкой всех лекций «Прочитано».</p>

          <div class="cv-btn-row">
            ${guest
              ? `<a class="cv-btn cv-btn--primary" href="#/auth/register">Начать обучение</a>
                 <a class="cv-btn cv-btn--outline" href="#/demo">Открыть пример уровня</a>
                 <a class="cv-btn cv-btn--outline" href="#/auth">Войти</a>`
              : `<a class="cv-btn cv-btn--primary" href="#/topics">К темам курса</a>
                 <a class="cv-btn cv-btn--outline" href="#/demo">Пример уровня</a>`}
          </div>
        </div>

        <div class="cv-inst-hero__art" aria-hidden="true">
          <div class="cv-inst-medallion">
            <img class="cv-inst-medallion__ring" src="/assets/public-design/ring.svg" alt="" width="460" height="460">
            <img class="cv-inst-medallion__mascots" src="/assets/public-design/mascots-studying.png" alt="" width="684" height="617">
          </div>
        </div>
      </section>

      <section class="cv-section" aria-labelledby="steps-title">
        <h2 class="cv-section-title" id="steps-title">Маршрут темы</h2>
        <ol class="cv-step-grid">
          ${routeStepCard({
            number: "01",
            iconSvg: '<path d="M18 13H7v23h14M30 13h11v23H27M21 29v14M27 32v8"/><path d="M18 8h12v10H18z"/>',
            title: "Изучить лекцию",
            body: `Прочитайте лекцию в доступной теме и нажмите «Отметить прочитанной». За первую отметку начислится +${rules.lessonXp} XP. Повторная отметка дополнительный опыт не даёт.`
          })}
          ${routeStepCard({
            number: "02",
            iconSvg: '<path d="M27 4 11 27h11l-3 17 18-25H26z"/>',
            title: "Выбрать испытание",
            body: "Для темы доступны «Босс-тест» и «Авария». Одновременно активно одно испытание: завершите или прекратите текущую попытку, чтобы начать другую. Число попыток не ограничено."
          })}
          ${routeStepCard({
            number: "03",
            iconSvg: '<path d="M24 5 8 12v11c0 10.5 6.8 18.8 16 21 9.2-2.2 16-10.5 16-21V12L24 5z"/><path d="m17 24 5 5 9-10"/>',
            title: "Получить результат",
            body: "Победа в любом из режимов завершает тему и открывает следующую. Поражения не уменьшают накопленный XP, монеты и уже достигнутый прогресс."
          })}
        </ol>
      </section>

      <section class="cv-section" aria-labelledby="modes-title">
        <h2 class="cv-section-title" id="modes-title">Режимы испытаний</h2>
        <div class="cv-modes-grid">
          <article class="cv-mode-card cv-mode-card--boss">
            <div class="cv-mode-card__body">
              <div class="cv-panel-head">
                <span class="cv-tag cv-tag--blue">Расчётный режим</span>
                <svg class="cv-mode-card__icon" viewBox="0 0 48 48" aria-hidden="true"><path d="M27 4 11 27h11l-3 17 18-25H26z"/></svg>
              </div>
              <h3>Босс-тест</h3>
              <div class="cv-stat-pills">
                <span>7 вопросов</span>
                <span>45–60 сек / вопрос</span>
                <span>−20% HP за ответ</span>
              </div>
              <ul class="cv-cyber-list">
                <li>До 7 расчётных вопросов по 4 варианта ответа. На каждый вопрос даётся 45–60 секунд.</li>
                <li>Каждый верный ответ снимает 20% HP босса. Пять верных — победа, три ошибки — поражение.</li>
                <li>Истечение времени на вопрос засчитывается как ошибка.</li>
              </ul>
            </div>
          </article>

          <article class="cv-mode-card cv-mode-card--crisis">
            <div class="cv-mode-card__body">
              <div class="cv-panel-head">
                <span class="cv-tag cv-tag--pink">Оперативный режим</span>
                <svg class="cv-mode-card__icon" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 6 44 41H4z"/><path d="M24 19v11M24 35v1"/></svg>
              </div>
              <h3>Авария · QTE</h3>
              <div class="cv-stat-pills">
                <span>4 шага</span>
                <span>60 сек общий таймер</span>
                <span>+10 / −10 сек</span>
              </div>
              <ul class="cv-cyber-list">
                <li>4 последовательных шага по 3 варианта действий. Общий отсчёт 60 секунд после запуска. Вводный экран не расходует игровое время.</li>
                <li>Верный выбор добавляет +10 секунд, неверный отнимает 10 секунд и блокирует ошибочный вариант.</li>
                <li>Третья ошибка или обнуление таймера завершают попытку поражением.</li>
              </ul>
            </div>
          </article>
        </div>
      </section>

      <section class="cv-section" aria-labelledby="rewards-title">
        <h2 class="cv-section-title" id="rewards-title">Разряды и награды</h2>
        <div class="cv-rewards-layout">
          <section class="cv-cyber-panel" aria-labelledby="economy-title">
            <div class="cv-cyber-panel__body">
              <div class="cv-panel-head">
                <span class="cv-tag cv-tag--pink">Начисления</span>
                <span class="cv-panel-head__meta">Серверные правила</span>
              </div>
              <h3 class="cv-panel-title" id="economy-title">Награды за прохождение</h3>

              <div class="cv-reward-cards">
                <div class="cv-reward-tile">
                  <span class="cv-reward-tile__label">Прочтение лекции</span>
                  <strong class="cv-reward-tile__value">+${e(rules.lessonXp)} XP</strong>
                  <span class="cv-reward-tile__note">Один раз за каждую лекцию</span>
                </div>
                <div class="cv-reward-tile">
                  <span class="cv-reward-tile__label">Первая победа в теме</span>
                  <strong class="cv-reward-tile__value">+${e(rules.firstWinXp)} XP · +${e(rules.firstWinCoins)} монет</strong>
                  <span class="cv-reward-tile__note">Открывает следующую тему</span>
                </div>
                <div class="cv-reward-tile">
                  <span class="cv-reward-tile__label">Победа без ошибок</span>
                  <strong class="cv-reward-tile__value">+${e(rules.perfectBonusXp)} XP · +${e(rules.perfectBonusCoins)} монет</strong>
                  <span class="cv-reward-tile__note">Бонус к первой победе</span>
                </div>
                <div class="cv-reward-tile">
                  <span class="cv-reward-tile__label">Повторные победы</span>
                  <strong class="cv-reward-tile__value">+${e(rules.repeatWinXp)} XP · +${e(rules.repeatWinCoins)} монет</strong>
                  <span class="cv-reward-tile__note">За первые ${e(rules.paidRepeatWinLimit)} повтора по теме, далее — 0</span>
                </div>
              </div>

              <p class="cv-small-note">Монеты тратятся на скины в магазине и не влияют на сложность заданий.</p>

              <div class="cv-btn-row">
                ${guest
                  ? `<a class="cv-btn cv-btn--primary" href="#/auth/register">Создать аккаунт</a>
                     <a class="cv-btn cv-btn--outline" href="#/demo">Попробовать пример</a>`
                  : `<a class="cv-btn cv-btn--primary" href="#/topics">Перейти к темам</a>`}
              </div>
            </div>
          </section>

          ${rankTable(rules.rankThresholds, rules.rankTopicMinimums)}
        </div>
      </section>
    </div>
  `, {
    instructions: true,
    authenticated: !guest,
    userName: state.user?.displayName ?? ""
  });

  root.dispose = () => {};
  return root;
}
