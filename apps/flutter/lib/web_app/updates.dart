import 'dart:convert';
import 'dart:io';

/// App updates. The website's features reach the app without an update (it shows the live website); a new app
/// version is only needed when the app itself changes (downloads, printing, camera…). Every release publishes
/// `<server>/download/version.json` (scripts/publish-downloads.mjs); the app compares it with its own build number at
/// start and offers the new installer.

/// Set by the release workflow (`--dart-define=TALEEM360_BUILD=…`); 0 in development builds, which never ask.
const appBuild = int.fromEnvironment('TALEEM360_BUILD');
const appVersion = String.fromEnvironment('TALEEM360_VERSION', defaultValue: 'development');

/// A newer release than the running app.
class AppUpdate {
  const AppUpdate({required this.version, required this.build, required this.file, this.notes});

  final String version;
  final int build;

  /// The installer for this system, served by the website as `/download/<file>`.
  final String file;
  final String? notes;
}

/// The installer each system downloads (the same names as the website's Download page).
String? installerFor(String os) => switch (os) {
  'windows' => 'Taleem360-windows-setup.exe',
  'macos' => 'Taleem360-macos.dmg',
  'linux' => 'Taleem360-linux-amd64.deb',
  'android' => 'Taleem360-android.apk',
  _ => null, // iOS: no installable file outside the App Store
};

/// The published version.json → an update for this system, or null (same or older build, no file, bad data).
AppUpdate? parseUpdate(String body, {required int currentBuild, required String os}) {
  if (currentBuild <= 0) return null;
  final file = installerFor(os);
  if (file == null) return null;
  final Object? data;
  try {
    data = jsonDecode(body);
  } on FormatException {
    return null;
  }
  if (data is! Map<String, dynamic>) return null;
  final build = data['build'];
  final version = data['version'];
  final files = data['files'];
  if (build is! int || version is! String || build <= currentBuild) return null;
  if (files is List && !files.contains(file)) return null; // this system's build failed in that release
  final notes = data['notes'];
  return AppUpdate(version: version, build: build, file: file, notes: notes is String && notes.isNotEmpty ? notes : null);
}

/// Asks the server; never throws (no network, a school's own server without the file…: no update).
Future<AppUpdate?> checkForUpdate(Uri server, {int currentBuild = appBuild, String? os}) async {
  if (currentBuild <= 0) return null;
  final client = HttpClient()..connectionTimeout = const Duration(seconds: 10);
  try {
    final req = await client.getUrl(server.replace(path: '/download/version.json', query: 'b=$currentBuild'));
    final res = await req.close().timeout(const Duration(seconds: 15));
    if (res.statusCode != 200) return null;
    final body = await res.transform(utf8.decoder).join().timeout(const Duration(seconds: 15));
    return parseUpdate(body, currentBuild: currentBuild, os: os ?? Platform.operatingSystem);
  } catch (_) {
    return null;
  } finally {
    client.close(force: true);
  }
}
