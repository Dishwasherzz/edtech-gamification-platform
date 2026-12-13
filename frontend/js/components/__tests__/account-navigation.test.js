import { test } from "node:test";
import { strict as assert } from "node:assert";
import { allowRoute, loginDestination, showStatus } from "../../navigation.js";
import { passwordHint, validNewPassword, recoveryHelp } from "../../account-ui.js";
import { consentDocument } from "../../views/consent.js";
import { heroDisplayName } from "../../assets.js";

test("status screens need a matching event and cannot be replayed", t => {
  globalThis.window = { location: {} };
  t.after(() => { delete globalThis.window; });
  for (const path of ["account/deleted", "session", "auth/reset/done", "auth/recovery/sent"]) {
    const parts = path.split("/");
    assert.equal(allowRoute(parts), false);
    showStatus(path);
    assert.equal(window.location.hash, "#/" + path);
    assert.equal(allowRoute(parts), true);
    assert.equal(allowRoute(parts), false);
    showStatus(path);
    assert.equal(allowRoute(["topics"]), true);
    assert.equal(allowRoute(parts), false);
  }
});

test("login returns to the requested course or account page", () => {
  for (const path of ["#/topic/zakon-oma/test", "#/settings?tab=data", "#/lesson/rezonans"]) {
    assert.equal(loginDestination(path), path);
  }
  for (const path of [null, "#/account/deleted", "#/auth", "#/topics-extra"]) {
    assert.equal(loginDestination(path), "#/");
  }
});

test("the password hint describes the same rules as validation", () => {
  assert.match(passwordHint(), /латинские/);
  assert.equal(validNewPassword("Пример12"), false);
  assert.equal(validNewPassword("Example1"), true);
  assert.equal(validNewPassword("Exam 12a"), true);
  assert.equal(validNewPassword("Example1", 10), false);
  assert.equal(validNewPassword("A1" + "b".repeat(127)), false);
});

test("recovery and consent use supplied public metadata", () => {
  assert.match(recoveryHelp({ supportEmail: "help@example.test" }), /mailto:help@example.test/);
  assert.doesNotMatch(recoveryHelp({}), /mailto:/);
  assert.match(consentDocument(null), /временно недоступен/);
  const doc = consentDocument({version:"v2", text:"1. Условия\nПервое\nВторое\n\n2. Возраст\n18+"});
  assert.match(doc, /Редакция v2/);
  assert.match(doc, /<li>Первое<\/li>/);
  assert.match(doc, /18\+/);
  assert.equal(heroDisplayName({key:"ampere", name:"Ампер"}), "Мира");
  assert.equal(heroDisplayName({key:"phase", name:"Фаз"}), "Алекс");
});
