# QuickSwitch 0.7 for Endcord Mobile Next

Paste this directory into Endcord’s external plugin installer.

```
https://raw.githubusercontent.com/dadvandriel-cmyk/Main/main/QuickSwitch/
```

Restart Discord. Open Settings → QuickSwitch → Account Switcher above Account Settings. The profile overlay was removed. The same panel is available through the plugin settings. Check the footer for 0.7.

QuickSwitch uses Discord’s own account list and looks for registered account screens, Settings actions and native chooser functions. It opens only matching screens and does not delegate sign-in to More Alts. The active check mark follows Discord’s UserStore. It never saves credentials or sessions.

Android support depends on the installed client. If the panel reports no sign-in screen, check the arrow beside your profile name. Without a compatible native account screen, this plugin cannot add a session. A browser OAuth authorization does not switch the mobile client. The plugin temporarily enables Discord’s mobile account menu when that feature is available.

Test with `node QuickSwitch/test.cjs`. These are simulated tests. Android compatibility remains unverified.

## References

- [More Alts sidebar](https://github.com/ApexTeamPL/Apex-Plugins/blob/master/plugins/MoreAlts/SidebarPatcher.js)
- [Endcord Settings integration](https://github.com/Endcord/endcord-mobile/blob/next/bundle/src/lib/ui/settings/patches/tabs.tsx)
- [Endcord external plugin API](https://github.com/Endcord/endcord-mobile/blob/next/bundle/src/core/vendetta/api.tsx)
