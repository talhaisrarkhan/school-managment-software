import 'package:material_ui/material_ui.dart';

/// Crimson Noir layout with the Taleem360 grass-green accent – the same tokens as the web app's default theme
/// (apps/web/src/styles/tokens.css): a warm near-black page, layered dark surfaces separated by white/10 lines,
/// white type and one green accent. Red stays reserved for errors.
abstract final class AppColors {
  static const page = Color(0xFF050303);
  static const brand = Color(0xFF4FC34A);
  static const brand600 = Color(0xFF2E9C36);
  static const brand500 = Color(0xFF8BE07C);
  static const brandDeep = Color(0xFF13521F);
  static const brand50 = Color(0x264FC34A); // green 15 %
  static const accent = Color(0xFF3FB9A5); // teal, the secondary data colour

  static const ink = Color(0xFFFFFFFF);
  static const ink2 = Color(0xFFC4C3C3);
  static const ink3 = Color(0xFF9B9A9A);
  static const label = Color(0xFFDCDBDB);
  static const line = Color(0x1AFFFFFF); // white 10 %
  static const lineStrong = Color(0x2EFFFFFF); // white 18 %
  static const surface = Color(0xFF131111);
  static const surface2 = Color(0xFF1A1818);
  static const surface3 = Color(0xFF232121);
  static const field = Color(0xFF1A1A1A);

  static const danger = Color(0xFFFF5A6E);
  static const warn = Color(0xFFF2B14C);
  static const success = Color(0xFF4CC38A);
  static const info = Color(0xFF79C0FF);
}

/// Text, control and card styles matching the web design system: Manrope for headings and interface,
/// Geist Mono for labels and meta, 44px buttons and 48px inputs with 12–14px corners, green focus.
abstract final class AppTheme {
  static const radius = 12.0;
  static const buttonRadius = 14.0;
  static const cardRadius = 20.0;
  static const sans = 'Manrope';
  static const mono = 'GeistMono';

  static ThemeData dark() {
    const scheme = ColorScheme.dark(
      primary: AppColors.brand,
      onPrimary: Color(0xFF04170A),
      secondary: AppColors.accent,
      onSecondary: Colors.black,
      error: AppColors.danger,
      surface: AppColors.surface,
      onSurface: AppColors.ink,
      surfaceContainerHighest: AppColors.surface3,
      outline: AppColors.lineStrong,
      outlineVariant: AppColors.line,
    );
    final controlShape = RoundedRectangleBorder(borderRadius: BorderRadius.circular(buttonRadius));
    const buttonText = TextStyle(fontFamily: sans, fontSize: 14, fontWeight: FontWeight.w600);
    const buttonSize = Size(64, 44);
    const buttonPadding = EdgeInsets.symmetric(horizontal: 20);
    OutlineInputBorder border(Color c, [double w = 1]) => OutlineInputBorder(
      borderRadius: BorderRadius.circular(radius),
      borderSide: BorderSide(color: c, width: w),
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: scheme,
      fontFamily: sans,
      scaffoldBackgroundColor: AppColors.page,
      canvasColor: AppColors.page,
      dividerColor: AppColors.line,
      textTheme: const TextTheme(
        headlineMedium: TextStyle(fontSize: 32, fontWeight: FontWeight.w500, color: AppColors.ink, height: 1.15, letterSpacing: -0.64),
        titleLarge: TextStyle(fontSize: 20, fontWeight: FontWeight.w600, color: AppColors.ink),
        titleMedium: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: AppColors.ink),
        bodyLarge: TextStyle(fontSize: 15, color: AppColors.ink),
        bodyMedium: TextStyle(fontSize: 15, color: AppColors.ink),
        bodySmall: TextStyle(fontFamily: mono, fontSize: 12.5, fontWeight: FontWeight.w300, color: AppColors.ink3, height: 1.6),
        labelLarge: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
        labelMedium: TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: AppColors.label),
        labelSmall: TextStyle(fontFamily: mono, fontSize: 11, letterSpacing: 1.2, color: AppColors.ink3),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: AppColors.brand,
          foregroundColor: const Color(0xFF04170A),
          disabledBackgroundColor: AppColors.brand50,
          minimumSize: buttonSize,
          padding: buttonPadding,
          shape: controlShape,
          textStyle: buttonText,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.ink,
          side: const BorderSide(color: Color(0x33FFFFFF)),
          minimumSize: buttonSize,
          padding: buttonPadding,
          shape: controlShape,
          textStyle: buttonText,
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(foregroundColor: AppColors.brand500, minimumSize: const Size(44, 44), shape: controlShape, textStyle: buttonText),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.field,
        isDense: false,
        constraints: const BoxConstraints(minHeight: 48),
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        labelStyle: const TextStyle(color: AppColors.ink3, fontSize: 15),
        floatingLabelStyle: const TextStyle(color: AppColors.brand500, fontSize: 14, fontWeight: FontWeight.w500),
        hintStyle: const TextStyle(color: AppColors.ink3),
        border: border(AppColors.line),
        enabledBorder: border(AppColors.line),
        focusedBorder: border(const Color(0x734FC34A), 1.5),
        errorBorder: border(AppColors.danger),
        focusedErrorBorder: border(AppColors.danger, 1.5),
      ),
      cardTheme: CardThemeData(
        color: AppColors.surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(cardRadius),
          side: const BorderSide(color: AppColors.line),
        ),
      ),
      chipTheme: const ChipThemeData(side: BorderSide.none, shape: StadiumBorder()),
      dialogTheme: DialogThemeData(
        backgroundColor: AppColors.surface2,
        barrierColor: const Color(0xB8050303),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(cardRadius),
          side: const BorderSide(color: Color(0x1FFFFFFF)),
        ),
        titleTextStyle: const TextStyle(fontFamily: sans, fontSize: 20, fontWeight: FontWeight.w600, color: AppColors.ink),
        contentTextStyle: const TextStyle(fontFamily: sans, fontSize: 15, color: AppColors.ink2),
      ),
      bannerTheme: const MaterialBannerThemeData(
        backgroundColor: AppColors.surface2,
        contentTextStyle: TextStyle(fontFamily: sans, fontSize: 14, color: AppColors.ink),
        dividerColor: AppColors.line,
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        width: 440,
        backgroundColor: AppColors.surface3,
        contentTextStyle: const TextStyle(fontFamily: sans, fontSize: 14, color: AppColors.ink),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(radius),
          side: const BorderSide(color: AppColors.line),
        ),
      ),
      dataTableTheme: const DataTableThemeData(
        headingTextStyle: TextStyle(fontFamily: mono, fontSize: 11, letterSpacing: 0.66, color: AppColors.ink3),
        dataTextStyle: TextStyle(fontFamily: sans, fontSize: 14, color: AppColors.ink),
        headingRowHeight: 44,
        columnSpacing: 28,
        horizontalMargin: 20,
        dividerThickness: 1,
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(color: AppColors.brand, linearTrackColor: AppColors.surface3),
    );
  }
}
