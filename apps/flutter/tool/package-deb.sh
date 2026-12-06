#!/bin/sh
# Packages the Linux release build as dist/Taleem360-linux-amd64.deb (Ubuntu, Debian, Mint, Pop!_OS…):
# installs to /opt/taleem360 with a menu entry and icon, and pulls in GTK 3 and WebKitGTK 4.1 by itself.
# Run from apps/flutter after `flutter build linux --release`.   VERSION=1.2.0 ./tool/package-deb.sh
set -e
VERSION="${VERSION:-1.0.0}"
OUT=dist/Taleem360-linux-amd64.deb
ROOT=dist/deb
rm -rf "$ROOT" "$OUT"
mkdir -p "$ROOT/DEBIAN" "$ROOT/opt/taleem360" "$ROOT/usr/bin" "$ROOT/usr/share/applications" "$ROOT/usr/share/icons/hicolor/512x512/apps"
cp -r build/linux/x64/release/bundle/. "$ROOT/opt/taleem360/"
cp assets/images/taleem360-mark.png "$ROOT/usr/share/icons/hicolor/512x512/apps/taleem360.png"
ln -s /opt/taleem360/taleem360_app "$ROOT/usr/bin/taleem360"
cat > "$ROOT/usr/share/applications/taleem360.desktop" <<DESK
[Desktop Entry]
Type=Application
Name=Taleem360
GenericName=School Management System
Comment=Taleem360 school management – every module of the website in its own window
Exec=/opt/taleem360/taleem360_app
Icon=taleem360
Categories=Office;MedicalSoftware;Medical;
StartupWMClass=taleem360_app
Terminal=false
DESK
cat > "$ROOT/DEBIAN/control" <<CTRL
Package: taleem360
Version: $VERSION
Section: misc
Priority: optional
Architecture: amd64
Depends: libgtk-3-0 | libgtk-3-0t64, libwebkit2gtk-4.1-0
Installed-Size: $(du -sk "$ROOT/opt" | cut -f1)
Maintainer: Taleem360 <apps@taleem360.invalid>
Homepage: https://taleem360-schools.vercel.app
Description: Taleem360 – school management system
 The full Taleem360 website (admissions, attendance, exams, fees, payroll,
 timetable, library, transport, parent portal and reports) as a desktop app.
CTRL
cat > "$ROOT/DEBIAN/postinst" <<'POST'
#!/bin/sh
set -e
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database -q /usr/share/applications || true
command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -q -t /usr/share/icons/hicolor || true
POST
chmod 755 "$ROOT/DEBIAN/postinst"
dpkg-deb --root-owner-group --build "$ROOT" "$OUT"
rm -rf "$ROOT"
echo "→ $OUT"
