import { trialText } from "../markdown.js";
import { escapeHtml as e } from "../ui.js";

// Строка разбора ответа: вопрос, статус, ответ пользователя, ошибки, правильный ответ, объяснение.
// Используется в attempt.js (итог попытки).
export function reviewRow({ position, prompt, isCorrect, timedOut, selectedAnswer, wrongChoices, correctAnswer, explanation }) {
  const mistakes = wrongChoices ?? [];
  const repeatedAnswer = mistakes.length === 1 && mistakes[0] === selectedAnswer;
  const attempted = Boolean(selectedAnswer || mistakes.length);
  const status = isCorrect ? "Верно"
    : timedOut ? "Время истекло"
      : attempted ? "Неверно" : "Шаг не начат";
  const cls = isCorrect ? "strong" : !timedOut && !attempted ? "is-pending" : "";
  return `
    <div class="review-row">
      <h3>${e(position)}. ${trialText(prompt)}</h3>
      <p><span class="status ${cls}">${e(status)}</span></p>
      ${selectedAnswer ? `<p>Твой ответ: ${trialText(selectedAnswer)}</p>` : ""}
      ${mistakes.length && !repeatedAnswer ? `<p>Ошибочные действия: ${mistakes.map(trialText).join("; ")}</p>` : ""}
      <p class="white">Правильный ответ: ${trialText(correctAnswer)}</p>
      <p class="muted">${trialText(explanation)}</p>
    </div>`;
}
