import { api } from "../api.js";
import { refreshProfile } from "../state.js";
import { escapeHtml as e, askDialog, errorNotice } from "../ui.js";
import { authLayout, field, passwordField, consentField, bindForm } from "./auth-layout.js";
import { buttonAction } from "../components/button.js";

export async function renderRegister() {
  const config = await api.registration();
  const consent = config.consent ?? null;
  const consentRequired = Boolean(config.requiresConsent);
  const consentDisabled = !consent;
  const unavailable = config.canRegister === false || (consentRequired && consentDisabled);

  const root = authLayout({
    pageTitle: "Регистрация",
    panelTitle: "Создать профиль",
    story: "Сохраните прогресс курса и выберите персонажа.",
    steps: ["Аккаунт", "Персонаж", "Обучение"],
    tabs: `<a href="#/auth">Вход</a><span class="selected">Регистрация</span>`,
    formHtml: `
      ${errorNotice("Регистрация не завершена")}

      ${unavailable ? `<div class="notice error">Регистрация временно недоступна: сервер не настроен на работу с согласием.</div>` : ""}

      <form novalidate>
        <fieldset>
          ${field({
            label: "Электронная почта",
            name: "email",
            type: "email",
            autocomplete: "email",
            placeholder: "name@example.com",
            max: 256
          })}
          ${field({
            label: "Никнейм",
            name: "displayName",
            autocomplete: "nickname",
            placeholder: "Имя в курсе",
            max: 20,
            hint: "ФИО и учебная группа не нужны."
          })}
          ${passwordField({
            label: "Пароль",
            name: "password",
            autocomplete: "new-password",
            placeholder: "Введите пароль",
            hint: `От ${config.minimumPasswordLength ?? 8} символов, строчная и заглавная буквы, цифра.`
          })}

          ${consentField({
            hint: consentDisabled
              ? "Согласие сейчас не настроено на сервере: отметка не требуется для регистрации."
              : consentRequired
                ? "Отметьте согласие, чтобы продолжить."
                : "Отметка желательна, но сервер её не требует."
          })}



          ${buttonAction({ label: "Создать аккаунт", type: "submit", kind: unavailable || consentRequired ? "is-disabled" : "", disabled: unavailable || consentRequired })}
        </fieldset>
      </form>
    `,
    altHtml: `<a class="link action-link" href="#/auth">Вернуться ко входу</a>`,
  });

  const checkbox = root.querySelector('input[name="consent"]');
  const hint = root.querySelector("[data-consent-hint]");
  const submit = root.querySelector('button[type="submit"]');
  const checkRow = root.querySelector(".check-row");

  // F16 fix: открывать текст согласия в диалоге, чтобы не потерять заполненные поля формы.
  const consentLink = root.querySelector('.consent .link.action-link[href="#/consent"]');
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
        hint.textContent = "Отметка желательна, но сервер её не требует.";
      }
      submit.disabled = unavailable || (consentRequired && !checkbox.checked);
      submit.classList.toggle("is-disabled", submit.disabled);
      hint.classList.remove("error");
      checkRow?.classList.remove("check-error");
    };
    if (checkbox.checked) checkbox.onchange();
  }

  return bindForm(root, async values => {
    if (unavailable) throw new Error("Регистрация временно недоступна.");
    if (consentRequired && !values.get("consent")) {
      hint.textContent = "Отметьте согласие, чтобы продолжить.";
      hint.classList.add("error");
      checkRow?.classList.add("check-error");
      throw new Error("Отметьте согласие на обработку персональных данных.");
    }

    const email = values.get("email").trim();
    const password = values.get("password");
    const displayName = values.get("displayName").trim();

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
