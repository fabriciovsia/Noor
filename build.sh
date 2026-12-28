#!/usr/bin/env bash
# Builds build/noor.apk. Needs a JDK, aapt, zipalign, apksigner and d8 (or dalvik-exchange).
set -euo pipefail
cd "$(dirname "$0")"

ANDROID_JAR="${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}"
KEYSTORE="${KEYSTORE:-private/noor.jks}"
[ -f private/password ] && KS_PASS="${KS_PASS:-$(cat private/password)}"
export KS_PASS="${KS_PASS:-android}"

rm -rf build && mkdir -p build/classes build/gen build/assets
cp assets/* build/assets/
if [ -f private/plan.js ]; then cp private/plan.js build/assets/plan.js; fi

aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I "$ANDROID_JAR"
javac -nowarn -encoding utf-8 -source 1.8 -target 1.8 -bootclasspath "$ANDROID_JAR" \
  -d build/classes src/app/noor/*.java build/gen/app/noor/R.java
if command -v d8 >/dev/null; then
  d8 --min-api 24 --lib "$ANDROID_JAR" --output build $(find build/classes -name '*.class')
else
  dalvik-exchange --dex --min-sdk-version=24 --output=build/classes.dex build/classes
fi
aapt package -f -0 arsc -M AndroidManifest.xml -S res -A build/assets -I "$ANDROID_JAR" -F build/unaligned.apk
(cd build && aapt add unaligned.apk classes.dex >/dev/null)
zipalign -f 4 build/unaligned.apk build/aligned.apk

if [ ! -f "$KEYSTORE" ]; then
  mkdir -p "$(dirname "$KEYSTORE")"
  keytool -genkeypair -keystore "$KEYSTORE" -storepass:env KS_PASS -keypass:env KS_PASS -alias noor \
    -keyalg RSA -keysize 2048 -validity 10000 -dname CN=Noor
fi
apksigner sign --ks "$KEYSTORE" --ks-pass env:KS_PASS --out build/noor.apk build/aligned.apk
apksigner verify build/noor.apk
echo "Done: build/noor.apk"
