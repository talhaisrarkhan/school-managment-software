'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from './Icon';

/** Ctrl/Cmd+K command palette over the screens in the user's menu. */
export default function QuickSearch({ groups, onClose }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const inputRef = useRef(null);

  const items = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const seen = new Set();
    const out = [];
    for (const g of groups) {
      for (const it of g.items) {
        if (seen.has(it.to)) continue;
        const hay = `${it.label} ${g.title}`.toLowerCase();
        if (!needle || needle.split(/\s+/).every((w) => hay.includes(w))) {
          seen.add(it.to);
          out.push({ ...it, group: g.title || 'General' });
        }
      }
    }
    return out;
  }, [q, groups]);

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { setSel(0); }, [q]);

  function onKeyDown(e) {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
    else if (e.key === 'Enter' && items[sel]) { e.preventDefault(); router.push(items[sel].to); onClose(); }
  }

  let lastGroup = null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal palette" role="dialog" aria-modal="true" aria-label="Quick search">
        <div className="modal-body">
          <div className="palette-input">
            <Icon name="search" />
            <input
              ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKeyDown}
              placeholder="Jump to a screen…" aria-label="Search screens" role="combobox" aria-expanded="true" aria-controls="palette-list"
            />
          </div>
          <ul className="palette-list" id="palette-list" role="listbox">
            {items.length === 0 && <li className="muted small" style={{ padding: 14 }}>No screen matches “{q}”.</li>}
            {items.map((it, i) => {
              const header = it.group !== lastGroup ? <li className="group" key={`g-${it.group}`}>{it.group}</li> : null;
              lastGroup = it.group;
              return [
                header,
                <li key={it.to} role="option" aria-selected={i === sel}>
                  <Link href={it.to} className={i === sel ? 'sel' : ''} onMouseEnter={() => setSel(i)} onClick={onClose}>
                    <Icon name={it.icon} /> {it.label}
                    <Icon name="arrowright" size={16} className="go" />
                  </Link>
                </li>,
              ];
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
