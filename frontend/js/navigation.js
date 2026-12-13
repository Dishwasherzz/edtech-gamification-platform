// Подтверждение относится к одному переходу в этой вкладке.
const statusPaths = new Set(["account/deleted", "auth/recovery/sent", "auth/reset/done", "session"]);
let pendingStatus = null;

export function showStatus(path, next) {
  pendingStatus = path;
  window.location.hash = withLoginDestination("#/" + path, next);
}

export function allowRoute(parts) {
  const path = parts.join("/");
  const pending = pendingStatus;
  pendingStatus = null;
  return !statusPaths.has(path) || path === pending;
}

export function loginDestination(next) {
  return /^#\/(?:topic|topics|lesson|attempt|completion|shop|profile|settings|character)(?:[/?]|$)/.test(next)
    ? next : "#/";
}

// Сохраняем адрес только в ссылках текущего пути входа, без общего состояния вкладок.
export function withLoginDestination(href, next) {
  const destination = loginDestination(next);
  if (destination === "#/") return href;
  return href + (href.includes("?") ? "&" : "?") + "next=" + encodeURIComponent(destination);
}

export function accountLinks(next) {
  return {
    login: withLoginDestination("#/auth", next),
    register: withLoginDestination("#/auth/register", next),
    forgot: withLoginDestination("#/auth/forgot", next),
    consent: withLoginDestination("#/consent", next),
    // При регистрации по ссылке на выбор героя не показываем его дважды.
    onboarding: withLoginDestination("#/character?first=1", /^#\/character(?:[/?]|$)/.test(next) ? null : next)
  };
}
