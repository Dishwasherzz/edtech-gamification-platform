import { test } from "node:test";
import { strict as assert } from "node:assert";
import { accountLinks, allowRoute, loginDestination, showStatus } from "../../navigation.js";
import { passwordHint, validNewPassword, recoveryHelp } from "../../account-ui.js";
import { consentDocument } from "../../views/consent.js";
import { resetInvalidContent } from "../../views/recovery.js";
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

test("the return address survives switching account forms and the first character step", () => {
  const destination = "#/topic/zakon-oma/test?mode=a&note=b%20c";
  const query = href => new URL(href.slice(1), "https://example.test").searchParams;
  for (const sequence of [["login", "forgot", "login"], ["register", "login"], ["login", "register", "consent", "register"]]) {
    let next = destination;
    for (const step of sequence) {
      next = query(accountLinks(next)[step]).get("next");
      assert.equal(loginDestination(next), destination);
    }
  }
  const onboarding = query(accountLinks(destination).onboarding);
  assert.equal(onboarding.get("first"), "1");
  assert.equal(onboarding.get("next"), destination);
  assert.equal(accountLinks("#/character").onboarding, "#/character?first=1");
  for (const next of [undefined, "#/", "#/auth", "#/session"]) {
    assert.deepEqual(accountLinks(next), {
      login: "#/auth", register: "#/auth/register", forgot: "#/auth/forgot", consent: "#/consent",
      onboarding: "#/character?first=1"
    });
  }
});

test("an invalid reset link offers support instead of unavailable mail delivery", () => {
  const options = { passwordRecoveryAvailable: false, supportEmail: "help@example.test" };
  const disabled = resetInvalidContent(options, "#/topic/zakon-oma/test");
  assert.match(disabled, /Отправка писем отключена/);
  assert.ok(disabled.includes('href="mailto:help@example.test"'));
  assert.ok(disabled.includes('href="#/auth?next=%23%2Ftopic%2Fzakon-oma%2Ftest"'));
  assert.doesNotMatch(disabled, /Запросить ссылку|auth\/forgot/);
  assert.match(resetInvalidContent({ passwordRecoveryAvailable: false }), /преподавателю/);
  const enabled = resetInvalidContent({ passwordRecoveryAvailable: true });
  assert.ok(enabled.includes('href="#/auth/forgot">Запросить ссылку'));
  assert.doesNotMatch(enabled, /отключена/);
  assert.match(resetInvalidContent(null), /Как восстановить доступ/);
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
