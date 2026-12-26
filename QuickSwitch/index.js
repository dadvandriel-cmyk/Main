(() => {
  "use strict";
  const { React, ReactNative: RN } = vendetta.metro.common;
  const { View, Text, Pressable, ScrollView } = RN;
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
  let enabled = false;
  const unpatches = [];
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
    return {
      choose: nativeScreen("choose") || action(["openAccountSwitcher", "showAccountSwitcher", "openAccountSwitcherModal", "openMultiAccountModal", "showAccountSwitcherActionSheet"]),
      add: nativeScreen("add") || action(["openAddAccountModal", "openAddAccountSheet", "showAddAccountModal", "openAddAccountFlow"]),
      switchUser: action(["switchAccountById", "switchToAccountById"])
    };
  }
  let pending = false;
  function Panel({ dismiss = () => {} }) {
    const [, refresh] = React.useReducer(n => n + 1, 0);
    const [error, setError] = React.useState("");
    React.useEffect(() => {
      const stores = [store("UserStore"), store("MultiAccountStore")].filter(Boolean);

      stores.forEach(s => s.addChangeListener?.(refresh));
      return () => {

        stores.forEach(s => s.removeChangeListener?.(refresh));
      };
    }, []);
    const { users, current } = accounts();
    const api = actions();

    async function run(id, chooserOnly = false) {
      if (pending || !enabled) return;
      const live = accounts();
      if (id && live.current === id) return;
      if (id && !live.users.some(u => u.id === id)) return setError("Account list changed. Reopen QuickSwitch.");
      const native = actions();
      // A generic switchAccount export has no guaranteed ID-based signature.
      const direct = id ? native.switchUser : native.add;
      const fn = chooserOnly ? native.choose : (id ? native.choose || direct : direct || native.choose);
      if (!fn) return setError("No compatible Discord account action is available.");
      pending = true;
      setError("");
      try {
        const result = await (id && fn === direct ? fn(id) : fn());
        if (result === false || result?.success === false || result?.error) throw Error();
        dismiss();
      } catch {
        setError("Discord could not complete the request. Sign in again through Discord’s own account menu.");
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
      api.add && button("+  Add Account", () => run()),
      api.choose && button("Open Discord account switcher", () => run(null, true)),

      !api.add && !api.choose && label("No Discord sign-in screen detected. Check the arrow beside your profile name for Add Account.", { margin: 10, lineHeight: 18 }),
      !!error && label(error, { margin: 10, color: "#ffb5ad", lineHeight: 18 }));
  }
  const ID = "QUICKSWITCH_ACCOUNTS";
  const title = () => "Account Switcher";
  let constants, installed = false, lastSections;
  // Only navigate to routes present in the current Discord navigator.
  // Never send a password, token or account ID as a route parameter.
  function nativeScreen(kind) {
    try {
      const ref = lookup("getRootNavigationRef")?.getRootNavigationRef?.();
      const nav = ref?.current ?? ref ?? metro.common.navigation;
      if (!nav?.navigate) return;
      const match = kind === "add" ? /^(?:user)?addaccount(?:screen|modal)?$/ :
        /^(?:user)?(?:accountswitcher|switchaccounts?|manageaccounts|multiaccountswitcher)(?:screen|modal|sheet)?$/;
      const accepts = name => typeof name === "string" && match.test(name.replace(/[_ -]/g, "").toLowerCase());
      let state = nav.getRootState?.() ?? nav.getState?.();
      for (let depth = 0; state && depth < 12; depth++) {
        const name = state.routeNames?.find(accepts);
        if (name) return () => nav.navigate(name);
        state = state.routes?.[state.index ?? 0]?.state;
      }
      const rows = constants?.SETTING_RENDERER_CONFIG ?? {};
      for (const key of Object.keys(rows)) {
        if (key !== key.toUpperCase() || !accepts(key)) continue;
        const row = rows[key];
        if (typeof row?.onPress === "function") return () => row.onPress();
        const route = row?.screen?.route;
        if (accepts(route)) return () => nav.navigate(route);
      }
    } catch {}
  }
  function openPage() {
    try {
      const ref = lookup("getRootNavigationRef")?.getRootNavigationRef?.();
      const nav = ref?.current ?? ref ?? metro.common.navigation;
      nav.navigate("VendettaCustomPage", { title: title(), render: Settings });
    } catch {
      RN.Alert?.alert("QuickSwitch", "Open Endcord → Plugins → QuickSwitch → Settings.");
    }
  }
  function register() {
    const obj = lookup("SETTING_RENDERER_CONFIG");
    if (!obj) return false;
    if (obj.SETTING_RENDERER_CONFIG?.[ID]?.onPress === openPage) return true;
    const field = "SETTING_RENDERER_CONFIG";
    const original = Object.getOwnPropertyDescriptor(obj, field);
    if (!original?.configurable) return false;
    let value = obj[field];
    const icon = vendetta.ui?.assets?.getAssetIDByName?.("UserIcon");
    const Icon = lookup("TableRowIcon")?.TableRowIcon;
    const row = { type: "pressable", title, useTitle: title, icon,
      IconComponent: () => icon && Icon ? h(Icon, { source: icon }) : h(PersonIcon),
      usePredicate: () => enabled, withArrow: true, onPress: openPage };
    // Endcord builds a new config on each read. Preserve its live getter.
    function get() {
      const base = original.get ? original.get.call(obj) : value;
      return enabled ? { ...base, [ID]: row } : base;
    }
    Object.defineProperty(obj, field, {
      configurable: true, enumerable: original.enumerable, get,
      set(next) { if (original.set) original.set.call(obj, next); else value = next; }
    });
    constants = obj;
    unpatches.push(() => {
      if (Object.getOwnPropertyDescriptor(obj, field)?.get === get)
        Object.defineProperty(obj, field, "value" in original ? { ...original, value } : original);
    });
    return true;
  }
  function removeRow(list) {
    if (!Array.isArray(list)) return;
    for (let i = list.length - 1; i >= 0; i--)
      if (list[i]?.settings?.includes(ID)) list.splice(i, 1);
  }
  function pin(list) {
    if (!enabled || !Array.isArray(list) || !list.some(s => s?.settings?.includes("ACCOUNT"))) return;
    try {
      if (!register()) return;
      removeRow(list);
      const index = list.findIndex(s => s?.settings?.includes("ACCOUNT"));
      list.splice(index, 0, { label: "QuickSwitch", title: "QuickSwitch", settings: [ID] });
      lastSections = list;
    } catch {}
  }
  function install() {
    if (installed || !enabled) return;
    try {
      register();
      const lists = lookup("createList");
      const screen = metro.findByName?.("SettingsOverviewScreen", false);
      if (lists?.createList) {
        const hook = vendetta.patcher.before || vendetta.patcher.after;
        unpatches.push(hook("createList", lists, args => { pin(args[0]?.sections); }));
        installed = true;
      }
      if (screen?.default && vendetta.utils?.findInReactTree) {
        unpatches.push(vendetta.patcher.after("default", screen, (_, result) => {
          try {
            const node = vendetta.utils.findInReactTree(result, n => Array.isArray(n?.props?.sections));
            pin(node?.props?.sections);
          } catch {}
          return result;
        }));
        installed = true;
      }
    } catch {}
  }
  function Settings() {
    return h(ScrollView, { contentContainerStyle: { padding: 16 } },
      h(Panel), label("QuickSwitch 0.7 • " + (lastSections ? "Settings row added" : "Open Discord Settings again"), { marginTop: 16 }));
  }
  let timer;
  return {
    settings: Settings,
    onLoad() {
      if (enabled) return;
      enabled = true;
      // Let Discord present its own mobile sign-in and verification UI.
      try {
        const mobile = lookup("getCanUseMultiAccountMobile");
        if (typeof mobile?.getCanUseMultiAccountMobile === "function" && !mobile.getCanUseMultiAccountMobile()) {
          const undo = vendetta.patcher.after("getCanUseMultiAccountMobile", mobile, () => true);
          if (typeof undo === "function") unpatches.push(undo);
        }
      } catch {}
      install();
      if (!installed) timer = setInterval(() => {
        install();
        if (installed) clearInterval(timer);
      }, 3000);
    },
    onUnload() {
      enabled = false;
      if (timer != null) clearInterval(timer);
      while (unpatches.length) { try { unpatches.pop()(); } catch {} }
      try { removeRow(lastSections); } catch {}
      constants = lastSections = timer = undefined;
      installed = false;
    }
  };
})()
