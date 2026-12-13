import { api } from "../api.js";
import { accountLinks } from "../navigation.js";
import { refreshProfile } from "../state.js";
import { errorNotice } from "../ui.js";
import { bindForm } from "./auth-layout.js";
import { publicShell, publicAuthHero } from "../components/public-shell.js";

export function renderAuth(next = "#/") {
  const links = accountLinks(next);
  const root = publicShell(`
    <div class="cv-main">
      ${publicAuthHero({ title: "Вход", id: "login-title", illustration: "mascots-studying.png", width: 684, height: 617,
        alt: "Два персонажа курса изучают электротехнику: девушка читает учебник, парень рассматривает электрическую схему",
        showSteps: false })}

      <section class="cv-panel" aria-label="Войти в профиль">
        <div class="cv-panel__body">
          <div class="cv-tabs">
            <span class="cv-tabs__item cv-tabs__item--active" aria-current="page">Вход</span>
            <a class="cv-tabs__item" href="${links.register}">Регистрация</a>
          </div>
          <div class="cv-register-error">${errorNotice("Не удалось войти")}</div>
          <form class="cv-form" novalidate>
            <fieldset>
              <div class="cv-form__fields">
              <div class="cv-field">
                <label class="cv-field__label" for="email">Электронная почта</label>
                <div class="cv-field__box"><input id="email" name="email" type="email" autocomplete="username" placeholder="name@example.com" maxlength="256"></div>
              </div>
              <div class="cv-field">
                <label class="cv-field__label" for="password">Пароль</label>
                <div class="cv-field__box">
                  <input id="password" name="password" type="password" autocomplete="current-password" placeholder="Введите пароль" maxlength="128">
                  <button class="cv-eye" type="button" data-password-toggle aria-label="Показать символы" aria-pressed="false" aria-controls="password">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
                  </button>
                </div>
              </div>
              <a class="cv-login__forgot" href="${links.forgot}">Забыли пароль?</a>
              <div class="cv-submit"><button class="cv-submit__button" type="submit">Войти</button></div>
              <a class="cv-form__back" href="${links.register}">Создать аккаунт</a>
              </div>
            </fieldset>
          </form>
        </div>
      </section>
    </div>
  `, { login: true, next });

  const reveal = root.querySelector("[data-password-toggle]");
  reveal.onclick = () => {
    const password = root.querySelector('input[name="password"]');
    const visible = password.type !== "text";
    password.type = visible ? "text" : "password";
    reveal.setAttribute("aria-pressed", String(visible));
    reveal.setAttribute("aria-label", visible ? "Скрыть символы" : "Показать символы");
  };

  return bindForm(root, async values => {
    const email = values.get("email").trim();
    const password = values.get("password");
    if (!email) throw new Error("Введите электронную почту.");
    if (!password) throw new Error("Введите пароль.");
    await api.login(email, password);
    await refreshProfile();
    window.location.hash = next;
  });
}
