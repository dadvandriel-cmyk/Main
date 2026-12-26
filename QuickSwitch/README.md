# QuickSwitch 0.5 for Endcord Mobile Next

Paste this directory into Endcord’s external plugin installer.

```
https://raw.githubusercontent.com/dadvandriel-cmyk/Main/main/QuickSwitch/
```

Restart Discord. Open Settings → QuickSwitch → Account Switcher above Account Settings. The profile overlay was removed. The same panel is available through the plugin settings. Check the footer for 0.5.

QuickSwitch lists accounts Discord exposes. When the Android build provides a compatible native action, the panel can request an account change or launch Add Account. With More Alts enabled and pinned in Settings, Open More Alts opens its own manager for additional options. That plugin is separate and manages its own data. QuickSwitch does not access credentials or store sessions. Without a compatible native action or external manager, adding accounts is unavailable.

Test with `node QuickSwitch/test.cjs`. These are simulated tests. Android compatibility remains unverified.

## References

- [More Alts sidebar](https://github.com/ApexTeamPL/Apex-Plugins/blob/master/plugins/MoreAlts/SidebarPatcher.js)
- [Endcord Settings integration](https://github.com/Endcord/endcord-mobile/blob/next/bundle/src/lib/ui/settings/patches/tabs.tsx)
- [Endcord external plugin API](https://github.com/Endcord/endcord-mobile/blob/next/bundle/src/core/vendetta/api.tsx)
