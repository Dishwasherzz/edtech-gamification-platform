import { escapeHtml as e } from "./ui.js";

export function passwordHint(min = 8) {
  return `От ${min} до 128 символов. Нужны строчная и заглавная латинские буквы (a–z, A–Z) и цифра (0–9).`;
}

export function validNewPassword(value, min = 8) {
  return value.length >= min && value.length <= 128 &&
    /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value);
}

export function recoveryHelp(options) {
  const email = options?.supportEmail;
  return email
    ? `Для восстановления доступа напишите в поддержку на <a class="cv-inline-link" href="mailto:${e(encodeURIComponent(email).replace("%40", "@"))}">${e(email)}</a>.`
    : "Для восстановления доступа обратитесь к преподавателю курса.";
}
