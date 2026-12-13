import { accountLinks, allowRoute, loginDestination } from "./navigation.js";
import { resolveCourseRoute } from "./course-links.js";
import { renderDashboard, renderGuestGate } from "./views/dashboard.js";
import { renderProfile } from "./views/profile.js";
import { renderAuth } from "./views/auth.js";
import { renderRegister } from "./views/register.js";
import { renderSettings, renderAccountDeleted } from "./views/settings.js";
import { renderTopic, renderLockedTopic, renderLesson, renderAssessmentBrief, renderAssessmentSelect } from "./views/theory.js";
import { renderAttempt } from "./views/attempt.js";
import { renderInstructions } from "./views/instructions.js";
import { renderTopics } from "./views/topics.js";
import { renderConsent, renderConsentDeclined } from "./views/consent.js";
import { renderForgot, renderRecoverySent, renderReset, renderResetDone, renderResetInvalid } from "./views/recovery.js";
import { renderCharacter } from "./views/character.js";
import { renderShop } from "./views/shop.js";
import { renderCompletion } from "./views/completion.js";
import { renderDemo } from "./views/demo.js";
import { renderSessionExpired } from "./views/session.js";
import { state, setContext } from "./state.js";
import { render } from "./ui.js";
import { publicShell } from "./components/public-shell.js";

let version = 0;
let dispose = () => {};

// Эти разделы доступны без входа: демо, инструкция, согласие и формы аккаунта.
const PUBLIC_ROOTS = new Set(["", "auth", "instructions", "demo", "consent", "session"]);
const KNOWN_ROOTS = new Set([
  "", "auth", "settings", "profile", "topic", "lesson", "attempt",
  "instructions", "topics", "consent", "character", "shop", "completion",
  "demo", "session", "account"
]);

function renderNotFound() {
  return publicShell(`
    <div class="cv-showcase cv-consent-declined">
      <div class="cv-cyber-panel cv-state-card">
        <div class="cv-cyber-panel__body">
          <div class="cv-panel-head">
            <span class="cv-tag cv-tag--pink">404</span>
          </div>
          <h1 class="cv-panel-title">Страница не найдена</h1>
          <p class="cv-page-lead">Запрошенный адрес не существует или был перемещён.</p>
          <div class="cv-btn-row">
            <a class="cv-btn cv-btn--primary" href="#/">На главную</a>
            ${state.isAuth
              ? `<a class="cv-btn cv-btn--outline" href="#/topics">К темам курса</a>`
              : `<a class="cv-btn cv-btn--outline" href="#/demo">Пример уровня</a>`}
          </div>
        </div>
      </div>
    </div>
  `, { authenticated: state.isAuth, userName: state.user?.displayName ?? "" });
}

// Название раздела для шапки и сайдбара.
const SECTIONS = {
  "": "Главная",
  "demo": "Пример уровня",
  "topics": "Темы курса",
  "instructions": "Инструкция",
  "profile": "Профиль",
  "settings": "Профиль",
  "character": "Профиль",
  "shop": "Магазин",
  "completion": "Профиль",
  "topic": "Тема",
  "lesson": "Лекция",
  "attempt": "Испытание"
};
const PROFILE_SECTIONS = new Set(["profile", "settings", "character", "completion"]);

// Активный пункт меню подчёркивается розовым, как в макете.
function markActiveNav(hash) {
  const [path, query] = hash.replace(/^#\/?/, "").split("?");
  const current = path.split("?")[0];
  // Первый запуск: отдельная подпись в шапке и без основной навигации.
  const onboarding = current === "character" && /(^|&)first=1(&|$)/.test(query ?? "");
  document.body.classList.toggle("is-onboarding", onboarding);

  document.querySelectorAll(".navigation a").forEach(link => {
    const target = link.getAttribute("href").replace(/^#\/?/, "").split("?")[0];
    const root = current.split("/")[0];
    const guestGate = !state.isAuth && !PUBLIC_ROOTS.has(root);
    // На страницах аккаунта и под завесой для гостя подсвечена главная — как в макете.
    const active = target === current || (guestGate && target === "") ||
      (root === "auth" && target === "");
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  document.querySelectorAll(".side-item[data-side]").forEach(item => {
    const side = item.dataset.side;
    const currentRoot = current.split("/")[0];
    // Вложенные учебные страницы относятся к разделу «Темы курса».
    const navRoot = currentRoot === "topic" || currentRoot === "lesson" || currentRoot === "attempt"
      ? "topics"
      : (currentRoot === "topic" && current.split("/")[2] === "assessment" ? "topics" : currentRoot);
    const active = side === (navRoot || "home") || (side === "profile" && PROFILE_SECTIONS.has(navRoot));
    item.classList.toggle("selected", active);
  });
  const currentRoot = current.split("/")[0];
  // Вложенные учебные страницы показывают контекст родительского раздела.
  const contextRoot = currentRoot === "topic" || currentRoot === "lesson" || currentRoot === "attempt"
    ? "topics"
    : (currentRoot === "topic" && current.split("/")[2] === "assessment" ? "topics" : currentRoot);
  setContext(onboarding ? "Первый запуск" : (SECTIONS[contextRoot] ?? ""), onboarding);
}

export async function handleRoute() {
  dispose(); dispose = () => {};
  const currentVersion = ++version;
  const url = new URL((window.location.hash || "#/").slice(1), window.location.origin);
  const next = loginDestination(url.searchParams.get("next"));
  const { parts, redirect } = resolveCourseRoute(url.pathname.split("/").filter(Boolean));
  if (!allowRoute(parts)) {
    window.history.replaceState(window.history.state, "", state.isAuth ? "#/" : accountLinks(next).login);
    return handleRoute();
  }
  if (redirect) {
    // Старая закладка открывается без повторного hashchange и лишнего шага «Назад».
    window.history.replaceState(window.history.state, "", redirect + url.search + url.hash);
  }
  const root = parts[0] ?? "";
  const accountDeleted = parts.join("/") === "account/deleted";
  const isUnknownRoot = !KNOWN_ROOTS.has(root);
  const isCharacter = state.isAuth && root === "character";
  const isTheoryLesson = state.isAuth && (root === "lesson" || (root === "topic" && parts[1]) || root === "attempt");
  const isPublicShowcase = isUnknownRoot || root === "demo" || root === "instructions" || root === "consent" || root === "session" || root === "auth" || accountDeleted || isTheoryLesson
    || (state.isAuth && ["", "topics", "profile", "shop", "settings", "completion"].includes(root));
  const publicDesign = isCharacter || isPublicShowcase || (!state.isAuth && !accountDeleted && (root === "" || !PUBLIC_ROOTS.has(root)));
  document.body.classList.toggle("is-public-design", publicDesign);
  const publicAuth = root === "auth" && (!parts[1] || ["register", "forgot", "reset"].includes(parts[1]));
  document.body.classList.toggle("is-public-auth", publicAuth);
  document.body.classList.toggle("is-character-page", isCharacter);

  // Сайдбар и member-навигация нужны только авторизованному участнику.
  const needsSidebar = state.isAuth && !isUnknownRoot && !isTheoryLesson && !["", "topics", "profile", "shop", "settings", "completion", "auth", "character", "demo", "instructions", "consent", "session"].includes(root);
  document.querySelector(".app-body")?.classList.toggle("is-public", !needsSidebar);
  document.body.classList.toggle("has-sidebar", needsSidebar);

  if (root === "auth" && state.isAuth && !["reset", "reset/done", "reset/invalid", "recovery/sent"].includes(parts.slice(1).join("/"))) {
    window.location.hash = "#/";
    return;
  }

  const app = document.getElementById("app");
  app.setAttribute("aria-busy", "true");
  // Keep the full public shell visible while async public pages (registration, instructions) are loading.
  if (!(publicDesign && app.querySelector(".public-design"))) render(app, `
    <div class="stack route-skeleton" aria-label="Загрузка">
      <div class="skeleton short"></div>
      <div class="panel">
        <div class="skeleton mid"></div>
        <div class="skeleton"></div>
        <div class="skeleton short"></div>
      </div>
    </div>
  `);
  try {
    let view;
    if (isUnknownRoot) view = renderNotFound();
    else if (accountDeleted) view = renderAccountDeleted();
    else if (!state.isAuth && !PUBLIC_ROOTS.has(root)) {
      // Гость открыл личный раздел: главная под затемнением и предложением войти.
      view = await renderGuestGate(window.location.hash);
    }
    else if (!parts.length) view = await renderDashboard();
    else if (root === "auth" && parts[1] === "register") view = await renderRegister(next);
    else if (root === "auth" && parts[1] === "forgot") view = await renderForgot(next);
    else if (parts.join("/") === "auth/recovery/sent") view = renderRecoverySent(next);
    else if (parts.join("/") === "auth/reset/done") view = renderResetDone(next);
    else if (root === "auth" && parts[1] === "reset" && parts[2] === "invalid") view = await renderResetInvalid(next);
    else if (root === "auth" && parts[1] === "reset") {
      view = renderReset(url.searchParams.get("userId"), url.searchParams.get("token"), next);
    }
    else if (root === "auth") view = renderAuth(next);
    else if (root === "settings") view = await renderSettings(url.searchParams.get("tab") ?? "account");
    else if (root === "profile") view = await renderProfile(Math.max(1, Number(url.searchParams.get("page")) || 1));
    else if ((root === "topic" || root === "lesson") && parts[1]) {
      try {
        if (root === "lesson") view = await renderLesson(parts[1]);
        else if (parts.length === 2) view = await renderTopic(parts[1]);
        else if (parts[2] === "assessment" && parts.length === 3) view = await renderAssessmentSelect(parts[1]);
        else if (parts[2] === "assessment" && parts.length === 4) view = await renderAssessmentBrief(parts[1], parts[3]);
        else view = renderNotFound();
      } catch (error) {
        if (error.code !== "TopicLocked") throw error;
        view = await renderLockedTopic(error.topicId ?? (root === "topic" ? parts[1] : null));
      }
    }
    else if (root === "attempt" && parts[1]) view = await renderAttempt(parts[1]);
    else if (root === "instructions") view = await renderInstructions();
    else if (root === "topics") view = await renderTopics();
    else if (root === "consent" && parts[1] === "declined") view = renderConsentDeclined(next);
    else if (root === "consent") view = await renderConsent(next);
    else if (root === "character") view = await renderCharacter({ first: url.searchParams.get("first") === "1", next });
    else if (root === "shop") view = await renderShop(url.searchParams.get("tab") ?? "shop");
    else if (root === "completion") view = await renderCompletion(parts[1] ?? null);
    else if (root === "demo") view = renderDemo();
    else if (parts.join("/") === "session") view = renderSessionExpired();
    else {
      document.body.classList.add("is-public-design");
      document.querySelector(".app-body")?.classList.add("is-public");
      document.body.classList.remove("has-sidebar");
      view = renderNotFound();
    }
    if (currentVersion !== version) { view.dispose?.(); return; }
    if (state.isAuth && (root === "attempt" || (root === "topic" && parts[2] === "assessment")) && !view.classList.contains("public-design")) {
      const trial = view;
      view = publicShell('<div class="cv-showcase cv-trial" data-trial></div>', { theory: true, authenticated: true });
      view.querySelector("[data-trial]").append(trial);
      view.dispose = () => trial.dispose?.();
    }
    app.replaceChildren(view); dispose = () => view.dispose?.();
    view.querySelector("dialog[data-guest-gate]")?.showModal();
    markActiveNav(window.location.hash || "#/");
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
  } catch (error) {
    if (currentVersion !== version) return;
    const box = document.createElement("div"); box.className = "card";
    const message = document.createElement("p"); message.className = "error"; message.setAttribute("role", "alert"); message.textContent = error.message;
    const retry = document.createElement("button"); retry.className = "button outline"; render(retry, '<span class="button-edge" aria-hidden="true"></span><span class="button-label">Повторить</span>'); retry.onclick = handleRoute;
    box.append(message, retry); app.replaceChildren(box);
  } finally { if (currentVersion === version) app.removeAttribute("aria-busy"); }
}
