#!/bin/bash
# Usage: bash companion/build.sh Valni.gba Valni.sav mgba_libretro.dylib "Valni Companion.app"
set -eu
src="$(cd "$(dirname "$0")" && pwd)"
app="${4:?Choose a new .app output path}"
test ! -e "$app" || { echo "Choose a fresh app path" >&2; exit 1; }
c="$app/Contents"
mkdir -p "$c"/{MacOS,Frameworks,Resources}
cp -X "$1" "$c/Resources/Valni.gba"
cp -X "$2" "$c/Resources/Initial.sav"
cp -X "$3" "$c/Frameworks/mgba_libretro.dylib"
cp -X "$src/Info.plist" "$c/"
cp -X "$src"/{Ashley,Amber,Aurora}.png "$c/Resources/"
cp -X "$src"/houses.json "$src"/{Moonveil,Emberfall,Frostpeak,Dawnspire,Ironhart,Stormwing,Nightthorn}.png "$c/Resources/"
clang -fobjc-arc -O2 -framework Cocoa -framework AVFoundation -framework QuartzCore "$src/main.m" "$c/Frameworks/mgba_libretro.dylib" -Wl,-rpath,@executable_path/../Frameworks -o "$c/MacOS/Valni"
xattr -dr com.apple.FinderInfo "$app" 2>/dev/null || true
codesign --force --deep --sign - "$app"
