(() => {
  "use strict";
  const { React, ReactNative: RN, FluxDispatcher } = vendetta.metro.common;
  const { View, Text, TextInput, Pressable, ScrollView, Switch } = RN;
  const h = React.createElement;
  const storage = vendetta.plugin.storage;
  const metro = vendetta.metro;
  const unpatches = [];
  let active = false;
  let chatHook = false;
  let profileHook = false;
  let profileRendered = false;
  let roles = normalize(storage.roles);
  const subscribers = new Set();

  function clean(value, max) {
    return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, max) : "";
  }
  function snowflake(value) { return typeof value === "string" && /^\d{17,20}$/.test(value); }
  function hex(value, fallback) { return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback; }
  function normalize(value) {
    if (!Array.isArray(value)) return [];
    return value.slice(0, 100).filter(x => x && typeof x === "object" && snowflake(x.userId) && clean(x.name, 32) && (!x.guildId || snowflake(x.guildId))).map((x, i) => ({
      id: clean(x.id, 80) || "role-" + i, name: clean(x.name, 32), icon: clean(x.icon, 12),
      userId: x.userId, guildId: x.guildId || "", color: hex(x.color, "#8da2fb"),
      color2: hex(x.color2, "#e29cfc"), style: ["solid", "gradient", "holographic"].includes(x.style) ? x.style : "solid",
      enabled: x.enabled !== false
    }));
  }
  function notify() { for (const fn of subscribers) fn(); }
  function store(name) { try { return metro.findByStoreName(name); } catch { return undefined; } }
  function currentUser() { return store("UserStore")?.getCurrentUser?.()?.id || ""; }
  function currentGuild() { return store("SelectedGuildStore")?.getGuildId?.() || ""; }
  function forUser(id, guild) {
    return active ? roles.filter(r => r.enabled && r.userId === id && (!r.guildId || r.guildId === guild)) : [];
  }
  function save(next) {
    roles = normalize(next);
    storage.roles = roles.map(r => ({ ...r }));
    notify();
    refreshProfiles();
  }
  function refreshProfiles() {
    try { store("UserProfileStore")?.emitChange?.(); } catch {}
  }
  function colorAt(a, b, t) {
    const n = s => parseInt(s.slice(1), 16);
    const x = n(a), y = n(b);
    const mix = shift => Math.round(((x >> shift) & 255) * (1 - t) + ((y >> shift) & 255) * t).toString(16).padStart(2, "0");
    return "#" + mix(16) + mix(8) + mix(0);
  }
  function chipColor(role, t) {
    if (role.style === "gradient") return colorAt(role.color, role.color2, t);
    if (role.style === "holographic") {
      const colors = [role.color, "#79e5df", "#e7a5ff", role.color2];
      const p = t * (colors.length - 1), i = Math.min(colors.length - 2, Math.floor(p));
      return colorAt(colors[i], colors[i + 1], p - i);
    }
    return role.color;
  }
  function RoleChip({ role }) {
    const letters = Array.from(role.name || "New role");
    return h(View, { accessibilityLabel: "Local role: " + role.name, style: { backgroundColor: "#20242e", borderColor: role.color, borderWidth: 1, borderRadius: 9, alignSelf: "flex-start", margin: 3, paddingVertical: 5, paddingHorizontal: 9, flexDirection: "row", alignItems: "center" } },
      h(Text, { style: { color: role.color, marginRight: 5 } }, role.icon || "◆"),
      h(Text, { style: { fontWeight: "600", fontSize: 13 } }, ...letters.map((c, i) => h(Text, { key: i, style: { color: chipColor(role, i / Math.max(1, letters.length - 1)) } }, c))));
  }
  function LocalRoleSection({ userId, guildId }) {
    const [, redraw] = React.useReducer(n => n + 1, 0);
    React.useEffect(() => { subscribers.add(redraw); return () => subscribers.delete(redraw); }, []);
    const items = forUser(userId, guildId);
    if (!items.length) return null;
    return h(View, { style: { marginHorizontal: 12, marginVertical: 8 } },
      h(Text, { style: { color: "#aeb7cb", fontSize: 12, fontWeight: "600", marginBottom: 4 } }, "CUSTOM ROLES · LOCAL"),
      h(View, { style: { flexDirection: "row", flexWrap: "wrap" } }, ...items.map(role => h(RoleChip, { key: role.id, role }))));
  }
  function getIdentity(props) {
    const p = props || {};
    const id = p.userId || p.user?.id || p.member?.userId || p.member?.user?.id || p.profile?.userId || p.displayProfile?.userId;
    const guild = p.guildId || p.guild?.id || p.member?.guildId || p.profile?.guildId || p.displayProfile?.guildId || "";
    return { id: snowflake(id) ? id : "", guild: snowflake(guild) ? guild : "" };
  }
  function patchProfile() {
    // These are optional Discord UI entry points; never patch member/role stores.
    const candidates = ["UserProfileRoles", "GuildMemberRoles", "ProfileRoles", "UserProfileRoleList", "GuildMemberRoleList", "UserProfile"];
    for (const name of candidates) {
      try {
        const mod = metro.findByName(name, false) || metro.findByDisplayName(name, false);
        if (!mod || typeof mod.default !== "function" || mod.default.prototype?.render) continue;
        const undo = vendetta.patcher.after("default", mod, ([props], result) => {
          const { id, guild } = getIdentity(props);
          if (!id || !React.isValidElement(result) || !result.props) return;
          const items = forUser(id, guild);
          if (!items.length) return;
          profileRendered = true;
          return h(React.Fragment, null, result, h(LocalRoleSection, { userId: id, guildId: guild }));
        });
        if (typeof undo === "function") { unpatches.push(undo); return true; }
      } catch {}
    }
    return false;
  }
  function patchChat() {
    try {
      const manager = metro.findByName("RowManager");
      if (typeof manager?.prototype?.generate !== "function") return false;
      const undo = vendetta.patcher.after("generate", manager.prototype, ([args], row) => {
        if (!active || storage.chat === false || row?.type !== 1 || typeof row.message?.timestamp !== "string") return;
        const msg = args?.message;
        const id = msg?.author?.id;
        if (!snowflake(id)) return;
        const channel = store("ChannelStore")?.getChannel?.(msg.channel_id);
        const guild = channel?.guild_id || "";
        const local = forUser(id, guild).slice(0, 3);
        if (!local.length) return;
        const tag = local.map(r => (r.icon ? r.icon + " " : "") + r.name).join(" / ");
        const prefix = "[Local: " + tag + "] ";
        if (!row.message.timestamp.startsWith(prefix)) row.message.timestamp = prefix + row.message.timestamp;
      });
      if (typeof undo === "function") { unpatches.push(undo); return true; }
    } catch {}
    return false;
  }
  const bg = "#171b24", panel = "#222735", fg = "#e9edf8", muted = "#a9b3c9", accent = "#adbcff";
  function Button({ label, onPress, danger, disabled }) {
    return h(Pressable, { accessibilityRole: "button", disabled: !!disabled, onPress, style: { opacity: disabled ? 0.4 : 1, backgroundColor: danger ? "#52323b" : "#333d58", borderRadius: 9, padding: 11, margin: 3, alignItems: "center" } }, h(Text, { style: { color: fg, fontWeight: "600" } }, label));
  }
  function Field({ label, value, onChangeText, placeholder, maxLength }) {
    return h(View, { style: { marginBottom: 12 } }, h(Text, { style: { color: muted, marginBottom: 5 } }, label),
      h(TextInput, { value, onChangeText, placeholder, placeholderTextColor: "#77829a", autoCapitalize: "none", autoCorrect: false, maxLength, style: { backgroundColor: bg, color: fg, borderRadius: 8, padding: 11, fontSize: 15 } }));
  }
  function draft() { return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), name: "", icon: "", color: "#8da2fb", color2: "#e29cfc", style: "solid", userId: currentUser(), guildId: "", enabled: true }; }
  function Settings() {
    const [, redraw] = React.useReducer(n => n + 1, 0);
    const [edit, setEdit] = React.useState(null);
    const [error, setError] = React.useState("");
    const [chat, setChat] = React.useState(storage.chat !== false);
    React.useEffect(() => { subscribers.add(redraw); return () => subscribers.delete(redraw); }, []);
    const update = (key, value) => { setError(""); setEdit(prev => ({ ...prev, [key]: value })); };
    function commit() {
      if (!edit || !clean(edit.name, 32)) return setError("Enter a role name.");
      if (!snowflake(edit.userId)) return setError("Enter a valid Discord user ID, or use My account.");
      if (edit.guildId && !snowflake(edit.guildId)) return setError("Enter a valid server ID or leave it blank for global.");
      if (!hex(edit.color, null) || !hex(edit.color2, null)) return setError("Use six-digit HEX colors, e.g. #8DA2FB.");
      if (!roles.some(r => r.id === edit.id) && roles.length >= 100) return setError("Maximum 100 roles.");
      save(roles.some(r => r.id === edit.id) ? roles.map(r => r.id === edit.id ? edit : r) : [...roles, edit]);
      setEdit(null);
    }
    function move(index, delta) {
      const other = index + delta;
      if (other < 0 || other >= roles.length) return;
      const list = [...roles]; [list[index], list[other]] = [list[other], list[index]]; save(list);
    }
    const preview = edit ? { ...edit, color: hex(edit.color, "#8da2fb"), color2: hex(edit.color2, "#e29cfc") } : null;
    const section = { backgroundColor: panel, borderRadius: 14, padding: 14, marginBottom: 12 };
    const heading = { color: fg, fontSize: 18, fontWeight: "700", marginBottom: 8 };
    return h(ScrollView, { keyboardShouldPersistTaps: "handled", style: { backgroundColor: bg }, contentContainerStyle: { padding: 14, paddingBottom: 80 } },
      h(Text, { style: { ...heading, fontSize: 26 } }, "CustomRoles"),
      h(Text, { style: { color: muted, marginBottom: 14 } }, "Cosmetic roles visible only on this device. No actual server roles or permissions change."),
      h(View, { style: section },
        h(View, { style: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" } }, h(Text, { style: { color: fg } }, "Show local tags in chat"), h(Switch, { value: chat, onValueChange: v => { storage.chat = v; setChat(v); } })),
        h(Text, { style: { color: muted, fontSize: 12, marginTop: 6 } }, "Chat: " + (chatHook ? "hook available; reopen chat to refresh" : "not available on this build") + "\nProfile: " + (profileRendered ? "rendered" : profileHook ? "experimental hook found" : "not available on this build"))),
      h(Button, { label: "+ New role", onPress: () => { setEdit(draft()); setError(""); } }),
      edit && h(View, { style: section },
        h(Text, { style: heading }, "Role editor"), h(RoleChip, { role: preview }),
        h(Field, { label: "Role name", value: edit.name, onChangeText: v => update("name", v), maxLength: 32, placeholder: "Founder" }),
        h(Field, { label: "Icon / emoji", value: edit.icon, onChangeText: v => update("icon", v), maxLength: 12, placeholder: "◆" }),
        h(Field, { label: "Primary color", value: edit.color, onChangeText: v => update("color", v), maxLength: 7 }),
        h(Field, { label: "Secondary color", value: edit.color2, onChangeText: v => update("color2", v), maxLength: 7 }),
        h(View, { style: { flexDirection: "row", flexWrap: "wrap", marginBottom: 10 } }, ...["solid", "gradient", "holographic"].map(s => h(Button, { key: s, label: (edit.style === s ? "✓ " : "") + s, onPress: () => update("style", s) }))),
        h(Field, { label: "Target user ID", value: edit.userId, onChangeText: v => update("userId", v), maxLength: 20 }),
        h(Button, { label: "My account", disabled: !currentUser(), onPress: () => update("userId", currentUser()) }),
        h(Field, { label: "Server ID (blank = global)", value: edit.guildId, onChangeText: v => update("guildId", v), maxLength: 20 }),
        h(View, { style: { flexDirection: "row", flexWrap: "wrap" } }, h(Button, { label: "Global", onPress: () => update("guildId", "") }), h(Button, { label: "Current server", disabled: !currentGuild(), onPress: () => update("guildId", currentGuild()) })),
        !!error && h(Text, { style: { color: "#ff939f", margin: 5 } }, error),
        h(Button, { label: "Save role", onPress: commit }), h(Button, { label: "Cancel", onPress: () => setEdit(null) })),
      h(Text, { style: { ...heading, marginTop: 14 } }, "Your local roles (" + roles.length + ")"),
      ...roles.map((r, i) => h(View, { key: r.id, style: section },
        h(RoleChip, { role: r }), h(Text, { style: { color: muted, fontSize: 12, marginVertical: 5 } }, (r.userId === currentUser() ? "My account" : "User " + r.userId) + " · " + (r.guildId ? "Server " + r.guildId : "Global")),
        h(View, { style: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" } }, h(Text, { style: { color: fg } }, "Enabled"), h(Switch, { value: r.enabled, onValueChange: v => save(roles.map(x => x.id === r.id ? { ...x, enabled: v } : x)) })),
        h(View, { style: { flexDirection: "row", flexWrap: "wrap" } }, h(Button, { label: "Edit", onPress: () => { setEdit({ ...r }); setError(""); } }), h(Button, { label: "↑", disabled: i === 0, onPress: () => move(i, -1) }), h(Button, { label: "↓", disabled: i === roles.length - 1, onPress: () => move(i, 1) }), h(Button, { label: "Delete", danger: true, onPress: () => RN.Alert.alert("Delete local role?", r.name, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => { save(roles.filter(x => x.id !== r.id)); if (edit?.id === r.id) setEdit(null); } }]) })))),
      !roles.length && h(Text, { style: { color: muted, padding: 10 } }, "No roles yet. Create one to get started."));
  }
  return {
    onLoad() { if (active) return; active = true; chatHook = patchChat(); profileHook = patchProfile(); notify(); },
    onUnload() { active = false; while (unpatches.length) { try { unpatches.pop()(); } catch {} } chatHook = profileHook = profileRendered = false; notify(); refreshProfiles(); },
    settings: Settings
  };
})()
