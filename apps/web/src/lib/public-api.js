// Server-side reads of the public marketplace API (used by Server Components for SEO-friendly pages).
// Only public, approved-school data is reachable here; nothing private is fetched on the server.
const API_URL = (process.env.API_URL || 'http://127.0.0.1:5050').replace(/\/+$/, '');

/** One approved school's public profile, or null when it does not exist / is not listed. */
export async function fetchPublicSchool(slug) {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const res = await fetch(`${API_URL}/api/public/marketplace/${encodeURIComponent(slug)}`, { cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Marketplace API responded ${res.status}`);
  return res.json();
}
