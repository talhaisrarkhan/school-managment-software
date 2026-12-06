import 'package:flutter_test/flutter_test.dart';
import 'package:webview_all/webview_all.dart';
import 'package:taleem360_app/web_app/files.dart';
import 'package:taleem360_app/web_app/updates.dart';
import 'package:taleem360_app/web_app/web_app_screen.dart';

void main() {
  group('server address', () {
    test('adds https and drops paths and trailing slashes', () {
      expect(normalizeServer('taleem360-schools.vercel.app/'), 'https://taleem360-schools.vercel.app');
      expect(normalizeServer(' http://192.168.1.20:8080/login?x=1 '), 'http://192.168.1.20:8080');
    });
    test('refuses what is not a web address', () {
      expect(normalizeServer(''), isNull);
      expect(normalizeServer('ftp://files.example.pk'), isNull);
      expect(normalizeServer(null), isNull);
    });
  });

  test('download names cannot leave the downloads folder', () {
    expect(safeFileName('../../etc/passwd'), 'passwd');
    expect(safeFileName(r'C:\Windows\evil.exe'), 'evil.exe');
    expect(safeFileName('invoice: 12?.pdf'), 'invoice_ 12_.pdf');
    expect(safeFileName('..'), 'download');
    expect(safeFileName(''), 'download');
  });

  test('file input types: comma-joined values are split', () {
    final r = parseAccept(['.pdf,.JPG, image/*', 'application/pdf']);
    expect(r.extensions, ['pdf', 'jpg']);
    expect(r.mimeTypes, ['image/*', 'application/pdf']);
    expect(parseAccept(const []).extensions, isEmpty);
  });

  test('server files are saved, pages are opened', () {
    expect(isServerFile(Uri.parse('https://x.pk/api/documents/4/file')), isTrue);
    expect(isServerFile(Uri.parse('https://x.pk/students/4')), isFalse);
  });

  group('load errors', () {
    WebResourceError err({bool? main, String? url}) => WebResourceError(errorCode: -2, description: 'x', isForMainFrame: main, url: url);
    test('an engine that says so decides', () {
      expect(isMainPageError(err(main: true), 'https://x.pk/login'), isTrue);
      expect(isMainPageError(err(main: false, url: 'https://x.pk/login'), 'https://x.pk/login'), isFalse);
    });
    test('otherwise only the page being loaded counts', () {
      expect(isMainPageError(err(url: 'https://x.pk/login/'), 'https://x.pk/login'), isTrue);
      expect(isMainPageError(err(url: 'https://x.pk/img/logo.png'), 'https://x.pk/login'), isFalse);
    });
  });

  group('camera for capture inputs', () {
    test('a capture input that takes images opens the camera', () {
      expect(wantsCamera(capture: true, mimeTypes: ['image/*'], extensions: []), isTrue);
      expect(wantsCamera(capture: true, mimeTypes: [], extensions: ['jpg']), isTrue);
      expect(wantsCamera(capture: true, mimeTypes: [], extensions: []), isTrue);
    });
    test('other inputs keep the file picker', () {
      expect(wantsCamera(capture: false, mimeTypes: ['image/*'], extensions: []), isFalse);
      expect(wantsCamera(capture: true, mimeTypes: ['application/pdf'], extensions: ['pdf']), isFalse);
    });
  });

  group('app updates', () {
    const json = '{"version":"1.2.0","build":130,"notes":"Camera for documents.","files":["Taleem360-android.apk","Taleem360-windows-setup.exe"]}';
    test('a newer build is offered with this system\'s installer', () {
      final u = parseUpdate(json, currentBuild: 120, os: 'android')!;
      expect(u.version, '1.2.0');
      expect(u.build, 130);
      expect(u.file, 'Taleem360-android.apk');
      expect(u.notes, 'Camera for documents.');
    });
    test('the same or an older build, development builds and iOS get nothing', () {
      expect(parseUpdate(json, currentBuild: 130, os: 'android'), isNull);
      expect(parseUpdate(json, currentBuild: 140, os: 'android'), isNull);
      expect(parseUpdate(json, currentBuild: 0, os: 'android'), isNull);
      expect(parseUpdate(json, currentBuild: 120, os: 'ios'), isNull);
    });
    test('a system whose build is missing from the release, or bad data, gets nothing', () {
      expect(parseUpdate(json, currentBuild: 120, os: 'linux'), isNull);
      expect(parseUpdate('not json', currentBuild: 120, os: 'android'), isNull);
      expect(parseUpdate('{"version":"1.2.0"}', currentBuild: 120, os: 'android'), isNull);
      expect(parseUpdate('[1,2]', currentBuild: 120, os: 'android'), isNull);
    });
  });
}
