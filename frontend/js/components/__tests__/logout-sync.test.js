import { test } from "node:test";
import assert from "node:assert/strict";
import { notifyLogout, watchLogout } from "../../logout-sync.js";

function tabs() {
  const data = new Map();
  const receiver = new EventTarget();
  const localStorage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  };
  receiver.localStorage = localStorage;
  return { sender: { localStorage }, receiver, data };
}

test("only a new sign-out in another tab triggers the listener", () => {
  const { sender, receiver, data } = tabs();
  let events = 0;
  watchLogout(() => events++, receiver);
  const fire = key => receiver.dispatchEvent(Object.assign(new Event("storage"), { key }));
  fire("edtech.mascot.visible");
  assert.equal(events, 0);
  notifyLogout(sender);
  const [key] = data.keys();
  fire(key);
  fire(key);
  assert.equal(events, 1);
});

test("a restored page detects a missed sign-out but ignores older ones", () => {
  const { sender, receiver, data } = tabs();
  notifyLogout(sender);
  for (const key of data.keys()) data.set(key, "older");
  let events = 0;
  watchLogout(() => events++, receiver);
  const restore = () => receiver.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
  restore();
  assert.equal(events, 0);
  notifyLogout(sender);
  restore();
  restore();
  assert.equal(events, 1);
});

test("a channel carries the logout when storage is disabled", () => {
  const { sender, receiver } = tabs();
  const listeners = new Set();
  class Channel {
    constructor() { listeners.add(this); }
    postMessage(data) { for (const tab of listeners) if (tab !== this) tab.onmessage({ data }); }
    close() { listeners.delete(this); }
  }
  sender.localStorage = receiver.localStorage = null;
  sender.BroadcastChannel = receiver.BroadcastChannel = Channel;
  let events = 0;
  watchLogout(() => events++, receiver);
  notifyLogout(sender);
  assert.equal(events, 1);
  assert.equal(listeners.size, 1);
});
