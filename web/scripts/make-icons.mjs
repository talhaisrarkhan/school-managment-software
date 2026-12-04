// Builds every logo / icon asset from brand/icon.svg:
//   brand/logo.svg (+ PNGs), web/public icons & PWA icons, and web/assets/* used by
//   `npx @capacitor/assets generate` for the iOS and Android app icons + splash screens.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const brand = path.join(root, 'brand');
const pub = path.join(root, 'web', 'public');
const assets = path.join(root, 'web', 'assets');
for (const d of [path.join(brand, 'png'), pub, path.join(pub, 'icons'), assets]) fs.mkdirSync(d, { recursive: true });

const iconSvg = fs.readFileSync(path.join(brand, 'icon.svg'), 'utf8');
const inner = iconSvg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const nested = (x, y, size) => `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 512 512">${inner}</svg>`;

const FONT = "Inter, 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif";
const logo = (dark) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 300" role="img" aria-label="Taleem360 – School &amp; College Management System">
  ${nested(20, 22, 256)}
  <g font-family="${FONT}">
    <text x="312" y="168" font-size="128" font-weight="800" letter-spacing="-3" fill="${dark ? '#FFFFFF' : '#0A1F5C'}">Taleem<tspan fill="${dark ? '#6EE7B7' : '#1A4ED0'}">360</tspan></text>
    <text x="318" y="224" font-size="30" font-weight="600" letter-spacing="3.2" fill="${dark ? '#A7C1FF' : '#0F9F6E'}">SCHOOL &amp; COLLEGE MANAGEMENT</text>
  </g>
</svg>`;
fs.writeFileSync(path.join(brand, 'logo.svg'), logo(false));
fs.writeFileSync(path.join(brand, 'logo-dark.svg'), logo(true));

const png = (svg, file, w, h) => sharp(Buffer.from(svg), { density: 300 }).resize(w, h, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(file);

// Splash: brand gradient with centred mark + name.
const splash = (size, dark) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
  <defs><linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark ? '#050F2E' : '#0A1F5C'}"/><stop offset="1" stop-color="${dark ? '#0A1F5C' : '#1A4ED0'}"/></linearGradient></defs>
  <rect width="${size}" height="${size}" fill="url(#s)"/>
  ${nested(size / 2 - 280, size / 2 - 360, 560)}
  <text x="${size / 2}" y="${size / 2 + 380}" text-anchor="middle" font-family="${FONT}" font-size="150" font-weight="800" fill="#FFFFFF" letter-spacing="-3">Taleem<tspan fill="#6EE7B7">360</tspan></text>
  <text x="${size / 2}" y="${size / 2 + 480}" text-anchor="middle" font-family="${FONT}" font-size="46" font-weight="600" fill="#A7C1FF" letter-spacing="10">SCHOOL &amp; COLLEGE MANAGEMENT</text>
</svg>`;

// Android adaptive icon: foreground = mark on transparent with safe-zone padding.
const fgSvg = iconSvg.replace(/<rect width="512" height="512" rx="112" fill="url\(#bg\)"\/>/, '');
const foreground = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${nested(96, 96, 320).replace(/<rect width="512" height="512" rx="112" fill="url\(#bg\)"\/>/, '')}</svg>`;
const background = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0A1F5C"/><stop offset="1" stop-color="#1A4ED0"/></linearGradient></defs><rect width="512" height="512" fill="url(#b)"/></svg>`;
// iOS icons must be square and opaque (no rounded corners — iOS masks them).
const squareIcon = iconSvg.replace('rx="112"', 'rx="0"');

await Promise.all([
  png(iconSvg, path.join(brand, 'png', 'icon-1024.png'), 1024, 1024),
  png(iconSvg, path.join(brand, 'png', 'icon-512.png'), 512, 512),
  png(logo(false), path.join(brand, "png", "logo.png"), 1920, 600),
  png(logo(true), path.join(brand, "png", "logo-dark.png"), 1920, 600),
  png(iconSvg, path.join(pub, 'icons', 'icon-192.png'), 192, 192),
  png(iconSvg, path.join(pub, 'icons', 'icon-512.png'), 512, 512),
  png(squareIcon, path.join(pub, 'icons', 'maskable-512.png'), 512, 512),
  png(squareIcon, path.join(pub, 'icons', 'apple-touch-icon.png'), 180, 180),
  png(iconSvg, path.join(pub, 'favicon-32.png'), 32, 32),
  png(squareIcon, path.join(assets, 'icon-only.png'), 1024, 1024),
  png(foreground, path.join(assets, 'icon-foreground.png'), 1024, 1024),
  png(background, path.join(assets, 'icon-background.png'), 1024, 1024),
  png(splash(2732, false), path.join(assets, 'splash.png'), 2732, 2732),
  png(splash(2732, true), path.join(assets, 'splash-dark.png'), 2732, 2732),
  png(splash(2732, false), path.join(brand, 'png', 'splash.png'), 1024, 1024),
]);
fs.copyFileSync(path.join(brand, 'icon.svg'), path.join(pub, 'icon.svg'));
fs.copyFileSync(path.join(brand, 'logo.svg'), path.join(pub, 'logo.svg'));
fs.copyFileSync(path.join(brand, 'logo-dark.svg'), path.join(pub, 'logo-dark.svg'));
void fgSvg;
console.log('Icons, logos and splash screens generated.');
