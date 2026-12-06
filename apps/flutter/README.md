# Taleem360 – desktop & mobile app

One Flutter app for **Windows, macOS, Linux and Android** (iOS compiles, see below). It opens the **full Taleem360
website** in its own window – every dashboard the web app has (admissions, students, staff, attendance, timetable,
homework, exams and result cards, fees, expenses, payroll, library, transport, hostel, notices, reports, the superadmin
console…), always the version on the server, with no app update needed when the website changes.

The app (lib/web_app) adds what a bare web view lacks:

| | |
| --- | --- |
| Start | opens `<server>/login`; a signed-in user goes on to the dashboard (the session is kept between launches) |
| Offline | a screen with *Try again* and *Change server address* (saved; the default is built in, see below) |
| App settings | a small button on the sign-in page to change the server address (e.g. a school's own server) |
| Keys | F5 / Ctrl+R reload, Alt+← / Alt+→ back and forward, Ctrl + / − / 0 zoom (remembered) |
| Links | pages of the server stay in the app; other sites (WhatsApp, maps…) open in the browser |
| Downloads & printing | `bridge.dart` hands downloads (also `blob:` CSV/PDF exports, and server files under `/api/` opened in a new tab) and `window.print()` to the app: phones open the share sheet (save to Files/Drive, open in a PDF viewer, send…), computers save to Downloads and open the file |
| Files | Android: the system file picker for uploads (photos, documents, CSV imports), and the **camera** when a page asks for a photo (e.g. a student or staff photo, `image_picker`); other systems use the web view's own picker (iPhone: its own camera / photo sheet) |
| Updates | at start the app reads `<server>/download/version.json` (written by every release) and, when a newer build exists, shows a banner: *Download* opens the new installer, *Later* skips that version. Builds without `TALEEM360_BUILD` (development) never ask. App settings shows the app version |
| Microphone | for pages that use it: Android asks for the permission (MainActivity.kt), iOS/macOS via Info.plist / entitlements |
| Back button | Android back goes back in the website, then closes the app |

The web views: Android WebView, WKWebView (iOS, macOS), WebView2 (Windows 10/11, built in), WebKitGTK 4.1 (Linux:
`libwebkit2gtk-4.1-0` must be installed; building needs `libwebkit2gtk-4.1-dev`), all through the `webview_all` package.

## Run and build

Needs the [Flutter SDK](https://docs.flutter.dev/get-started/install) (3.50 or later); for Linux builds
`clang cmake ninja-build pkg-config libgtk-3-dev libwebkit2gtk-4.1-dev`; for Android the Android SDK (Android Studio) and Java 17; for iOS a Mac
with Xcode. Start the server first (`npm run dev` at the repository root).

```bash
flutter pub get
flutter run -d linux                 # or -d windows / -d macos (build each on its own OS)
flutter run                          # on a connected Android phone or emulator / iPhone simulator
flutter build linux --release        # → build/linux/x64/release/bundle/taleem360_app
flutter build apk --release          # → build/app/outputs/flutter-apk/app-release.apk
```

The app opens the **website** (not the API): by default the live server `https://taleem360-schools.vercel.app`, or the
address built in with `--dart-define=TALEEM360_SERVER=…`. To use a development server, click **App settings** on the
sign-in page and enter the website's address, e.g. `http://localhost:3100` (`npm run dev`). On a phone, `localhost` is the
phone itself: use the computer's network address (e.g. `http://192.168.1.20:3100`); an Android emulator reaches the
computer at `http://10.0.2.2:3100`.

The Android package and iOS bundle id are `pk.taleem360.app`; the app name on the phone is *Taleem360*.

## Sharing the app (downloads)

Each system needs its own file, built on that system. GitHub does all of them: **Actions ▸ App release ▸ Run workflow**
(version + server address), or push a tag `app-v1.2.0`:

| System | File | What the user does |
| --- | --- | --- |
| Windows | `Taleem360-windows-setup.exe` (and a portable `…-windows-x64.zip`) | runs the installer: Start menu + desktop shortcut; WebView2 is installed when missing (`windows/installer.iss`) |
| macOS | `Taleem360-macos.dmg` | drags the app to Applications |
| Linux | `Taleem360-linux-amd64.deb` (and `…-linux-x64.tar.gz`) | installs the .deb (pulls in WebKitGTK; `tool/package-deb.sh`) |
| Android | `Taleem360-android.apk` | opens it and allows *Install unknown apps* |

Each build carries its version (`--dart-define=TALEEM360_VERSION`, `TALEEM360_BUILD` = 100 + the workflow run number).
The workflow then:

1. writes `version.json` (version, build, release time, files);
2. publishes a **GitHub Release** with all the files and `version.json`. The repository is public, so this is what the
   website's Download buttons use: `/download/<file>` (apps/web/src/app/download/[file]/route.js) checks that the file is
   in the latest release and redirects there, or returns the visitor to `/download` with a notice. Installed apps read
   `/download/version.json` the same way and offer the update. No secret is needed; `DOWNLOAD_REPO` or `DOWNLOAD_BASE`
   on the website point the downloads somewhere else (apps/web/.env.example).

The server address is built in with `--dart-define=TALEEM360_SERVER=https://…`; users can still change it on the sign-in
screen. The builds are not code-signed, so Windows SmartScreen and macOS Gatekeeper warn on first open (Windows: *More
info ▸ Run anyway*; macOS: *System Settings ▸ Privacy & Security ▸ Open Anyway*). Signing needs a Windows code-signing certificate and an Apple Developer
account.

**Android signing.** Every release must be signed with the same key, or a new APK cannot install over the old one.
The release key lives in `~/.config/taleem360/` on the maintainer's computer (`android-release.jks` and its
passwords in `android-release.properties`); `tool/set-android-signing-secrets.sh` stores it in the repository secrets
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`. Without them the
APK gets a throwaway debug key. The build number rises with every release run (Android requires that too). Locally, put the same values in `android/key.properties` (`storeFile`, `storePassword`,
`keyAlias`, `keyPassword`; never commit it). Keep the keystore safe: losing it means users must reinstall.

**iOS.** Apple allows no installable app file outside the App Store / TestFlight, so the release workflow only checks
that the iOS app compiles, and the download page tells iPhone users to add the website to the home screen (it runs full
screen like an app). Shipping the app itself needs an Apple Developer account ($99 a year): open
`ios/Runner.xcworkspace` in Xcode on a Mac, choose your team, then *Product ▸ Archive* and upload to TestFlight.

Locally: `flutter build linux --release && ./tool/package-linux.sh` → `dist/Taleem360-linux-x64.tar.gz`.

## Tests

```bash
flutter analyze
flutter test                                        # helpers: server address, file names, file types, load errors, camera, updates
flutter test integration_test -d linux              # end to end on the real web engine (CI: under xvfb-run)
```

The end-to-end test serves a small stand-in website and checks that a `blob:` export, a `?download=1` link and a
report opened in a new tab are each saved exactly once, that *App settings* opens the server dialog, and that an
unreachable server shows the offline screen.
