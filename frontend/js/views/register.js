import { api } from "../api.js";
import { refreshProfile } from "../state.js";
import { escapeHtml as e, askDialog, errorNotice } from "../ui.js";
import { bindForm } from "./auth-layout.js";
import { publicShell, publicAuthHero } from "../components/public-shell.js";

export async function renderRegister() {
  const config = await api.registration();
  const consent = config.consent ?? null;
  const consentRequired = Boolean(config.requiresConsent);
  const consentDisabled = !consent;
  const unavailable = config.canRegister === false || (consentRequired && consentDisabled);

  const root = publicShell(`
    <div class="cv-main">
      ${publicAuthHero({ title: "Регистрация", id: "registration-title", illustration: "mascots.png", width: 596, height: 616,
        alt: "Два персонажа курса: девушка с розовой косой и парень в капюшоне с механической рукой" })}

      <section class="cv-panel" aria-label="Форма регистрации">
        <div class="cv-panel__body">
          <div class="cv-tabs">
            <a class="cv-tabs__item" href="#/auth">Вход</a>
            <span class="cv-tabs__item cv-tabs__item--active" aria-current="page">Регистрация</span>
          </div>
          <div class="cv-register-error">${errorNotice("Регистрация не завершена")}</div>
          ${unavailable ? `<p class="cv-unavailable" role="alert">Регистрация временно недоступна: сервер не настроен на работу с согласием.</p>` : ""}
          <form class="cv-form" novalidate>
            <fieldset>
              <div class="cv-form__fields">
              <div class="cv-field">
                <label class="cv-field__label" for="email">Электронная почта</label>
                <div class="cv-field__box"><input id="email" name="email" type="email" autocomplete="email" placeholder="name@example.com" maxlength="256"></div>
              </div>
              <div class="cv-field">
                <label class="cv-field__label" for="displayName">Никнейм</label>
                <div class="cv-field__box"><input id="displayName" name="displayName" type="text" autocomplete="nickname" placeholder="Имя в курсе" aria-describedby="displayName-hint" maxlength="20"></div>
                <p class="cv-field__hint" id="displayName-hint">ФИО и учебная группа не нужны</p>
              </div>
              <div class="cv-field">
                <label class="cv-field__label" for="password">Пароль</label>
                <div class="cv-field__box">
                  <input id="password" name="password" type="password" autocomplete="new-password" placeholder="Введите пароль" aria-describedby="password-hint" maxlength="128">
                  <button class="cv-eye" type="button" data-password-toggle aria-label="Показать символы" aria-pressed="false" aria-controls="password">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
                  </button>
                </div>
                <p class="cv-field__hint" id="password-hint">От ${config.minimumPasswordLength ?? 8} символов, строчная и заглавная буквы, цифра.</p>
              </div>
              <div class="cv-consent">
                <label class="cv-consent__label">
                  <input id="consent" name="consent" type="checkbox" value="yes" aria-describedby="consent-hint"${consentRequired ? " required" : ""}>
                  <span>Я даю согласие на обработку персональных данных</span>
                </label>
                <div class="cv-consent__links">
                  <a href="#/consent" data-consent-link>Прочитать согласие</a>
                  <button type="button" data-why>Зачем нужно согласие</button>
                </div>
              </div>
              <div class="cv-submit">
                <button class="cv-submit__button" type="submit"${unavailable || consentRequired ? " disabled" : ""}>Создать аккаунт</button>
                <p class="cv-submit__hint" id="consent-hint" data-consent-hint role="status">${consentDisabled
                  ? "Текст согласия сейчас недоступен."
                  : consentRequired ? "Отметьте согласие, чтобы продолжить" : "Отметка подтверждает согласие на обработку персональных данных."}</p>
              </div>
              </div>
            </fieldset>
          </form>
        </div>
      </section>
    </div>
  `, { registration: true });

  const checkbox = root.querySelector('input[name="consent"]');
  const hint = root.querySelector("[data-consent-hint]");
  const submit = root.querySelector('button[type="submit"]');
  const checkRow = root.querySelector(".cv-consent__label");
  const reveal = root.querySelector("[data-password-toggle]");
  reveal.onclick = () => {
    const password = root.querySelector('input[name="password"]');
    const visible = password.type !== "text";
    password.type = visible ? "text" : "password";
    reveal.setAttribute("aria-pressed", String(visible));
    reveal.setAttribute("aria-label", visible ? "Скрыть символы" : "Показать символы");
  };

  // F16 fix: открывать текст согласия в диалоге, чтобы не потерять заполненные поля формы.
  const consentLink = root.querySelector("[data-consent-link]");
  if (consentLink) {
    consentLink.onclick = async event => {
      event.preventDefault();
      try {
        const config = await api.registration();
        const consent = config.consent;
        let body = "";
        if (consent?.text) {
          body = consent.text.split(/\r?\n\s*\r?\n/).map(block => `<p>${e(block.trim())}</p>`).join("");
        } else {
          body = "<p>Рабочий текст согласия. Полный текст требует подтверждения оператором.</p>";
        }
        await askDialog({
          title: "Согласие на обработку персональных данных",
          body,
          actions: [{ label: "Понятно", value: "ok", kind: "" }]
        });
      } catch (error) {
        await askDialog({
          title: "Согласие на обработку персональных данных",
          body: "<p>Не удалось загрузить текст согласия. Попробуйте позже.</p>",
          actions: [{ label: "ОК", value: "ok", kind: "" }]
        });
      }
    };
  }

  root.querySelector("[data-why]").onclick = () => askDialog({
    title: "Зачем нужно согласие",
    body: "<p>Аккаунт хранит почту, никнейм и данные о прохождении курса: прочитанные лекции, пройденные темы, историю попыток, ответы в испытаниях, XP, монеты и разряд.</p><p>Без согласия аккаунт не создаётся. Пример уровня доступен без регистрации.</p>",
    actions: [{ label: "Понятно", value: "ok", kind: "" }]
  });

  if (consentDisabled) {
    checkbox.checked = false;
    checkbox.disabled = true;
  } else {
    checkbox.onchange = () => {
      if (consentRequired) {
        submit.disabled = !checkbox.checked;
        hint.textContent = checkbox.checked ? "Согласие отмечено." : "Отметьте согласие, чтобы продолжить.";
      } else {
        hint.textContent = checkbox.checked ? "Согласие отмечено." : "Отметка подтверждает согласие на обработку персональных данных.";
      }
      submit.disabled = unavailable || (consentRequired && !checkbox.checked);
      submit.classList.toggle("is-disabled", submit.disabled);
      hint.classList.remove("error");
      checkRow?.classList.remove("cv-check-error");
    };
    if (checkbox.checked) checkbox.onchange();
  }

  return bindForm(root, async values => {
    if (unavailable) throw new Error("Регистрация временно недоступна.");
    if (consentRequired && !values.get("consent")) {
      hint.textContent = "Отметьте согласие, чтобы продолжить.";
      hint.classList.add("error");
      checkRow?.classList.add("cv-check-error");
      throw new Error("Отметьте согласие на обработку персональных данных.");
    }

    const email = values.get("email").trim();
    const password = values.get("password");
    const displayName = values.get("displayName").trim();
    const minLen = config.minimumPasswordLength ?? 8;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Введите корректную электронную почту.");
    }
    if (displayName.length < 3 || displayName.length > 20) {
      throw new Error("Никнейм должен содержать от 3 до 20 символов.");
    }
    if (password.length < minLen || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
      throw new Error(`Пароль должен быть от ${minLen} символов и содержать строчную и заглавную буквы и цифру.`);
    }

    // Персонажа выбирают на отдельной странице после регистрации.
    const payload = { email, password, displayName };
    if (!consentDisabled && values.get("consent")) {
      payload.acceptConsent = true;
      payload.consentVersion = consent.version;
    }

    await api.register(payload);
    await refreshProfile();
    window.location.hash = "#/character?first=1";
  });
}
