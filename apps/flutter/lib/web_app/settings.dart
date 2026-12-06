import 'package:shared_preferences/shared_preferences.dart';

/// What the app remembers between runs: the Taleem360 server it opens and an app update the user put off. (The
/// sign-in itself is the website's cookie, kept by the web view.)
abstract class SettingsService {
  String get serverUrl;
  Future<void> setServerUrl(String url);

  /// Build number of the update the user chose "Later" for (it is not offered again; a newer one is).
  int get skippedUpdate;
  Future<void> setSkippedUpdate(int build);
}

/// [SettingsService] in the platform's preferences store.
class PrefsSettingsService implements SettingsService {
  PrefsSettingsService(this._prefs);

  /// Set at build time for builds handed to schools: `--dart-define=TALEEM360_SERVER=https://portal.example.pk`;
  /// without it the live Taleem360 server (a development server is chosen with the app's "App settings").
  static const defaultServerUrl = String.fromEnvironment('TALEEM360_SERVER', defaultValue: 'https://taleem360-schools.vercel.app');
  static const _kServer = 'server_url';
  static const _kSkipped = 'skipped_update';

  final SharedPreferencesWithCache _prefs;

  static Future<PrefsSettingsService> open() async => PrefsSettingsService(
    await SharedPreferencesWithCache.create(cacheOptions: const SharedPreferencesWithCacheOptions(allowList: {_kServer, _kSkipped})),
  );

  /// The earlier app saved the API address (http://localhost:8080 by default), which is not a website: ignore it.
  static const _oldApiDefault = 'http://localhost:8080';

  @override
  String get serverUrl {
    final saved = _prefs.getString(_kServer);
    return saved == null || saved.isEmpty || saved == _oldApiDefault ? defaultServerUrl : saved;
  }

  @override
  Future<void> setServerUrl(String url) => _prefs.setString(_kServer, url);

  @override
  int get skippedUpdate => _prefs.getInt(_kSkipped) ?? 0;

  @override
  Future<void> setSkippedUpdate(int build) => _prefs.setInt(_kSkipped, build);
}

/// [SettingsService] held in memory only (tests).
class MemorySettingsService implements SettingsService {
  MemorySettingsService({this.serverUrl = PrefsSettingsService.defaultServerUrl});

  @override
  String serverUrl;

  @override
  Future<void> setServerUrl(String url) async => serverUrl = url;

  @override
  int skippedUpdate = 0;

  @override
  Future<void> setSkippedUpdate(int build) async => skippedUpdate = build;
}
