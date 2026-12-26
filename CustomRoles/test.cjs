const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
const path = require("node:path");
const js = fs.readFileSync(path.join(__dirname, "index.js"), "utf8");
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "manifest.json"), "utf8"));
assert.equal(crypto.createHash("sha256").update(js).digest("hex"), manifest.hash);
const user = "123456789012345678", other = "223456789012345678", guild = "323456789012345678";
const storage = { roles: [
  { id: "global", userId: user, name: "Founder", color: "#ff0000" },
  { id: "scoped", userId: user, guildId: guild, name: "Developer" },
  { id: "off", userId: user, name: "Disabled", enabled: false },
  { id: "bad", userId: "invalid", name: "Invalid" }
] };
const React = { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }), isValidElement: value => !!value?.type, Fragment: "Fragment", useReducer: () => [0, () => {}], useEffect: () => {}, useState: initial => [initial, () => {}] };
const ReactNative = Object.fromEntries(["Text","View","ScrollView","TextInput","Pressable","Switch"].map(x=>[x,x]));
class RowManager {
  generate() { return { type: 1, message: { timestamp: "12:00" } }; }
}
const Profile = { default: () => React.createElement("View", {}) };
const stores = { ChannelStore: { getChannel: id => ({ guild_id: id === "server" ? guild : "" }) }, UserStore: { getCurrentUser: () => ({ id: user }) }, UserProfileStore: { emitChange() {} } };
const metro = { common: { React, ReactNative }, findByName: (n, d) => n === "RowManager" ? RowManager : n === "UserProfileRoles" ? Profile : undefined, findByDisplayName: () => undefined, findByStoreName: n => stores[n] };
const patcher = { after(key, obj, fn) { const original = obj[key]; obj[key] = function(...args) { const result = original.apply(this, args); return fn(args, result) ?? result; }; return () => { obj[key] = original; }; } };
const plugin = vm.runInNewContext(js, { vendetta: { metro, patcher, plugin: { storage } } });
const manager = new RowManager();
const row = (id, channel) => manager.generate({ message: { author: { id }, channel_id: channel } }).message.timestamp;
plugin.onLoad();
assert.equal(row(user, "server"), "[Local: Founder / Developer] 12:00");
assert.equal(row(user, "dm"), "[Local: Founder] 12:00");
assert.equal(row(other, "server"), "12:00");
assert.equal(Profile.default({userId:user,guildId:guild}).type, "Fragment");
assert.equal(Profile.default({userId:other,guildId:guild}).type, "View");
assert.equal(Profile.default({}).type, "View");
storage.chat = false;
assert.equal(row(user, "server"), "12:00");
storage.chat = true;
assert.equal(plugin.settings().type, "ScrollView");
plugin.onUnload();
assert.equal(row(user, "server"), "12:00");
assert.equal(Profile.default({userId:user,guildId:guild}).type, "View");
const noHooks = vm.runInNewContext(js, { vendetta: { metro: {...metro, findByName:()=>undefined}, patcher, plugin:{ storage } } });
assert.doesNotThrow(() => noHooks.onLoad());
assert.doesNotThrow(() => noHooks.onUnload());
console.log("Passed: manifest hash, loading/unloading, scoped and global roles, disabled roles, isolated user display, chat toggle, profile injection, settings, missing-hook fallback.");
