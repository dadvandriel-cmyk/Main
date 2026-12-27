# ChannelCrate

Android 10+ utility for collecting authorized creator downloads. No account login, ads or backend.

1. Open the **ChannelCrate APK** workflow in GitHub Actions. Download and unzip the **ChannelCrate-Android** artifact from a successful run. Install the debug APK. Separate runs can use different debug signing keys.
2. Enter a YouTube @handle or channel URL. **Open YouTube** works without a key. For **Scan links**, supply your own [YouTube Data API v3 key](https://developers.google.com/youtube/v3/getting-started) when prompted. Restrict the key to that API. The app keeps it in memory and sends it only to Google.
3. Scanning checks public upload descriptions in pages of 50. Many channels have no direct downloads. You can also paste links without an API key. Supported HTTPS paths end in MP3, WAV, FLAC, M4A, OGG, OPUS, MP4, WEBM, MOV, MKV, AAC or ZIP. Login pages and streaming links are unsupported.
4. Check the source hosts, select individual files or **Select all**, then confirm. Android Download Manager saves to Downloads/ChannelCrate. Queueing ends a running scan. Keep the app open until queueing finishes. Android reports subsequent transfer progress. File extensions do not guarantee safe content.
5. For your own full YouTube archive, **My Takeout** opens Google Takeout. Deselect all, select YouTube and YouTube Music, pick Videos and create the export. Download the archive in your signed-in browser.

No YouTube stream extraction or audio conversion. The queue resets on app restart.

## Build
Use JDK 17, Android SDK 35 and Gradle 8.11.1. From this directory run `gradle testDebugUnitTest assembleDebug`. Output is in `build/outputs/apk/debug/`.
