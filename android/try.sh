# Opens the app in an Android emulator and takes pictures (used only by the app-build branch)
mkdir -p screens
shot() { adb exec-out screencap -p > "screens/$1.png"; }
ui() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb exec-out cat /sdcard/ui.xml > "screens/$1.xml"; }
off() { adb shell cmd connectivity airplane-mode enable; adb shell svc wifi disable; adb shell svc data disable; sleep 6; echo "$1: $(adb shell ping -c 1 -W 3 8.8.8.8 2>&1 | tail -2 | tr '\n' ' ')" >> screens/net.txt; }
on() { adb shell cmd connectivity airplane-mode disable; adb shell svc wifi enable; adb shell svc data enable; sleep 15; echo "$1: $(adb shell ping -c 1 -W 3 8.8.8.8 2>&1 | tail -2 | tr '\n' ' ')" >> screens/net.txt; }
start() { adb shell am start -W -n app.bigdream.sms/.MainActivity; }
adb shell settings put global hide_error_dialogs 1
adb install test.apk
off 'off at first start'
start; sleep 12; shot 1-first-start-no-internet; ui 1
on 'on'
adb shell am force-stop app.bigdream.sms
start; sleep 25; shot 2-login; ui 2
adb shell am force-stop app.bigdream.sms
off 'off again'
start; sleep 10; shot 3-again-no-internet; ui 3
on 'on again'
adb shell input tap 540 1300; sleep 3; shot 4-keyboard
adb shell input keyevent BACK; sleep 1; adb shell input keyevent BACK; sleep 2; shot 5-after-back
adb logcat -d | grep -iE "FATAL|AndroidRuntime|chromium.*(error|Uncaught)" | tail -40 > screens/log.txt || true
adb shell dumpsys package app.bigdream.sms | grep -E "versionName|targetSdk" >> screens/log.txt
