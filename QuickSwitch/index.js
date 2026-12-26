(() => {
  "use strict";
  const { React, ReactNative: RN } = vendetta.metro.common;
  const { View, Text, Pressable, TextInput, ScrollView } = RN;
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
  function Settings() {
    const [profiles, setProfiles] = React.useState(initial);
    const [active, setActive] = React.useState(1);
    const [open, setOpen] = React.useState(false);
    const [visible, setVisible] = React.useState(true);
    const [adding, setAdding] = React.useState(false);
    const [name, setName] = React.useState("");
    const [error, setError] = React.useState("");
    const current = profiles.find(p => p.id === active) || profiles[0];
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
    return h(ScrollView, { keyboardShouldPersistTaps: "handled", style: { flex: 1, backgroundColor: c.bg }, contentContainerStyle: { padding: 16, paddingBottom: 32 } },
      h(View, { style: { ...row, justifyContent: "space-between", marginBottom: 12 } }, text("QuickSwitch", { fontSize: 24, fontWeight: "700" }), label("MOCK PREVIEW")),
      !visible ? h(Action, { title: "Open profile preview", onPress: () => setVisible(true) }) :
      h(View, { style: { backgroundColor: c.card, borderRadius: 18, borderWidth: 1, borderColor: c.edge, padding: 12 } },
        h(View, { style: row }, text("Profile", { flex: 1, fontSize: 18, fontWeight: "700", marginLeft: 4 }),
          h(IconButton, { title: "Switch account", expanded: open, onPress: () => open ? dismiss() : setOpen(true) }, h(PersonIcon)),
          h(IconButton, { title: "Close profile preview", onPress: () => { dismiss(); setVisible(false); } }, text("×", { fontSize: 30, lineHeight: 34 }))),
        open && h(View, { style: { alignSelf: "flex-end", width: "100%", maxWidth: 340, backgroundColor: "#191a1e", borderWidth: 1, borderColor: c.edge, borderRadius: 14, padding: 8, marginTop: 6, marginBottom: 12 } },
          text("Switch account", { fontSize: 14, fontWeight: "700", margin: 8 }),
          ...[current, ...profiles.filter(p => p.id !== current.id)].map(entry),
          h(View, { style: { height: 1, backgroundColor: c.edge, marginVertical: 8 } }),
          adding ? h(View, { style: { padding: 4 } },
            h(TextInput, { accessibilityLabel: "Mock account name", placeholder: "Mock account name", placeholderTextColor: c.muted, maxLength: 24, autoCorrect: false, value: name, onChangeText: v => { setName(v); setError(""); },
              style: { color: c.fg, backgroundColor: c.bg, borderWidth: 1, borderColor: c.edge, borderRadius: 10, paddingHorizontal: 12, minHeight: 48, marginBottom: 8 } }),
            !!error && text(error, { color: "#ff9aa5", fontSize: 13, marginBottom: 8 }),
            h(Action, { title: "Add mock account", disabled: !normalizeName(name), onPress: addProfile }),
            h(Pressable, { accessibilityRole: "button", onPress: () => { setAdding(false); setName(""); setError(""); }, style: { minHeight: 48, justifyContent: "center", alignItems: "center" } }, label("Cancel"))) :
          h(Action, { title: "+  Add Account", onPress: () => setAdding(true), disabled: profiles.length >= 12 })),
        h(View, { style: { height: 62, borderRadius: 12, backgroundColor: "#383c49", marginTop: 8, marginBottom: 12 } }),
        h(View, { style: { ...row, padding: 4 } }, h(Avatar, { profile: current, size: 64 }),
          h(View, { style: { flex: 1, marginLeft: 14 } }, text(current.name, { fontWeight: "700", fontSize: 23 }, { numberOfLines: 1 }),
            label("@" + current.name.toLowerCase().replace(/ /g, "_")), text("●  Online", { fontSize: 12, color: c.green, marginTop: 5 })))),
      label("Demo only. No account login, sessions or authentication.", { marginTop: 14 }));
  }
  return { onLoad() {}, onUnload() {}, settings: Settings };
})()
