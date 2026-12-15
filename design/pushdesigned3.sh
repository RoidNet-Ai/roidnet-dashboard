#!/usr/bin/env bash
set -e
R=/home/sandbox/repos/$1
SRC=$2
cd "$R"
git -c credential.helper=/home/sandbox/git-cred.sh fetch origin -q
git reset --hard origin/main -q
N=$(ls "$SRC"/apple-en-*.png | wc -l)
P=$(ls "$SRC"/play-en-*.png | wc -l)
[ "$P" -gt 8 ] && P=8
for loc in en-US ar-SA; do
  d="fastlane/screenshots/$loc/designed"
  rm -rf "$d"; mkdir -p "$d"
  for i in $(seq -f "%02g" 1 "$N"); do cp "$SRC/apple-${loc%%-*}-$i.png" "$d/$i.png"; done
  d2="fastlane/screenshots/$loc/designed-1179x2556"; rm -rf "$d2"; mkdir -p "$d2"
  for i in $(seq -f "%02g" 1 "$N"); do cp "$SRC/apple2-${loc%%-*}-$i.png" "$d2/$i.png"; done
  cp "$SRC/header-${loc%%-*}-3840x1646.png" "$d/header-3840x1646.png"
  cp "$SRC/search-${loc%%-*}-3840x2560.png" "$d/search-3840x2560.png"
done
for loc in en-US ar; do
  d="fastlane/metadata/android/$loc/images/phoneScreenshots/designed"
  rm -rf "$d"; mkdir -p "$d"
  for i in $(seq -f "%02g" 1 "$P"); do cp "$SRC/play-${loc%%-*}-$i.png" "$d/$i.png"; done
done
git add fastlane/screenshots fastlane/metadata/android
git -c user.name="Muhammad Ramadan" -c user.email="muhammad@roidnet.ai" commit -q -m "Add designed store screenshot sets (Apple 1320x2868, Play 1080x1920)"
git -c credential.helper=/home/sandbox/git-cred.sh push -q origin HEAD:main
echo "$1 -> $(git rev-parse --short HEAD)  apple=$N per locale  play=$P per locale"
identify -format "  %f %wx%h %b\n" fastlane/screenshots/en-US/designed/*.png | head -3
