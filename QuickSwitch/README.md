# QuickSwitch v0.2

An experimental Endcord Mobile Next external plugin with a compact mock account switcher in the profile header, plus a standalone settings preview.

## Install / update

Use the same plugin directory URL in the Vendetta-compatible external plugin loader:

```
https://raw.githubusercontent.com/dadvandriel-cmyk/Main/main/QuickSwitch/
```

Update or reload the plugin, then open your own profile. The person icon is inserted to the right of the existing X and its unread badge when a compatible profile header is found. Tap it to open the dark menu, select a mock account or add another mock name. Close the menu by tapping outside or using Android Back.

If the icon does not appear on the first opening, wait two seconds, close and reopen the profile. QuickSwitch settings report whether a candidate module was found and whether a header insertion was performed. The settings preview still works if your Discord build uses a different header.

## Scope and compatibility

- Uses Endcord Next's Vendetta-compatible patcher and loaded Metro profile UI metadata. No forced module loading.
- Recognizes self-profile components and profile headers with the close/unread-badge combination. Inserts after the existing close/badge children or in a recognized leading slot.
- The hook is experimental: exact native component trees vary by Discord build, and the settings status is not proof of on-screen rendering.
- Only mock names and mock active accounts are used. No network calls, real account access, authentication, session tokens or credential storage.
- Mock data is shared between the preview and header for the current plugin load, and resets on a full plugin reload.
- Does not change the actual logged-in account. If the official mobile switcher is unavailable, QuickSwitch does not emulate its authentication.

Run `node QuickSwitch/test.cjs` to test the manifest, mock rendering, icon ordering, alternate layouts, unrelated-profile guards, menu actions, late module loading and patch cleanup. Actual Android rendering has not been independently tested.
