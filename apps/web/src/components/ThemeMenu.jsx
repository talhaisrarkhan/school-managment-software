'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Icon from './Icon';
import { ACCENTS } from '@/lib/theme-boot';
import { useTheme } from '@/lib/theme';

const MODE_OPTIONS = [
  { id: 'light', label: 'Light', icon: 'sun' },
  { id: 'dark', label: 'Dark', icon: 'moon' },
  { id: 'system', label: 'System', icon: 'monitor' },
];

/**
 * Appearance menu: light / dark / system mode plus the accent colour. Used in the dashboard top bar and the
 * public nav. The choice is saved on this device only (localStorage); nothing is sent to the server.
 */
export default function ThemeMenu({ className = '' }) {
  const [theme, setTheme] = useTheme();
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); wrap.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const current = MODE_OPTIONS.find((m) => m.id === theme.mode) || MODE_OPTIONS[1];

  return (
    <div className={`theme-menu ${className}`} ref={wrap}>
      <button
        type="button" className="btn btn-ghost btn-icon theme-trigger" onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog" aria-expanded={open} aria-controls={panelId} aria-label="Appearance: theme and colour" title="Appearance"
      >
        <Icon name={current.icon} />
        <i className="theme-trigger-dot" aria-hidden="true" />
      </button>
      {open && (
        <div className="theme-panel" id={panelId} role="dialog" aria-label="Appearance">
          <div className="theme-panel-head">Mode</div>
          <div className="theme-modes" role="radiogroup" aria-label="Colour mode">
            {MODE_OPTIONS.map((m) => (
              <button
                key={m.id} type="button" role="radio" aria-checked={theme.mode === m.id}
                className={theme.mode === m.id ? 'on' : undefined} onClick={() => setTheme({ mode: m.id })}
              >
                <Icon name={m.icon} /> {m.label}
              </button>
            ))}
          </div>
          <div className="theme-panel-head">Accent colour</div>
          <div className="theme-accents" role="radiogroup" aria-label="Accent colour">
            {ACCENTS.map((a) => (
              <button
                key={a.id} type="button" role="radio" aria-checked={theme.accent === a.id} title={a.label}
                className={theme.accent === a.id ? 'on' : undefined} onClick={() => setTheme({ accent: a.id })}
              >
                <span className="theme-swatch" style={{ background: a.swatch }} aria-hidden="true">
                  {theme.accent === a.id && <Icon name="check" />}
                </span>
                <span className="theme-accent-name">{a.label}</span>
              </button>
            ))}
          </div>
          <p className="theme-note">Saved on this device.</p>
        </div>
      )}
    </div>
  );
}
