import { accountLinks, showStatus, withLoginDestination } from "../navigation.js";
import { passwordHint, validNewPassword, recoveryHelp } from "../account-ui.js";
import { api } from "../api.js";
import { element, errorNotice } from "../ui.js";
import { bindForm } from "./auth-layout.js";
import { publicShell, publicAuthHero } from "../components/public-shell.js";

const EYE_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`;

function bindPasswordToggle(root) {
  const reveal = root.querySelector("[data-password-toggle]");
  if (!reveal) return;
  reveal.onclick = () => {
    const password = root.querySelector('input[name="newPassword"]');
    const visible = password.type !== "text";
    password.type = visible ? "text" : "password";
    reveal.setAttribute("aria-pressed", String(visible));
    reveal.setAttribute("aria-label", visible ? "Скрыть символы" : "Показать символы");
  };
}

// Запрос письма со ссылкой для смены пароля.
export async function renderForgot(next) {
  const links = accountLinks(next);
  const options = await api.registration().catch(() => null);
  if (options?.passwordRecoveryAvailable === false) {
    return publicShell(`<div class="cv-showcase cv-consent-declined"><section class="cv-cyber-panel cv-state-card">
      <div class="cv-cyber-panel__body">
        <h1 class="cv-page-title">Сброс пароля временно недоступен</h1>
        <p>Отправка писем отключена. ${recoveryHelp(options)}</p>
        <p>Если помните пароль и уже вошли в аккаунт, его можно сменить в настройках профиля.</p>
        <a class="cv-btn cv-btn--primary" href="${links.login}">Вернуться ко входу</a>
      </div></section></div>`, { login: true, next });
  }
  const root = publicShell(`
    <div class="cv-main">
      ${publicAuthHero({
        title: "Восстановление",
        id: "forgot-title",
        illustration: "mascots-studying.png",
        width: 684,
        height: 617,
        alt: "Два персонажа курса изучают электротехнику",
        showSteps: false
      })}

      <section class="cv-panel" aria-label="Восстановление доступа">
        <div class="cv-panel__body">
          <div class="cv-tabs">
            <a class="cv-tabs__item" href="${links.login}">Вход</a>
            <a class="cv-tabs__item" href="${links.register}">Регистрация</a>
          </div>
          <div class="cv-register-error">${errorNotice("Не удалось отправить ссылку")}</div>
          <form class="cv-form" novalidate>
            <fieldset>
              <div class="cv-form__fields">
                <div class="cv-field">
                  <label class="cv-field__label" for="forgot-email">Электронная почта</label>
                  <div class="cv-field__box">
                    <input id="forgot-email" name="email" type="email" autocomplete="email" placeholder="name@example.com" maxlength="256">
                  </div>
                  <p class="cv-field__hint">Укажите почту, с которой регистрировались.</p>
                </div>
                <div class="cv-submit">
                  <button class="cv-submit__button" type="submit">Отправить ссылку</button>
                </div>
                <a class="cv-form__back" href="${links.login}">Вернуться ко входу</a>
              </div>
            </fieldset>
          </form>
        </div>
      </section>
    </div>
  `, { login: true, next });

  return bindForm(root, async values => {
    const email = values.get("email").trim();
    if (!email) throw new Error("Введите электронную почту.");
    await api.forgotPassword(email);
    showStatus("auth/recovery/sent", next);
  });
}

// Письмо отправлено. Ответ не раскрывает, зарегистрирован ли адрес.
export function renderRecoverySent(next) {
  const links = accountLinks(next);
  return publicShell(`
    <div class="cv-showcase cv-consent-declined">
      <div class="cv-cyber-panel cv-state-card">
        <div class="cv-cyber-panel__body">
          <div class="cv-panel-head">
            <span class="cv-tag cv-tag--blue">Восстановление</span>
          </div>
          <h1 class="cv-panel-title">Проверьте почту</h1>
          <p class="cv-page-lead">Если на этот адрес зарегистрирован аккаунт, придёт письмо со ссылкой для смены пароля. Проверьте также папку «Спам».</p>
          <div class="cv-btn-row">
            <a class="cv-btn cv-btn--primary" href="${links.login}">Ко входу</a>
            <a class="cv-btn cv-btn--outline" href="${links.forgot}">Отправить ещё раз</a>
          </div>
        </div>
      </div>
    </div>
  `, { login: true, next });
}

// Новый пароль по ссылке из письма.
export function renderReset(userId, token, next) {
  const links = accountLinks(next);
  if (!userId || !token) {
    window.location.hash = withLoginDestination("#/auth/reset/invalid", next);
    return element("");
  }

  const root = publicShell(`
    <div class="cv-main">
      ${publicAuthHero({
        title: "Новый пароль",
        id: "reset-title",
        illustration: "mascots-studying.png",
        width: 684,
        height: 617,
        alt: "Два персонажа курса изучают электротехнику",
        showSteps: false
      })}

      <section class="cv-panel" aria-label="Новый пароль">
        <div class="cv-panel__body">
          <div class="cv-tabs">
            <a class="cv-tabs__item" href="${links.login}">Вход</a>
            <a class="cv-tabs__item" href="${links.register}">Регистрация</a>
          </div>
          <div class="cv-register-error">${errorNotice("Не удалось сохранить пароль")}</div>
          <form class="cv-form" novalidate>
            <fieldset>
              <div class="cv-form__fields">
                <div class="cv-field">
                  <label class="cv-field__label" for="reset-newPassword">Новый пароль</label>
                  <div class="cv-field__box">
                    <input id="reset-newPassword" name="newPassword" type="password" autocomplete="new-password" placeholder="Введите пароль" maxlength="128" required>
                    <button class="cv-eye" type="button" data-password-toggle aria-label="Показать символы" aria-pressed="false" aria-controls="reset-newPassword">${EYE_SVG}</button>
                  </div>
                  <p class="cv-field__hint">${passwordHint()}</p>
                </div>
                <div class="cv-submit">
                  <button class="cv-submit__button" type="submit">Сохранить пароль</button>
                </div>
                <a class="cv-form__back" href="${links.login}">Вернуться ко входу</a>
              </div>
            </fieldset>
          </form>
        </div>
      </section>
    </div>
  `, { login: true, next });

  bindPasswordToggle(root);

  return bindForm(root, async values => {
    if (!validNewPassword(values.get("newPassword"))) throw new Error(passwordHint());
    try {
      await api.resetPassword(userId, token, values.get("newPassword"));
    } catch (error) {
      if (error.errors?.token) {
        window.location.hash = withLoginDestination("#/auth/reset/invalid", next);
        return;
      }
      throw error;
    }
    showStatus("auth/reset/done", next);
  });
}

export function renderResetDone(next) {
  const links = accountLinks(next);
  return publicShell(`
    <div class="cv-showcase cv-consent-declined">
      <div class="cv-cyber-panel cv-state-card">
        <div class="cv-cyber-panel__body">
          <div class="cv-panel-head">
            <span class="cv-tag cv-tag--blue">Готово</span>
          </div>
          <h1 class="cv-panel-title">Пароль изменён</h1>
          <p class="cv-page-lead">Используйте новый пароль для входа в аккаунт.</p>
          <div class="cv-btn-row">
            <a class="cv-btn cv-btn--primary" href="${links.login}">Перейти ко входу</a>
          </div>
        </div>
      </div>
    </div>
  `, { login: true, next });
}

export async function renderResetInvalid(next) {
  const options = await api.registration().catch(() => null);
  return publicShell(resetInvalidContent(options, next), { login: true, next });
}

export function resetInvalidContent(options, next) {
  const links = accountLinks(next);
  const recoveryOff = options?.passwordRecoveryAvailable === false;
  return `
    <div class="cv-showcase cv-consent-declined">
      <div class="cv-cyber-panel cv-state-card">
        <div class="cv-cyber-panel__body">
          <div class="cv-panel-head">
            <span class="cv-tag cv-tag--pink">Ошибка ссылки</span>
          </div>
          <h1 class="cv-panel-title">Ссылка недействительна</h1>
          <p class="cv-page-lead">Текущая ссылка уже использована или срок её действия истёк.</p>
          ${recoveryOff ? `<p>Отправка писем отключена. ${recoveryHelp(options)}</p>` : ""}
          <div class="cv-btn-row">
            ${recoveryOff ? "" : `<a class="cv-btn cv-btn--primary" href="${links.forgot}">${options?.passwordRecoveryAvailable ? "Запросить ссылку" : "Как восстановить доступ"}</a>`}
            <a class="cv-btn ${recoveryOff ? "cv-btn--primary" : "cv-btn--outline"}" href="${links.login}">Войти</a>
          </div>
        </div>
      </div>
    </div>
  `;
}
