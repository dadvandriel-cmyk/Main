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
const React = {
  createElement(type, props, ...children) { return { type, key: props?.key, props: { ...props, children } }; },
  isValidElement(node) { return !!node?.type && !!node?.props; },
  cloneElement(node, props, ...children) { return { ...node, props: { ...node.props, ...props, ...(children.length ? { children } : {}) } }; },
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
const plugin = vm.runInNewContext(source, {
  vendetta: { metro: { common: { React, ReactNative }, modules }, patcher },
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
render();
assert.equal(text("Switch account"), false);
press("Switch account");
assert.ok(text("Switch account"));
assert.ok(find("Switch mock account to primary").props.accessibilityState.selected);
press("Switch mock account to alternate");
assert.equal(text("Switch account"), false);
assert.ok(text("alternate"));
press("Switch account");
assert.ok(find("Switch mock account to alternate").props.accessibilityState.selected);
action("+  Add Account");
find("Mock account name").props.onChangeText("alternate");
render();
action("Add mock account");
assert.ok(text("That mock account already exists."));
find("Mock account name").props.onChangeText("New Demo");
render();
action("Add mock account");
press("Switch mock account to New Demo");
assert.ok(text("New Demo"));
press("Close profile preview");
assert.ok(text("Open profile preview"));
action("Open profile preview");
assert.ok(find("Switch account"));
assert.ok(text("New Demo"));
// Mount the injected component, not just the settings preview.
state.length = 0;
const nativeButton = injected.props.children[2];
function renderNative() { cursor = 0; nodes = flatten(nativeButton.type()); }
renderNative();
find("QuickSwitch accounts").props.onPress();
renderNative();
assert.ok(nodes.some(n => n.type === "Modal"), "native header opens a modal");
assert.ok(find("Switch mock account to New Demo"), "mock profiles survive between preview and header");
find("Switch mock account to primary").props.onPress();
renderNative();
assert.equal(nodes.some(n => n.type === "Modal"), false, "switching closes the native menu");
plugin.onUnload();
assert.equal(timer, null);
assert.equal(nativeHeader.default().props.children.length, 3, "unload restores original");
assert.equal(slotHeader.default().props.leading.type, "Pressable");
console.log("QuickSwitch manifest, preview, header placement, native menu, late loading, account actions and cleanup passed.");
