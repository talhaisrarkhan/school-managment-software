/// End to end on the real web engine (Linux: `xvfb-run flutter test integration_test -d linux`): a small local server
/// stands in for the Taleem360 website, and its /login page drives the bridge the way the real website does.
library;

import 'dart:async';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:taleem360_app/main.dart';
import 'package:taleem360_app/web_app/files.dart';
import 'package:taleem360_app/web_app/settings.dart';

const _page = r'''<!doctype html><html><head><title>Sign in</title></head><body>
<h1>Test sign-in</h1>
<a id="doc" href="/api/documents/7/file?download=1">Download document</a>
<a id="report" href="/api/reports/fees.pdf" target="_blank">Open report</a>
<script>
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  while (!window.__taleem360App) await wait(50);
  // 1. a CSV export built in the page: blob URL on a link that is never added to the page
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['roll_no,name\nT-1,Test Student\n'], { type: 'text/csv' }));
  a.download = 'students.csv';
  a.click();
  await wait(400);
  // 2. a server file behind ?download=1 (fetched by the page, with its cookie)
  document.getElementById('doc').click();
  await wait(400);
  // 3. a report opened in a new tab
  document.getElementById('report').click();
  await wait(400);
  // 4. "App settings" (added by the bridge on /login)
  document.getElementById('taleem360-app-settings').click();
})();
</script></body></html>''';

Future<HttpServer> _site() async {
  final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
  server.listen((req) async {
    final r = req.response;
    switch (req.uri.path) {
      case '/login':
        r.headers.contentType = ContentType.html;
        r.write(_page);
      case '/api/documents/7/file':
        r.headers.contentType = ContentType('application', 'pdf');
        r.headers.set('content-disposition', 'attachment; filename="result-card.pdf"');
        r.add('%PDF-1.4 lab'.codeUnits);
      case '/api/reports/fees.pdf':
        r.headers.contentType = ContentType('application', 'pdf');
        r.add('%PDF-1.4 report'.codeUnits);
      default:
        r.statusCode = 404;
    }
    await r.close();
  });
  return server;
}

Future<void> _until(WidgetTester tester, bool Function() done, {Duration timeout = const Duration(seconds: 30)}) async {
  final end = DateTime.now().add(timeout);
  while (!done()) {
    if (DateTime.now().isAfter(end)) throw TimeoutException('condition not met within $timeout');
    await tester.pump(const Duration(milliseconds: 200));
  }
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('downloads, new-tab files and App settings go through the bridge', (tester) async {
    final site = await _site();
    final downloads = await Directory.systemTemp.createTemp('taleem360-downloads');
    DownloadOptions.directory = downloads;
    DownloadOptions.open = false;
    addTearDown(() async {
      await site.close(force: true);
      await downloads.delete(recursive: true);
    });

    await tester.pumpWidget(Taleem360App(settings: MemorySettingsService(serverUrl: 'http://127.0.0.1:${site.port}')));
    const expected = {'students.csv', 'result-card.pdf', 'fees.pdf'};
    Set<String> names() => downloads.listSync().map((f) => f.uri.pathSegments.last).toSet();
    await _until(tester, () => names().containsAll(expected));
    await tester.pump(const Duration(seconds: 2)); // a duplicate would arrive by now
    expect(names(), expected, reason: 'each file saved exactly once');
    expect(File('${downloads.path}/students.csv').readAsStringSync(), contains('Test Student'));
    expect(File('${downloads.path}/result-card.pdf').readAsStringSync(), startsWith('%PDF'));

    await _until(tester, () => find.text('Server address').evaluate().isNotEmpty);
    await tester.tap(find.text('Cancel'));
    await _until(tester, () => find.text('Server address').evaluate().isEmpty);
  });

  testWidgets('an unreachable server shows the offline screen', (tester) async {
    final closed = await ServerSocket.bind(InternetAddress.loopbackIPv4, 0);
    final port = closed.port;
    await closed.close();
    await tester.pumpWidget(Taleem360App(settings: MemorySettingsService(serverUrl: 'http://127.0.0.1:$port')));
    await _until(tester, () => find.text('Cannot reach Taleem360').evaluate().isNotEmpty);
    expect(find.text('Try again'), findsOneWidget);
    expect(find.text('Change server address'), findsOneWidget);
  });
}
