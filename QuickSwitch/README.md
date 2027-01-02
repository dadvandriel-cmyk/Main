# QuickSwitch 0.10 for Endcord Mobile Next

Paste this directory into Endcord’s external plugin installer.

```
https://raw.githubusercontent.com/dadvandriel-cmyk/Main/main/QuickSwitch/
```

Restart Discord. Open Settings → QuickSwitch → Account Switcher above Account Settings. The profile overlay was removed. The same panel is available through the plugin settings. Check the footer for 0.10.

QuickSwitch uses Discord’s own account list and looks for registered account screens, bottom sheets, Settings actions and native chooser functions. It opens only matching screens and does not delegate sign-in to More Alts. The active check mark follows Discord’s UserStore. It never saves credentials or sessions.

Android support depends on the installed client. If the panel reports no sign-in screen, check the arrow beside your profile name. Without a compatible native account screen, this plugin cannot add a session. A browser OAuth authorization does not switch the mobile client. The plugin temporarily enables Discord’s mobile account menu when that feature is available.

If no menu is detected, open the profile name arrow, return to QuickSwitch and tap Rescan Discord menus. A detected sheet still depends on the client supporting its launch from Settings.

Version 0.9 distinguishes verification requests and RP ID errors returned to the plugin. Use Passkey or MFA help if Android shows a separate prompt. QuickSwitch never collects codes or alters passkey validation. It cannot change Android’s app association or transfer an official Discord session into Endcord.

Version 0.9.1 shows “Opening…” and disables the buttons while Discord handles a request, then confirms when it is done. If Discord does not respond within 15 seconds, QuickSwitch unlocks the buttons so you can try again. It keeps the Account Switcher working after Endcord reloads its Settings rows, and checks for Discord’s Settings less often after the first minute.

Version 0.10 shows each account’s profile picture and Discord display name. Tap **Edit names and order** to give accounts your own nicknames, such as “Work” or “Alt”, and move them up or down. Save keeps your changes, Cancel discards them, and **Forget saved names and order** clears them. Leave a nickname empty to use Discord’s name. Only account IDs with your nicknames and order are saved, in this plugin on this device. Pictures load from Discord’s own image server, as they do in the app.

Test with `node QuickSwitch/test.cjs`. These are simulated tests. Android compatibility remains unverified.

## References

- [More Alts sidebar](https://github.com/ApexTeamPL/Apex-Plugins/blob/master/plugins/MoreAlts/SidebarPatcher.js)
- [Endcord Settings integration](https://github.com/Endcord/endcord-mobile/blob/next/bundle/src/lib/ui/settings/patches/tabs.tsx)
- [Endcord external plugin API](https://github.com/Endcord/endcord-mobile/blob/next/bundle/src/core/vendetta/api.tsx)
