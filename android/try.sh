# Opens the app in an Android emulator and takes pictures (used only by the app-build branch)
mkdir -p screens
shot() { adb exec-out screencap -p > "screens/$1.png"; }
ui() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb exec-out cat /sdcard/ui.xml > "screens/$1.xml"; }
start() { adb shell am start -W -n app.bigdream.sms/.MainActivity; }
adb shell settings put global hide_error_dialogs 1
adb install test.apk
adb shell cmd connectivity airplane-mode enable; sleep 5
start; sleep 12; shot 1-first-start-no-internet; ui 1
adb shell cmd connectivity airplane-mode disable; sleep 12
adb shell am force-stop app.bigdream.sms
start; sleep 25; shot 2-login; ui 2
adb shell am force-stop app.bigdream.sms
adb shell cmd connectivity airplane-mode enable; sleep 6
start; sleep 10; shot 3-again-no-internet; ui 3
adb shell cmd connectivity airplane-mode disable; sleep 5
adb shell input tap 540 1300; sleep 3; shot 4-keyboard
adb shell input keyevent BACK; sleep 1; adb shell input keyevent BACK; sleep 2; shot 5-after-back
adb logcat -d | grep -iE "FATAL|AndroidRuntime|chromium.*(error|Uncaught)" | tail -40 > screens/log.txt || true
adb shell dumpsys package app.bigdream.sms | grep -E "versionName|targetSdk" >> screens/log.txt
