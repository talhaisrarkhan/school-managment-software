import 'package:material_ui/material_ui.dart';

import 'theme.dart';

/// The "Taleem360" wordmark set in Manrope, with "360" in the brand green – the same as the website's wordmark
/// (apps/web/src/components/AppShell.jsx, `brand-name`) and logo (apps/web/public/logo.svg).
class Taleem360Wordmark extends StatelessWidget {
  const Taleem360Wordmark({super.key, this.fontSize = 44});

  final double fontSize;

  @override
  Widget build(BuildContext context) {
    final style = TextStyle(
      fontFamily: AppTheme.sans,
      fontSize: fontSize,
      fontWeight: FontWeight.w700,
      letterSpacing: -0.03 * fontSize,
      height: 1,
      color: AppColors.ink,
    );
    return Semantics(
      label: 'Taleem360',
      child: ExcludeSemantics(
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Image.asset('assets/images/taleem360-mark.png', width: fontSize * 1.15, height: fontSize * 1.15),
            SizedBox(width: fontSize * 0.28),
            Text.rich(
              TextSpan(
                style: style,
                children: const [
                  TextSpan(text: 'Taleem'),
                  TextSpan(
                    text: '360',
                    style: TextStyle(color: AppColors.brand),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
