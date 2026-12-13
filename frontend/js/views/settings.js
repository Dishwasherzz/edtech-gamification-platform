import { showStatus } from "../navigation.js";
import { api } from "../api.js";
import { state, clearSession, refreshProfile, setMascotVisible } from "../state.js";
import { escapeHtml as e, askDialog } from "../ui.js";
import { publicShell } from "../components/public-shell.js";
import { passwordHint, validNewPassword, recoveryHelp } from "../account-ui.js";
import { heroDisplayName } from "../assets.js";

const TABS = [
  { key: "account", label: "Аккаунт" },
  { key: "password", label: "Пароль" },
  { key: "mascot", label: "Спутник" },
  { key: "data", label: "Персональные данные" }
];

const EYE_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`;
const LOCK_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;

function mascotVisibilityNote(visible) {
  return visible
    ? "Включено · подсказки по запросу"
    : "Выключено · курс и награды без изменений. Спутник и его пункт меню скрыты.";
}

export function mascotVisibilityRow(visible) {
  return `<div class="cv-settings-row">
    <div>
      <label class="cv-settings-row__title" for="settings-mascot-visible">Показывать спутника</label>
      <p id="settings-mascot-note" data-mascot-note>${mascotVisibilityNote(visible)}</p>
    </div>
    <span class="cv-switch">
      <input id="settings-mascot-visible" type="checkbox" aria-describedby="settings-mascot-note"
        data-mascot-visible ${visible ? "checked" : ""}>
      <span class="toggle${visible ? " on" : ""}" aria-hidden="true"><span></span></span>
    </span>
  </div>`;
}

export async function renderSettings(tab = "account") {
  const [user, options] = await Promise.all([refreshProfile(), api.registration().catch(() => null)]);
  const minimumLength = options?.minimumPasswordLength ?? 8;
  const active = TABS.some(item => item.key === tab) ? tab : "account";

  const root = publicShell(`
    <div class="cv-showcase cv-settings">
      <header class="cv-showcase__top cv-profile-head">
        <div>
          <span class="cv-eyebrow">Управление аккаунтом</span>
          <h1 class="cv-page-title">Настройки профиля</h1>
          <p class="cv-page-lead" data-tab-label>${e(TABS.find(item => item.key === active).label)}</p>
        </div>
        <div class="cv-btn-row">
          <a class="cv-btn cv-btn--outline" href="#/profile">К профилю</a>
        </div>
      </header>

      <div class="cv-settings-grid">
        <aside class="cv-cyber-panel cv-settings-nav-panel">
          <nav class="cv-cyber-panel__body cv-settings-nav" aria-label="Разделы настроек">
            ${TABS.map(item => `
              <button type="button" class="cv-settings-nav__item${item.key === active ? " is-active" : ""}" data-tab="${item.key}">
                <span>${e(item.label)}</span>
              </button>
            `).join("")}
          </nav>
        </aside>

        <div class="cv-cyber-panel cv-settings-content">
          <div class="cv-cyber-panel__body">
            <section class="cv-settings-panel" data-panel="account" ${active === "account" ? "" : "hidden"}>
              <h2 class="cv-panel-title">Никнейм и почта</h2>
              <p data-error class="cv-shop-notice is-error" role="alert" hidden></p>
              <div class="cv-settings-fields">
                <div class="cv-field">
                  <label class="cv-field__label" for="settings-displayName">Никнейм</label>
                  <div class="cv-field__box">
                    <input id="settings-displayName" name="displayName" type="text" maxlength="20" value="${e(user.displayName)}" autocomplete="nickname" required>
                  </div>
                  <span class="cv-field__hint">От 3 до 20 букв, цифр, дефисов или подчёркиваний.</span>
                </div>
                <div class="cv-field">
                  <label class="cv-field__label" for="settings-email">Электронная почта</label>
                  <div class="cv-field__box cv-field__box--readonly">
                    <input id="settings-email" name="email" type="email" value="${e(user.email ?? "")}" readonly>
                    <span class="cv-field__lock" title="Только для чтения" aria-hidden="true">${LOCK_SVG}</span>
                  </div>
                  <span class="cv-field__hint">Адрес используется для входа. ${options?.passwordRecoveryAvailable
                    ? "На него можно получить ссылку для сброса пароля."
                    : options?.passwordRecoveryAvailable === false ? recoveryHelp(options) : ""}</span>
                </div>
              </div>
              <div class="cv-btn-row">
                <button type="button" class="cv-btn cv-btn--primary" data-save-nickname>Сохранить изменения</button>
              </div>
              <p class="cv-settings-status" data-status role="status"></p>

              <div class="cv-settings-rule"></div>

              <h2 class="cv-panel-title">Персонаж</h2>
              <div class="cv-settings-row">
                <p>Сейчас: ${e(heroDisplayName(user.hero))}. Выбор не меняет задания или награды.</p>
                <a class="cv-inline-link" href="#/character">Сменить персонажа</a>
              </div>

              <div class="cv-settings-rule"></div>

              <h2 class="cv-panel-title">Сессия</h2>
              <div class="cv-settings-row">
                <p>Сохранённый прогресс останется в профиле. Если идёт испытание, его отсчёт не остановится.</p>
                <button type="button" class="cv-btn cv-btn--outline" data-settings-logout>Выйти из аккаунта</button>
              </div>
            </section>

            <section class="cv-settings-panel" data-panel="password" ${active === "password" ? "" : "hidden"}>
              <h2 class="cv-panel-title">Смена пароля</h2>
              <p data-error class="cv-shop-notice is-error" role="alert" hidden></p>
              <div class="cv-settings-fields">
                <div class="cv-field">
                  <label class="cv-field__label" for="settings-currentPassword">Текущий пароль</label>
                  <div class="cv-field__box">
                    <input id="settings-currentPassword" name="currentPassword" type="password" maxlength="128" autocomplete="current-password" required>
                    <button type="button" class="cv-eye" data-reveal aria-label="Показать символы" aria-pressed="false" aria-controls="settings-currentPassword">${EYE_SVG}</button>
                  </div>
                  <span class="cv-field__hint" data-hint="currentPassword"></span>
                </div>
                <div class="cv-field">
                  <label class="cv-field__label" for="settings-newPassword">Новый пароль</label>
                  <div class="cv-field__box">
                    <input id="settings-newPassword" name="newPassword" type="password" maxlength="128" autocomplete="new-password" required>
                    <button type="button" class="cv-eye" data-reveal aria-label="Показать символы" aria-pressed="false" aria-controls="settings-newPassword">${EYE_SVG}</button>
                  </div>
                  <span class="cv-field__hint" data-hint="newPassword">${passwordHint(minimumLength)}</span>
                </div>
              </div>
              <div class="cv-btn-row">
                <button type="button" class="cv-btn cv-btn--primary" data-save-password>Сохранить пароль</button>
              </div>
              <p class="cv-settings-status" data-status role="status"></p>
            </section>

            <section class="cv-settings-panel" data-panel="mascot" ${active === "mascot" ? "" : "hidden"}>
              <h2 class="cv-panel-title">Видимость спутника</h2>
              <p data-error class="cv-shop-notice is-error" role="alert" hidden></p>
              ${mascotVisibilityRow(state.mascotVisible)}

              <div class="cv-settings-rule"></div>

              <h2 class="cv-panel-title">Персонаж</h2>
              <div class="cv-settings-row">
                <p>Внешность не меняет механику курса. Сейчас: ${e(heroDisplayName(user.hero))}.</p>
                <a class="cv-inline-link" href="#/character">Сменить персонажа</a>
              </div>
            </section>

            <section class="cv-settings-panel" data-panel="data" ${active === "data" ? "" : "hidden"}>
              <h2 class="cv-panel-title">Персональные данные</h2>
              <p class="cv-settings-desc">Сведения об аккаунте и прохождении курса не видны другим пользователям.</p>
              <div class="cv-settings-row">
                <p>Прочитать согласие на обработку данных.</p>
                <a class="cv-inline-link" href="#/consent">Читать согласие</a>
              </div>
              <div class="cv-settings-row">
                <p>Отзыв согласия — это удаление аккаунта: доступ, история испытаний и накопленный прогресс будут утрачены.</p>
                <span class="cv-tag cv-tag--muted">Отзыв через удаление</span>
              </div>

              <div class="cv-settings-rule"></div>

              <h2 class="cv-panel-title">Удаление аккаунта</h2>
              <p class="cv-settings-desc">После подтверждения доступ и сохранённый прогресс будут утрачены.</p>
              <div class="cv-btn-row">
                <button type="button" class="cv-btn cv-btn--primary" data-delete aria-expanded="false" aria-controls="delete-account">Удалить аккаунт</button>
              </div>

              <form id="delete-account" class="cv-danger-zone" data-delete-panel hidden novalidate>
                <h3>Удалить аккаунт?</h3>
                <p>Вы потеряете доступ к аккаунту, истории испытаний и накопленному прогрессу. Отменить удаление после подтверждения нельзя.</p>
                <div class="cv-field">
                  <label class="cv-field__label" for="settings-deletePassword">Пароль</label>
                  <div class="cv-field__box">
                    <input id="settings-deletePassword" name="deletePassword" type="password" required aria-describedby="delete-hint" maxlength="128" autocomplete="current-password">
                    <button type="button" class="cv-eye" data-reveal aria-label="Показать символы" aria-pressed="false" aria-controls="settings-deletePassword">${EYE_SVG}</button>
                  </div>
                  <span class="cv-field__hint" id="delete-hint" role="alert" data-hint="deletePassword"></span>
                </div>
                <div class="cv-btn-row">
                  <button type="submit" class="cv-btn cv-btn--primary" data-delete-confirm>Подтвердить удаление</button>
                  <button type="button" class="cv-btn cv-btn--outline" data-delete-cancel>Отмена</button>
                </div>
              </form>
            </section>
          </div>
        </div>
      </div>
    </div>
  `, { settings: true, authenticated: true, userName: user.displayName ?? "" });

  /* --- Переключение разделов ---------------------------------------- */
  root.querySelectorAll("[data-tab]").forEach(button => {
    button.onclick = () => {
      const key = button.dataset.tab;
      if (key !== "data" && !deletePanel.hidden) closeDeletion();
      root.querySelectorAll("[data-tab]").forEach(other => other.classList.toggle("is-active", other === button));
      root.querySelectorAll("[data-panel]").forEach(section => { section.hidden = section.dataset.panel !== key; });
      const subtitle = root.querySelector("[data-tab-label]");
      if (subtitle) subtitle.textContent = TABS.find(item => item.key === key).label;
      history.replaceState(null, "", `#/settings?tab=${key}`);
    };
  });

  /* --- Аккаунт ------------------------------------------------------ */
  const nicknameButton = root.querySelector("[data-save-nickname]");
  nicknameButton.onclick = async () => {
    const form = root.querySelector("[data-panel='account']");
    const input = form.querySelector("input[name='displayName']");
    const status = form.querySelector("[data-status]");
    const error = form.querySelector("[data-error]");
    error.hidden = true;
    status.textContent = "";
    nicknameButton.disabled = true;
    try {
      await api.updateNickname(input.value.trim());
      const updated = await refreshProfile();
      const headerName = root.querySelector(".cv-chip--profile span");
      if (headerName) headerName.textContent = updated.displayName || "Профиль";
      status.textContent = "Никнейм сохранён. Изменение появится в профиле.";
    } catch (problem) {
      error.textContent = problem.message;
      error.hidden = false;
    } finally {
      nicknameButton.disabled = false;
    }
  };

  const logoutButton = root.querySelector("[data-settings-logout]");
  if (logoutButton) {
    logoutButton.onclick = async () => {
      const answer = await askDialog({
        title: "Выйти из аккаунта?",
        body: "<p>Сохранённый прогресс останется в профиле. Если идёт испытание, его отсчёт не остановится.</p>",
        actions: [
          { label: "Выйти", value: "logout", kind: "is-error" },
          { label: "Остаться", value: "stay", kind: "outline" }
        ]
      });
      if (answer !== "logout") return;
      const form = root.querySelector("[data-panel='account']");
      const error = form.querySelector("[data-error]");
      error.hidden = true;
      logoutButton.disabled = true;
      try {
        await api.logout();
        clearSession();
        window.location.hash = "#/";
      } catch (problem) {
        error.textContent = problem.message;
        error.hidden = false;
        logoutButton.disabled = false;
      }
    };
  }

  /* --- Пароль ------------------------------------------------------- */
  root.querySelectorAll("[data-reveal]").forEach(button => {
    button.onclick = event => {
      event.preventDefault();
      const input = button.parentElement.querySelector("input");
      const shown = input.type === "text";
      input.type = shown ? "password" : "text";
      button.setAttribute("aria-pressed", String(!shown));
      button.setAttribute("aria-label", shown ? "Показать символы" : "Скрыть символы");
    };
  });

  const passwordButton = root.querySelector("[data-save-password]");
  passwordButton.onclick = async () => {
    const form = root.querySelector("[data-panel='password']");
    const current = form.querySelector("input[name='currentPassword']").value;
    const next = form.querySelector("input[name='newPassword']").value;
    const status = form.querySelector("[data-status]");
    const error = form.querySelector("[data-error]");
    const hint = form.querySelector("[data-hint='currentPassword']");
    const newHint = form.querySelector("[data-hint='newPassword']");
    newHint.textContent = passwordHint(minimumLength);
    newHint.classList.remove("is-error");
    error.hidden = true;
    status.textContent = "";
    hint.textContent = "";
    hint.classList.remove("is-error");

    if (!current) { hint.textContent = "Введите текущий пароль."; hint.classList.add("is-error"); return; }
    if (!validNewPassword(next, minimumLength)) {
      newHint.classList.add("is-error");
      form.querySelector("[name=newPassword]").focus();
      return;
    }
    if (current === next) {
      newHint.textContent = "Новый пароль должен отличаться от текущего.";
      newHint.classList.add("is-error");
      return;
    }

    passwordButton.disabled = true;
    try {
      await api.updatePassword(current, next);
      form.querySelectorAll("input").forEach(input => { input.value = ""; });
      status.textContent = "Пароль изменён. Используйте новый пароль для входа.";
    } catch (problem) {
      error.textContent = problem.message;
      error.hidden = false;
    } finally {
      passwordButton.disabled = false;
    }
  };

  /* --- Спутник ------------------------------------------------------ */
  const visibleBox = root.querySelector("[data-mascot-visible]");
  const toggle = root.querySelector(".toggle");
  visibleBox.onchange = () => {
    setMascotVisible(visibleBox.checked);
    toggle.classList.toggle("on", visibleBox.checked);
    root.querySelector("[data-mascot-note]").textContent = mascotVisibilityNote(visibleBox.checked);
  };

  /* --- Удаление аккаунта -------------------------------------------- */
  const deleteButton = root.querySelector("[data-delete]");
  const deletePanel = root.querySelector("[data-delete-panel]");
  const passwordInput = deletePanel.querySelector("[name='deletePassword']");
  const hint = deletePanel.querySelector("[data-hint='deletePassword']");
  const confirm = deletePanel.querySelector("[data-delete-confirm]");
  const cancel = deletePanel.querySelector("[data-delete-cancel]");

  function feedback(message = "") {
    hint.textContent = message;
    hint.classList.toggle("is-error", Boolean(message));
    passwordInput.setAttribute("aria-invalid", String(Boolean(message)));
    if (message) passwordInput.focus();
  }

  function closeDeletion() {
    deletePanel.reset();
    passwordInput.type = "password";
    const reveal = deletePanel.querySelector("[data-reveal]");
    reveal.setAttribute("aria-pressed", "false");
    reveal.setAttribute("aria-label", "Показать символы");
    feedback();
    deletePanel.hidden = true;
    deleteButton.hidden = false;
    deleteButton.setAttribute("aria-expanded", "false");
  }

  deleteButton.onclick = () => {
    deleteButton.hidden = true;
    deleteButton.setAttribute("aria-expanded", "true");
    deletePanel.hidden = false;
    passwordInput.focus();
  };
  cancel.onclick = () => {
    closeDeletion();
    deleteButton.focus();
  };
  passwordInput.oninput = () => feedback();
  deletePanel.onsubmit = async event => {
    event.preventDefault();
    if (confirm.disabled) return;
    if (!passwordInput.value) return feedback("Для удаления аккаунта введите пароль.");
    confirm.disabled = cancel.disabled = true;
    passwordInput.readOnly = true;
    try {
      await api.deleteAccount(passwordInput.value);
      closeDeletion();
      clearSession();
      showStatus("account/deleted");
    } catch (problem) {
      passwordInput.value = "";
      feedback(problem.status === 429
        ? "Слишком много запросов. Повторите попытку через несколько минут."
        : problem.message);
    } finally {
      confirm.disabled = cancel.disabled = false;
      passwordInput.readOnly = false;
    }
  };

  return root;
}

// Запрос на удаление принят: аккаунт и сессия завершены.
export function renderAccountDeleted() {
  return publicShell(`
    <div class="cv-showcase cv-consent-declined">
      <div class="cv-cyber-panel cv-state-card">
        <div class="cv-cyber-panel__body">
          <div class="cv-panel-head">
            <span class="cv-tag cv-tag--blue">Аккаунт удалён</span>
          </div>
          <h1 class="cv-panel-title">Удаление аккаунта</h1>
          <p class="cv-page-lead">Доступ закрыт. Профиль, история испытаний и прогресс удалены из приложения.</p>
          <div class="cv-btn-row">
            <a class="cv-btn cv-btn--primary" href="#/">На главную</a>
          </div>
        </div>
      </div>
    </div>
  `, { settings: true, authenticated: false });
}
