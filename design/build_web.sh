#!/usr/bin/env bash
# Build a repo's Flutter app for web in a scratch copy (repo untouched).
set -x
export PATH=/home/sandbox/flutter/bin:$PATH
export CI=true
APP="$1"; NAME="$2"
WORK=/home/sandbox/webwork/$NAME
rm -rf "$WORK"; mkdir -p /home/sandbox/webwork
cp -a /home/sandbox/repos/"$APP" "$WORK"
cd "$WORK" || exit 1
rm -rf .git
flutter --disable-analytics >/dev/null 2>&1
flutter config --enable-web --no-analytics >/dev/null 2>&1
flutter create --platforms=web . 
flutter pub get
flutter build web --release --no-tree-shake-icons
echo "BUILD_EXIT=$?"
