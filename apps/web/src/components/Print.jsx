'use client';

// Printable documents: challans, receipts, result cards (DMC), payslips, certificates, ID cards.
import { useAuth } from '../lib/auth.jsx';
import Icon from './Icon.jsx';

export function Letterhead({ school: s, subtitle }) {
  const { school } = useAuth();
  const sc = s || school || {};
  return (
    <div className="letterhead">
      <img src="/icon.svg" alt="" />
      <div className="t">
        <h2>{sc.school_name}</h2>
        <div>{[sc.address, sc.city].filter(Boolean).join(', ')}{sc.phone ? ` · ${sc.phone}` : ''}</div>
        <div>{sc.affiliation}{sc.emis_code ? ` · EMIS ${sc.emis_code}` : ''}</div>
        {subtitle && <div>{subtitle}</div>}
      </div>
      {sc.urdu_name && <div className="u">{sc.urdu_name}</div>}
    </div>
  );
}

/** One printed page. Several DocPages in a row print one per sheet. */
export function DocPage({ title, children, school, subtitle, letterhead = true, style }) {
  return (
    <div className="doc doc-page" style={style}>
      {letterhead && <Letterhead school={school} subtitle={subtitle} />}
      {title && <div className="doc-title">{title}</div>}
      {children}
    </div>
  );
}

export function PrintButton({ label = 'Print', className = 'btn btn-secondary' }) {
  return <button type="button" className={className} onClick={() => window.print()}><Icon name="printer" /> {label}</button>;
}

export function Signatures({ items = ['Accountant', 'Principal'] }) {
  return <div className="sign">{items.map((s) => <div key={s}>{s}</div>)}</div>;
}
