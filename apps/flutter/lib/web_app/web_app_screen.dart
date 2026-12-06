import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_all/webview_all.dart';

import 'settings.dart';
import 'theme.dart';
import 'bridge.dart';
import 'files.dart';
import 'updates.dart';
import 'wordmark.dart';

/// The whole Taleem360 website inside the app: every module the web app has, always the version on the server.
///
/// The app adds what a bare web view lacks: a loading screen, an offline screen (retry, change the server address),
/// the Android back button, links to other sites in the browser, file pickers, downloads and printing through
/// the bridge (bridge.dart) and the microphone when a page asks for it.
class WebAppScreen extends StatefulWidget {
  const WebAppScreen({super.key, required this.settings});

  final SettingsService settings;

  @override
  State<WebAppScreen> createState() => _WebAppScreenState();
}

class _WebAppScreenState extends State<WebAppScreen> {
  static const _permissions = MethodChannel('pk.taleem360.app/permissions');

  late WebViewController _controller;
  int _progress = 0;
  bool _firstLoadDone = false;
  String? _error;

  /// The page being loaded: errors for anything else (an image, a script) must not cover a working page.
  String? _mainUrl;

  /// The page that failed: engines load their own error page for it next (WebKitGTK), which must not hide ours.
  String? _failedUrl;

  Uri get _server => Uri.parse(widget.settings.serverUrl);

  /// The app opens on staff sign-in (the website's landing page is for visitors); a signed-in user goes on to the dashboard.
  Uri get _start => _server.replace(path: '/login');

  @override
  void initState() {
    super.initState();
    _controller = _createController();
    unawaited(_controller.loadRequest(_start));
    unawaited(_offerUpdate());
  }

  /// A newer app release on the server: a banner with Download (the installer opens in the browser, which downloads
  /// it) and Later (not offered again until an even newer one).
  Future<void> _offerUpdate() async {
    final update = await checkForUpdate(_server);
    if (update == null || update.build <= widget.settings.skippedUpdate || !mounted) return;
    final messenger = ScaffoldMessenger.of(context);
    messenger.showMaterialBanner(
      MaterialBanner(
        leading: const Icon(Icons.system_update),
        content: Text('Taleem360 ${update.version} is available (you have $appVersion).${update.notes == null ? '' : ' ${update.notes}'}'),
        actions: [
          TextButton(
            onPressed: () {
              messenger.hideCurrentMaterialBanner();
              unawaited(widget.settings.setSkippedUpdate(update.build));
            },
            child: const Text('Later'),
          ),
          FilledButton(
            onPressed: () {
              messenger.hideCurrentMaterialBanner();
              unawaited(_openOutside(_server.replace(path: '/download/${update.file}')));
              _toast(
                Platform.isAndroid
                    ? 'Downloading… open the file when it finishes to install the update.'
                    : 'Downloading the installer… open it when it finishes.',
              );
            },
            child: const Text('Download'),
          ),
        ],
      ),
    );
  }

  WebViewController _createController() {
    final c = WebViewController(onPermissionRequest: _onPermission);
    unawaited(c.setJavaScriptMode(JavaScriptMode.unrestricted));
    unawaited(c.setBackgroundColor(AppColors.page));
    if (kDebugMode) unawaited(_ignore(c.setOnConsoleMessage((m) => _log('console ${m.level.name}: ${m.message}'))));
    unawaited(c.addJavaScriptChannel(bridgeChannel, onMessageReceived: (m) => unawaited(_onBridge(m.message))));
    unawaited(
      c.setNavigationDelegate(
        NavigationDelegate(
          onNavigationRequest: _onNavigation,
          onProgress: (p) => mounted ? setState(() => _progress = p) : null,
          onPageStarted: (url) {
            _log('page started $url');
            _mainUrl = url;
            if (_failedUrl != null && _sameUrl(url, _failedUrl!)) return;
            if (mounted) setState(() => _error = null);
          },
          onPageFinished: (url) {
            _log('page finished $url');
            unawaited(c.runJavaScript(bridgeScript).catchError((Object _) {}));
            if (mounted) setState(() => _firstLoadDone = true);
          },
          onWebResourceError: (e) {
            _log('load error main=${e.isForMainFrame} url=${e.url} ${e.errorCode} ${e.description}');
            if (!isMainPageError(e, _mainUrl)) return;
            _failedUrl = e.url ?? _mainUrl;
            if (mounted) setState(() => _error = e.description.isEmpty ? 'The server could not be reached.' : e.description);
          },
        ),
      ),
    );
    if (Platform.isAndroid) {
      unawaited(
        _ignore(
          c.setFileSelector(
            (p) => pickFiles(multiple: p.mode == WebViewFileSelectorMode.openMultiple, accept: p.acceptTypes, capture: p.isCaptureEnabled ?? false),
          ),
        ),
      );
    }
    // files the engine itself would download (or, on Android, silently drop): the page fetches them with the
    // sign-in cookie and hands them over; iOS/macOS show PDFs and images themselves and have no download events
    if (!Platform.isIOS && !Platform.isMacOS) {
      unawaited(
        _ignore(
          c.setDownloadDelegate(
            WebViewDownloadDelegate(
              onDownloadRequest: (request) async {
                _log('engine download ${request.url} actions=${request.supportedActions}');
                final url = Uri.tryParse(request.url);
                if (!request.supportedActions.contains(WebViewDownloadAction.handledExternally) || url == null) {
                  return const WebViewDownloadDecision.platformDefault();
                }
                if (_isOwn(url)) {
                  await _saveThroughPage(request.url);
                } else {
                  await _openOutside(url);
                }
                return const WebViewDownloadDecision.handledExternally();
              },
            ),
          ),
        ),
      );
    }
    // target="_blank" / window.open: pages of this server open in the app, everything else in the browser
    unawaited(
      _ignore(
        c.setNewWindowDelegate((request) async {
          final url = request.url;
          _log('new window $url');
          await request.reject();
          if (url == null || url.toString() == 'about:blank') return;
          if (_isOwn(url) && isServerFile(url)) {
            await _saveThroughPage(url.toString()); // a document or report from the server: save / share / open it
          } else if (_isOwn(url)) {
            await c.loadRequest(url);
          } else {
            await _openOutside(url);
          }
        }),
      ),
    );
    return c;
  }

  Future<void> _saveThroughPage(String url) => _controller
      .runJavaScript('window.__taleem360Save && window.__taleem360Save(${jsonEncode(url)})')
      .catchError((Object e) => _toast('Could not download: $e'));

  static void _log(String text) {
    if (kDebugMode) debugPrint('[web_app] $text');
  }

  static Future<void> _ignore(Future<void> f) => f.catchError((Object e) => debugPrint('web view feature unavailable: $e'));

  bool _isOwn(Uri url) =>
      url.scheme == 'about' || url.scheme == 'blob' || url.scheme == 'data' || (url.host == _server.host && url.port == _server.port);

  Future<NavigationDecision> _onNavigation(NavigationRequest request) async {
    final url = Uri.tryParse(request.url);
    if (url == null || _isOwn(url)) return NavigationDecision.navigate;
    await _openOutside(url);
    return NavigationDecision.prevent;
  }

  Future<void> _openOutside(Uri url) async {
    if (!await launchUrl(url, mode: LaunchMode.externalApplication)) _toast('Could not open $url');
  }

  /// The microphone is the only device permission a page may ask for. Android also needs the app's own
  /// permission, asked for here first; iOS asks by itself (Info.plist NSMicrophoneUsageDescription).
  Future<void> _onPermission(WebViewPermissionRequest request) async {
    final onlyMic = request.types.every((t) => t == WebViewPermissionResourceType.microphone);
    if (!onlyMic) return request.deny();
    if (Platform.isAndroid) {
      final granted = await _permissions.invokeMethod<bool>('microphone').catchError((Object _) => false) ?? false;
      if (!granted) {
        _toast('Allow the microphone for Taleem360 in the phone settings to use this feature.');
        return request.deny();
      }
    }
    return request.grant();
  }

  Future<void> _onBridge(String raw) async {
    _log('bridge ${raw.length > 160 ? '${raw.substring(0, 160)}…' : raw}');
    final Map<String, dynamic> msg;
    try {
      msg = jsonDecode(raw) as Map<String, dynamic>;
    } on FormatException {
      return;
    }
    switch (msg['type']) {
      case 'file':
        try {
          final box = context.findRenderObject() as RenderBox?;
          final origin = box == null ? null : box.localToGlobal(Offset.zero) & box.size;
          final note = await saveDownload(name: '${msg['name']}', mime: '${msg['mime']}', base64Data: '${msg['data']}', origin: origin);
          if (!isMobile) _toast(note);
        } catch (e) {
          _toast('Could not save the file: $e');
        }
      case 'print':
        try {
          await _controller.printPage(jobName: 'Taleem360');
        } catch (e) {
          _toast('Printing is not available here: $e');
        } finally {
          unawaited(_controller.runJavaScript("window.dispatchEvent(new Event('afterprint'))").catchError((Object _) {}));
        }
      case 'error':
        _toast('${msg['message']}');
      case 'settings':
        await _changeServer();
    }
  }

  void _toast(String text) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> _retry() async {
    _failedUrl = null;
    setState(() {
      _error = null;
      _progress = 0;
    });
    await _controller.loadRequest(_start);
  }

  Future<void> _changeServer() async {
    final field = TextEditingController(text: widget.settings.serverUrl);
    final value = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Server address'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            TextField(
              controller: field,
              autofocus: true,
              keyboardType: TextInputType.url,
              decoration: const InputDecoration(hintText: 'https://taleem360-schools.vercel.app'),
              onSubmitted: (v) => Navigator.pop(context, v),
            ),
            const SizedBox(height: 12),
            Text('App version $appVersion${appBuild > 0 ? ' (build $appBuild)' : ''}', style: Theme.of(context).textTheme.bodySmall),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(context, field.text), child: const Text('Connect')),
        ],
      ),
    );
    final url = normalizeServer(value);
    if (url == null) return;
    await widget.settings.setServerUrl(url);
    await _retry();
  }

  Future<void> _back() async {
    if (await _controller.canGoBack()) {
      await _controller.goBack();
    } else {
      await SystemNavigator.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) unawaited(_back());
      },
      child: Scaffold(
        backgroundColor: AppColors.page,
        body: SafeArea(
          child: Stack(
            children: [
              WebViewWidget(controller: _controller),
              if (!_firstLoadDone && _error == null) const _Splash(),
              if (_progress < 100 && _firstLoadDone && _error == null) LinearProgressIndicator(value: _progress / 100, minHeight: 2),
              if (_error != null) _Offline(server: widget.settings.serverUrl, error: _error!, onRetry: _retry, onChangeServer: _changeServer),
            ],
          ),
        ),
      ),
    );
  }
}

/// Whether a load error is for the page itself (show the offline screen) rather than for one of its images or scripts.
/// Some engines do not say; then only an error for the URL being loaded counts.
bool isMainPageError(WebResourceError e, String? mainUrl) => e.isForMainFrame ?? (e.url == null || mainUrl == null || _sameUrl(e.url!, mainUrl));

bool _sameUrl(String a, String b) => a.replaceAll(RegExp(r'/+$'), '') == b.replaceAll(RegExp(r'/+$'), '');

/// A file the server sends (documents, images, PDFs, exports under /api/) rather than a page of the website.
bool isServerFile(Uri url) => url.path.startsWith('/api/');

/// `portal.example.pk/` → `https://portal.example.pk`; null when it is not a web address.
String? normalizeServer(String? input) {
  var v = (input ?? '').trim();
  if (v.isEmpty) return null;
  if (!v.contains('://')) v = 'https://$v';
  final uri = Uri.tryParse(v);
  if (uri == null || !(uri.scheme == 'http' || uri.scheme == 'https') || uri.host.isEmpty) return null;
  return Uri(scheme: uri.scheme, host: uri.host, port: uri.hasPort ? uri.port : null).toString();
}

class _Splash extends StatelessWidget {
  const _Splash();

  @override
  Widget build(BuildContext context) => Container(
    color: AppColors.page,
    alignment: Alignment.center,
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        const Taleem360Wordmark(fontSize: 46),
        const SizedBox(height: 28),
        const SizedBox(width: 28, height: 28, child: CircularProgressIndicator(strokeWidth: 2.5)),
      ],
    ),
  );
}

class _Offline extends StatelessWidget {
  const _Offline({required this.server, required this.error, required this.onRetry, required this.onChangeServer});

  final String server;
  final String error;
  final VoidCallback onRetry;
  final VoidCallback onChangeServer;

  @override
  Widget build(BuildContext context) => Container(
    color: AppColors.page,
    alignment: Alignment.center,
    padding: const EdgeInsets.all(28),
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 420),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Taleem360Wordmark(fontSize: 38),
          const SizedBox(height: 28),
          Text('Cannot reach Taleem360', style: Theme.of(context).textTheme.titleLarge, textAlign: TextAlign.center),
          const SizedBox(height: 10),
          Text(
            'Check the internet connection and try again.\n\nServer: $server\n$error',
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: AppColors.ink3),
          ),
          const SizedBox(height: 24),
          FilledButton.icon(onPressed: onRetry, icon: const Icon(Icons.refresh), label: const Text('Try again')),
          const SizedBox(height: 8),
          TextButton(onPressed: onChangeServer, child: const Text('Change server address')),
        ],
      ),
    ),
  );
}
