const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "index.js"), "utf8");
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "manifest.json"), "utf8"));
assert.equal(crypto.createHash("sha256").update(source).digest("hex"), manifest.hash);
const state = [];
let cursor = 0;
const React = { Fragment: "Fragment",
  createElement(type, props, ...children) { return { type, key: props?.key, props: { ...props, children } }; },
  isValidElement(node) { return !!node?.type && !!node?.props; },
  cloneElement(node, props, ...children) { return { ...node, props: { ...node.props, ...props, ...(children.length ? { children } : {}) } }; },
  useMemo(fn) { return fn(); },
  useEffect() {},
  useRef(value) { return { current: value }; },
  useReducer(fn, initialValue) { const [value, set] = React.useState(initialValue); return [value, () => set(fn)]; },
  useState(initialValue) {
    const index = cursor++;
    if (!(index in state)) state[index] = initialValue;
    return [state[index], value => { state[index] = typeof value === "function" ? value(state[index]) : value; }];
  }
};
const ReactNative = Object.fromEntries(["View", "Text", "Pressable", "TextInput", "ScrollView", "Modal"].map(key => [key, key]));
const h = React.createElement;
const nativeHeader = { default: () => h("View", { style: { flexDirection: "row" } },
  h("Pressable", { accessibilityLabel: "Close", onPress() {} }, h("Text", null, "X")),
  h("Text", { testID: "unreadBadge" }, "67"),
  h("Pressable", { accessibilityLabel: "Settings", onPress() {} })) };
const genericHeader = { default: () => h("View", { style: { flexDirection: "row" } },
  h("Pressable", { accessibilityLabel: "Close", onPress() {} })) };
const slotHeader = { default: () => h("View", { leading: h("Pressable", { accessibilityLabel: "Close", onPress() {} }) }) };
const moduleOf = (path, exports) => ({ __filePath: path, isInitialized: true, publicModule: { exports } });
const modules = {
  1: moduleOf("modules/user_profile/native/UserProfileHeader.tsx", nativeHeader),
  2: moduleOf("modules/user_profile/native/UserProfileScreen.tsx", genericHeader),
  3: moduleOf("modules/you_tab/native/YouTabHeader.tsx", slotHeader)
};
const patcher = { after(key, object, callback) {
  const original = object[key];
  object[key] = (...args) => callback(args, original(...args));
  return () => { object[key] = original; };
} };
let timer;
const me = { id: '1', username: 'testA' }, other = { id: '2', username: 'testB' };
const stores = { UserStore: {getCurrentUser: () => me}, MultiAccountStore: {getValidUsers: () => [me, other]} };
const calls = [];
const api = { getCanUseMultiAccountMobile: () => false, switchAccount: id => calls.push(id), openAddAccountModal: () => calls.push('add') };
const findByStoreName = n => stores[n];
const findByProps = (...keys) => keys.every(k => k in api) ? api : null;
const plugin = vm.runInNewContext(source, {
  vendetta: { metro: { findByStoreName, findByProps, common: { React, ReactNative }, modules }, patcher },
  setInterval: cb => { timer = cb; return 1; }, clearInterval: () => { timer = null; }
});
function flatten(node) {
  if (Array.isArray(node)) return node.flatMap(flatten);
  if (node == null || typeof node !== "object") return [];
  if (typeof node.type === "function") return flatten(node.type(node.props));
  return [node, ...(node.props?.children || []).flatMap(flatten)];
}
let nodes;
function render() { cursor = 0; nodes = flatten(plugin.settings()); }
function find(label) { return nodes.find(n => n.props.accessibilityLabel === label); }
function text(value) { return nodes.some(n => n.type === "Text" && n.props.children.includes(value)); }
function press(label) {
  const button = find(label);
  assert.ok(button, "Missing " + label);
  button.props.onPress();
  render();
}
function action(title) {
  const button = nodes.find(n => n.type === "Pressable" && flatten(n).some(x => x.type === "Text" && x.props.children.includes(title)));
  assert.ok(button, "Missing action " + title);
  assert.ok(!button.props.disabled);
  button.props.onPress();
  render();
}
plugin.onLoad();
assert.ok(timer);
const injected = nativeHeader.default();
assert.equal(injected.props.children.length, 4);
assert.equal(injected.props.children[0].props.accessibilityLabel, "Close");
assert.equal(injected.props.children[1].props.testID, "unreadBadge");
assert.equal(injected.props.children[2].key, "quickswitch-native-header");
assert.equal(injected.props.children[3].props.accessibilityLabel, "Settings");
assert.equal(genericHeader.default().props.children.length, 1, "other profile with no badge is untouched");
assert.equal(genericHeader.default({ isSelf: true }).props.children.length, 2, "self profile without badge still supported");
assert.equal(slotHeader.default().props.leading.props.children[1].key, "quickswitch-native-header");
const late = { default: nativeHeader.default };
modules[4] = moduleOf("modules/user_profile/native/UserProfileToolbar.tsx", late);
timer();
assert.equal(late.default().props.children.length, 4, "nested patch does not add a duplicate");

(async () => {
  assert.equal(api.getCanUseMultiAccountMobile(), true);
  render();
  assert.ok(find('@testA').props.disabled);
  await find('@testB').props.onPress();
  await find('+  Add Account').props.onPress();
  assert.deepEqual(calls, ['2','add']);
  state.length = 0;
  function header() { cursor = 0; nodes = flatten(injected.props.children[2].type()); }
  header(); find("QuickSwitch accounts").props.onPress(); header();
  assert.ok(nodes.some(n => n.type === "Modal"));
  delete api.switchAccount; delete api.openAddAccountModal;
  api.openAccountSwitcher = () => calls.push('chooser');
  header();
  await find('@testB').props.onPress();
  assert.deepEqual(calls, ['2','add','chooser']);
  header(); assert.ok(!nodes.some(n => n.type === "Modal"));
  delete api.openAccountSwitcher;
  state.length = 0; render(); await find('+  Add Account').props.onPress(); render();
  assert.ok(nodes.some(n => String(n.props.children).includes('arrow beside')));
  const banner = { default: { type: () => h("Image", {}) } };
  modules[5] = moduleOf("modules/user_profile/native/UserProfileBanner.tsx", banner);
  timer();
  assert.equal(banner.default.type({user: other}).type, "Image");
  assert.equal(banner.default.type({user: me, isEditing: true}).type, "Image");
  const own = banner.default.type({user: me});
  assert.equal(own.type, "Fragment");
  state.length = 0; cursor = 0;
  nodes = flatten(own);
  assert.ok(find("QuickSwitch accounts"));
  assert.equal(nodes.find(n => n.props.style?.position === "absolute").props.style.left, 66);
  plugin.onUnload();
  assert.equal(banner.default.type({user: me}).type, "Image");
  assert.equal(api.getCanUseMultiAccountMobile(), false);
  assert.equal(timer, null);
  assert.equal(nativeHeader.default().props.children.length, 3);
  assert.equal(slotHeader.default().props.leading.type, 'Pressable');
  console.log('Passed manifest, profile header, accounts, native actions, missing actions and unload tests');
})().catch(err => { console.error(err); process.exitCode = 1; });
