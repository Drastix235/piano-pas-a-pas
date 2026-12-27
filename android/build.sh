#!/usr/bin/env bash
# Builds the APK without Gradle: aapt2 -> javac -> d8 -> zipalign -> apksigner
# Usage: bash build.sh [--install]     DEBUG=1: inspectable build (chrome://inspect)
set -euo pipefail
cd "$(dirname "$0")"
SDK=${SDK:-/c/claude/tablette/streamdeck/sdk}
BT=${BT:-$SDK/build-tools}
JAR=${JAR:-$SDK/platform/android.jar}
VERSION_CODE=${VERSION_CODE:-2}
VERSION_NAME=${VERSION_NAME:-2.0}
APK=${APK:-../PianoPasAPas.apk}
OUT=build
# Signing password: KEYPASS, or android/keystore.pass (never committed)
if [ -z "${KEYPASS:-}" ]; then [ -f keystore.pass ] || (umask 077; python -c 'import secrets;print(secrets.token_hex(16))' > keystore.pass); KEYPASS=$(tr -d '\r\n' < keystore.pass); fi
rm -rf "$OUT"; mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/dex"
"$BT/aapt2.exe" compile --dir res -o "$OUT/res.zip"
"$BT/aapt2.exe" link -I "$JAR" --manifest AndroidManifest.xml -A assets -o "$OUT/base.apk" --java "$OUT/gen" \
  --min-sdk-version 26 --target-sdk-version 33 --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" ${DEBUG:+--debug-mode} "$OUT/res.zip"
javac -parameters -nowarn -Xlint:-options --release 8 -encoding UTF-8 -classpath "$JAR" -d "$OUT/classes" $(find src "$OUT/gen" -name '*.java')
"$BT/d8.bat" --release --lib "$JAR" --min-api 26 --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
python - "$OUT/base.apk" "$OUT/dex/classes.dex" "$OUT/unsigned.apk" <<'PY'
import shutil, sys, zipfile
shutil.copy(sys.argv[1], sys.argv[3])
with zipfile.ZipFile(sys.argv[3], "a", zipfile.ZIP_DEFLATED) as z: z.write(sys.argv[2], "classes.dex")
PY
"$BT/zipalign.exe" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
KEYTOOL=$(command -v keytool || ls "/c/Program Files/Java/"*/bin/keytool.exe | head -1)
[ -f piano.keystore ] || "$KEYTOOL" -genkeypair -keystore piano.keystore -storepass "$KEYPASS" -keypass "$KEYPASS" -alias piano -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Piano Pas a Pas"
"$BT/apksigner.bat" sign --ks piano.keystore --ks-pass "pass:$KEYPASS" --key-pass "pass:$KEYPASS" --out "$APK" "$OUT/aligned.apk"
"$BT/apksigner.bat" verify --verbose "$APK" | head -4
ls -la "$APK"
[ "${1:-}" != "--install" ] || "${ADB:-/c/claude/tablette/platform-tools/adb.exe}" install -r "$APK"
