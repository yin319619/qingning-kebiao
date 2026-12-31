#!/usr/bin/env bash
# 不使用 Gradle 的极简 APK 构建脚本：aapt2 + javac + d8 + zipalign + apksigner
# 依赖环境变量：
#   ANDROID_BUILD_TOOLS  build-tools 目录（内含 aapt2/d8/zipalign/apksigner），如 $ANDROID_HOME/build-tools/34.0.0
#   ANDROID_PLATFORM_JAR android.jar 路径，如 $ANDROID_HOME/platforms/android-35/android.jar
#   JAVAC                javac（JDK 17 可用，目标字节码 8）
#   KEYSTORE / KS_PASS   签名密钥库路径与密码（默认读取仓库外的 ../qingning.keystore）
set -euo pipefail
cd "$(dirname "$0")"

: "${ANDROID_BUILD_TOOLS:?set ANDROID_BUILD_TOOLS}"
: "${ANDROID_PLATFORM_JAR:?set ANDROID_PLATFORM_JAR}"
JAVAC="${JAVAC:-javac}"
KEYSTORE="${KEYSTORE:-../qingning.keystore}"
KS_PASS="${KS_PASS:-qingning}"
KS_ALIAS="${KS_ALIAS:-qn}"
VERSION_CODE="${VERSION_CODE:-6}"
VERSION_NAME="${VERSION_NAME:-3.0.1}"

OUT="build"
rm -rf "$OUT"
mkdir -p "$OUT/classes" "$OUT/gen" "$OUT/assets"
if [ "${SKIP_WEB_BUILD:-0}" != "1" ] && command -v node >/dev/null 2>&1 && [ -f ../web/build.mjs ]; then
  node ../web/build.mjs > /dev/null
fi
cp ../web/index.html "$OUT/assets/index.html"

"$ANDROID_BUILD_TOOLS/aapt2" compile --dir res -o "$OUT/res.zip"
"$ANDROID_BUILD_TOOLS/aapt2" link -o "$OUT/base.apk" -I "$ANDROID_PLATFORM_JAR" \
  --manifest AndroidManifest.xml -A "$OUT/assets" "$OUT/res.zip" --java "$OUT/gen" \
  --min-sdk-version 21 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" > /dev/null

"$JAVAC" -source 8 -target 8 -Xlint:-options -bootclasspath "$ANDROID_PLATFORM_JAR" \
  -d "$OUT/classes" src/com/qingning/kebiao/*.java "$OUT/gen/com/qingning/kebiao/R.java"

"$ANDROID_BUILD_TOOLS/d8" --lib "$ANDROID_PLATFORM_JAR" --min-api 21 --output "$OUT" \
  $(find "$OUT/classes" -name '*.class')

cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT" && zip -q unsigned.apk classes.dex)
"$ANDROID_BUILD_TOOLS/zipalign" -f 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
"$ANDROID_BUILD_TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-pass "pass:$KS_PASS" --ks-key-alias "$KS_ALIAS" \
  --key-pass "pass:$KS_PASS" --out "$OUT/青柠课表.apk" "$OUT/aligned.apk"
"$ANDROID_BUILD_TOOLS/apksigner" verify --verbose "$OUT/青柠课表.apk" | head -4
echo "OK -> $OUT/青柠课表.apk"
