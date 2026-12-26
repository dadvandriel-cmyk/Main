# CleanCord 1.0

A standalone Endcord Mobile Next plugin for Android. Paste the following directory URL into the external plugin installer, enable CleanCord, then open its settings.

```
https://raw.githubusercontent.com/dadvandriel-cmyk/Main/main/CleanCord/
```

## Controls

Simple status dots keeps status colors and removes device shapes on supported avatars. Orbs, Quests, Shop, Nitro promotions and the chat Gift button are hidden by default. The Apps button stays visible unless you switch it off. All seven preferences are saved locally.

Reopen a screen after changing a toggle. If a button remains, visit that screen once, open CleanCord settings, tap **Rescan loaded screens**, then reopen the screen. The footer lists detected changes. Disable Endcord’s separate PlatformIndicators plugin if it adds extra device icons beside names.

## Scope

CleanCord filters recognized React Native components and shortcuts. Discord versions, translated labels, native message rows and other plugins can affect coverage. It leaves subscriptions, billing, upload, emoji and thread controls alone. It does not change presence on Discord’s servers, access accounts, make network requests or require QuickSwitch.

Run `node CleanCord/test.cjs` for simulated checks. Android device behavior is unverified.

## Endcord references

- [External plugin API](https://github.com/Endcord/endcord-mobile/blob/next/bundle/src/core/vendetta/api.tsx)
- [Chat input components](https://github.com/Endcord/endcord-mobile/tree/next/bundle/src/plugins/hideChatButtons)
- [Nitro promotion components](https://github.com/Endcord/endcord-mobile/tree/next/bundle/src/plugins/noNitroUpsell)
- [Settings list](https://github.com/Endcord/endcord-mobile/blob/next/bundle/src/lib/ui/settings/patches/tabs.tsx)
