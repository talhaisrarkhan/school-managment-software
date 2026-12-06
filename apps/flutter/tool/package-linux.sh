#!/bin/sh
# Packages the Linux release build into dist/Taleem360-linux-x64.tar.gz (app + installer + icon).
# Run from apps/flutter after `flutter build linux --release`.
set -e
N=Taleem360-linux-x64
D=dist/$N
rm -rf "$D" "dist/$N.tar.gz"
mkdir -p "$D"
cp -r build/linux/x64/release/bundle/. "$D"/
cp assets/images/taleem360-mark.png "$D/taleem360.png"
cat > "$D/install.sh" <<'EOF'
#!/bin/sh
# Installs Taleem360 for the current user (no root needed) and adds it to the applications menu.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
DEST="$HOME/.local/share/taleem360"
mkdir -p "$DEST" "$HOME/.local/share/applications" "$HOME/.local/bin"
cp -r "$HERE"/. "$DEST"/
ln -sf "$DEST/taleem360_app" "$HOME/.local/bin/taleem360"
cat > "$HOME/.local/share/applications/taleem360.desktop" <<DESK
[Desktop Entry]
Type=Application
Name=Taleem360
Comment=School Management System
Exec=$DEST/taleem360_app
Icon=$DEST/taleem360.png
Categories=Office;MedicalSoftware;
Terminal=false
DESK
echo "Installed. Open 'Taleem360' from your applications menu, or run: taleem360"
EOF
cat > "$D/README.txt" <<'EOF'
Taleem360 - desktop app for Linux (x86-64)

Run without installing:   ./taleem360_app
Install (menu + icon):    ./install.sh

Needs GTK 3 and WebKitGTK 4.1 (Ubuntu/Debian: sudo apt install libwebkit2gtk-4.1-0,
Fedora: sudo dnf install webkit2gtk4.1, Arch: sudo pacman -S webkit2gtk-4.1).
The app opens the Taleem360 website; if the server cannot be reached it offers
to try again or to change the server address.
EOF
chmod +x "$D/install.sh" "$D/taleem360_app"
tar -C dist -czf "dist/$N.tar.gz" "$N"
echo "dist/$N.tar.gz"
