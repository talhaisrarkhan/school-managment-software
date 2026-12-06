#!/bin/sh
# Stores the Android release key in the GitHub repository secrets the release workflow signs with, so every APK
# is signed with the SAME key and installs over the previous version. Needs the GitHub CLI signed in (gh auth login).
#   ./apps/flutter/tool/set-android-signing-secrets.sh [keystore folder, default ~/.config/taleem360]
# The folder holds android-release.jks and android-release.properties (storePassword, keyPassword, keyAlias).
# KEEP THAT FOLDER BACKED UP: without the key, users must uninstall the app before installing a new version.
set -e
DIR="${1:-$HOME/.config/taleem360}"
REPO="${REPO:-talhaisrarkhan/school-managment-software}"
prop() { sed -n "s/^$1=//p" "$DIR/android-release.properties"; }
[ -f "$DIR/android-release.jks" ] || { echo "No keystore at $DIR/android-release.jks"; exit 1; }
base64 -w0 "$DIR/android-release.jks" | gh secret set ANDROID_KEYSTORE_BASE64 -R "$REPO"
prop storePassword | tr -d '\n' | gh secret set ANDROID_KEYSTORE_PASSWORD -R "$REPO"
prop keyPassword | tr -d '\n' | gh secret set ANDROID_KEY_PASSWORD -R "$REPO"
prop keyAlias | tr -d '\n' | gh secret set ANDROID_KEY_ALIAS -R "$REPO"
gh secret list -R "$REPO"
