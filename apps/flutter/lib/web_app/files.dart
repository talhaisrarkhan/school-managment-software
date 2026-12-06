import 'dart:convert';
import 'dart:io';

import 'package:file_selector/file_selector.dart';
import 'package:flutter/widgets.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

bool get isMobile => Platform.isAndroid || Platform.isIOS;

/// Where downloads go and whether they are opened afterwards (the end-to-end test points them at a temporary folder).
abstract final class DownloadOptions {
  /// Folder for saved files on computers; null: the user's Downloads folder.
  static Directory? directory;

  /// Open the saved file (computers) or show the share sheet (phones).
  static bool open = true;
}

/// Keeps a file name safe for every file system (no folders, no reserved characters).
String safeFileName(String name) {
  final cleaned = name.split(RegExp(r'[\\/]')).last.replaceAll(RegExp(r'[<>:"|?*\x00-\x1F]'), '_').trim();
  return cleaned.isEmpty || cleaned == '.' || cleaned == '..' ? 'download' : cleaned;
}

/// `report.pdf` → `report (2).pdf` while the name is taken.
File _freeName(Directory dir, String name) {
  final dot = name.lastIndexOf('.');
  final base = dot > 0 ? name.substring(0, dot) : name;
  final ext = dot > 0 ? name.substring(dot) : '';
  var file = File('${dir.path}${Platform.pathSeparator}$name');
  for (var i = 2; file.existsSync(); i++) {
    file = File('${dir.path}${Platform.pathSeparator}$base ($i)$ext');
  }
  return file;
}

/// Saves a file the website handed over and makes it reachable:
/// phones open the share sheet (save to Files / Drive, open in a PDF viewer, send on WhatsApp…);
/// computers save it in Downloads and open it. Returns a message for the user.
Future<String> saveDownload({required String name, required String mime, required String base64Data, Rect? origin}) async {
  final bytes = base64Decode(base64Data);
  final fileName = safeFileName(name);
  if (DownloadOptions.directory case final dir?) {
    await dir.create(recursive: true);
    final file = _freeName(dir, fileName);
    await file.writeAsBytes(bytes, flush: true);
    if (DownloadOptions.open) await launchUrl(Uri.file(file.path));
    return 'Saved to ${file.path}';
  }
  if (isMobile) {
    final dir = Directory('${(await getTemporaryDirectory()).path}${Platform.pathSeparator}downloads');
    await dir.create(recursive: true);
    final file = File('${dir.path}${Platform.pathSeparator}$fileName');
    await file.writeAsBytes(bytes, flush: true);
    await SharePlus.instance.share(
      ShareParams(
        files: [XFile(file.path, mimeType: mime, name: fileName)],
        sharePositionOrigin: origin,
      ),
    );
    return fileName;
  }
  final dir = await getDownloadsDirectory() ?? await getApplicationDocumentsDirectory();
  await dir.create(recursive: true);
  final file = _freeName(dir, fileName);
  await file.writeAsBytes(bytes, flush: true);
  await launchUrl(Uri.file(file.path));
  return 'Saved to ${file.path}';
}

/// The accept attribute of a file input → MIME types and extensions. Android passes it as given, often as one
/// comma-joined string (".pdf,.jpg,image/*").
({List<String> mimeTypes, List<String> extensions}) parseAccept(List<String> accept) {
  final types = accept.expand((a) => a.split(',')).map((a) => a.trim().toLowerCase()).where((a) => a.isNotEmpty);
  return (
    mimeTypes: types.where((a) => a.contains('/')).toSet().toList(),
    extensions: types.where((a) => a.startsWith('.')).map((a) => a.substring(1)).toSet().toList(),
  );
}

/// File inputs on Android (the web view has no picker of its own): the system picker, files returned as file URIs.
/// A page's camera button (`<input accept="image/*" capture>`, e.g. photographing a document) opens the camera.
Future<List<String>> pickFiles({required bool multiple, required List<String> accept, bool capture = false}) async {
  final (:mimeTypes, :extensions) = parseAccept(accept);
  if (wantsCamera(capture: capture, mimeTypes: mimeTypes, extensions: extensions)) {
    // the system camera app (no CAMERA permission needed: the manifest does not declare it)
    final photo = await ImagePicker().pickImage(source: ImageSource.camera, maxWidth: 2400, maxHeight: 2400, imageQuality: 85);
    return photo == null ? const [] : [Uri.file(photo.path).toString()];
  }
  final groups = mimeTypes.isEmpty && extensions.isEmpty
      ? const <XTypeGroup>[]
      : [XTypeGroup(label: 'Files', mimeTypes: mimeTypes.isEmpty ? null : mimeTypes, extensions: extensions.isEmpty ? null : extensions)];
  final files = multiple ? await openFiles(acceptedTypeGroups: groups) : [?await openFile(acceptedTypeGroups: groups)];
  return files.map((f) => Uri.file(f.path).toString()).toList();
}

/// The camera, not the file picker: the page asked for capture and accepts images.
bool wantsCamera({required bool capture, required List<String> mimeTypes, required List<String> extensions}) =>
    capture &&
    (mimeTypes.any((m) => m.startsWith('image/')) ||
        extensions.any((e) => const {'jpg', 'jpeg', 'png', 'webp', 'heic'}.contains(e)) ||
        (mimeTypes.isEmpty && extensions.isEmpty));
