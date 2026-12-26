# QuickSwitch

A dark, Android-friendly UI prototype packaged for the Vendetta-compatible external plugin loader used by Endcord Mobile Next.

## Install

Paste the plugin directory URL into the external plugin install field:

```
https://raw.githubusercontent.com/dadvandriel-cmyk/Main/main/QuickSwitch/
```

Open QuickSwitch's plugin settings to see the standalone mock Profile screen. Tap the person icon next to X to open the compact switcher. Tap an account to switch the preview, or use Add Account to create a mock profile. X closes the preview; Open profile preview reopens it.

## Scope

- Three fictional example accounts, active indicator, mock profile switching and adding mock accounts.
- Touch targets of at least 48 points for interactive controls.
- No network calls, tokens, credentials, real account access or authentication.
- No hooks or patches to the host app's actual profile screen; the interface is an isolated prototype in plugin settings.
- Mock data lives only in the mounted preview and resets when it is remounted.

Run the dependency-free mocked rendering and interaction test with `node QuickSwitch/test.cjs` from the repository root. Actual Android installation and visual layout have not been independently tested.
