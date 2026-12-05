'use client';

// Renders a server field definition (from /api/meta) as a form control, and formats values for tables.
import { useId } from 'react';
import { Field, Badge } from './ui.jsx';
import { useOptions } from '../lib/hooks.js';
import { pkr, date as fmtDate, time as fmtTime } from '../lib/format.js';

export function RefSelect({ resource, value, onChange, placeholder = 'Select…', filter, id, required, disabled }) {
  const rows = useOptions(resource, filter);
  return (
    <select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')} required={required} disabled={disabled || !rows}>
      <option value="">{rows ? placeholder : 'Loading…'}</option>
      {(rows || []).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
}

const INPUT_TYPE = { number: 'number', money: 'number', date: 'date', time: 'time', email: 'email', phone: 'tel', password: 'password' };
const PLACEHOLDER = { cnic: '35202-1234567-1', phone: '0300-1234567' };

export function FieldInput({ def, value, onChange, error, wide }) {
  const id = useId();
  const common = { id, name: def.name, disabled: def.readonly, 'aria-invalid': !!error || undefined };
  let control;
  if (def.type === 'bool') {
    return (
      <div className={`field ${wide ? 'full' : ''}`} style={{ justifyContent: 'flex-end' }}>
        <label className="check" htmlFor={id}>
          <input {...common} type="checkbox" checked={!!Number(value)} onChange={(e) => onChange(e.target.checked ? 1 : 0)} />
          {def.label}
        </label>
        {def.help && <div className="help">{def.help}</div>}
      </div>
    );
  }
  if (def.type === 'select') {
    control = (
      <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select…</option>
        {def.options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  } else if (def.type === 'ref') {
    control = <RefSelect id={id} resource={def.ref} filter={def.optionFilter} value={value} onChange={onChange} disabled={def.readonly} />;
  } else if (def.type === 'textarea') {
    control = <textarea {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={def.placeholder} rows={3} />;
  } else {
    control = (
      <input
        {...common}
        type={INPUT_TYPE[def.type] || 'text'}
        inputMode={def.type === 'cnic' ? 'numeric' : undefined}
        step={def.type === 'money' ? '1' : def.type === 'number' ? 'any' : undefined}
        min={def.min} max={def.max}
        value={value ?? ''}
        placeholder={def.placeholder || PLACEHOLDER[def.type]}
        autoComplete={def.type === 'password' ? 'new-password' : 'off'}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  return (
    <Field label={def.label} required={def.required} error={error} help={def.help} htmlFor={id} className={wide || def.type === 'textarea' ? 'full' : ''}>
      {control}
    </Field>
  );
}

/** Format a raw value for display in a table cell or detail view. */
export function formatValue(def, row) {
  const v = row[def.name];
  if (def.type === 'ref') return row[`${def.name}__label`] || (v ? `#${v}` : '—');
  if (v === null || v === undefined || v === '') return '—';
  switch (def.type) {
    case 'money': return pkr(v);
    case 'date': return fmtDate(v);
    case 'time': return fmtTime(v);
    case 'bool': return Number(v) ? <Badge tone="success">Yes</Badge> : <Badge tone="neutral">No</Badge>;
    case 'select': return ['status', 'result', 'priority'].includes(def.name) ? <Badge>{v}</Badge> : v;
    case 'textarea': return <span title={v}>{String(v).length > 70 ? `${String(v).slice(0, 70)}…` : v}</span>;
    case 'number': return <span className="num">{Number(v).toLocaleString('en-PK')}</span>;
    case 'phone': case 'cnic': return <span className="nowrap">{v}</span>;
    default: return v;
  }
}
