#!/bin/bash
# The app itself on a fresh simulator, pressed as a person presses it (live.yaml). From the repository, on the Mac.
set -eu
V=2.13.0
mkdir -p shots work
tar xzf js.tgz -C work && tar xzf native.tgz -C work
cp -R work/app/. work/MuslimShield.app/
codesign --force --sign - --preserve-metadata=entitlements work/MuslimShield.app
curl -fsSL -o work/maestro.zip "https://github.com/mobile-dev-inc/maestro/releases/download/cli-$V/maestro.zip"
unzip -qo work/maestro.zip -d work
sudo systemsetup -settimezone Asia/Riyadh >/dev/null 2>&1 || sudo ln -sf /var/db/timezone/zoneinfo/Asia/Riyadh /etc/localtime
TYPE=$(xcrun simctl list devicetypes | grep -F "iPhone 17 (com" | head -1 | sed -E 's/.*\((com\.apple[^)]*)\).*/\1/')
ID=$(xcrun simctl create live "$TYPE")
xcrun simctl boot "$ID" && xcrun simctl bootstatus "$ID" -b >/dev/null
xcrun simctl location "$ID" set 24.7136,46.6753
xcrun simctl install "$ID" work/MuslimShield.app
xcrun simctl spawn "$ID" log stream --style compact --predicate 'process == "draalmslm"' > shots/live.log 2>&1 &
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=300000
OK=0
(cd shots && ../work/maestro/bin/maestro --device "$ID" test ../scripts/ios/live.yaml --debug-output ../shots/maestro) || OK=1
xcrun simctl io "$ID" screenshot --type=jpeg shots/live-end-1.jpg || true
(cd shots && ../work/maestro/bin/maestro --device "$ID" test ../scripts/ios/live-quran.yaml --debug-output ../shots/maestro-quran) || OK=1
xcrun simctl io "$ID" screenshot --type=jpeg shots/live-end.jpg || true
# Maestro keeps its pictures in a hidden folder, which is not uploaded.
find shots -name '*.png' | while read -r f; do sips -s format jpeg "$f" --out "shots/$(basename "${f%.png}").jpg" >/dev/null 2>&1 || cp "$f" shots/; done
# What the phone holds: the notifications, and the widgets' files.
DATA=$(xcrun simctl get_app_container "$ID" com.mramadan.muslimshield data)
find "$DATA/Library" -name '*.json' -path '*widgets*' -exec ls -la {} + > shots/widget-files.txt 2>/dev/null || true
xcrun simctl get_app_container "$ID" com.mramadan.muslimshield groups >> shots/widget-files.txt 2>&1 || true
G=$(xcrun simctl get_app_container "$ID" com.mramadan.muslimshield groups 2>/dev/null | awk '{print $2}' | head -1); [ -z "$G" ] || ls -laR "$G" >> shots/widget-files.txt
find ~/Library/Developer/CoreSimulator/Devices/"$ID" -path '*UserNotifications*' -name '*.plist' -exec ls -la {} + > shots/notifications.txt 2>/dev/null || true
exit $OK
