import { api } from "../api.js";
import { state } from "../state.js";
import { escapeHtml as e } from "../ui.js";
import { publicShell } from "../components/public-shell.js";

// Рабочий текст согласия из документа «сбор_данных».
// Реквизиты оператора и сроки хранения резервных копий в нём не выдуманы.
export const fallbackConsent = {
  version: "2026-10-24",
  sections: [
    {
      title: "Оператор и площадка",
      body: "Обработка данных осуществляется в рамках учебного курса «Электротехника» на сайте cybervolt.red.tpu.ru."
    },
    {
      title: "Какие данные обрабатываются",
      body: "Электронная почта, никнейм, учебный прогресс и ответы, баллы опыта (XP), баланс монет, разряд, выбранный персонаж и скины, а также технические cookie-файлы сессии. Пароль хранится только в виде криптографического хэша и недоступен в открытом виде. ФИО, учебная группа, телефон, геолокация и платёжные данные не запрашиваются."
    },
    {
      title: "Цели обработки",
      body: "Регистрация, вход в аккаунт и сохранение сессии; восстановление доступа по электронной почте; сохранение прогресса, открытие тем и начисление наград в рамках курса «Электротехника»; анализ результатов обучения в обезличенном виде для улучшения заданий; защита Сайта от несанкционированного доступа и накрутки результатов."
    },
    {
      title: "Действия с данными и доступ",
      body: "Сбор, запись, систематизация, накопление, хранение, уточнение, извлечение, использование, обезличивание, блокирование, удаление и уничтожение данных с использованием средств автоматизации. Другие пользователи Сайта не видят ваши данные: публичных профилей и рейтингов нет. Передача третьим лицам возможна только в случаях, предусмотренных законом."
    },
    {
      title: "Срок действия и отзыв согласия",
      body: "Согласие действует с момента отметки при регистрации и до достижения целей обработки либо до его отзыва. Данные хранятся, пока существует аккаунт. Согласие можно отозвать в любой момент, удалив аккаунт в разделе «Настройки профиля» (вкладка «Персональные данные»). После отзыва данные удаляются в срок до 30 календарных дней."
    },
    {
      title: "Подтверждение",
      body: "Регистрируясь на Сайте, я подтверждаю, что мне исполнилось 18 лет и что предоставленные мной данные достоверны."
    }
  ]
};

function paragraphs(text) {
  return String(text ?? "")
    .split(/\r?\n\s*\r?\n/)
    .map(block => {
      const trimmed = block.trim();
      if (!trimmed) return "";
      const lines = trimmed.split(/\r?\n/);
      if (lines.length > 1 && /^\d+\.\s+/.test(lines[0])) {
        const heading = lines[0].replace(/^\d+\.\s+/, "");
        const rest = lines.slice(1).map(line => e(line)).join("<br>");
        return `<section class="cv-consent-doc__section"><h2>${e(heading)}</h2><p>${rest}</p></section>`;
      }
      return `<p>${e(trimmed).replace(/\r?\n/g, "<br>")}</p>`;
    })
    .join("");
}

// Документ согласия: серверный текст, если он настроен, иначе рабочий текст.
export async function renderConsent() {
  let version = fallbackConsent.version;
  let body = "";

  try {
    const config = await api.registration();
    if (config?.consent?.text) {
      version = config.consent.version || version;
      body = paragraphs(config.consent.text);
    }
  } catch {
    // Сервер недоступен: показываем рабочий текст без версии оператора.
  }

  if (!body) {
    body = `<div class="cv-consent-doc">
      <p class="cv-consent-doc__meta">Версия ${e(version)}. Условия обработки персональных данных курса «Электротехника».</p>
      ${fallbackConsent.sections.map(section => `
        <section class="cv-consent-doc__section">
          <h2>${e(section.title)}</h2>
          ${paragraphs(section.body)}
        </section>`).join("")}
    </div>`;
  } else {
    body = `<div class="cv-consent-doc">${body}</div>`;
  }

  const actionsHtml = state.isAuth
    ? `<a class="cv-btn cv-btn--primary" href="#/">На главную</a>
       <a class="cv-btn cv-btn--outline" href="#/settings">Настройки</a>`
    : `<a class="cv-btn cv-btn--primary" href="#/auth/register">Вернуться к регистрации</a>
       <a class="cv-btn cv-btn--outline" href="#/demo">Продолжить без аккаунта</a>`;

  return publicShell(`
    <div class="cv-showcase cv-consent-page-main">
      <header class="cv-showcase__top">
        <span class="cv-eyebrow">Документ · версия ${e(version)}</span>
        <h1 class="cv-page-title">Согласие на обработку данных</h1>
        <p class="cv-page-lead">Электротехника · условия обработки данных</p>
      </header>

      <div class="cv-cyber-panel cv-consent-panel">
        <div class="cv-cyber-panel__body">
          ${body}
        </div>
      </div>

      <div class="cv-btn-row cv-consent-actions">
        ${actionsHtml}
      </div>
    </div>
  `, { consent: true, authenticated: state.isAuth, userName: state.user?.displayName ?? "" });
}

// Отказ от согласия: аккаунт не создаётся, форма никуда не отправляется.
export function renderConsentDeclined() {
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
            <a class="cv-btn cv-btn--outline" href="#/auth/register">Вернуться к регистрации</a>
          </div>
        </div>
      </div>
    </div>
  `, { consent: true, authenticated: state.isAuth, userName: state.user?.displayName ?? "" });
}
