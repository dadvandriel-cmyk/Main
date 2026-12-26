(() => {
  "use strict";
  const { React, ReactNative: RN } = vendetta.metro.common;
  const { View, Text, Pressable, ScrollView, Modal, Dimensions } = RN;
  const h = React.createElement;
  const c = { bg: "#141518", card: "#202227", edge: "#35373e", fg: "#f2f3f5", muted: "#a9abb3", green: "#56cf91" };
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
  const subscriptions = new Set();
  let enabled = false, scanTimer = null, headerHits = 0;
  const unpatches = [], matchedPaths = new Set();
  let patched = new WeakMap();
  const changes = () => { for (const listener of subscriptions) listener(); };

  const { metro } = vendetta;
  function lookup(...names) {
    try { return metro.findByProps(...names); } catch { return null; }
  }
  function store(name) {
    try { return metro.findByStoreName(name); } catch { return null; }
  }
  function accounts() {
    const saved = store("MultiAccountStore");
    const users = new Map();
    let me;
    function put(user) {
      if (!user?.id || users.has(user.id)) return;
      users.set(user.id, { id: user.id, name: user.username || user.globalName || String(user.id) });
    }
    try { me = store("UserStore")?.getCurrentUser?.(); put(me); } catch {}
    try {
      const list = saved?.getValidUsers?.() ?? saved?.getUsers?.();
      if (Array.isArray(list)) list.forEach(put);
    } catch {}
    return { current: me?.id, users: [...users.values()] };
  }

  // Optional Discord exports vary across Android releases.
  function action(names) {
    for (const name of names) {
      const mod = lookup(name);
      if (typeof mod?.[name] === "function") return mod[name].bind(mod);
    }
  }
  function actions() {
    const multi = lookup("switchAccount", "getCanUseMultiAccountMobile")
      || lookup("switchAccount", "switchAccountToken")
      || lookup("switchAccount", "removeAccount");
    return {
      choose: action(["openAccountSwitcher", "showAccountSwitcher", "openAccountSwitcherModal", "openMultiAccountModal", "showAccountSwitcherActionSheet"]),
      add: action(["openAddAccountModal", "openAddAccountSheet", "showAddAccountModal", "openAddAccountFlow"]),
      switchUser: action(["switchAccountById", "switchToAccountById"]) ||
        (typeof multi?.switchAccount === "function" ? id => multi.switchAccount(id) : null)
    };
  }
  let pending = false, nativeFeature = false;
  function Panel({ dismiss = () => {} }) {
    const [, refresh] = React.useReducer(n => n + 1, 0);
    const [error, setError] = React.useState("");
    React.useEffect(() => {
      const stores = [store("UserStore"), store("MultiAccountStore")].filter(Boolean);
      subscriptions.add(refresh);
      stores.forEach(s => s.addChangeListener?.(refresh));
      return () => {
        subscriptions.delete(refresh);
        stores.forEach(s => s.removeChangeListener?.(refresh));
      };
    }, []);
    const { users, current } = accounts();
    const api = React.useMemo(actions, [users.length, current]);
    async function run(id) {
      if (pending || !enabled || (id && current === id)) return;
      if (id && !accounts().users.some(u => u.id === id)) return setError("Account list changed. Reopen QuickSwitch.");
      const direct = id ? api.switchUser : api.add;
      const fn = direct || api.choose;
      if (!fn) return setError(nativeFeature ? "Close this menu and try the arrow beside your profile name. Discord handles adding and switching there if available." : "This Discord build exposes no compatible account menu. Your account is unchanged.");
      pending = true;
      setError("");
      try {
        const result = await (id && direct ? fn(id) : fn());
        if (result === false) throw Error();
        dismiss();
      } catch {
        setError("Discord could not open or complete this action. Check your profile menu.");
      } finally { pending = false; }
    }
    const button = (title, onPress, active = false, key = title) =>
      h(Pressable, { key, accessibilityRole: "button", accessibilityLabel: title, accessibilityState: { selected: active },
        disabled: active, onPress, style: ({ pressed }) => ({ ...row, padding: 12, minHeight: 50, borderRadius: 12, backgroundColor: pressed || active ? "#30333a" : "transparent" }) },
        text(title, { flex: 1, fontWeight: "600" }, { numberOfLines: 1 }),
        active ? text("✓", { color: c.green, fontSize: 20 }) : label("›", { fontSize: 22 }));
    return h(View, { style: { backgroundColor: c.bg, padding: 10, borderRadius: 18, borderWidth: 1, borderColor: c.edge } },
      text("Switch account", { fontSize: 18, fontWeight: "700", margin: 10 }),
      ...users.map(u => button("@" + u.name, () => run(u.id), u.id === current, u.id)),
      !users.length && label("No accounts visible to QuickSwitch.", { margin: 10 }),
      button("+  Add Account", () => run()),
      !!error && label(error, { margin: 10, color: "#ffb5ad", lineHeight: 18 }));
  }
  function Settings() {
    return h(ScrollView, { contentContainerStyle: { padding: 16 } },
      h(Panel), label("QuickSwitch 0.4 • Header matches " + headerHits + " • Banner " +
        (bannerReady ? "ready (" + bannerHits + ")" : "missing"), { marginTop: 16 }),
      label(nativeFeature ? "Mobile switcher feature detected" : "Mobile switcher feature unavailable"));
  }
  function useSwitcher() {
    const [open, setOpen] = React.useState(false);
    const dismiss = () => setOpen(false);
    return { open, setOpen, dismiss, menu: () => h(Panel, { dismiss }) };
  }
  function HeaderSwitch({ floating = false } = {}) {
    React.useEffect(() => {
      if (floating) return;
      inlineCount++; changes();
      return () => { inlineCount--; changes(); };
    }, [floating]);
    const { open, setOpen, dismiss, menu } = useSwitcher();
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
  // Only inspect initialized UI modules here.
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
    const tags = [typeName(e.type), p.name, p.iconName, p.testID, p.accessibilityLabel, p.icon?.name, typeName(p.icon), typeName(p.leadingIcon)].filter(v => typeof v === "string").join(" ");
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
  // Endcord ViewIcons uses this same ProfileBanner export. Place a sibling
  // over the banner so an Image never receives unsupported children.
  let inlineCount = 0, bannerHits = 0, bannerReady = false;
  function BannerButton() {
    const [, redraw] = React.useReducer(n => n + 1, 0);
    React.useEffect(() => { subscriptions.add(redraw); return () => subscriptions.delete(redraw); }, []);
    if (!enabled || inlineCount) return null;
    const inset = RN.StatusBar?.currentHeight || 0;
    return h(View, { pointerEvents: "box-none", style: {
      position: "absolute", left: 66, top: inset + 6, zIndex: 100, elevation: 8,
      width: 48, height: 48
    } }, h(HeaderSwitch, { floating: true }));
  }
  function ownProfile(p) {
    const id = p?.user?.id ?? p?.userId ?? p?.displayProfile?.userId ?? p?.displayProfile?.id;
    if (!id) return selfProps(p);
    return id === store("UserStore")?.getCurrentUser?.()?.id;
  }
  function hookBanner(mod, name = "default") {
    if (!mod) return;
    let obj = mod, method = name;
    for (let i = 0; i < 2 && typeof obj?.[method] === "object"; i++) {
      obj = obj[method];
      method = obj?.render ? "render" : "type";
    }
    if (typeof obj?.[method] !== "function" || patched.get(obj)?.has(method)) return;
    const undo = vendetta.patcher.after(method, obj, ([p], root) => {
      try {
        if (!enabled || !isElement(root) || p?.isEditing || p?.editable || !ownProfile(p)) return root;
        if (root.type === React.Fragment && children(root).some(x => x?.type === BannerButton)) return root;
        bannerHits++;
        return h(React.Fragment, null, root, h(BannerButton, { key: "qs-banner" }));
      } catch { return root; }
    });
    if (typeof undo === "function") {
      if (!patched.has(obj)) patched.set(obj, new Set());
      patched.get(obj).add(method);
      unpatches.push(undo);
      bannerReady = true;
    }
  }
  function discover() {
    for (const name of ["ProfileBanner", "UserProfileBanner", "UserProfileHeader", "YouTabHeader", "UserProfileTabHeader", "UserProfileScreenHeader"]) {
      try {
        const mod = metro.findByName?.(name, false);
        if (!mod) continue;
        if (name.endsWith("Banner")) hookBanner(mod);
        else patchMethod(mod, "default", name, /TabHeader/.test(name));
      } catch {}
    }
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
          const next = insert(root, self || ownProfile(args?.[0]));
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
    for (const id of modules instanceof Map ? modules.keys() : Object.keys(modules)) {
      try {
        const mod = modules instanceof Map ? modules.get(id) : modules[id];
        const path = mod?.__filePath;
        if (mod?.isInitialized && !mod.hasError && /(?:^|\/)(?:User)?ProfileBanner\.[jt]sx?$/i.test(path)) {
          const m = mod.publicModule?.exports;
          hookBanner(m);
          hookBanner(m, "ProfileBanner");
          hookBanner(m, "UserProfileBanner");
          continue;
        }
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
      enabled = true;
      const feature = lookup("getCanUseMultiAccountMobile");
      if (typeof feature?.getCanUseMultiAccountMobile === "function") {
        try {
          const undo = vendetta.patcher.after("getCanUseMultiAccountMobile", feature, () => true);
          if (typeof undo === "function") { unpatches.push(undo); nativeFeature = true; }
        } catch {}
      }
      discover(); scan(); scanTimer = setInterval(scan, 3000);
    },
    onUnload() {
      enabled = false; nativeFeature = false;
      if (scanTimer !== null) clearInterval(scanTimer);
      scanTimer = null;
      while (unpatches.length) { try { unpatches.pop()(); } catch {} }
      matchedPaths.clear(); patched = new WeakMap(); headerHits = 0; bannerHits = 0; bannerReady = false; changes();
    },
    settings: Settings
  };
})()

