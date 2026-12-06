import 'package:material_ui/material_ui.dart';

import 'web_app/settings.dart';
import 'web_app/theme.dart';
import 'web_app/web_app_screen.dart';

/// Taleem360 on Windows, macOS, Linux, Android and iOS: the full Taleem360 website (every module) in the app's own
/// window, from the server set at build time (`--dart-define=TALEEM360_SERVER=…`) or changed with "App settings"
/// (sign-in page) or on the offline screen.
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final settings = await PrefsSettingsService.open();
  runApp(Taleem360App(settings: settings));
}

class Taleem360App extends StatelessWidget {
  const Taleem360App({super.key, required this.settings});

  final SettingsService settings;

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Taleem360',
    debugShowCheckedModeBanner: false,
    theme: AppTheme.dark(),
    home: WebAppScreen(settings: settings),
  );
}
