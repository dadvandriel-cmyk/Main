(() => {
  "use strict";
  const { React, ReactNative: RN } = vendetta.metro.common;
  const { View, Text, Pressable, ScrollView, TextInput, Image } = RN;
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
  // Saved locally: account IDs with your nicknames and order. Never names from Discord, tokens or sessions.
  const data = vendetta.plugin?.storage ?? {};
  const MAX_LABEL = 32;
  const cleanLabel = value => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, MAX_LABEL);
  function savedLabels() {
    const value = data.labels;
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }
  function savedOrder() {
    return Array.isArray(data.order) ? data.order.map(String) : [];
  }
  // Saved order first, then accounts not ordered yet in Discord's order.
  function ordered(users, order = savedOrder()) {
    const rank = new Map(order.map((id, i) => [id, i]));
    return users.map((u, i) => [u, rank.has(u.id) ? rank.get(u.id) : order.length + i])
      .sort((a, b) => a[1] - b[1]).map(pair => pair[0]);
  }
  function avatarURL(user) {
    for (const source of [user, store("UserStore")?.getUser?.(user.id)]) {
      try {
        const url = source?.getAvatarURL?.(undefined, 64);
        if (typeof url === "string" && /^https:\/\//.test(url)) return url;
      } catch {}
    }
    const id = String(user.id);
    if (!/^\d+$/.test(id)) return;
    if (typeof user.avatar === "string" && /^(?:a_)?[0-9a-f]{32}$/.test(user.avatar))
      return "https://cdn.discordapp.com/avatars/" + id + "/" + user.avatar + ".png?size=64";
    let index = 0;
    try {
      if (user.discriminator && user.discriminator !== "0") index = Number(user.discriminator) % 5;
      else if (typeof BigInt === "function") index = Number(BigInt(id) / BigInt(4194304) % BigInt(6));
    } catch {}
    return "https://cdn.discordapp.com/embed/avatars/" + (index || 0) + ".png";
  }
  function Avatar({ uri, name }) {
    const [failed, setFailed] = React.useState(false);
    const size = { width: 32, height: 32, borderRadius: 16, marginRight: 12, backgroundColor: c.edge };
    if (uri && !failed && Image)
      return h(Image, { source: { uri }, accessible: false, onError: () => setFailed(true), style: size });
    return h(View, { accessible: false, style: { ...size, alignItems: "center", justifyContent: "center" } },
      text(String(name || "?").slice(0, 1).toUpperCase(), { fontWeight: "700" }));
  }
  function accounts() {
    const saved = store("MultiAccountStore");
    const users = new Map();
    let me;
    function put(user) {
      if (!user?.id || users.has(String(user.id))) return;
      const id = String(user.id);
      const name = user.username || user.globalName || id;
      users.set(id, { id, name, global: typeof user.globalName === "string" && user.globalName !== name ? user.globalName : "",
        avatar: avatarURL(user) });
    }
    try { me = store("UserStore")?.getCurrentUser?.(); put(me); } catch {}
    try {
      const list = saved?.getValidUsers?.() ?? saved?.getUsers?.();
      if (Array.isArray(list)) list.forEach(put);
    } catch {}
    return { current: me?.id == null ? undefined : String(me.id), users: ordered([...users.values()]) };
  }

  // Optional Discord exports vary across Android releases.
  function action(names) {
    for (const name of names) {
      const mod = lookup(name);
      if (typeof mod?.[name] === "function") return mod[name].bind(mod);
    }
  }
  // Endcord's showSheet contract: a component module promise, key and props.
  const sheetName = /^(?:User|Mobile)?(?:MultiAccount(?:Switcher|Selector)?|AccountSwitcher|SwitchAccounts?|ManageAccounts|AddAccount)(?:ActionSheet|BottomSheet|Sheet)$/;
  const sheetKeys = new Set();
  function findSheets() {
    const found = {};
    const host = lookup("openLazy", "hideActionSheet");
    if (typeof host?.openLazy !== "function") return found;
    function consider(name, component) {
      if (!sheetName.test(name) || !(typeof component === "function" ||
          (typeof component === "object" && component?.$$typeof))) return;
      const kind = name.includes("AddAccount") ? "add" : "choose";
      if (found[kind]) return;
      const key = "QuickSwitch-" + kind;
      found[kind] = () => {
        sheetKeys.add(key);
        return host.openLazy(Promise.resolve({ default: component }), key, {});
      };
    }
    const mods = metro.modules;
    if (mods) {
      const entries = typeof mods.values === "function" ? mods.values() : Object.values(mods);
      for (const mod of entries) {
        try {
          if (!mod?.isInitialized || mod.hasError) continue;
          const file = mod.__filePath || "";
          if (!/account/i.test(file)) continue;
          const exp = mod.publicModule?.exports;
          if (!exp) continue;
          const base = file.split("/").pop().replace(/(?:\.native)?\.[jt]sx?$/, "");
          consider(base, exp.default ?? exp);
          for (const name of Object.keys(exp)) if (sheetName.test(name)) consider(name, exp[name]);
        } catch {}
      }
    }
    if (!found.choose) {
      for (const name of ["AccountSwitcherActionSheet", "MultiAccountActionSheet", "SwitchAccountActionSheet", "AccountSwitcherBottomSheet", "AccountSwitcherSheet"]) {
        try { consider(name, metro.findByName?.(name)); } catch {}
        if (found.choose) break;
      }
    }
    return found;
  }
  function actions() {
    const choose = nativeScreen("choose") || action(["openAccountSwitcher", "showAccountSwitcher", "openAccountSwitcherModal", "openMultiAccountModal", "showAccountSwitcherActionSheet", "openAccountSwitcherActionSheet", "openAccountSwitcherSheet", "showMultiAccountActionSheet"]);
    const add = nativeScreen("add") || action(["openAddAccountModal", "openAddAccountSheet", "showAddAccountModal", "openAddAccountFlow", "openAddAccountActionSheet"]);
    const sheets = choose && add ? {} : findSheets();
    return {
      choose: choose || sheets.choose, add: add || sheets.add,
      sheet: Boolean(sheets.choose || sheets.add),
      switchUser: action(["switchAccountById", "switchToAccountById"])
    };
  }
  // Retain only the error category. Discord owns all challenge data and input.
  function verificationStatus(result) {
    for (const data of [result, result?.body, result?.error, result?.response?.data, result?.error?.body]) {
      const message = typeof data === "string" ? data : data?.message;
      if ([message, data?.code].some(v => typeof v === "string" &&
          /(?:\brp[ _-]?id\b|rp_id|relying party id|digital asset links)/i.test(v))) return "Passkey";
      if (!data || typeof data !== "object") continue;
      if (data.code === 60003 || data.mfa === true || data.mfa_required === true ||
          data.mfa?.required === true || data.mfa?.methods?.length > 0) return "MFA";
      if (data.code === 50178 || data.verification_required === true || data.email_verification_required === true)
        return "Account verification";
    }
    return "";
  }
  // Discord may never settle a call. Release the lock after this delay.
  const TIMEOUT = 15000;
  let pending = false;
  function settle(value) {
    let id;
    const limit = new Promise(resolve => { id = setTimeout(() => resolve(timedOut), TIMEOUT); });
    return Promise.race([Promise.resolve(value), limit]).finally(() => clearTimeout(id));
  }
  const timedOut = {};
  function Panel({ dismiss = () => {} }) {
    const [, refresh] = React.useReducer(n => n + 1, 0);
    const [error, setError] = React.useState("");
    const [busy, setBusy] = React.useState(false);
    const [notice, setNotice] = React.useState("");
    const live = React.useRef(true);
    React.useEffect(() => {
      live.current = true;
      const stores = [store("UserStore"), store("MultiAccountStore")].filter(Boolean);

      stores.forEach(s => s.addChangeListener?.(refresh));
      return () => {
        live.current = false;
        stores.forEach(s => s.removeChangeListener?.(refresh));
      };
    }, []);
    const { users, current } = accounts();
    const [scan, rescan] = React.useReducer(n => n + 1, 0);
    const api = React.useMemo(actions, [scan, current, users.length]);

    const [challenge, setChallenge] = React.useState("");
    const [help, setHelp] = React.useState(false);
    // Draft while editing: { labels, order }. Nothing is saved until Save.
    const [draft, setDraft] = React.useState(null);
    if (typeof vendetta.storage?.useProxy === "function") vendetta.storage.useProxy(data);
    const names = savedLabels();
    React.useEffect(() => { setChallenge(""); setError(""); setNotice(""); }, [current]);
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
      // Ignore updates once the panel has closed.
      const show = (set, value) => { if (live.current) set(value); };
      show(setBusy, true);
      show(setError, "");
      show(setChallenge, "");
      show(setNotice, "");
      try {
        const result = await settle(id && fn === direct ? fn(id) : fn());
        if (result === timedOut) return show(setError, "Discord did not respond. Try again.");
        const status = verificationStatus(result);
        if (status) return show(setChallenge, status);
        if (result === false || result?.success === false || result?.error) throw Error();
        show(setNotice, id && fn === direct ? "Switch requested." : "Opened in Discord.");
        dismiss();
      } catch (failure) {
        const status = verificationStatus(failure);
        if (status) return show(setChallenge, status);
        show(setError, "Discord could not complete the request. Sign in again through Discord’s own account menu.");
      } finally {
        pending = false;
        show(setBusy, false);
      }
    }
    const button = (title, onPress, active = false, key = title) =>
      h(Pressable, { key, accessibilityRole: "button", accessibilityLabel: title, accessibilityState: { selected: active },
        disabled: active || busy, onPress, style: ({ pressed }) => ({ ...row, padding: 12, minHeight: 50, borderRadius: 12, backgroundColor: pressed || active ? "#30333a" : "transparent" }) },
        text(title, { flex: 1, fontWeight: "600" }, { numberOfLines: 1 }),
        active ? text("✓", { color: c.green, fontSize: 20 }) : label("›", { fontSize: 22 }));
    const account = u => {
      const active = u.id === current;
      const nick = typeof names[u.id] === "string" ? cleanLabel(names[u.id]) : "";
      const title = nick || u.global || "@" + u.name;
      const handle = title === "@" + u.name ? "" : "@" + u.name;
      return h(Pressable, { key: u.id, accessibilityRole: "button", accessibilityLabel: handle ? title + ", " + handle : title,
        accessibilityState: { selected: active }, disabled: active || busy, onPress: () => run(u.id),
        style: ({ pressed }) => ({ ...row, padding: 10, minHeight: 56, borderRadius: 12, backgroundColor: pressed || active ? "#30333a" : "transparent" }) },
        h(Avatar, { uri: u.avatar, name: nick || u.global || u.name }),
        h(View, { style: { flex: 1 } },
          text(title, { fontWeight: "600" }, { numberOfLines: 1 }),
          !!handle && label(handle, {}, { numberOfLines: 1 })),
        active ? text("✓", { color: c.green, fontSize: 20 }) : label("›", { fontSize: 22 }));
    };
    const small = (title, onPress, disabled, hint) =>
      h(Pressable, { key: hint, accessibilityRole: "button", accessibilityLabel: hint, disabled, onPress,
        style: { width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.35 : 1 } },
        text(title, { fontSize: 18 }));
    function startEditing() {
      setDraft({ labels: Object.fromEntries(users.map(u => [u.id, typeof names[u.id] === "string" ? names[u.id] : ""])),
        order: users.map(u => u.id) });
    }
    function move(index, step) {
      setDraft(d => {
        const order = d.order.slice();
        const to = index + step;
        if (to < 0 || to >= order.length) return d;
        [order[index], order[to]] = [order[to], order[index]];
        return { ...d, order };
      });
    }
    function save() {
      const visible = new Set(users.map(u => u.id));
      // Keep entries for accounts Discord is not listing right now.
      const labels = {};
      for (const [id, value] of Object.entries(savedLabels())) if (!visible.has(id)) labels[id] = cleanLabel(value);
      for (const id of visible) { const value = cleanLabel(draft.labels[id]); if (value) labels[id] = value; }
      data.labels = labels;
      data.order = [...draft.order.filter(id => visible.has(id)), ...savedOrder().filter(id => !visible.has(id))];
      setDraft(null);
      refresh();
    }
    function forget() {
      delete data.labels;
      delete data.order;
      setDraft(null);
      refresh();
    }
    const editor = () => {
      const byId = new Map(users.map(u => [u.id, u]));
      const order = [...draft.order.filter(id => byId.has(id)), ...users.map(u => u.id).filter(id => !draft.order.includes(id))];
      return [
        label("Nicknames and order are saved only in this plugin on this device. Leave a name empty to use Discord’s.", { margin: 10, lineHeight: 18 }),
        ...order.map((id, i) => {
          const u = byId.get(id);
          return h(View, { key: "edit-" + id, style: { ...row, paddingVertical: 4, paddingHorizontal: 6 } },
            h(Avatar, { uri: u.avatar, name: u.global || u.name }),
            h(TextInput, { value: draft.labels[id] ?? "", placeholder: u.global || "@" + u.name, placeholderTextColor: c.muted,
              maxLength: MAX_LABEL, autoCorrect: false, accessibilityLabel: "Nickname for @" + u.name,
              onChangeText: value => setDraft(d => ({ ...d, labels: { ...d.labels, [id]: value } })),
              style: { flex: 1, minHeight: 44, color: c.fg, fontSize: 15, paddingHorizontal: 10, borderWidth: 1, borderColor: c.edge, borderRadius: 10, backgroundColor: c.card } }),
            small("↑", () => move(i, -1), i === 0, "Move @" + u.name + " up"),
            small("↓", () => move(i, 1), i === order.length - 1, "Move @" + u.name + " down"));
        }),
        button("Save names and order", save),
        button("Cancel", () => setDraft(null)),
        button("Forget saved names and order", forget)
      ];
    };
    return h(View, { style: { backgroundColor: c.bg, padding: 10, borderRadius: 18, borderWidth: 1, borderColor: c.edge } },
      text(draft ? "Edit accounts" : "Switch account", { fontSize: 18, fontWeight: "700", margin: 10 }),
      ...(draft ? editor() : users.map(account)),
      !users.length && label("No accounts visible to QuickSwitch.", { margin: 10 }),
      !draft && users.length > 0 && button("Edit names and order", startEditing),
      !draft && api.add && button("+  Add Account", () => run()),
      !draft && api.choose && button("Open Discord account switcher", () => run(null, true)),

      !api.add && !api.choose && label("No compatible Discord menu found. Open the arrow next to your profile name, then return here and rescan.", { margin: 10, lineHeight: 18 }),
      button("Rescan Discord menus", () => { setError(""); rescan(); }),
      label((api.sheet ? "Account sheet found" : api.choose || api.add ? "Account screen or action found" : "No account menu") +
        " • " + users.length + " visible • Scan " + (scan + 1), { margin: 10 }),
      button("Passkey or MFA help", () => setHelp(v => !v)),
      (help || challenge === "Passkey") && label("RP ID error? Cancel the passkey prompt. In Discord, choose another verification method if offered. Use your authenticator or an unused backup code only in Discord. If passkeys are your only option, use the official Discord app or discord.com. That login stays separate from Endcord.", { margin: 10, lineHeight: 20 }),
      !!challenge && challenge !== "Passkey" && label(challenge + " required. Complete the prompt in Discord. If it did not appear, open Discord’s account menu and sign in again.", { margin: 10, lineHeight: 19 }),
      !!challenge && challenge !== "Passkey" && (api.add || api.choose) && button("Sign in through Discord", () => run()),
      busy && label("Opening…", { margin: 10 }),
      !!notice && label(notice, { margin: 10, color: c.green }),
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
        /^(?:user)?(?:accountswitcher|switchaccounts?|manageaccounts|multiaccountswitcher|multiaccount)(?:screen|modal|sheet|actionsheet|bottomsheet)?$/;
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
    // Endcord may have copied this row into its own getter. Keep the module for later lookups.
    if (obj.SETTING_RENDERER_CONFIG?.[ID]?.onPress === openPage) { constants = obj; return true; }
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
      h(Panel), label("QuickSwitch 0.10 • " + (lastSections ? "Settings row added" : "Open Discord Settings again"), { marginTop: 16 }));
  }
  let timer, attempts = 0;
  const MAX_ATTEMPTS = 20;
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
      attempts = 0;
      // Discord loads its settings module late. Retry every 3 s for a minute, then every 15 s.
      const retry = delay => setInterval(() => {
        install();
        if (installed) { clearInterval(timer); timer = undefined; }
        else if (++attempts === MAX_ATTEMPTS) { clearInterval(timer); timer = retry(15000); }
      }, delay);
      if (!installed) timer = retry(3000);
    },
    onUnload() {
      enabled = false;
      for (const key of sheetKeys) {
        try { lookup("openLazy", "hideActionSheet")?.hideActionSheet(key); } catch {}
      }
      sheetKeys.clear();
      if (timer != null) clearInterval(timer);
      while (unpatches.length) { try { unpatches.pop()(); } catch {} }
      try { removeRow(lastSections); } catch {}
      constants = lastSections = timer = undefined;
      installed = false;
    }
  };
})()
