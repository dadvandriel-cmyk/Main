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
  createElement(type, props, ...children) { return { type, props: { ...props, children } }; },
  useState(initialValue) {
    const index = cursor++;
    if (!(index in state)) state[index] = initialValue;
    return [state[index], value => { state[index] = typeof value === "function" ? value(state[index]) : value; }];
  }
};
const ReactNative = Object.fromEntries(["View", "Text", "Pressable", "TextInput", "ScrollView"].map(key => [key, key]));
const plugin = vm.runInNewContext(source, { vendetta: { metro: { common: { React, ReactNative } } } });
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
plugin.onUnload();
console.log("QuickSwitch manifest, mock rendering, switching, adding, duplicate checks and closing passed.");
