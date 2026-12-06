'use client';

// Shared building blocks. Every page composes these so the whole app reads as one system.
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from './Icon.jsx';
import { tone as toneFor, initials } from '../lib/format.js';

export function PageHeader({ title, subtitle, crumbs, actions, children }) {
  useEffect(() => { document.title = `${title} · Taleem360`; }, [title]);
  return (
    <div className="page-header">
      <div className="titles">
        {crumbs && (
          <div className="breadcrumb">
            {crumbs.map((c, i) => (
              <span key={i} className="row" style={{ gap: 6 }}>
                {c.to ? <Link href={c.to}>{c.label}</Link> : c.label}
                {i < crumbs.length - 1 && <Icon name="chevronright" size={12} />}
              </span>
            ))}
          </div>
        )}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {(actions || children) && <div className="actions no-print">{actions}{children}</div>}
    </div>
  );
}

export function Card({ title, sub, actions, children, flush, footer, className = '', ...rest }) {
  return (
    <section className={`card ${className}`} {...rest}>
      {(title || actions) && (
        <div className="card-header">
          <h2>{title}{sub && <div className="sub">{sub}</div>}</h2>
          {actions}
        </div>
      )}
      <div className={`card-body${flush ? ' flush' : ''}`}>{children}</div>
      {footer && <div className="card-footer">{footer}</div>}
    </section>
  );
}

export function Stat({ label, value, hint, tone = 'neutral', icon = 'info', to }) {
  const body = (
    <div className={`card stat tone-${tone}`}>
      <div className="icon"><Icon name={icon} /></div>
      <div style={{ minWidth: 0 }}>
        <div className="label">{label}</div>
        <div className="value">{value}</div>
        {hint && <div className="hint">{hint}</div>}
      </div>
    </div>
  );
  return to ? <Link href={to} style={{ color: 'inherit', textDecoration: 'none' }}>{body}</Link> : body;
}

/** Status badge. Pass `tone` to override the automatic status→tone mapping. */
export function Badge({ children, tone, dot }) {
  const t = tone || toneFor(children);
  return <span className={`badge badge-${t}${dot ? ' badge-dot' : ''}`}>{children}</span>;
}

export const Spinner = () => <span className="spinner" role="status" aria-label="Loading" />;
export const Loading = ({ label = 'Loading…' }) => (
  <div className="loading"><div className="center"><Spinner /><div className="muted small" style={{ marginTop: 8 }}>{label}</div></div></div>
);

export function Empty({ icon = 'inbox', title = 'Nothing here yet', children }) {
  return (
    <div className="empty">
      <Icon name={icon} />
      <h3>{title}</h3>
      {children && <div className="small">{children}</div>}
    </div>
  );
}

export function Alert({ tone = 'info', children, icon }) {
  const ic = icon || { info: 'info', warning: 'alert', danger: 'alert', success: 'checkcircle' }[tone];
  return <div className={`alert alert-${tone}`} role={tone === 'danger' ? 'alert' : undefined}><Icon name={ic} /><div>{children}</div></div>;
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <Alert tone="danger">
      {error.message || String(error)}
      {onRetry && ![401, 403, 404].includes(error.status) && <> <button type="button" className="btn btn-sm btn-secondary" style={{ marginLeft: 8 }} onClick={onRetry}>Try again</button></>}
    </Alert>
  );
}

export function Avatar({ name, size }) {
  return <span className={`avatar${size ? ` ${size}` : ''}`} aria-hidden="true">{initials(name || '?')}</span>;
}

/** Accessible modal dialog. Closes on Escape and backdrop click. */
export function Modal({ title, onClose, children, footer, size }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const titleId = useId();
  // Runs once per open: focus the first field, trap Escape, lock page scroll, restore focus on close.
  // onClose is read through a ref so parent re-renders never steal focus from the field being typed in.
  useEffect(() => {
    const prev = document.activeElement;
    const el = ref.current;
    const first = el?.querySelector('input:not([type=hidden]), select, textarea, button:not(.modal-close)');
    (first || el)?.focus();
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current?.(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus?.(); };
  }, []);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) closeRef.current?.(); }}>
      <div className={`modal${size ? ` ${size}` : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref} tabIndex={-1}>
        <div className="modal-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="btn btn-ghost btn-icon btn-sm modal-close" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

/** Label + control + help/error. Pass the control as children. */
export function Field({ label, required, error, help, className = '', children, htmlFor }) {
  return (
    <div className={`field ${error ? 'has-error' : ''} ${className}`}>
      {label && <label htmlFor={htmlFor}>{label}{required && <span className="req" aria-hidden="true">*</span>}</label>}
      {children}
      {error ? <div className="error" role="alert">{error}</div> : help ? <div className="help">{help}</div> : null}
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs no-print" role="tablist">
      {tabs.map((t) => {
        const key = typeof t === 'string' ? t : t.value;
        const label = typeof t === 'string' ? t : t.label;
        return (
          <button key={key} type="button" role="tab" aria-selected={value === key} className={value === key ? 'active' : ''} onClick={() => onChange(key)}>
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function KV({ items }) {
  return (
    <dl className="kv">
      {items.filter(Boolean).map(([k, v]) => [<dt key={`${k}-k`}>{k}</dt>, <dd key={`${k}-v`}>{v ?? '—'}</dd>])}
    </dl>
  );
}

export function Progress({ value, tone }) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  const bg = tone === 'danger' ? 'var(--color-danger-600)' : tone === 'success' ? 'var(--color-accent-600)' : tone === 'warning' ? 'var(--color-gold-500)' : undefined;
  return <div className="progress" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${v}%`, background: bg }} /></div>;
}

// ── Toasts & confirm dialog ──
const UiContext = createContext(null);

export function UiProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirm] = useState(null);

  const toast = useCallback((message, kind = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3500);
  }, []);

  useEffect(() => {
    const onToast = (e) => toast(e.detail?.message, e.detail?.kind || 'success');
    window.addEventListener('app:toast', onToast);
    return () => window.removeEventListener('app:toast', onToast);
  }, [toast]);

  /** await confirm({ title, message, confirmLabel, danger }) → true/false */
  const confirm = useCallback((opts) => new Promise((resolve) => setConfirm({ ...opts, resolve })), []);
  const close = (v) => { confirmState?.resolve(v); setConfirm(null); };

  return (
    <UiContext.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            <Icon name={t.kind === 'error' ? 'alert' : 'checkcircle'} />
            <div>{t.message}</div>
          </div>
        ))}
      </div>
      {confirmState && (
        <Modal
          title={confirmState.title || 'Are you sure?'} size="sm" onClose={() => close(false)}
          footer={(
            <>
              <button type="button" className="btn btn-secondary" onClick={() => close(false)}>{confirmState.cancelLabel || 'Cancel'}</button>
              <button type="button" className={`btn ${confirmState.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => close(true)}>{confirmState.confirmLabel || 'Confirm'}</button>
            </>
          )}
        >
          <p>{confirmState.message}</p>
        </Modal>
      )}
    </UiContext.Provider>
  );
}

/** { toast(message, 'success'|'error'), confirm({title, message, confirmLabel, danger}) } */
export const useUi = () => useContext(UiContext);

/** Runs an async action with busy state + error toast. Returns [run, busy]. */
export function useAction() {
  const { toast } = useUi();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (fn, successMessage) => {
    setBusy(true);
    try {
      const out = await fn();
      if (successMessage) toast(typeof successMessage === 'function' ? successMessage(out) : successMessage);
      return out;
    } catch (e) {
      toast(e.message || 'Something went wrong.', 'error');
      throw e;
    } finally {
      setBusy(false);
    }
  }, [toast]);
  return [run, busy];
}

/** Simple <select> bound to a list of {value,label} or strings. */
export function Select({ value, onChange, options, placeholder, id, ...rest }) {
  return (
    <select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {(options || []).map((o) => {
        const v = typeof o === 'object' ? o.value ?? o.id : o;
        const l = typeof o === 'object' ? o.label : o;
        return <option key={v} value={v}>{l}</option>;
      })}
    </select>
  );
}

export function SearchBox({ value, onChange, placeholder = 'Search…' }) {
  return (
    <div className="search field">
      <Icon name="search" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </div>
  );
}
