# GhostUI 1.3

A standalone Endcord Mobile Next plugin for Android. Paste the directory URL into the external plugin installer, enable GhostUI, then open its settings.

```
https://raw.githubusercontent.com/dadvandriel-cmyk/Main/main/GhostUI/
```

- **Auto-hide navigation** slides the bottom tab bar away when the vertical scroll offset increases. Scroll back or pause for 1.1 seconds to show it. The original layout can reserve space while the bar is hidden.
- **Custom notifications** restyle recognized in-app banners and add an accent dot to plain Discord toasts without icons. Discord keeps control of text, delivery, tap actions and dismissal. GhostUI does not subscribe to messages, save previews or send data anywhere.
- **Animations** can be disabled. Drag Hue, Saturation and Brightness or enter any six-digit RGB hex color. Set saturation to zero for grayscale. Tap Reset to grey for #B8B8B8. Changes save automatically and previous preset choices carry over.

## Notification appearance

Use Discord theme colors clears saved color overrides and follows the current Discord theme. When Endcord exposes only a light or dark mode, GhostUI uses a matching fallback palette. Choose Accent, Background or Text to customize just that color. The preview adjusts low-contrast text for readability. Choose Pill, Rounded or Square and a Stripe, Outline or None.

Replay preview shows the local example. Send test toast asks Discord to display a sample inside the app. A toast and an incoming message banner may use different layouts. GhostUI can recolor text only where the client exposes it.

Android notifications, lock screen, keyboard, status bar and system gesture controls stay unchanged. GhostUI can run alongside CleanCord and QuickSwitch.

## Compatibility

The preview is local and does not prove that the Discord build exposes its live banners. For a late-loading screen, visit it, tap Rescan screens in GhostUI settings and reopen it. The Seen line shows the kinds of components observed. Native lists, inverted chats, custom tab bars and some notification layouts may behave differently or remain unchanged. If a layout looks wrong, turn off that feature and reopen the screen. Disable the plugin and restart Discord for a full reset.

Run `node GhostUI/test.cjs` for simulated checks. Physical Android testing is still needed.

## Endcord source references

- [Vendetta-compatible plugin interface](https://github.com/Endcord/endcord-mobile/blob/next/bundle/src/core/vendetta/api.tsx)
- [Toast interface](https://github.com/Endcord/endcord-mobile/blob/next/bundle/src/lib/ui/toasts.ts)

- [Endcord theme color resolution](https://github.com/Endcord/endcord-mobile/blob/next/bundle/src/lib/ui/color.ts)
