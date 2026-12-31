#!/bin/sh
# Recompila MainActivity.java → android/prebuilt/classes.dex sin el Android SDK.
# Descarga (una vez) las clases de Android 10 (Robolectric) y dx 1.7 desde Maven Central.
set -e
cd "$(dirname "$0")"
T=${TMPDIR:-/tmp}/vsr_dex; mkdir -p "$T"
[ -f "$T/aall.jar" ] || curl -sSfL -o "$T/aall.jar" https://repo1.maven.org/maven2/org/robolectric/android-all/10-robolectric-5803371/android-all-10-robolectric-5803371.jar
[ -f "$T/dx.jar" ] || curl -sSfL -o "$T/dx.jar" https://repo1.maven.org/maven2/com/google/android/tools/dx/1.7/dx-1.7.jar
rm -rf "$T/cls"; mkdir "$T/cls"
javac --release 8 -nowarn -cp "$T/aall.jar" -d "$T/cls" src/com/valentina/sobreruedas/MainActivity.java
# dx 1.7 solo acepta clases Java 6: el código no usa lambdas, así que basta con bajar el número de versión.
find "$T/cls" -name '*.class' -exec python3 -c "import sys;p=sys.argv[1];b=bytearray(open(p,'rb').read());b[7]=50;open(p,'wb').write(b)" {} \;
(cd "$T/cls" && java -cp "$T/dx.jar" com.android.dx.command.Main --dex --output="$T/classes.dex" .)
cp "$T/classes.dex" prebuilt/classes.dex
echo "OK prebuilt/classes.dex"
