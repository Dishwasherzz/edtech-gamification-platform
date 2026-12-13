import { api } from "../api.js";
import { accountLinks } from "../navigation.js";
import { state } from "../state.js";
import { escapeHtml as e } from "../ui.js";
import { publicShell } from "../components/public-shell.js";

export function consentDocument(consent) {
  if (!consent?.text || !consent.version) {
    return '<p role="alert">Текст согласия временно недоступен. Попробуйте открыть его позже.</p>';
  }
  return `<div class="cv-consent-doc">
    <p class="cv-consent-doc__meta">Редакция ${e(consent.version)}</p>
    ${paragraphs(consent.text)}
  </div>`;
}

function paragraphs(text) {
  return String(text ?? "")
    .split(/\r?\n\s*\r?\n/)
    .map(block => {
      const trimmed = block.trim();
      if (!trimmed) return "";
      const lines = trimmed.split(/\r?\n/);
      if (lines.length > 1 && /^\d+\.\s+/.test(lines[0])) {
        const heading = lines[0].replace(/^\d+\.\s+/, "");
        const items = lines.slice(1);
        const rest = items.length > 1
          ? `<ul>${items.map(line => `<li>${e(line)}</li>`).join("")}</ul>`
          : `<p>${e(items[0])}</p>`;
        return `<section class="cv-consent-doc__section"><h2>${e(heading)}</h2>${rest}</section>`;
      }
      return `<p>${e(trimmed).replace(/\r?\n/g, "<br>")}</p>`;
    })
    .join("");
}

export async function renderConsent(next) {
  const config = await api.registration().catch(() => null);
  const actionsHtml = state.isAuth
    ? `<a class="cv-btn cv-btn--primary" href="#/">На главную</a>
       <a class="cv-btn cv-btn--outline" href="#/settings">Настройки</a>`
    : `<a class="cv-btn cv-btn--primary" href="${accountLinks(next).register}">Вернуться к регистрации</a>
       <a class="cv-btn cv-btn--outline" href="#/demo">Продолжить без аккаунта</a>`;

  return publicShell(`
    <div class="cv-showcase cv-consent-page-main">
      <header class="cv-showcase__top">
        <span class="cv-eyebrow">Условия регистрации</span>
        <h1 class="cv-page-title">Согласие на обработку данных</h1>
        <p class="cv-page-lead">Электротехника · условия обработки данных</p>
      </header>

      <div class="cv-cyber-panel cv-consent-panel">
        <div class="cv-cyber-panel__body">
          ${consentDocument(config?.consent)}
        </div>
      </div>

      <div class="cv-btn-row cv-consent-actions">
        ${actionsHtml}
      </div>
    </div>
  `, { consent: true, next, authenticated: state.isAuth, userName: state.user?.displayName ?? "" });
}

// Отказ от согласия: аккаунт не создаётся, форма никуда не отправляется.
export function renderConsentDeclined(next) {
  return publicShell(`
    <div class="cv-showcase cv-consent-declined">
      <div class="cv-cyber-panel cv-state-card">
        <div class="cv-cyber-panel__body">
          <div class="cv-panel-head">
            <span class="cv-tag cv-tag--pink">Согласие не предоставлено</span>
          </div>
          <h1 class="cv-panel-title">Аккаунт не создан</h1>
          <p class="cv-page-lead">Регистрация не отправлена. Данные формы не передаются. Отказ не закрывает бесплатный демо-маршрут: пример уровня доступен без входа.</p>
          <div class="cv-btn-row">
            <a class="cv-btn cv-btn--primary" href="#/demo">Открыть пример</a>
            <a class="cv-btn cv-btn--outline" href="${accountLinks(next).register}">Вернуться к регистрации</a>
          </div>
        </div>
      </div>
    </div>
  `, { consent: true, next, authenticated: state.isAuth, userName: state.user?.displayName ?? "" });
}
