# CustomRoles for Endcord Mobile Next

A standalone, local-only cosmetic role editor for the Android Discord client mod. Uses Endcord's Vendetta-compatible external plugin loader, not its built-in plugin system.

## Installation

Copy the directory URL below into the external plugin install field (not the GitHub HTML page or manifest file).

```
https://raw.githubusercontent.com/dadvandriel-cmyk/Main/main/CustomRoles/
```

Open CustomRoles settings, make a role, select your account or enter a user ID, choose a color and save. Leave the server ID empty for all servers. Reopen a chat to refresh existing rows.

## Features
- Create, edit, reorder, disable and remove local cosmetic roles.
- Solid, gradient and holographic text previews, HEX colors and emoji icons.
- Global or server-specific display and individual user targeting.
- Local chat tags with an explicit Local prefix.
- Experimental profile component hook: adds a separate local roles section if the installed Discord build exposes a compatible component.
- Settings are stored locally. No network calls, real role edits, permission patches or message sending.

## Compatibility
Android Endcord Mobile Next target. The native chat row hook is based on the upstream Endcord implementation. Profile rendering is experimental: different Discord versions expose different React modules. The settings screen reports hook availability and the editor still works when either hook is missing. Gradient and holographic styles are rendered as colored text in the editor and supported profile section, not in native chat tags.

Syntax and mocked integration tests: `node CustomRoles/test.cjs`. Real-device testing has not been performed.
