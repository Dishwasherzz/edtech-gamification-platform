import { companionCharacter, moodAsset, skinClass } from "../assets.js";
import { state } from "../state.js";
import { escapeHtml as e } from "../ui.js";
import { publicShell } from "../components/public-shell.js";

// Демонстрационный уровень: показывает механику босса без аккаунта, прогресса и начислений.
const DEMO = {
  title: "Закон Ома",
  bossName: "ДРОССЕЛЬ ОМ-3000",
  values: [
    { label: "Напряжение", value: "12 В" },
    { label: "Сопротивление", value: "6 Ом" }
  ],
  prompt: "Напряжение — 12 В, сопротивление — 6 Ом. Чему равна сила тока в цепи?",
  options: [
    { key: "А", text: "1 А" },
    { key: "Б", text: "2 А", correct: true },
    { key: "В", text: "6 А" },
    { key: "Г", text: "12 А" }
  ],
  explanation: "Ток равен 2 А: I = U / R = 12 / 6. Верный ответ снимает 20% HP босса."
};

export function renderDemo() {
  const guest = !state.isAuth;
  const character = companionCharacter(state.user);
  const portrait = guest ? "/assets/public-design/mascot-thinking.png" : moodAsset(character, "focus");
  const segments = Array.from({ length: 10 }, (_, index) => `<i data-hp-seg="${index}"></i>`).join("");

  const root = publicShell(`
    <div class="cv-showcase cv-demo">
      <div class="cv-showcase__top">
        <a class="cv-back" href="#/">← На главную</a>
        <p class="cv-eyebrow">Пример уровня · ${guest ? "без входа и наград" : "без сохранения результата и наград"}</p>
        <h1 class="cv-page-title" id="demo-title">Постоянный ток: <span>${e(DEMO.title)}</span></h1>
        <p class="cv-page-lead">Вычислите силу тока в цепи и посмотрите, как ответ влияет на щит босса в боевом испытании.</p>
      </div>

      <div class="cv-demo__grid">
        <section class="cv-cyber-panel" aria-labelledby="demo-task-title">
          <div class="cv-cyber-panel__body">
            <div class="cv-panel-head">
              <span class="cv-tag cv-tag--pink">Тест · Бой с боссом</span>
              <span class="cv-panel-head__meta">Демо-задача 01</span>
            </div>
            <h2 class="cv-panel-title" id="demo-task-title">${e(DEMO.title)}</h2>

            <div class="cv-demo__scene" aria-label="Пример цепи: напряжение 12 вольт и сопротивление 6 ом">
              <img class="cv-demo__mascot ${guest ? "" : skinClass(state.user?.characterSkin)}" src="${e(portrait)}" alt="Спутник" width="200" height="288">
              <div class="cv-demo__circuit">
                <dl class="cv-circuit-values">
                  ${DEMO.values.map(item => `
                    <div class="cv-circuit-values__item">
                      <dt>${e(item.label)}</dt>
                      <dd>${e(item.value)}</dd>
                    </div>`).join("")}
                </dl>
                <p class="cv-circuit-target" data-target>I = ? А</p>
              </div>
            </div>

            <p class="cv-demo__prompt">${e(DEMO.prompt)}</p>

            <div class="cv-demo__answers">
              ${DEMO.options.map(option => `
                <button type="button" class="cv-answer" data-option="${e(option.key)}">
                  <span class="cv-answer__key">${e(option.key)}</span>
                  <span class="cv-answer__text">${e(option.text)}</span>
                </button>`).join("")}
            </div>

            <div class="cv-demo__feedback-wrap" data-feedback-box hidden>
              <p class="cv-demo__feedback" data-feedback role="status"></p>
              <button type="button" class="cv-reset-btn" data-reset>Попробовать ещё раз</button>
            </div>
          </div>
        </section>

        <aside class="cv-boss-card" aria-labelledby="demo-boss-title">
          <div class="cv-boss-card__body">
            <p class="cv-boss-card__eyebrow">Демо-показатели · противник</p>
            <div class="cv-boss-card__head">
              <h2 class="cv-boss-card__title" id="demo-boss-title">${e(DEMO.bossName)}</h2>
              <span class="cv-boss-card__icon" aria-hidden="true">
                <svg viewBox="0 0 48 48"><path d="M27 4 11 27h11l-3 17 18-25H26z"/></svg>
              </span>
            </div>

            <div class="cv-hp cv-demo__hp">
              <div class="cv-demo__hp-top">
                <span class="cv-hp__label" id="demo-hp-label">HP босса</span>
                <strong class="cv-hp__value" data-hp>100%</strong>
              </div>
              <div class="cv-hp__bar" role="progressbar" aria-labelledby="demo-hp-label" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100">
                ${segments}
              </div>
            </div>

            <dl class="cv-metrics">
              <div class="cv-metrics__row"><dt>Верный ответ</dt><dd>−20% HP</dd></div>
              <div class="cv-metrics__row"><dt>Для победы в курсе</dt><dd>5 верных</dd></div>
              <div class="cv-metrics__row"><dt>Лимит ошибок</dt><dd>3 ошибки</dd></div>
            </dl>

            <p class="cv-boss-card__note">Демо не записывается в прогресс и не начисляет XP или монеты.</p>

            <div class="cv-boss-card__actions">
              <button type="button" class="cv-btn cv-btn--blue cv-btn--full" data-reveal>Показать ответ</button>
              ${guest
                ? `<a class="cv-btn cv-btn--primary cv-btn--full" href="#/auth/register">Начать обучение</a>`
                : `<a class="cv-btn cv-btn--primary cv-btn--full" href="#/topics">Перейти к темам курса</a>`}
              <a class="cv-inline-link" href="#/instructions">Как устроен весь курс →</a>
            </div>
          </div>
        </aside>
      </div>
    </div>
  `, {
    demo: true,
    authenticated: !guest,
    userName: state.user?.displayName ?? ""
  });

  const feedbackBox = root.querySelector("[data-feedback-box]");
  const feedback = root.querySelector("[data-feedback]");
  const target = root.querySelector("[data-target]");
  const hpValue = root.querySelector("[data-hp]");
  const hpBar = root.querySelector('[role="progressbar"]');
  const hpSegments = root.querySelectorAll("[data-hp-seg]");
  const reveal = root.querySelector("[data-reveal]");
  const reset = root.querySelector("[data-reset]");

  const mascot = root.querySelector(".cv-demo__mascot");
  function setMood(mood) {
    if (!guest) mascot.src = moodAsset(character, mood);
  }

  let answered = false;
  let mistakes = 0;

  function syncHp(hp) {
    hpValue.textContent = `${hp}%`;
    hpBar.setAttribute("aria-valuenow", String(hp));
    const activeSegments = Math.round(hp / 10);
    hpSegments.forEach((seg, index) => {
      seg.classList.toggle("is-depleted", index >= activeSegments);
    });
  }

  function showAnswer(selected) {
    if (answered) return;
    const correct = Boolean(selected?.correct);

    setMood(correct ? "joy" : selected ? "surprise" : "support");
    if (selected && !correct) {
      const button = root.querySelector(`[data-option="${CSS.escape(selected.key)}"]`);
      if (button && !button.disabled) {
        button.disabled = true;
        button.classList.add("wrong");
        const badge = document.createElement("span");
        badge.className = "cv-answer__result cv-answer__result--wrong answer-result";
        badge.textContent = "Ошибка";
        button.append(badge);
      }
      mistakes++;
      if (mistakes === 3) {
        showAnswer(null);
        feedbackBox.classList.add("is-wrong");
        feedback.textContent = "Три ошибки. Попытка завершена. " + DEMO.explanation;
        return;
      }
      syncHp(100);
      feedbackBox.hidden = false;
      feedbackBox.classList.remove("is-correct");
      feedbackBox.classList.add("is-wrong");
      feedback.textContent = "Неверно — HP босса осталось прежним. Попробуйте другой вариант или нажмите «Показать ответ».";
      return;
    }

    answered = true;

    root.querySelectorAll("[data-option]").forEach(button => {
      const option = DEMO.options.find(item => item.key === button.dataset.option);
      button.disabled = true;
      button.classList.toggle("correct", Boolean(option.correct));
      if (option.correct && !button.querySelector(".answer-result")) {
        const badge = document.createElement("span");
        badge.className = "cv-answer__result answer-result";
        badge.textContent = "Верно";
        button.append(badge);
      }
    });

    const hp = correct ? 80 : 100;
    syncHp(hp);
    target.textContent = "I = 2 А";
    target.classList.add("is-solved");

    feedbackBox.hidden = false;
    feedbackBox.classList.toggle("is-correct", correct);
    feedbackBox.classList.remove("is-wrong");
    feedback.textContent = selected
      ? "Верно! " + DEMO.explanation
      : "Решение показано. " + DEMO.explanation;

    reveal.disabled = true;
    reveal.textContent = "Ответ показан";
  }

  function resetDemo() {
    setMood("focus");
    answered = false;
    mistakes = 0;
    root.querySelectorAll("[data-option]").forEach(button => {
      button.disabled = false;
      button.classList.remove("correct", "wrong");
      button.querySelector(".answer-result")?.remove();
    });
    syncHp(100);
    target.textContent = "I = ? А";
    target.classList.remove("is-solved");
    feedback.textContent = "";
    feedbackBox.hidden = true;
    feedbackBox.classList.remove("is-correct", "is-wrong");
    reveal.disabled = false;
    reveal.textContent = "Показать ответ";
  }

  root.querySelectorAll("[data-option]").forEach(button => {
    button.onclick = () => showAnswer(DEMO.options.find(item => item.key === button.dataset.option));
  });
  reveal.onclick = () => showAnswer(null);
  reset.onclick = resetDemo;

  return root;
}
