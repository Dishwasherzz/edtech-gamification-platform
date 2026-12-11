import { api } from "../api.js";
import { refreshProfile } from "../state.js";
import { element, escapeHtml as e, render, progressBar, modeName, statusName, mascotEventName, askDialog } from "../ui.js";
import { mascotMini, moodForEvent } from "../mascot.js";
import { characterByAssetKey, companionCharacter } from "../assets.js";
import { rewardStat } from "../components/reward-stat.js";
import { reviewRow } from "../components/review-row.js";
import { answerButton } from "../components/answer.js";
import { pageHead } from "../components/page-head.js";
import { panel } from "../components/panel.js";
import { backLink } from "../components/back-link.js";
import { buttonEdge, buttonAction, buttonLink } from "../components/button.js";

function illustration(key) {
  // Локальная векторная схема: без внешних ресурсов и пользовательской разметки.
  const symbol = key === "panel" ? "▣" : key === "cable" ? "⌁" : "Ω";
  return `<div class="circuit-art" aria-label="Виртуальная электрическая цепь"><span>＋</span><i></i><strong>${symbol}</strong><i></i><span>−</span></div>`;
}

export async function renderAttempt(id) {
  let data = await api.attempt(id);
  // Портрет спутника соответствует выбранному герою, а не маскоту по умолчанию.
  const user = await refreshProfile().catch(() => null);
  // Персонаж испытания: сервер может назначить другого героя, иначе берём выбор игрока.
  const character = characterByAssetKey(data.mascot?.character?.assetKey)
    ?? characterByAssetKey(data.characterSkin?.assetKey)
    ?? companionCharacter(user);
  const root = element(`<div data-main></div>`);
  const main = root.querySelector("[data-main]");
  let disposed = false;
  let busy = false;
  let pollingBusy = false;
  let sending = false;
  let lastCorrect = null;
  let offset = Date.parse(data.serverNow) - Date.now();
  let pending = null;
  let errorMessage = "";
  let feedback = "";
  let offline = false;
  let restored = false;
  let coursePercent = null;

  // Процент курса нужен только на экране итога: считаем его один раз.
  async function loadCoursePercent() {
    if (coursePercent !== null) return coursePercent;
    // Даже при недоступном каталоге результат должен оставаться на экране.
    coursePercent = undefined;
    try {
      const courses = await api.courses();
      for (const course of courses) {
        const topics = await api.topics(course.id);
        if (topics.some(topic => topic.id === data.topicId)) { coursePercent = course.progressPercent; break; }
      }
    } catch {
      // Прогресс курса не критичен для показа итога.
    }
    return coursePercent;
  }

  // Спутник во время испытания — короткой строкой в блоке босса, как в макете.
  const mascot = mascotMini({
    label: "Спутник · Идёт испытание",
    character,
    mood: "focus"
  });

  // Итог попытки: отдельные события для победы, повтора и поражения.
  function outcomeEvent() {
    if (data.status === "Passed") {
      if (data.completedCourseId) return "Курс завершён";
      if (data.reward && data.reward.isFirstPass === false) return "Повтор завершён";
      return "Тема пройдена";
    }
    if (data.status === "Failed" || data.status === "Abandoned") return "Попытка завершена";
    return "Готов к занятию";
  }

  function accept(next) {
    const prevQuestionId = data?.currentQuestion?.id;
    data = next;
    offset = Date.parse(next.serverNow) - Date.now();
    if (next.feedback) {
      feedback = next.mode === "Boss" && next.currentQuestion?.id && next.currentQuestion.id !== prevQuestionId
        ? `Предыдущий ответ: ${next.feedback.message}`
        : next.feedback.message;
      lastCorrect = next.feedback.isCorrect ?? null;
    } else if (next.currentQuestion?.id !== prevQuestionId) {
      feedback = "";
    }
    if (pending && (data.status !== "Active" || data.currentQuestion?.id !== pending.questionId ||
        data.currentQuestion.options.some(option => option.id === pending.optionId && option.isDisabled))) pending = null;
    if (data.mascot) {
      mascot.update({
        label: `Спутник · ${mascotEventName(data.mascot.event)}`,
        character,
        mood: moodForEvent(data.mascot.event)
      });
    }
  }

  function connectionNotice() {
    if (!offline) return "";
    return `<div class="notice error">
      <h3>Связь прервалась</h3>
      <p>Не удалось подтвердить ответ. Время попытки продолжает идти. После восстановления связи проверим, успел ли сервер принять ответ.</p>
      <div class="actions">${buttonAction({ label: "Проверить связь", kind: "outline", dataset: { reconnect: "" } })}<a class="link action-link" href="#/">На главную</a></div>
    </div>`;
  }

  function draw() {
    if (disposed) return;
    if (data.status !== "Active") {
      // Итог попытки: спутник реагирует на результат — радость или поддержка.
      const outcome = outcomeEvent();
      mascot.update({ label: `Спутник · ${outcome}`, character });
      render(main, `
        ${restored ? `<div class="notice info">Попытка восстановлена. Предыдущий ответ учтён.</div>` : ""}
        ${panel({ className: "result", children: `
          <span class="eyebrow">${e(modeName(data.mode))}</span>
          <h1>${e(statusName(data.status))}</h1>
          <h2>${e(data.topicTitle)}</h2>
          <div class="pet-slot" data-pet-slot></div>
          <p class="muted">Верных: ${data.correctAnswers}. Ошибок: ${data.errors}.</p>
          <p class="muted">${data.finishReason === "TimeExpired" ? "Время истекло." : data.finishReason === "ThreeErrors" ? "Допущены три ошибки." : data.finishReason === "Abandoned" ? "Попытка прекращена." : ""}</p>

          ${data.reward ? `<div class="reward-grid">
              ${rewardStat({ label: "Опыт", value: `+${data.reward.xp}` })}
              ${rewardStat({ label: "Монеты", value: `+${data.reward.coins}` })}
              ${rewardStat({ label: "Прогресс курса", value: coursePercent == null ? "—" : `${coursePercent}%` })}
            </div>
            <p class="small" style="margin-top:12px">${data.reward.isFirstPass ? "Первая победа по теме" : "Повторная победа"}${data.reward.perfectBonus ? " · Бонус без ошибок" : ""}</p>
            ${data.reward.repeatLimitReached ? '<p class="small">Лимит наград за повторы в этой теме исчерпан.</p>' : ""}
            ${data.reward.newRank ? `<p class="small">Новый разряд: ${data.reward.newRank}.</p>` : ""}`
            : `<p class="muted">Награды не начислены. Опыт, монеты и ранее пройденные темы сохранены.</p>`}

          <div class="actions">
            ${data.nextTopicId ? buttonLink({ href: `#/topic/${e(data.nextTopicId)}`, label: "К следующей теме" }) : ""}
            ${data.completedCourseId ? buttonLink({ href: `#/completion/${e(data.completedCourseId)}`, label: "Курс завершён" }) : ""}
            ${buttonLink({ href: "#/topics", label: "К темам курса", kind: "outline" })}
            <a class="link action-link" href="#/topic/${e(data.topicId)}">Повторить теорию / выбрать испытание</a>
            ${buttonAction({ label: "Попробовать снова", kind: "outline", dataset: { retry: "" } })}
          </div>
          <p data-error class="error" role="alert"></p>
        ` })}

        ${panel({ title: data.mode === "Crisis" ? "Правильная последовательность" : "Разбор ответов", children: `
          ${(data.review || []).map(item => reviewRow({
            position: item.position,
            prompt: item.prompt,
            isCorrect: item.isCorrect,
            timedOut: item.timedOut,
            selectedAnswer: item.selectedAnswer,
            wrongChoices: item.wrongChoices,
            correctAnswer: item.correctAnswer,
            explanation: item.explanation
          })).join("") || `<p class="muted">Разбор появится после завершения попытки.</p>`}
        ` })}
`);
      const retry = main.querySelector("[data-retry]");
      const resultSlot = main.querySelector("[data-pet-slot]");
      if (resultSlot) resultSlot.replaceChildren(mascot);
      if (retry) {
        retry.onclick = async event => {
          const button = event.currentTarget;
          button.disabled = true;
          try { const next = await api.start(data.assessmentId); window.location.hash = `#/attempt/${next.id}`; }
          catch (error) { main.querySelector("[data-error]").textContent = error.message; button.disabled = false; }
        };
      }
      if (coursePercent === null) {
        loadCoursePercent().then(() => { if (!disposed) draw(); });
      }
      return;
    }

    if (data.isReady) {
      render(main, `
        ${connectionNotice()}
        ${backLink({ href: `#/topic/${e(data.topicId)}`, label: "К теме" })}
        ${panel({
          children: `
            <span class="eyebrow">Авария · виртуальный стенд</span>
            <h1>${e(data.scenario.title)}</h1>
            ${illustration(data.scenario.illustrationKey)}
            <p class="muted">${e(data.scenario.introduction)}</p>
            <div class="actions">
              ${buttonAction({ label: "Начать отсчёт", kind: busy ? "is-disabled" : "", disabled: busy, dataset: { begin: "" } })}
              ${buttonAction({ label: "Отменить подготовку", kind: "outline", dataset: { abandon: "" } })}
            </div>
            <p class="error" data-error role="alert">${e(errorMessage)}</p>
          `
        })}`);
      main.querySelector("[data-begin]").onclick = async () => {
        if (busy || disposed) return;
        busy = true; draw();
        try { accept(await api.begin(id)); errorMessage = ""; offline = false; }
        catch (error) { errorMessage = error.message; }
        finally { busy = false; draw(); }
      };
    } else {
      const question = data.currentQuestion;
      const isBoss = data.mode === "Boss";
      render(main, `
        ${connectionNotice()}
        ${restored ? `<div class="notice info">Попытка восстановлена. Продолжите с вопроса ${question?.position ?? 1}. Состояние и оставшееся время получены от сервера.</div>` : ""}

        ${pageHead({ title: data.topicTitle, eyebrow: modeName(data.mode) })}

        <div class="timer-hud">
          ${isBoss ? `
            <div>
              <span class="hud-label">HP босса</span>
              <strong class="hud-value">${data.bossHpRemaining}%</strong>
              ${progressBar(data.bossHpRemaining, "Здоровье босса")}
            </div>
            <div><span class="hud-label">Вопрос</span><strong class="hud-value">${question.position} / ${data.questionCount}</strong></div>
            <div><span class="hud-label">Ошибки</span><strong class="hud-value">${data.errors} / 3</strong></div>
            <div><span class="hud-label">На вопрос</span><strong class="hud-value" data-timer>00:00</strong></div>`
          : `
            <div>
              <span class="hud-label">До замыкания</span>
              <strong class="hud-value" data-timer>00:00</strong>
              <div data-timer-bar>${progressBar(Math.max(0, Math.min(100, Math.round((Date.parse(data.expiresAt) - (Date.now() + offset)) / 600))), "Обратный отсчёт")}</div>
            </div>
            <div><span class="hud-label">Шаг</span><strong class="hud-value">${question.position} / ${data.questionCount}</strong></div>
            <div><span class="hud-label">Ошибки</span><strong class="hud-value">${data.errors} / 3</strong></div>
            <div><span class="hud-label">Верные шаги</span><strong class="hud-value">${data.correctAnswers} / ${data.questionCount}</strong></div>`}
        </div>

        <div class="battle-grid">
          ${panel({ className: `${isBoss ? "" : `crisis intensity-${data.errors}`}`, children: `
            <h2>${isBoss ? "Состояние босса" : "Состояние установки"}</h2>
            ${isBoss
              ? `<div class="media-placeholder large"><span>${e(data.bossName)}</span></div>
                 <p class="muted">Каждый верный ответ снимает 20% HP.</p>
                 <div class="actions" data-pet-slot></div>`
              : `<div class="media-placeholder large" aria-hidden="true">${illustration(data.scenario.illustrationKey)}</div>
                 <p class="muted small">${e(data.scenario.title)}</p>
                 <p class="muted">${e(data.scenario.introduction)}</p>
                 <p class="muted">${lastCorrect !== null
                   ? lastCorrect ? "Верно! Переходите к следующему шагу." : "Неверно. Выберите другое действие."
                   : data.errors ? "В модели нарастает перегрузка. Выберите другое действие." : "Состояние модели стабильно."}</p>
                 <div class="actions" data-pet-slot></div>`}
          ` })}

          ${panel({ title: question.prompt, children: `
            <div class="answers">${question.options.map(option => answerButton({ option, disabled: pending || sending })).join("")}</div>
            <p class="feedback" role="status">${e(feedback)}</p>
            <p class="error" data-error role="alert">${e(errorMessage)}</p>
            ${sending
              ? `<p class="small muted" role="status">Отправка ответа…</p>`
              : (pending ? buttonAction({ label: "Повторить отправку ответа", kind: "outline", dataset: { resend: "" } }) : "")}
            <button class="text-button" data-abandon>Прекратить попытку</button>
          ` })}
        </div>`);
      const petSlot = main.querySelector("[data-pet-slot]");
      if (petSlot) petSlot.replaceChildren(mascot);
      main.querySelectorAll("[data-option]").forEach(button => {
        button.onclick = () => {
          if (sending || pending) return;
          pending = { questionId: data.currentQuestion.id, optionId: button.dataset.option, requestId: crypto.randomUUID() };
          sendPending();
        };
      });
      main.querySelector("[data-resend]")?.addEventListener("click", sendPending);
      tick();
    }

    const reconnect = main.querySelector("[data-reconnect]");
    if (reconnect) {
      reconnect.onclick = async () => {
        reconnect.disabled = true;
        try { accept(await api.attempt(id)); offline = false; restored = true; errorMessage = ""; }
        catch (error) { errorMessage = error.message; }
        finally { reconnect.disabled = false; draw(); }
      };
    }

    const abandon = main.querySelector("[data-abandon]");
    if (abandon) {
      abandon.onclick = async () => {
        if (busy || disposed) return;
        const answer = await askDialog({
          title: "Завершить попытку без награды?",
          body: "<p>Текущее испытание будет прекращено. Опыт, монеты и ранее пройденные темы сохранятся.</p>",
          actions: [
            { label: "Прекратить попытку", value: "abandon", kind: "is-error" },
            { label: "Продолжить испытание", value: "stay", kind: "outline" }
          ]
        });
        if (answer !== "abandon" || busy || disposed) return;
        busy = true;
        try { accept(await api.abandon(id)); }
        catch (error) { errorMessage = error.message; }
        finally { busy = false; draw(); }
      };
    }
  }

  async function sendPending() {
    if (sending || !pending || disposed) return;
    sending = true; draw();
    const answer = pending;
    try {
      accept(await api.answer(id, answer.questionId, answer.optionId, answer.requestId));
      pending = null; errorMessage = ""; offline = false;
      if (data.status !== "Active") await refreshProfile();
    } catch (error) {
      errorMessage = error.message;
      offline = error.status === undefined;
      if (error.status && error.status < 500) pending = null;
    }
    finally { sending = false; draw(); }
  }

  function tick() {
    const timer = main.querySelector("[data-timer]");
    if (!timer) return;
    const msRemaining = Date.parse(data.expiresAt) - (Date.now() + offset);
    const remaining = Math.max(0, Math.ceil(msRemaining / 1000));
    timer.textContent = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;
    timer.classList.toggle("urgent", remaining <= 10);
    const timerBar = main.querySelector("[data-timer-bar]");
    if (timerBar) {
      const percent = Math.max(0, Math.min(100, Math.round(msRemaining / 600)));
      const bar = timerBar.querySelector('[role="progressbar"]');
      const fill = timerBar.querySelector(".bar-fill");
      if (bar) bar.setAttribute("aria-valuenow", String(percent));
      if (fill) fill.style.width = `${percent}%`;
    }
  }

  async function poll() {
    if (busy || sending || pollingBusy || disposed || data.status !== "Active") return;
    pollingBusy = true;
    try {
      const next = await api.attempt(id);
      if (busy || sending || disposed) return;
      const changed = next.status !== data.status || next.currentQuestion?.id !== data.currentQuestion?.id ||
        next.errors !== data.errors || next.isReady !== data.isReady || next.expiresAt !== data.expiresAt ||
        !!errorMessage || offline;
      accept(next); errorMessage = "";
      if (offline) restored = true;
      offline = false;
      if (next.status !== "Active") await refreshProfile().catch(() => null);
      if (changed) draw();
    } catch (error) {
      if (busy || sending || disposed) return;
      errorMessage = error.message;
      offline = true;
      const target = main.querySelector("[data-error]");
      if (target) target.textContent = errorMessage;
      draw();
    }
    finally { pollingBusy = false; }
  }

  draw();
  const timer = window.setInterval(tick, 200);
  const polling = window.setInterval(poll, 1500);
  root.dispose = () => { disposed = true; clearInterval(timer); clearInterval(polling); mascot.dispose?.(); };
  return root;
}
