import { publicShell } from "../components/public-shell.js";

// Сессия истекла: личные данные и настройки в гостевой оболочке не показываются.
export function renderSessionExpired() {
  return publicShell(`
    <div class="cv-showcase cv-consent-declined">
      <div class="cv-cyber-panel cv-state-card">
        <div class="cv-cyber-panel__body">
          <div class="cv-panel-head">
            <span class="cv-tag cv-tag--pink">Сессия завершилась</span>
          </div>
          <h1 class="cv-panel-title">Войдите заново</h1>
          <p class="cv-page-lead">Доступ к аккаунту закрыт. Для продолжения войдите снова. Текущая попытка не ставится на паузу: её отсчёт идёт на сервере.</p>
          <div class="cv-btn-row">
            <a class="cv-btn cv-btn--primary" href="#/auth">Войти</a>
            <a class="cv-btn cv-btn--outline" href="#/demo">Пример без входа</a>
          </div>
        </div>
      </div>
    </div>
  `, { login: true });
}

// Гость открыл личный раздел: показываем вход, а не содержимое раздела.
export function renderSignInRequired() {
  return publicShell(`
    <div class="cv-showcase cv-consent-declined">
      <div class="cv-cyber-panel cv-state-card">
        <div class="cv-cyber-panel__body">
          <div class="cv-panel-head">
            <span class="cv-tag cv-tag--blue">Требуется вход</span>
          </div>
          <h1 class="cv-panel-title">Нужен вход для обучения</h1>
          <p class="cv-page-lead">Лекции, испытания и личный прогресс доступны после входа. Пример уровня можно посмотреть без аккаунта.</p>
          <div class="cv-btn-row">
            <a class="cv-btn cv-btn--primary" href="#/auth">Войти</a>
            <a class="cv-btn cv-btn--outline" href="#/auth/register">Регистрация</a>
            <a class="cv-inline-link" href="#/demo">Остаться в демо</a>
          </div>
        </div>
      </div>
    </div>
  `, { login: true });
}
