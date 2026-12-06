import Link from 'next/link';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className="splash">
      <div className="card" style={{ maxWidth: 420, padding: 32, textAlign: 'center' }}>
        <div className="brand-name" style={{ fontSize: 44, fontWeight: 300 }}>4<span>0</span>4</div>
        <h2 style={{ marginTop: 8 }}>We couldn’t find that page</h2>
        <p className="muted" style={{ marginTop: 6 }}>Check the address or go back to the marketplace.</p>
        <div className="row" style={{ justifyContent: 'center', marginTop: 18 }}>
          <Link href="/" className="btn btn-primary">Marketplace</Link>
          <Link href="/login" className="btn btn-secondary">Sign in</Link>
        </div>
      </div>
    </div>
  );
}
