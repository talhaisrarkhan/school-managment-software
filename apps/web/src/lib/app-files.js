// The Taleem360 apps the release workflow publishes (.github/workflows/app-release.yml, apps/flutter): the full website
// in its own window for Windows, macOS, Linux and Android. Shared by the /download page and the /download/<file> route.
// Plain module (no React) so the route and the unit tests can use it.

export const BUILDS = [
  {
    os: 'Windows',
    kind: 'desktop',
    file: 'Taleem360-windows-setup.exe',
    note: 'Windows 10 or 11 (64-bit)',
    steps: ['Open the downloaded file.', 'If Windows says it protected your PC, click “More info” ▸ “Run anyway”.', 'Open “Taleem360” from the Start menu or the desktop.'],
    alt: { file: 'Taleem360-windows-x64.zip', label: 'Portable version (zip, no installation)' },
  },
  {
    os: 'macOS',
    kind: 'desktop',
    file: 'Taleem360-macos.dmg',
    note: 'macOS 12 or later (Intel and Apple silicon)',
    steps: ['Open the file and drag “Taleem360” into Applications.', 'Open it once; if macOS blocks it, go to System Settings ▸ Privacy & Security and click “Open Anyway”.'],
  },
  {
    os: 'Linux',
    kind: 'desktop',
    file: 'Taleem360-linux-amd64.deb',
    note: 'Ubuntu 22.04+, Debian 12+, Mint, Pop!_OS (64-bit)',
    steps: ['Open the file with Software Install, or run: sudo apt install ./Taleem360-linux-amd64.deb', 'Open “Taleem360” from the applications menu.'],
    alt: { file: 'Taleem360-linux-x64.tar.gz', label: 'Other distributions (tar.gz, needs WebKitGTK 4.1)' },
  },
  {
    os: 'Android',
    kind: 'mobile',
    file: 'Taleem360-android.apk',
    note: 'Android 7 or later, phones and tablets',
    steps: ['Download the file on the phone and open it.', 'If asked, allow your browser to “Install unknown apps”.', 'Open “Taleem360” from the app list.'],
  },
];

/** Every file a visitor may ask /download/<file> for. */
export const APP_FILES = BUILDS.flatMap((b) => [{ os: b.os, file: b.file }, ...(b.alt ? [{ os: b.os, file: b.alt.file }] : [])]);

/** iPhone / iPad: Apple allows no app file outside the App Store, so the website is added to the home screen. */
export const IOS_STEPS = ['Open this website in Safari.', 'Tap the Share button, then “Add to Home Screen”.', 'Open “Taleem360” from the home screen: it runs full screen like an app.'];

/** The web app: nothing to install; Chrome and Edge can also install it as a window of its own. */
export const WEB_STEPS = ['Open this website in any modern browser.', 'Sign in with the username and password from your school.', 'Optional: Chrome or Edge ▸ menu ▸ “Install Taleem360” for its own window.'];

export const DEFAULT_REPO = 'talhaisrarkhan/school-managment-software';
const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

/**
 * Where the files live: DOWNLOAD_BASE (any https folder, e.g. a school's own mirror), or else the latest release of
 * the public GitHub repository DOWNLOAD_REPO (default: this project's repository). Invalid values fall back safely.
 */
export function releaseBase(env = {}) {
  const explicit = String(env.DOWNLOAD_BASE || '').trim().replace(/\/+$/, '');
  if (/^https:\/\/[^\s"'<>]+$/.test(explicit)) return explicit;
  const repo = String(env.DOWNLOAD_REPO || '').trim();
  return `https://github.com/${REPO_RE.test(repo) ? repo : DEFAULT_REPO}/releases/latest/download`;
}

const MISSING = {
  'not-built': 'has not been published yet. Please try again later, or use the web app for now.',
  unreachable: 'could not be reached just now. Please try again in a minute.',
  unknown: 'does not exist.',
};

/** The notice /download shows after a failed download. Only known systems and reasons are ever echoed back. */
export function missingMessage(os, reason) {
  const known = BUILDS.some((b) => b.os === os);
  return `The ${known ? os : 'requested'} app ${MISSING[reason] || MISSING['not-built']}`;
}

/** The visitor's system from the browser's user agent (iPadOS reports a Mac with touch). */
export function guessOs(ua = '', touchPoints = 0) {
  if (/Windows/i.test(ua)) return 'Windows';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touchPoints > 1)) return 'iPhone';
  if (/Android/i.test(ua)) return 'Android';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/Linux|X11/i.test(ua)) return 'Linux';
  return null;
}
