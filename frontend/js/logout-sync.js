// Между вкладками передаём только отметку выхода, без данных пользователя.
const LOGOUT_KEY = "edtech.logout";

function marker(tab) {
  try { return tab.localStorage.getItem(LOGOUT_KEY); }
  catch { return null; }
}

function openChannel(tab) {
  try { return tab.BroadcastChannel ? new tab.BroadcastChannel(LOGOUT_KEY) : null; }
  catch { return null; }
}

export function notifyLogout(tab = window) {
  try {
    tab.localStorage.setItem(LOGOUT_KEY, String(Date.now()));
  } catch {
    // В приватном режиме хранилище может быть недоступно.
    const channel = openChannel(tab);
    channel?.postMessage("logout");
    channel?.close();
  }
}

export function watchLogout(onLogout, tab = window) {
  let last = marker(tab);
  const check = () => {
    const current = marker(tab);
    if (!current || current === last) return;
    last = current;
    onLogout();
  };
  tab.addEventListener("storage", event => {
    if (event.key === LOGOUT_KEY) check();
  });
  // Замороженная вкладка могла пропустить событие, пока находилась в кеше браузера.
  tab.addEventListener("pageshow", event => {
    if (event.persisted) check();
  });
  const channel = openChannel(tab);
  if (channel) {
    channel.onmessage = event => {
      if (event.data === "logout") onLogout();
    };
  }
}
