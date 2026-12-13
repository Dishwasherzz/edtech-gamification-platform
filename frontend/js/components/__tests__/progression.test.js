import { test } from "node:test";
import assert from "node:assert/strict";
import { coinUnit, remainingRank } from "../../ui.js";
import { trialText } from "../../markdown.js";
import { skinClass, moodAsset, fullAsset, MOODS } from "../../assets.js";
import { skinFilters } from "../../skin-filters.js";
import { mascotSpriteClass } from "../../mascot.js";
import { state } from "../../state.js";
import { statisticsPanel } from "../statistics.js";

test("rank indicator describes missing wins even with excess XP", () => {
  assert.match(remainingRank({ topicsWon: 3, nextRankTopics: 4, xpToNextRank: 0 }), /1 победа/);
  assert.equal(remainingRank({ topicsWon: 8, nextRankTopics: 8, xpToNextRank: 1 }), "1 XP");
  assert.deepEqual([1, 2, 5, 11, 12, 14, 21, 32, 262].map(coinUnit),
    ["монета", "монеты", "монет", "монет", "монет", "монет", "монета", "монеты", "монеты"]);
});

test("questions format subscripts and exponents without interpreting arbitrary markup", () => {
  assert.equal(trialText("X_L + U_л + 5·e^(−j30°)"), "X<sub>L</sub> + U<sub>л</sub> + 5·e<sup>−j30°</sup>");
  assert.equal(trialText("a < b > c"), "a &lt; b &gt; c");
});

test("all unlocked colour variants use a local style", () => {
  for (const tone of ["master", "solar", "polar", "mint", "plasma", "copper", "neon"]) {
    assert.equal(skinClass({assetKey: "characters/engineer/" + tone}), "cv-tone-" + tone);
  }
  assert.equal(skinClass({assetKey: "characters/engineer/unknown"}), "");
});

test("each outfit has a matching filter for each portrait and full-length character", () => {
  const svg = skinFilters();
  const ids = [...svg.matchAll(/<filter id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const tone of ["master", "solar", "polar", "mint", "plasma", "copper", "neon"]) {
    const rules = [...svg.matchAll(/\.cv-tone-(\w+)\[src\*="([^"]+)"\]\s*\{\s*filter: url\(#([^)]+)\)/g)]
      .filter(([, name]) => name === tone);
    for (const hero of ["male", "female"]) {
      const files = [...MOODS.map(mood => moodAsset(hero, mood)), fullAsset(hero, "front")];
      for (const file of files) {
        const rule = rules.findLast(([, , prefix]) => file.includes(prefix));
        assert.ok(rule && ids.includes(rule[3]), tone + " " + file);
        if (file.includes("_full_")) assert.ok(rule[3].endsWith(hero + "_full_front"));
      }
    }
  }
});

test("companion follows the equipped skin, except when an attempt supplies its own snapshot", () => {
  const saved = state.user;
  try {
    const base = { assetKey: "characters/engineer/default" };
    state.user = { characterSkin: { assetKey: "characters/engineer/copper" } };
    assert.match(mascotSpriteClass(), /mascot-sprite cv-tone-copper/);
    const snapshot = state.user.characterSkin;
    state.user.characterSkin = { assetKey: "characters/engineer/neon" };
    assert.match(mascotSpriteClass(), /cv-tone-neon/);
    assert.match(mascotSpriteClass(snapshot), /cv-tone-copper/);
    assert.doesNotMatch(mascotSpriteClass(base), /cv-tone-/);
    state.user.characterSkin = base;
    assert.doesNotMatch(mascotSpriteClass(), /cv-tone-/);
  } finally {
    state.user = saved;
  }
});

test("statistics distinguish an empty account and show first win and repeated mistakes", () => {
  const total = {attempts: 2, wins: 1, winRate: 50, timeouts: 2, accuracy: 63, errors: 3, correct: 5, averageSeconds: 37};
  const stats = {total, lessonXp: 20, firstXp: 150, repeatXp: 0, modes: [{mode:"Boss", totals:total}],
    topics:[{title:"Закон Ома", topicId:"test", totals:total, firstWinAt:2}], recent:[],
    repeated:[{prompt:"I < 2 А", attempts:2}]};
  const html = statisticsPanel(stats);
  assert.match(html, /63%/);
  assert.match(html, /Доля побед <strong>50%/);
  assert.match(html, /тайм-аутов 2/);
  assert.match(html, /Точность ответов/);
  assert.match(html, /I &lt; 2 А/);
  assert.match(html, /37 с/);
  assert.match(html, /<td>2<\/td>/);
  assert.match(statisticsPanel({...stats, total:{attempts:0}}), /После первого испытания/);
});
