// Подтверждение относится к одному переходу в этой вкладке.
const statusPaths = new Set(["account/deleted", "auth/recovery/sent", "auth/reset/done", "session"]);
let pendingStatus = null;

export function showStatus(path) {
  pendingStatus = path;
  window.location.hash = "#/" + path;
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
