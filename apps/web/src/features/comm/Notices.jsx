'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useApi, useDebounced } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import { date } from '../../lib/format.js';
import { PageHeader, Card, ErrorBox, Loading, Empty, Badge, SearchBox } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import './comm.css';

const AUD_TONE = { All: 'primary', Staff: 'neutral', Teachers: 'neutral', Students: 'info', Parents: 'success' };

export default function Notices() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApi('/notices/feed');
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 150).trim().toLowerCase();
  const [open, setOpen] = useState(() => new Set());
  const canManage = ['admin', 'principal', 'receptionist'].includes(user.role);

  const rows = useMemo(() => (data?.rows || []).filter((n) => !dq || `${n.title} ${n.body}`.toLowerCase().includes(dq)), [data, dq]);
  const toggle = (id) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const isNew = (d) => (Date.now() - new Date(`${d}T00:00:00`).getTime()) / 86400000 <= 3;

  return (
    <>
      <PageHeader
        title="Notice board"
        subtitle="Announcements from the school"
        actions={canManage && <Link href="/m/notices" className="btn btn-primary"><Icon name="pencil" /> Manage notices</Link>}
      />
      {(data?.rows?.length || 0) > 4 && (
        <div className="toolbar"><SearchBox value={q} onChange={setQ} placeholder="Search notices…" /></div>
      )}
      {error ? <ErrorBox error={error} onRetry={reload} /> : loading && !data ? <Loading /> : rows.length ? (
        <div className="stack" style={{ gap: 12 }}>
          {rows.map((n) => {
            const expanded = open.has(n.id);
            return (
              <article key={n.id} className={`card notice${n.is_pinned ? ' pinned' : ''}`}>
                <button type="button" onClick={() => toggle(n.id)} aria-expanded={expanded} aria-controls={`notice-${n.id}`}>
                  <span className="icon-dot" style={n.is_pinned ? { background: 'var(--color-gold-100)', color: 'var(--color-gold-600)' } : undefined} aria-hidden="true">
                    <Icon name={n.is_pinned ? 'pin' : 'megaphone'} />
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row" style={{ gap: 8 }}>
                      <h2 style={{ fontSize: 15 }}>{n.title}</h2>
                      {n.is_pinned ? <Badge tone="warning">Pinned</Badge> : null}
                      {isNew(n.publish_date) && <Badge tone="success">New</Badge>}
                    </div>
                    <div className="cell-sub" style={{ marginTop: 2 }}>
                      {date(n.publish_date, { withDay: true })}{n.posted_by ? ` · ${n.posted_by}` : ''}
                    </div>
                    {!expanded && <div className="clamp">{n.body}</div>}
                  </div>
                  <span className="row" style={{ gap: 8, flexShrink: 0 }}>
                    <Badge tone={AUD_TONE[n.audience]}>{n.audience === 'All' ? 'Everyone' : n.audience}</Badge>
                    <Icon name="chevrondown" size={18} style={{ transform: expanded ? 'rotate(180deg)' : undefined, transition: 'transform .15s', color: 'var(--text-muted)' }} />
                  </span>
                </button>
                {expanded && <div className="body" id={`notice-${n.id}`}>{n.body}</div>}
              </article>
            );
          })}
        </div>
      ) : (
        <Card><Empty icon="megaphone" title={dq ? 'No notices match your search' : 'No notices right now'}>{!dq && 'New announcements from the school will appear here.'}</Empty></Card>
      )}
    </>
  );
}
