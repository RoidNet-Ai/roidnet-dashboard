#!/usr/bin/env bash
# Pushes only the product-page header and search-results asset into an app repo,
# leaving the screenshot sets untouched.
set -e
R=/home/sandbox/repos/$1
SRC=/tmp/as-$1
cd "$R"
git -c credential.helper=/home/sandbox/git-cred.sh fetch origin -q
git reset --hard origin/main -q
for loc in en-US ar-SA; do
  d="fastlane/screenshots/$loc/designed"
  mkdir -p "$d"
  cp "$SRC/header-${loc%%-*}-3840x1646.png" "$d/header-3840x1646.png"
  cp "$SRC/search-${loc%%-*}-3840x2560.png" "$d/search-3840x2560.png"
done
git add fastlane/screenshots
if git diff --cached --quiet; then echo "$1 assets unchanged"; exit 0; fi
git -c user.name="Muhammad Ramadan" -c user.email="muhammad@roidnet.ai" commit -q -m "Restyle the product-page header and search asset: palette ground, tilted screen"
git -c credential.helper=/home/sandbox/git-cred.sh push -q origin HEAD:main
echo "$1 -> $(git rev-parse --short HEAD)"
