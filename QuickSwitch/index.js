(() => {
  "use strict";
  const { React, ReactNative: RN } = vendetta.metro.common;
  const { View, Text, Pressable, TextInput, ScrollView, Modal, Dimensions } = RN;
  const h = React.createElement;
  const c = { bg: "#141518", card: "#202227", edge: "#35373e", fg: "#f2f3f5", muted: "#a9abb3", green: "#56cf91" };
  const colors = ["#46516a", "#655479", "#385952", "#765942"];
  const initial = [
    { id: 1, name: "primary", color: colors[0] },
    { id: 2, name: "alternate", color: colors[1] },
    { id: 3, name: "studio", color: colors[2] }
  ];
  const row = { flexDirection: "row", alignItems: "center" };
  const text = (value, style = {}, props = {}) => h(Text, { ...props, style: { color: c.fg, fontSize: 15, ...style } }, value);
  const label = (value, style = {}) => text(value, { color: c.muted, fontSize: 12, ...style });
  function PersonIcon() {
    return h(View, { accessible: false, style: { width: 22, height: 24, alignItems: "center", justifyContent: "center" } },
      h(View, { style: { width: 9, height: 9, borderWidth: 1.8, borderColor: c.fg, borderRadius: 5, marginBottom: 2 } }),
      h(View, { style: { width: 18, height: 10, borderWidth: 1.8, borderColor: c.fg, borderTopLeftRadius: 9, borderTopRightRadius: 9, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 } }));
  }
  function IconButton({ title, onPress, children, expanded }) {
    return h(Pressable, { accessibilityRole: "button", accessibilityLabel: title, accessibilityState: expanded === undefined ? undefined : { expanded }, onPress,
      style: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: expanded ? "#30333a" : "transparent" } }, children);
  }
  function Avatar({ profile, size = 40 }) {
    return h(View, { style: { backgroundColor: profile.color, width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center" } },
      text(Array.from(profile.name)[0].toUpperCase(), { fontSize: size * 0.41, fontWeight: "700" }));
  }
  function Action({ title, onPress, disabled }) {
    return h(Pressable, { accessibilityRole: "button", accessibilityState: { disabled: !!disabled }, disabled: !!disabled, onPress,
      style: { minHeight: 48, padding: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#30333a", borderRadius: 10, opacity: disabled ? 0.45 : 1 } }, text(title, { fontWeight: "600" }));
  }
  function normalizeName(value) {
    return value.trim().replace(/\s+/g, " ").slice(0, 24);
  }
  let mockProfiles = initial, mockActive = 1;
  const subscriptions = new Set();
  let enabled = false, scanTimer = null, headerHits = 0;
  const unpatches = [], matchedPaths = new Set();
  let patched = new WeakMap();
  const changes = () => { for (const listener of subscriptions) listener(); };
  function useMockSwitcher() {
    const [profiles, updateProfiles] = React.useState(mockProfiles);
    const [active, updateActive] = React.useState(mockActive);
    function setProfiles(value) { mockProfiles = value; updateProfiles(value); }
    function setActive(value) { mockActive = value; updateActive(value); }
    const [open, setOpen] = React.useState(false);
    const [adding, setAdding] = React.useState(false);
    const [name, setName] = React.useState("");
    const [error, setError] = React.useState("");
    const current = profiles.find(p => p.id === active) || profiles[0];
    function openMenu() { updateProfiles(mockProfiles); updateActive(mockActive); setOpen(true); }
    function dismiss() { setOpen(false); setAdding(false); setName(""); setError(""); }
    function addProfile() {
      const cleaned = normalizeName(name);
      if (!cleaned) return;
      if (profiles.some(p => p.name.toLowerCase() === cleaned.toLowerCase())) return setError("That mock account already exists.");
      if (profiles.length >= 12) return setError("Maximum 12 mock accounts.");
      const next = { id: Math.max(...profiles.map(p => p.id)) + 1, name: cleaned, color: colors[profiles.length % colors.length] };
      setProfiles([...profiles, next]); setName(""); setError(""); setAdding(false);
    }
    function entry(p) {
      const selected = p.id === active;
      return h(Pressable, { key: p.id, accessibilityRole: "button", accessibilityLabel: "Switch mock account to " + p.name,
        accessibilityState: { selected }, onPress: () => { setActive(p.id); dismiss(); },
        style: { ...row, minHeight: 58, padding: 8, borderRadius: 10, backgroundColor: selected ? "#30333a" : "transparent" } },
        h(Avatar, { profile: p }),
        h(View, { style: { flex: 1, marginLeft: 12 } }, text(p.name, { fontWeight: "600" }, { numberOfLines: 1 }), label(selected ? "Active account" : "@" + p.name.toLowerCase().replace(/ /g, "_"))),
        text(selected ? "✓" : "›", { color: selected ? c.green : c.muted, fontSize: 21, marginHorizontal: 6 }));
    }
    function menu() { return h(View, { style: { alignSelf: "flex-end", width: "100%", maxWidth: 340, backgroundColor: "#191a1e", borderWidth: 1, borderColor: c.edge, borderRadius: 14, padding: 8, marginTop: 6, marginBottom: 12 } },
          text("Switch account", { fontSize: 14, fontWeight: "700", margin: 8 }),
          label("Mock accounts only", { marginHorizontal: 8, marginBottom: 4 }),
          ...[current, ...profiles.filter(p => p.id !== current.id)].map(entry),
          h(View, { style: { height: 1, backgroundColor: c.edge, marginVertical: 8 } }),
          adding ? h(View, { style: { padding: 4 } },
            h(TextInput, { accessibilityLabel: "Mock account name", placeholder: "Mock account name", placeholderTextColor: c.muted, maxLength: 24, autoCorrect: false, value: name, onChangeText: v => { setName(v); setError(""); },
              style: { color: c.fg, backgroundColor: c.bg, borderWidth: 1, borderColor: c.edge, borderRadius: 10, paddingHorizontal: 12, minHeight: 48, marginBottom: 8 } }),
            !!error && text(error, { color: "#ff9aa5", fontSize: 13, marginBottom: 8 }),
            h(Action, { title: "Add mock account", disabled: !normalizeName(name), onPress: addProfile }),
            h(Pressable, { accessibilityRole: "button", onPress: () => { setAdding(false); setName(""); setError(""); }, style: { minHeight: 48, justifyContent: "center", alignItems: "center" } }, label("Cancel"))) :
          h(Action, { title: "+  Add Account", onPress: () => setAdding(true), disabled: profiles.length >= 12 })); }
    return { current, open, setOpen: openMenu, dismiss, menu };
  }
  function Settings() {
    const { current, open, setOpen, dismiss, menu } = useMockSwitcher();
    const [visible, setVisible] = React.useState(true);
    const [, redraw] = React.useReducer(n => n + 1, 0);
    React.useEffect(() => { subscriptions.add(redraw); return () => subscriptions.delete(redraw); }, []);
    return h(ScrollView, { keyboardShouldPersistTaps: "handled", style: { flex: 1, backgroundColor: c.bg }, contentContainerStyle: { padding: 16, paddingBottom: 32 } },
      h(View, { style: { ...row, justifyContent: "space-between", marginBottom: 12 } }, text("QuickSwitch", { fontSize: 24, fontWeight: "700" }), label("MOCK PREVIEW")),
      label(headerHits ? "Profile header: button inserted" : matchedPaths.size ? "Profile header: candidate found; reopen your profile" : "Profile header: waiting for compatible screen", { marginBottom: 8 }),
      !!matchedPaths.size && label(Array.from(matchedPaths).slice(0, 3).map(p => p.split("/").pop()).join(", "), { marginBottom: 8 }),
      !visible ? h(Action, { title: "Open profile preview", onPress: () => setVisible(true) }) :
      h(View, { style: { backgroundColor: c.card, borderRadius: 18, borderWidth: 1, borderColor: c.edge, padding: 12 } },
        h(View, { style: row },
          h(IconButton, { title: "Close profile preview", onPress: () => { dismiss(); setVisible(false); } }, text("×", { fontSize: 30, lineHeight: 34 })),
          h(IconButton, { title: "Switch account", expanded: open, onPress: () => open ? dismiss() : setOpen(true) }, h(PersonIcon)),
          text("Profile", { flex: 1, fontSize: 18, fontWeight: "700", marginLeft: 4 })),
        open && menu(),
        h(View, { style: { height: 62, borderRadius: 12, backgroundColor: "#383c49", marginTop: 8, marginBottom: 12 } }),
        h(View, { style: { ...row, padding: 4 } }, h(Avatar, { profile: current, size: 64 }),
          h(View, { style: { flex: 1, marginLeft: 14 } }, text(current.name, { fontWeight: "700", fontSize: 23 }, { numberOfLines: 1 }),
            label("@" + current.name.toLowerCase().replace(/ /g, "_")), text("●  Online", { fontSize: 12, color: c.green, marginTop: 5 })))),
      label("Demo only. No account login, sessions or authentication.", { marginTop: 14 }));
  }
  function HeaderSwitch() {
    const { open, setOpen, dismiss, menu } = useMockSwitcher();
    const anchor = React.useRef(null);
    const [, redraw] = React.useReducer(n => n + 1, 0);
    React.useEffect(() => { subscriptions.add(redraw); return () => subscriptions.delete(redraw); }, []);
    const [position, setPosition] = React.useState({ left: 16, top: 72 });
    function show() {
      const node = anchor.current;
      if (typeof node?.measureInWindow === "function") {
        node.measureInWindow((x, y, w, height) => {
          const width = Dimensions?.get?.("window")?.width || 360;
          const left = Math.max(12, Math.min(x, width - Math.min(320, width - 24) - 12));
          setPosition({ left, top: Math.max(12, y + height + 4) });
          setOpen(true);
        });
      } else setOpen(true);
    }
    const width = Math.min(320, (Dimensions?.get?.("window")?.width || 360) - 24);
    if (!enabled) return null;
    return h(View, { ref: anchor, collapsable: false, style: { flexShrink: 0, alignSelf: "center" } },
      h(IconButton, { title: "QuickSwitch accounts", expanded: open, onPress: show }, h(PersonIcon)),
      open && h(Modal, { visible: true, transparent: true, animationType: "fade", onRequestClose: dismiss, statusBarTranslucent: true },
        h(View, { style: { flex: 1 } },
          h(Pressable, { accessibilityLabel: "Dismiss QuickSwitch", onPress: dismiss, style: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.28)" } }),
          h(View, { style: { position: "absolute", left: position.left, top: position.top, width, maxHeight: "76%" } },
            h(ScrollView, { keyboardShouldPersistTaps: "handled", style: { flexGrow: 0 } }, menu())))));
  }

  // Endcord Next exposes loaded Metro module descriptors; inspect only profile UI paths.
  // Never initialize modules or examine authentication/account stores.
  const key = "quickswitch-native-header";
  const typeName = t => String(t?.displayName || t?.name || t?.type?.displayName || t?.type?.name || "");
  function isElement(e) { return React.isValidElement(e); }
  function children(e) { const x = e?.props?.children; return Array.isArray(x) ? x : x == null ? [] : [x]; }
  function exists(e, predicate, depth = 0) {
    if (depth > 8) return false;
    if (Array.isArray(e)) return e.some(x => exists(x, predicate, depth + 1));
    return isElement(e) && (predicate(e) || children(e).some(x => exists(x, predicate, depth + 1)));
  }
  let closeAssets;
  function closeIcon(e) {
    const p = e.props || {};
    const tags = [typeName(e.type), p.name, p.iconName, p.testID, p.accessibilityLabel, p.icon?.name].filter(v => typeof v === "string").join(" ");
    if (/(?:^|\b)(?:x|close|dismiss|sluiten)(?:\b|icon|button)|(?:X|Close)(?:Small|Large|Medium)?Icon/i.test(tags)) return true;
    if (!closeAssets) {
      closeAssets = new Set();
      for (const name of ["XIcon", "XSmallIcon", "XLargeIcon", "XMediumIcon", "CloseIcon", "ic_close_24px", "ic_close_24px-white"]) {
        try { const id = vendetta.ui?.assets?.getAssetIDByName?.(name); if (Number.isInteger(id) && id > 0) closeAssets.add(id); } catch {}
      }
    }
    return [p.icon, p.source, p.asset, p.iconSource].some(v => closeAssets.has(v));
  }
  function closeButton(e) {
    if (!isElement(e)) return false;
    const p = e.props || {};
    const name = typeName(e.type);
    const action = typeof p.onPress === "function" || typeof p.onClick === "function" || typeof p.onClose === "function" || /CloseButton|DismissButton/i.test(name);
    return action && (exists(e, closeIcon) || exists(p.icon, closeIcon) || exists(p.leadingIcon, closeIcon));
  }
  function badge(e) {
    if (!isElement(e)) return false;
    const p = e.props || {};
    if (/badge|unread|notificationcount/i.test([typeName(e.type), p.testID, p.accessibilityLabel].join(" "))) return true;
    return /^\d{1,3}\+?$/.test(String(p.children)) && (e.type === Text || /Text/i.test(typeName(e.type)));
  }
  function containsClose(e) { return exists(e, closeButton); }
  function containsBadge(e) { return exists(e, badge); }
  function layoutRow(e) {
    try {
      const style = RN.StyleSheet?.flatten?.(e.props?.style) || e.props?.style;
      return style?.flexDirection === "row" || /Header|Toolbar|HStack|NavigationBar/i.test(typeName(e.type));
    } catch { return false; }
  }
  function directAnchor(e) {
    if (closeButton(e)) return true;
    // A close + unread badge often lives inside a single compound button.
    return isElement(e) && children(e).length <= 3 && containsClose(e);
  }
  function insert(root, selfOnly, depth = 0) {
    if (depth > 12) return root;
    if (Array.isArray(root)) {
      for (let i = 0; i < root.length; i++) {
        const next = insert(root[i], selfOnly, depth + 1);
        if (next !== root[i]) { const list = [...root]; list[i] = next; return list; }
      }
      return root;
    }
    if (!isElement(root)) return root;
    if (exists(root, e => e.key === key || e.type === HeaderSwitch)) return root;
    for (const slot of ["headerLeft", "left", "leading", "leadingContent", "leftElement", "leftContent", "leftButton"]) {
      const element = root.props?.[slot];
      if (!isElement(element) || !containsClose(element) || exists(element, e => e.key === key || e.type === HeaderSwitch)) continue;
      if (!selfOnly && !containsBadge(element)) continue;
      const next = insert(element, true, depth + 1);
      return React.cloneElement(root, { [slot]: next === element ? h(View, { style: row }, element, h(HeaderSwitch, { key })) : next });
    }
    const list = children(root);
    if (layoutRow(root) && list.length <= 8) {
      const index = list.findIndex(directAnchor);
      if (index >= 0) {
        let after = index;
        // Keep Discord's close badge with the X, then add the new person icon.
        while (after + 1 < list.length && containsBadge(list[after + 1]) && !containsClose(list[after + 1])) after++;
        const hasBadge = list.slice(index, after + 1).some(containsBadge);
        if (selfOnly || hasBadge) {
          const next = [...list];
          next.splice(after + 1, 0, h(HeaderSwitch, { key }));
          return React.cloneElement(root, undefined, ...next);
        }
      }
    }
    for (let i = 0; i < list.length; i++) {
      const child = list[i];
      if (!isElement(child) && !Array.isArray(child)) continue;
      const next = insert(child, selfOnly, depth + 1);
      if (next !== child) {
        const updated = [...list]; updated[i] = next;
        return React.cloneElement(root, undefined, ...updated);
      }
    }
    return root;
  }
  function selfProps(props) {
    return props?.isSelf === true || props?.isOwnProfile === true || props?.isCurrentUser === true || props?.isCurrentUserProfile === true || props?.isSelfProfile === true || props?.isViewingOwnProfile === true;
  }
  function pathInfo(path) {
    if (typeof path !== "string" || !/\.(?:tsx?|jsx?)$/i.test(path)) return null;
    if (!/(?:profile|you[_/-]?tab|user[_/-]?settings|account[_/-]?tab)/i.test(path)) return null;
    if (/edit|customization|banner|avatar|upsell|badge|bio|animation|decorat|profileeffect|profiletheme|test/i.test(path)) return null;
    const base = path.split("/").pop();
    const self = /(?:self[_/-]?profile|own[_/-]?profile|my[_/-]?profile|current[_/-]?user|you[_/-]?tab|account[_/-]?tab|UserProfileTab|ProfileTabScreen|YouScreen)/i.test(path);
    if (!/(?:header|screen|toolbar|topbar|navbar|navigation|profiletab|youtab|profileview|userprofile|profilepage)/i.test(base)) return null;
    return { self };
  }
  function patchMethod(obj, method, path, self) {
    if (!obj || typeof obj[method] !== "function" || obj[method].prototype?.render) return;
    let methods = patched.get(obj);
    if (!methods) patched.set(obj, methods = new Set());
    if (methods.has(method)) return;
    try {
      const undo = vendetta.patcher.after(method, obj, (args, root) => {
        if (!enabled || !isElement(root)) return root;
        try {
          const next = insert(root, self || selfProps(args?.[0]));
          if (next !== root) headerHits++;
          return next;
        } catch { return root; }
      });
      if (typeof undo === "function") {
        methods.add(method); unpatches.push(undo); matchedPaths.add(path);
      }
    } catch {}
  }
  function scan() {
    if (!enabled) return;
    const modules = vendetta.metro.modules;
    if (!modules) return;
    const before = matchedPaths.size;
    for (const id in modules) {
      try {
        const mod = modules[id];
        const path = mod?.__filePath;
        const info = pathInfo(path);
        if (!info || !mod.isInitialized || mod.hasError) continue;
        const exports = mod.publicModule?.exports;
        if (!exports || typeof exports !== "object") continue;
        for (const name of Object.keys(exports)) {
          if (name !== "default" && !/profile|header|you|toolbar|screen/i.test(name)) continue;
          const exp = exports[name];
          if (typeof exp === "function") patchMethod(exports, name, path, info.self);
          else if (exp && typeof exp === "object") {
            patchMethod(exp, "type", path, info.self);
            patchMethod(exp, "render", path, info.self);
            if (exp.type && typeof exp.type === "object") patchMethod(exp.type, "render", path, info.self);
          }
        }
      } catch {}
    }
    if (before !== matchedPaths.size) changes();
  }
  return {
    onLoad() {
      if (enabled) return;
      enabled = true; scan(); scanTimer = setInterval(scan, 1800);
    },
    onUnload() {
      enabled = false;
      if (scanTimer !== null) clearInterval(scanTimer);
      scanTimer = null;
      while (unpatches.length) { try { unpatches.pop()(); } catch {} }
      matchedPaths.clear(); patched = new WeakMap(); headerHits = 0; changes();
    },
    settings: Settings
  };
})()
