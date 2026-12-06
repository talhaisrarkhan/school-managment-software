/**
 * /download/<file> → that file in the latest app release (lib/app-files.js `releaseBase`): by default the public GitHub
 * Release the app workflow publishes. A file that is not there yet sends the visitor back to /download with a notice.
 * /download/version.json is the release manifest the installed apps read at start to offer updates
 * (apps/flutter/lib/web_app/updates.dart).
 */
import { NextResponse } from 'next/server';
import { APP_FILES, releaseBase } from '@/lib/app-files';

export async function GET(req, { params }) {
  const { file } = await params;
  const base = releaseBase(process.env);
  if (file === 'version.json') return manifest(base);

  const known = APP_FILES.find((f) => f.file === file);
  const back = (reason) =>
    NextResponse.redirect(new URL(`/download?missing=${encodeURIComponent(known?.os || '')}&reason=${reason}`, req.url), 307);
  if (!known) return back('unknown');

  const url = `${base}/${known.file}`;
  try {
    const head = await fetch(url, { method: 'HEAD', redirect: 'follow', next: { revalidate: 120 } });
    if (!head.ok) return back('not-built');
  } catch {
    return back('unreachable');
  }
  const res = NextResponse.redirect(url, 307);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

async function manifest(base) {
  const none = () => NextResponse.json({ error: 'No app release has been published yet' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  try {
    const res = await fetch(`${base}/version.json`, { redirect: 'follow', next: { revalidate: 60 } });
    if (!res.ok) return none();
    const data = await res.json();
    if (!data || typeof data.version !== 'string' || !Number.isInteger(data.build)) return none();
    return NextResponse.json(data, { headers: { 'Cache-Control': 'public, max-age=60' } });
  } catch {
    return none();
  }
}
