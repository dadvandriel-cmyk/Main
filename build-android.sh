#!/usr/bin/env bash
# Run from the branch root. Requires Android SDK 34 and 37, JDK 21 and 25, Node, OpenSSL and unzip.
set -euo pipefail
: "${JDK21:?Set JDK21 to your JDK 21 directory}"
: "${JDK25:?Set JDK25 to your JDK 25 directory}"
: "${ANDROID_HOME:?Set ANDROID_HOME to your SDK directory}"
: "${KEY_FILE:?Set KEY_FILE to a private P-256 PKCS8 PEM outside the repository}"
BASE="${BASE:-https://raw.githubusercontent.com/dadvandriel-cmyk/Main/endcord-optimized/launch-v2}"
ROOT=$PWD
WORK=$(mktemp -d "$ROOT/.android-build-XXXXXXXX")
trap 'rm -rf "$WORK"' EXIT
echo '74639f9e734a6f0c359c258d7212d878d2d8df39e9dbccc4434e284ee7728087  Endcord-Optimized.zip' | sha256sum -c -
unzip -q Endcord-Optimized.zip -d "$WORK"
openssl pkey -in "$KEY_FILE" -pubout -outform DER | base64 -w0 > "$WORK/public.key"
export ENDCORD_RELEASE_PUBLIC_KEY_FILE="$WORK/public.key"
PROJECT="$WORK/endcord-mobile-next"
mkdir "$WORK/release"
cp "$PROJECT"/bundle/dist/endcord.{min.js,v98.hbc,v99.hbc} "$WORK/release/"
rustc --edition 2021 --test startup/pack.rs -o "$WORK/check"
"$WORK/check"
rustc --edition 2021 -O startup/pack.rs -o "$WORK/pack"
ENDCORD_RELEASE_KEY="$(cat "$KEY_FILE")" node "$PROJECT/bundle/scripts/sign-release.mjs" "$WORK/release"
"$WORK/pack" "$WORK/release" "$PROJECT/android/loader/app/src/main/assets/startup"
patch -d "$PROJECT" -p1 < startup/loader.patch
TWEAK=kotlin/io/github/revenge/xposed/tweaks
cp startup/LocalBundle.kt "$PROJECT/android/loader/app/src/main/$TWEAK/"
cp startup/LocalBundleTest.kt "$PROJECT/android/loader/app/src/test/$TWEAK/"
(
 cd "$PROJECT/android/loader"
 JAVA_HOME="$JDK25" bash gradlew --no-daemon :app:testDebugUnitTest
 JAVA_HOME="$JDK25" bash gradlew --no-daemon :app:assembleDebug -Pendcord.bundleUrl="$BASE/endcord.min.js" -Pendcord.requireSigned=true -Pendcord.releaseKey="$(cat "$WORK/public.key")"
 cp app/build/outputs/apk/debug/app-debug.apk "$WORK/release/endcord-xposed.apk"
)
(
 cd "$PROJECT/android/installer"
 sed -i 's/applicationId = "com.endcord.installer.next"/applicationId = "com.endcord.installer.launchv2"/;s/com.endcord.next/com.endcord.launchv2/g' app/build.gradle.kts
 sed -i 's/>Endcord Installer</>Endcord Optimized 2</' app/src/main/res/values/strings.xml
 JAVA_HOME="$JDK21" bash gradlew --no-daemon :app:assembleDebug -Pendcord.loaderUrl="$BASE/endcord-xposed.apk" -Pendcord.releaseKey="$(cat "$WORK/public.key")"
 cp app/build/outputs/apk/debug/*.apk "$WORK/release/endcord-installer.apk"
)
for apk in "$WORK"/release/*.apk; do "$ANDROID_HOME/build-tools/34.0.0/apksigner" verify "$apk"; done
ENDCORD_RELEASE_KEY="$(cat "$KEY_FILE")" node "$PROJECT/bundle/scripts/sign-release.mjs" "$WORK/release"
mkdir -p built
cp "$WORK"/release/* built/
