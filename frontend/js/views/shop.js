import { api } from "../api.js";
import { refreshProfile } from "../state.js";
import { escapeHtml as e, render, dateShort } from "../ui.js";
import { skinAsset, moodAsset, companionCharacter } from "../assets.js";
import { publicShell } from "../components/public-shell.js";

// requestId покупки живёт до определённого ответа сервера: повтор с тем же id
// не списывает монеты второй раз (см. docs/cosmetics-and-shop.md).
const purchaseIds = new Map();

function cyberSkinCard({ skin, balance, character = "male" }) {
  const action = skin.isEquipped
    ? `<span class="cv-tag cv-tag--blue">Надето</span>`
    : skin.isOwned
      ? `<button type="button" class="cv-btn cv-btn--outline cv-skin-card__btn" data-equip="${e(skin.id)}">Надеть</button>`
      : skin.isForSale
        ? `<button type="button" class="cv-btn cv-btn--primary cv-skin-card__btn${balance < skin.priceCoins ? " is-disabled" : ""}" data-buy="${e(skin.id)}" ${balance < skin.priceCoins ? "disabled" : ""}>Купить · ${e(skin.priceCoins)}</button>`
        : `<span class="cv-tag cv-tag--muted">Нет в продаже</span>`;

  const resolvedSrc = skinAsset(skin)
    ?? (typeof skin.assetKey === "string" && /^(https?:|\/)/.test(skin.assetKey) ? skin.assetKey : null);
  const fallbackSrc = moodAsset(character, "calm");
  const key = String(skin.assetKey ?? "").toLowerCase();
  const variant = key.includes("copper") ? " is-copper" : key.includes("neon") ? " is-neon" : "";
  const picture = `<img class="cv-skin-card__img${resolvedSrc ? "" : variant}" src="${e(resolvedSrc ?? fallbackSrc)}" alt="${e(skin.name)}" width="80" height="88">`;

  return `
    <article class="cv-cyber-panel cv-skin-card${skin.isEquipped ? " is-equipped" : ""}" data-skin="${e(skin.id)}">
      <div class="cv-cyber-panel__body cv-skin-card__body">
        <div class="cv-skin-card__head">
          <div class="cv-skin-card__art">${picture}</div>
          <span class="cv-tag ${skin.isStarter ? "cv-tag--muted" : "cv-tag--blue"}">${skin.isStarter ? "Базовый скин" : `${e(skin.priceCoins)} монет`}</span>
        </div>
        <h3 class="cv-skin-card__title">${e(skin.name)}</h3>
        <p class="cv-skin-card__desc">${e(skin.description)}</p>
        <div class="cv-skin-card__actions">${action}</div>
      </div>
    </article>`;
}

export async function renderShop(tab = "shop") {
  const [user, catalog, wardrobe] = await Promise.all([
    refreshProfile(),
    api.shopSkins(),
    api.mySkins()
  ]);

  let balance = user.coinsBalance;
  let shopList = catalog;
  let wardrobeList = wardrobe;
  const character = companionCharacter(user);

  const active = ["shop", "wardrobe", "purchases"].includes(tab) ? tab : "shop";
  const root = publicShell(`
    <div class="cv-showcase cv-shop">
      <header class="cv-showcase__top cv-shop-head">
        <div>
          <span class="cv-eyebrow">Персонализация</span>
          <h1 class="cv-page-title">Магазин и гардероб</h1>
          <p class="cv-page-lead">Скины меняют внешний вид персонажа и не влияют на награды.</p>
        </div>
        <div class="cv-cyber-panel cv-shop-balance-panel">
          <div class="cv-cyber-panel__body shop-balance">
            <span class="cv-shop-balance__label">Баланс</span>
            <strong class="num">${e(balance)}</strong>
            <span class="cv-shop-balance__unit">монет</span>
          </div>
        </div>
      </header>

      <p data-error class="cv-shop-notice" role="alert" hidden></p>

      <nav class="cv-tabs cv-shop-tabs" aria-label="Разделы магазина">
        <button type="button" class="cv-tabs__item${active === "shop" ? " cv-tabs__item--active" : ""}" data-tab="shop">Магазин</button>
        <button type="button" class="cv-tabs__item${active === "wardrobe" ? " cv-tabs__item--active" : ""}" data-tab="wardrobe">Гардероб</button>
        <button type="button" class="cv-tabs__item${active === "purchases" ? " cv-tabs__item--active" : ""}" data-tab="purchases">Покупки</button>
      </nav>

      <section data-panel="shop" ${active === "shop" ? "" : "hidden"}>
        <div class="cv-shop-grid" data-grid="shop"></div>
      </section>

      <section data-panel="wardrobe" ${active === "wardrobe" ? "" : "hidden"}>
        <div class="cv-shop-grid" data-grid="wardrobe"></div>
      </section>

      <section data-panel="purchases" ${active === "purchases" ? "" : "hidden"}>
        <div class="cv-cyber-panel">
          <div class="cv-cyber-panel__body cv-table-wrap" data-purchases>
            <p class="cv-empty-note">Загрузка истории…</p>
          </div>
        </div>
      </section>
    </div>
  `, { shop: true, authenticated: true, userName: user.displayName ?? "" });

  const error = root.querySelector("[data-error]");
  const balanceLabel = root.querySelector(".shop-balance .num");
  const showProblem = problem => {
    error.textContent = problem.message;
    error.className = "cv-shop-notice is-error";
    error.hidden = false;
  };

  // Каталог и гардероб перерисовываются после покупки и надевания.
  const paint = () => {
    render(
      root.querySelector('[data-grid="shop"]'),
      shopList.length
        ? shopList.map(skin => cyberSkinCard({ skin, balance, character })).join("")
        : `<div class="cv-cyber-panel cv-shop-empty"><div class="cv-cyber-panel__body"><p class="cv-empty-note">Новых скинов пока нет.</p></div></div>`
    );
    render(
      root.querySelector('[data-grid="wardrobe"]'),
      wardrobeList.length
        ? wardrobeList.map(skin => cyberSkinCard({ skin, balance, character })).join("")
        : `<div class="cv-cyber-panel cv-shop-empty"><div class="cv-cyber-panel__body"><p class="cv-empty-note">В гардеробе пока пусто — выберите скин во вкладке «Магазин».</p></div></div>`
    );
    balanceLabel.textContent = balance;
    bind();
  };

  const bind = () => {
    root.querySelectorAll("[data-equip]").forEach(button => {
      button.onclick = async () => {
        button.disabled = true;
        error.hidden = true;
        try {
          await api.equipSkin(button.dataset.equip);
          await refreshProfile();
          [shopList, wardrobeList] = await Promise.all([api.shopSkins(), api.mySkins()]);
          paint();
        } catch (problem) {
          showProblem(problem);
          button.disabled = false;
        }
      };
    });

    root.querySelectorAll("[data-buy]").forEach(button => {
      button.onclick = async () => {
        const skinId = button.dataset.buy;
        button.disabled = true;
        error.hidden = true;
        if (!purchaseIds.has(skinId)) purchaseIds.set(skinId, crypto.randomUUID());
        try {
          const result = await api.purchaseSkin(skinId, purchaseIds.get(skinId));
          purchaseIds.delete(skinId);
          balance = result?.coinsBalance ?? balance;
          [shopList, wardrobeList] = await Promise.all([api.shopSkins(), api.mySkins()]);
          paint();
          error.className = "cv-shop-notice is-success";
          error.textContent = result?.isReplay
            ? "Покупка уже проходила: списания не было."
            : `Списано ${result?.coinsSpent ?? 0} монет. Баланс: ${balance}.`;
          error.hidden = false;
        } catch (problem) {
          if (problem.code === "InsufficientCoins" || (problem.status && problem.status >= 400 && problem.status < 500)) {
            purchaseIds.delete(skinId);
          }
          showProblem(problem);
          button.disabled = false;
        }
      };
    });
  };

  root.querySelectorAll("[data-tab]").forEach(button => {
    button.onclick = () => {
      const key = button.dataset.tab;
      root.querySelectorAll("[data-tab]").forEach(other => {
        other.classList.toggle("cv-tabs__item--active", other === button);
      });
      root.querySelectorAll("[data-panel]").forEach(panel => { panel.hidden = panel.dataset.panel !== key; });
      history.replaceState(null, "", `#/shop?tab=${key}`);
      if (key === "purchases") loadPurchases();
    };
  });

  const loadPurchases = async (page = 1) => {
    const panel = root.querySelector("[data-purchases]");
    try {
      const purchases = await api.purchases(page);
      const hasMore = purchases.length === 20;
      render(panel, purchases.length
        ? `<table class="history-table">
            <thead><tr><th>Скин</th><th>Дата</th><th>Цена</th></tr></thead>
            <tbody>${purchases.map(item => `
              <tr><td>${e(item.skinName)}</td><td class="muted">${e(dateShort(item.purchasedAt))}</td><td class="num">−${e(item.coinsSpent)} монет</td></tr>`).join("")}</tbody>
          </table>${hasMore ? `<div class="cv-btn-row cv-profile-pager"><button type="button" class="cv-btn cv-btn--outline" data-purchases-page="${page + 1}">Показать ещё</button></div>` : ""}`
        : `<p class="cv-empty-note">Покупок пока нет.</p>`);
      const more = panel.querySelector("[data-purchases-page]");
      if (more) {
        more.onclick = () => loadPurchases(Number(more.dataset.purchasesPage));
      }
    } catch (problem) {
      render(panel, `<p class="cv-shop-notice is-error">${e(problem.message)}</p>`);
    }
  };

  paint();
  if (active === "purchases") loadPurchases();
  return root;
}
