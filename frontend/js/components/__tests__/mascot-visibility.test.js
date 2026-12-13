import { test } from "node:test";
import assert from "node:assert/strict";
import { mascotVisibilityRow } from "../../views/settings.js";

test("the companion checkbox is named by its visible label and describes its current state", () => {
  for (const visible of [true, false]) {
    const html = mascotVisibilityRow(visible);
    const input = html.match(/<input\b[^>]*type="checkbox"[^>]*>/)?.[0];
    assert.ok(input);
    const labelTarget = html.match(/<label\b[^>]*for="([^"]+)"[^>]*>Показывать спутника<\/label>/)?.[1];
    const note = html.match(/<p\b[^>]*id="([^"]+)"[^>]*>([^<]+)<\/p>/);
    assert.ok(labelTarget && note);
    assert.ok(input.includes(`id="${labelTarget}"`));
    assert.ok(input.includes(`aria-describedby="${note[1]}"`));
    assert.ok(note[2].startsWith(visible ? "Включено" : "Выключено"));
    assert.equal(/\bchecked\b/.test(input), visible);
  }
});
