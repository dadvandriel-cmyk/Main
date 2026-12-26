# QuickSwitch 0.4 for Android

Install or update this external plugin in Endcord Mobile Next using the directory URL below.

```
https://raw.githubusercontent.com/dadvandriel-cmyk/Main/main/QuickSwitch/
```

Disable the previous preview and update in place. Restart Discord, open your own profile, then reopen it after a few seconds if the header loaded late. Version 0.4 also tries an absolute button over your own profile banner when no inline button mounts. Its position depends on the Android status bar. Look to the right of the X and unread count for a person icon. QuickSwitch settings provide the same menu if the header is incompatible.

## Behavior

The check mark follows Discord's active user. The list comes from UserStore and MultiAccountStore. Add Account requests Discord's own add flow or account chooser. Selecting a saved user requests an ID-based native switch or opens the chooser for you to finish. QuickSwitch never collects passwords, reads session tokens, logs you out or saves accounts.

## Compatibility

Experimental. Endcord documents the external loader but does not guarantee mobile switching APIs. QuickSwitch temporarily enables the native mobile switcher feature when Discord exposes getCanUseMultiAccountMobile. Disabling the plugin restores the original function. The header structure, available actions and account menu depend on the Discord build. The action names are compatibility probes, unconfirmed on a physical Android device. If no compatible action is found, the plugin explains the limitation. Try the arrow beside your display name if it offers account management.

Run `node QuickSwitch/test.cjs` for simulated checks only.

## Implementation references

- [Endcord Mobile plugins](https://github.com/Endcord/endcord-mobile/blob/next/docs/PLUGINS.md)
- [Endcord external plugin API](https://github.com/Endcord/endcord-mobile/blob/next/bundle/src/core/vendetta/api.tsx)
- [Endcord CustomProfile account store usage](https://github.com/Endcord/endcord-mobile/blob/next/bundle/src/plugins/customProfile/index.tsx)
- [More Alts native feature detection](https://github.com/ApexTeamPL/Apex-Plugins/blob/master/plugins/MoreAlts/NativeSwitcher.js)
