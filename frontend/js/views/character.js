import { heroDisplayName } from "../assets.js";
import { api } from "../api.js";
import { loginDestination } from "../navigation.js";
import { refreshProfile } from "../state.js";
import { escapeHtml as e, render } from "../ui.js";
import { panel } from "../components/panel.js";
import { publicShell } from "../components/public-shell.js";

const HERO_META = {
  phase: {
    role: "Технический наставник",
    quote: "«Разберёмся в электротехнике вместе!»",
    image: "/assets/character-select/alex.png"
  },
  ampere: {
    role: "Технический наставник",
    quote: "«Сложные вещи могут быть простыми!»",
    image: "/assets/character-select/mira.png"
  }
};

function getHeroMeta(hero) {
  if (HERO_META[hero.key]) return { ...HERO_META[hero.key], name: heroDisplayName(hero) };
  const isFemale = hero.key.includes("ampere") || hero.key.includes("female");
  return {
    name: hero.name ?? (isFemale ? "Мира" : "Алекс"),
    role: "Технический наставник",
    quote: isFemale ? "«Сложные вещи могут быть простыми!»" : "«Разберёмся в электротехнике вместе!»",
    image: isFemale ? "/assets/character-select/mira.png" : "/assets/character-select/alex.png"
  };
}

function characterSelectCard(hero, checked) {
  const meta = getHeroMeta(hero);
  return `
    <section class="cs-card${checked ? " selected" : ""}" data-hero="${e(hero.key)}" role="radio" aria-checked="${checked ? "true" : "false"}" tabindex="0">
      <input type="radio" name="hero" value="${e(hero.key)}" ${checked ? "checked" : ""} style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0">
      <div class="cs-card__body">
        <span class="cs-card__check" aria-hidden="true">${checked ? "✓" : ""}</span>
        <div class="cs-card__art">
          <img class="cs-card__img" src="${e(meta.image)}" alt="${e(meta.name)}">
        </div>
        <div class="cs-card__info">
          <h2 class="cs-card__name">${e(meta.name)}</h2>
          <p class="cs-card__role">${e(meta.role)}</p>
          <p class="cs-card__quote">${e(meta.quote)}</p>
        </div>
      </div>
      <svg class="cs-card__frame" viewBox="0 0 320 520" preserveAspectRatio="none" aria-hidden="true">
        <polygon points="34,60 68,20 256,6 258,2 304,0 320,14 284,496 252,520 22,520 0,492" />
      </svg>
    </section>`;
}

export async function renderCharacter(options = {}) {
  const first = Boolean(options.first);
  const destination = first ? loginDestination(options.next) : "#/profile";
  const [config, user] = await Promise.all([
    api.registration().catch(() => ({ heroes: [] })),
    refreshProfile()
  ]);

  const heroes = config.heroes ?? [];
  const current = user.hero?.key ?? config.defaultHeroKey ?? heroes[0]?.key;
  // При первом запуске персонаж ещё не выбран: подтверждать нечего.
  let selected = first ? null : current;

  const root = publicShell(`
    <div class="cs-page">
      ${first ? `
        <ol class="cs-steps" aria-label="Путь к обучению">
          <li class="cs-steps__item"><b>01</b> Аккаунт</li>
          <li class="cs-steps__item cs-steps__item--active" aria-current="step"><b>02</b> Персонаж</li>
          <li class="cs-steps__item"><b>03</b> Обучение</li>
        </ol>
      ` : ""}

      <div class="cs-inner">
        <header class="cs-header">
          <h1 class="cs-title">${first ? "Кем будете играть?" : "Сменить персонажа"}</h1>
          <p class="cs-subtitle">${first ? "Реши, кто станет частью твоей истории" : "Выбери наставника, который будет сопровождать тебя в курсе"}</p>
        </header>

        <p data-error class="error cs-error" role="alert" hidden></p>

        <div class="cs-grid" role="radiogroup" aria-label="Выбор персонажа">
          ${heroes.map(hero => characterSelectCard(hero, hero.key === selected)).join("")}
        </div>

        <div class="cs-actions">
          <button type="button" class="cs-confirm${selected ? "" : " is-disabled"}" ${selected ? "" : "disabled"} data-save>
            ${first ? "Подтвердить выбор" : "Сохранить выбор"}
          </button>
          <a class="cs-later" href="${e(destination)}">${first ? "Выбрать позже" : "Отмена"}</a>
        </div>
      </div>
    </div>
  `, { character: true, onboarding: first });

  const save = root.querySelector("[data-save]");
  const error = root.querySelector("[data-error]");

  root.querySelectorAll("[data-hero]").forEach(card => {
    const selectCard = () => {
      selected = card.dataset.hero;
      root.querySelectorAll("[data-hero]").forEach(other => {
        const isChecked = other === card;
        other.classList.toggle("selected", isChecked);
        other.querySelector("input").checked = isChecked;
        other.setAttribute("aria-checked", String(isChecked));
        const box = other.querySelector(".cs-card__check");
        box.textContent = isChecked ? "✓" : "";
      });
      save.disabled = false;
      save.classList.toggle("is-disabled", false);
      error.hidden = true;
    };
    card.onclick = event => {
      if (event.target.tagName === "A") return;
      selectCard();
    };
    card.onkeydown = event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectCard();
      }
    };
  });

  save.onclick = async () => {
    if (!selected) return;
    save.disabled = true;
    save.classList.toggle("is-disabled", true);
    error.hidden = true;
    try {
      await api.updateHero(selected);
      await refreshProfile();
      window.location.hash = destination;
    } catch (problem) {
      error.textContent = problem.message;
      error.hidden = false;
      save.disabled = false;
      save.classList.toggle("is-disabled", false);
    }
  };

  if (!heroes.length) {
    render(root.querySelector(".cs-grid"), panel({ children: `<p class="muted">Персонажи пока не настроены на сервере.</p>` }));
    save.disabled = true;
    save.classList.toggle("is-disabled", true);
  }

  return root;
}
