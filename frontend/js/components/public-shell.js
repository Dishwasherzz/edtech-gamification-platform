import { element, escapeHtml as e } from "../ui.js";
import { state } from "../state.js";
import { accountLinks } from "../navigation.js";
import { moodAsset, companionCharacter, skinClass } from "../assets.js";

// Both account screens share the same heading, progress strip and illustration footprint.
export function publicAuthHero({ title, id, illustration, width, height, alt, showSteps = true }) {
  return `<section class="cv-hero" aria-labelledby="${e(id)}">
    ${showSteps ? `<ol class="cv-steps" aria-label="Путь к обучению">
      <li class="cv-steps__item cv-steps__item--active" aria-current="step"><b>01</b> Аккаунт</li>
      <li class="cv-steps__item"><b>02</b> Персонаж</li>
      <li class="cv-steps__item"><b>03</b> Обучение</li>
    </ol>` : ""}
    <h1 class="cv-hero__title" id="${e(id)}">${e(title)}</h1>
    <div class="cv-medallion">
      <img class="cv-medallion__ring" src="/assets/public-design/ring.svg" alt="" width="460" height="460">
      <img class="cv-medallion__mascots" src="/assets/public-design/${e(illustration)}" width="${width}" height="${height}" alt="${e(alt)}">
    </div>
  </section>`;
}

// Shared shell from the supplied public-page design. Existing application routes and API stay in use.
export function publicShell(content, {
  registration = false,
  login = false,
  next,
  character = false,
  onboarding = false,
  demo = false,
  instructions = false,
  dashboard = false,
  topics = false,
  profile = false,
  shop = false,
  consent = false,
  settings = false,
  theory = false,
  completion = false,
  authenticated = false,
  userName = "",
  userAvatar = null
} = {}) {
  const isHome = !registration && !login && !character && !demo && !instructions && !topics && !profile && !shop && !consent && !settings && !theory && !completion;
  const memberMode = character || authenticated;
  const links = accountLinks(next);
  const resolvedName = userName || state.user?.displayName || "Профиль";
  const resolvedAvatar = userAvatar ?? (state.user ? moodAsset(companionCharacter(state.user), "calm") : null);
  const menuContent = onboarding
    ? `<div class="cv-menu" id="cv-public-menu"><span class="cv-header__context">Первый запуск</span></div>`
    : memberMode
      ? `<div class="cv-menu" id="cv-public-menu">
          <nav class="cv-menu__nav" aria-label="Основная навигация">
            <a href="#/"${dashboard ? ' aria-current="page"' : ""}>Главная</a>
            <a href="#/topics"${topics || theory ? ' aria-current="page"' : ""}>Темы курса</a>
            ${demo ? `<a href="#/demo" aria-current="page">Пример уровня</a>` : ""}
            <a href="#/instructions"${instructions ? ' aria-current="page"' : ""}>Инструкция</a>
          </nav>
          <div class="cv-menu__auth">
            <a class="cv-chip${shop ? " cv-chip--active" : ""}" href="#/shop"${shop ? ' aria-current="page"' : ""}>Магазин</a>
            <a class="cv-chip cv-chip--accent cv-chip--profile" href="#/profile"${profile ? ' aria-current="page"' : ""}>
              ${resolvedAvatar ? `<img class="cv-chip__avatar ${skinClass(state.user?.characterSkin)}" src="${e(resolvedAvatar)}" alt="" width="24" height="24">` : ""}
              <span>${e(resolvedName)}</span>
            </a>
          </div>
        </div>`
      : `<div class="cv-menu" id="cv-public-menu">
          <nav class="cv-menu__nav" aria-label="Основная навигация">
            <a href="#/"${isHome ? ' aria-current="page"' : ""}>Главная</a>
            <a href="#/demo"${demo ? ' aria-current="page"' : ""}>Пример уровня</a>
            <a href="#/instructions"${instructions ? ' aria-current="page"' : ""}>Инструкция</a>
          </nav>
          <div class="cv-menu__auth">
            <a class="cv-chip" href="${links.login}"${login ? ' aria-current="page"' : ""}>Войти</a>
            <a class="cv-chip cv-chip--accent" href="${links.register}"${registration ? ' aria-current="page"' : ""}>Регистрация</a>
          </div>
        </div>`;

  const footerNav = memberMode
    ? `<a href="#/">Главная</a>
       <a href="#/topics">Темы курса</a>
       <a href="#/instructions">Инструкция</a>`
    : `<a href="#/">Главная</a>
       <a href="#/demo">Пример уровня</a>
       <a href="#/instructions">Инструкция</a>`;

  const root = element(`
    <header class="cv-header">
    <div class="cv-header__frame">
      <a class="cv-logo" href="#/"><img src="/assets/public-design/logo.png" alt="" width="368" height="360"><span>Электротехника</span></a>
      ${onboarding ? "" : `<button class="cv-burger" type="button" aria-expanded="false" aria-controls="cv-public-menu" aria-label="Меню"><span></span><span></span><span></span></button>`}
      ${menuContent}
    </div>
  </header>
    ${content}
    <footer class="cv-footer">
    <div class="cv-footer__frame">
      <div class="cv-footer__col cv-footer__brand">
        <img src="/assets/public-design/logo.png" alt="" width="368" height="360">
        <div>
          <p class="cv-footer__name">Электротехника</p>
          <a class="cv-footer__domain" href="https://cybervolt.red.tpu.ru">cybervolt.red.tpu.ru</a>
        </div>
      </div>
      <nav class="cv-footer__col cv-footer__nav" aria-label="Разделы в подвале">
        ${footerNav}
      </nav>
      <div class="cv-footer__col cv-footer__legal">
        <a href="${links.consent}">Обработка данных</a>
        <p class="cv-footer__copy">© 2026 Электротехника</p>
      </div>
    </div>
  </footer>
  `);
  const pageClass = character
    ? "cv-character-page"
    : registration || login
      ? `cv-register-page${login ? " cv-login-page" : ""}`
      : demo
        ? "cv-demo-page"
        : instructions
          ? "cv-instructions-page"
          : dashboard
            ? "cv-dashboard-page"
            : topics
              ? "cv-topics-page"
              : profile
                ? "cv-profile-page"
                : shop
                  ? "cv-shop-page"
                  : consent
                    ? "cv-consent-page"
                    : settings
                      ? "cv-settings-page"
                      : theory
                        ? "cv-theory-page"
                        : completion
                          ? "cv-completion-page"
                          : "cv-home-page";
  root.className = `public-design ${pageClass}`;
  const burger = root.querySelector(".cv-burger");
  const menu = root.querySelector(".cv-menu");
  if (burger && menu) {
    function setOpen(open) {
      menu.classList.toggle("cv-is-open", open);
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    }
    burger.onclick = () => setOpen(burger.getAttribute("aria-expanded") !== "true");
    menu.addEventListener("click", event => { if (event.target.closest("a")) setOpen(false); });
    root.addEventListener("keydown", event => {
      if (event.key === "Escape" && burger.getAttribute("aria-expanded") === "true") {
        setOpen(false); burger.focus();
      }
    });
  }
  return root;
}

export function publicHome() {
  return publicShell(`<div class="cv-home" data-public-home>
    <section class="cv-hero" aria-labelledby="title">
      <div class="cv-hero__text">
        <h1 class="cv-hero__title" id="title">Электротехника <span>в испытаниях</span></h1>
        <p class="cv-hero__lead">Изучайте схемы, решайте задачи в бою с боссом и принимайте решения в аварийных сценариях.</p>
        <a class="cv-btn cv-btn--primary cv-hero__cta" href="#/auth/register">Начать обучение</a>
      </div>

      <article class="cv-level" id="example" aria-labelledby="level-title">
        <div class="cv-level__body">
          <p class="cv-level__eyebrow">Пример уровня · без входа</p>
          <h2 class="cv-level__title" id="level-title">Постоянный ток</h2>
          <p class="cv-level__task">Вычислите ток в цепи и посмотрите, как ответ влияет на HP&nbsp;босса.</p>

          <div class="cv-level__scene">
            <img class="cv-level__mascot" src="/assets/public-design/mascot-thinking.png" alt="Персонаж курса задумался над задачей" width="200" height="288">
            <div class="cv-level__data">
              <dl class="cv-values">
                <div class="cv-values__item"><dt>Напряжение</dt><dd>12 В</dd></div>
                <div class="cv-values__item"><dt>Сопротивление</dt><dd>6 Ом</dd></div>
              </dl>
              <p class="cv-values__question">I = ? А</p>
            </div>
          </div>

          <div class="cv-hp">
            <span class="cv-hp__label" id="hp-label">HP босса</span>
            <div class="cv-hp__bar" role="meter" aria-labelledby="hp-label" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100">
              <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
            </div>
            <strong class="cv-hp__value">100%</strong>
          </div>

          <a class="cv-btn cv-btn--primary cv-level__button" href="#/demo">Открыть пример</a>
        </div>
      </article>
    </section>

    <section class="cv-route" aria-labelledby="route-title">
      <h2 class="cv-route__title" id="route-title">Маршрут курса</h2>
      <ol class="cv-route__list">
        <li class="cv-step">
          <div class="cv-step__head">
            <span class="cv-step__number">01</span>
            <svg class="cv-step__icon" viewBox="0 0 48 48" aria-hidden="true"><path d="M18 13H7v23h14M30 13h11v23H27M21 29v14M27 32v8"/><path d="M18 8h12v10H18z"/></svg>
          </div>
          <h3>Схемы</h3>
          <p>Изучайте схемы.</p>
          <svg class="cv-step__frame" viewBox="0 0 364 48" preserveAspectRatio="none" aria-hidden="true"><path d="M1 0v24l19 22h75l5-7h128l6 7h111l18-22V0"/></svg>
        </li>
        <li class="cv-step">
          <div class="cv-step__head">
            <span class="cv-step__number">02</span>
            <svg class="cv-step__icon" viewBox="0 0 48 48" aria-hidden="true"><path d="M27 4 11 27h11l-3 17 18-25H26z"/></svg>
          </div>
          <h3>Бой с боссом</h3>
          <p>Решайте задачи в бою с боссом.</p>
          <svg class="cv-step__frame" viewBox="0 0 364 48" preserveAspectRatio="none" aria-hidden="true"><path d="M1 0v24l19 22h75l5-7h128l6 7h111l18-22V0"/></svg>
        </li>
        <li class="cv-step">
          <div class="cv-step__head">
            <span class="cv-step__number">03</span>
            <svg class="cv-step__icon" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 6 44 41H4z"/><path d="M24 19v11M24 35v1"/></svg>
          </div>
          <h3>Аварийные сценарии</h3>
          <p>Принимайте решения в аварийных сценариях.</p>
          <svg class="cv-step__frame" viewBox="0 0 364 48" preserveAspectRatio="none" aria-hidden="true"><path d="M1 0v24l19 22h75l5-7h128l6 7h111l18-22V0"/></svg>
        </li>
      </ol>
    </section>
  </div>`);
}
