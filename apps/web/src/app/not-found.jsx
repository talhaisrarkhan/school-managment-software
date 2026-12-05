import Link from 'next/link';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className="splash">
      <div className="card" style={{ maxWidth: 420, padding: 32, textAlign: 'center' }}>
        <div className="brand-name" style={{ fontSize: 44, fontWeight: 300 }}>4<span>0</span>4</div>
        <h2 style={{ marginTop: 8 }}>We couldn’t find that page</h2>
        <p className="muted" style={{ marginTop: 6 }}>Check the address or go back to your dashboard.</p>
        <Link href="/" className="btn btn-primary" style={{ marginTop: 18 }}>Go to dashboard</Link>
      </div>
    </div>
  );
}
