'use client';

// Generic module screen: searchable, filterable, sortable list + add/edit/delete form,
// driven by the field definitions the server sends in /api/meta.
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../lib/auth.jsx';
import { useApi, useDebounced } from '../lib/hooks.js';
import { post, put, del } from '../lib/api.js';
import DataTable, { Pagination } from './DataTable.jsx';
import { FieldInput, formatValue, RefSelect } from './FormFields.jsx';
import { Card, PageHeader, Modal, ErrorBox, Empty, SearchBox, useUi, Alert } from './ui.jsx';
import Icon from './Icon.jsx';

export function ResourceForm({ meta, initial, onSaved, onCancel, defaults }) {
  const editing = !!initial?.id;
  const fields = meta.fields.filter((f) => !f.readonly || editing);
  const [values, setValues] = useState(() => {
    const v = { ...(defaults || {}) };
    for (const f of meta.fields) if (initial && f.name in initial) v[f.name] = initial[f.name];
    return v;
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useUi();

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErrors({}); setError(null);
    const body = {};
    for (const f of meta.fields) {
      if (f.readonly) continue;
      if (f.type === 'password' && !values[f.name]) continue;
      body[f.name] = values[f.name] ?? (f.type === 'bool' ? 0 : '');
    }
    try {
      const saved = editing ? await put(`/r/${meta.key}/${initial.id}`, body) : await post(`/r/${meta.key}`, body);
      toast(`${meta.singular} ${editing ? 'updated' : 'added'}.`);
      onSaved?.(saved);
    } catch (err) {
      setErrors(err.details || {});
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      {error && <div style={{ marginBottom: 14 }}><ErrorBox error={error} /></div>}
      <div className="form-grid">
        {fields.map((f) => (
          <FieldInput key={f.name} def={f} value={values[f.name]} error={errors[f.name]} onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} />
        ))}
      </div>
      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : `Add ${meta.singular.toLowerCase()}`}</button>
      </div>
    </form>
  );
}

function FilterControl({ def, value, onChange }) {
  const id = `flt-${def.name}`;
  let control;
  if (def.type === 'ref') control = <RefSelect id={id} resource={def.ref} value={value} onChange={(v) => onChange(v === '' ? '' : String(v))} placeholder="All" />;
  else if (def.type === 'bool') control = <select id={id} value={value} onChange={(e) => onChange(e.target.value)}><option value="">All</option><option value="1">Yes</option><option value="0">No</option></select>;
  else if (def.options) control = <select id={id} value={value} onChange={(e) => onChange(e.target.value)}><option value="">All</option>{def.options.map((o) => <option key={o}>{o}</option>)}</select>;
  else return null;
  return <div className="field"><label htmlFor={id}>{def.label}</label>{control}</div>;
}

/**
 * Props:
 *  res — resource key; title/subtitle override; fixed — filters always applied (e.g. {route_id:'__notnull'});
 *  columns — optional list of field names to show; extraActions(row, reload) — more row buttons;
 *  headerActions — extra header buttons; onRowClick(row); defaults — initial values for new records;
 *  hideAdd — hide the generic Add button (when a page has its own create flow, e.g. admissions).
 */
export default function ResourcePage({ res, title, subtitle, fixed, columns, extraActions, headerActions, onRowClick, defaults, embedded, hideFilters, intro, hideAdd }) {
  const { meta: allMeta } = useAuth();
  const meta = allMeta[res];
  const { toast, confirm } = useUi();
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState(null);
  const [editing, setEditing] = useState(null); // null | {} (new) | row
  useEffect(() => { setPage(1); }, [dq, filters]);
  useEffect(() => { setQ(''); setFilters({}); setPage(1); setSort(null); setEditing(null); }, [res]);

  const query = useMemo(() => {
    const out = { q: dq, page, pageSize: 25, ...(sort ? { sort: sort.key, dir: sort.dir } : {}) };
    for (const [k, v] of Object.entries({ ...filters, ...(fixed || {}) })) if (v !== '' && v != null) out[`f_${k}`] = v;
    return out;
  }, [dq, page, sort, filters, fixed]);
  const { data, loading, error, reload } = useApi(meta ? `/r/${res}` : null, query);

  if (!meta) {
    return (
      <>
        {!embedded && <PageHeader title={title || 'Not available'} />}
        <Card><Empty icon="lock" title="You do not have access to this module" /></Card>
      </>
    );
  }

  const listFields = (columns ? columns.map((c) => meta.fields.find((f) => f.name === c)).filter(Boolean) : meta.fields.filter((f) => f.list));
  const cols = [
    ...listFields.map((f, i) => ({
      key: f.name, label: f.label, align: ['money', 'number'].includes(f.type) ? 'right' : undefined,
      render: (r) => (i === 0 ? <span className="cell-title">{formatValue(f, r)}</span> : formatValue(f, r)),
    })),
    ...(meta.extraCols || []).filter((e) => !columns || columns.includes(e.name)).map((e) => ({ key: e.name, label: e.label, align: 'right', render: (r) => (r[e.name] ?? 0).toLocaleString?.() ?? r[e.name] })),
  ];
  const filterDefs = (meta.filters || []).filter((n) => !(fixed && n in fixed)).map((n) => meta.fields.find((f) => f.name === n)).filter((f) => f && (f.type === 'ref' || f.options || f.type === 'bool'));

  async function remove(row) {
    const ok = await confirm({ title: `Delete ${meta.singular.toLowerCase()}?`, message: 'This cannot be undone.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try { await del(`/r/${res}/${row.id}`); toast(`${meta.singular} deleted.`); reload(); } catch (e) { toast(e.message, 'error'); }
  }

  const canWrite = meta.canWrite;
  const actions = (canWrite || extraActions) ? (r) => (
    <div className="row" style={{ gap: 4, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
      {extraActions?.(r, reload)}
      {canWrite && <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setEditing(r)} aria-label={`Edit ${meta.singular}`} title="Edit"><Icon name="edit" /></button>}
      {canWrite && <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => remove(r)} aria-label={`Delete ${meta.singular}`} title="Delete"><Icon name="trash" /></button>}
    </div>
  ) : null;

  return (
    <>
      {!embedded && (
        <PageHeader
          title={title || meta.label}
          subtitle={subtitle || (data ? `${data.total.toLocaleString()} ${data.total === 1 ? meta.singular.toLowerCase() : 'records'}` : ' ')}
          actions={(
            <>
              {headerActions}
              {canWrite && !hideAdd && <button type="button" className="btn btn-primary" onClick={() => setEditing({})}><Icon name="plus" /> Add {meta.singular.toLowerCase()}</button>}
            </>
          )}
        />
      )}
      {intro && <div style={{ marginBottom: 14 }}>{intro}</div>}
      {meta.readOnly && !embedded && <div style={{ marginBottom: 14 }}><Alert tone="info">This is a record of activity. Entries are created by the related screens and cannot be edited here.</Alert></div>}
      <Card flush>
        <div className="toolbar" style={{ padding: '14px 16px 0' }}>
          <SearchBox value={q} onChange={setQ} placeholder={`Search ${meta.label.toLowerCase()}…`} />
          {!hideFilters && filterDefs.map((f) => (
            <FilterControl key={f.name} def={f} value={filters[f.name] ?? ''} onChange={(v) => setFilters((s) => ({ ...s, [f.name]: v }))} />
          ))}
          <div className="grow" />
          {embedded && canWrite && !hideAdd && <button type="button" className="btn btn-primary" onClick={() => setEditing({})} style={{ marginBottom: 14 }}><Icon name="plus" /> Add</button>}
        </div>
        {error ? <div style={{ padding: 16 }}><ErrorBox error={error} onRetry={reload} /></div> : (
          <DataTable
            columns={cols} rows={data?.rows} loading={loading} actions={actions}
            sort={sort} onSort={(key) => setSort((s) => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))}
            onRowClick={onRowClick}
            empty={dq || Object.values(filters).some(Boolean) ? 'No records match your search' : `No ${meta.label.toLowerCase()} yet`}
          />
        )}
        {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      </Card>
      {editing && (
        <Modal title={editing.id ? `Edit ${meta.singular.toLowerCase()}` : `Add ${meta.singular.toLowerCase()}`} onClose={() => setEditing(null)} size="lg">
          <ResourceForm meta={meta} initial={editing.id ? editing : null} defaults={defaults} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />
        </Modal>
      )}
    </>
  );
}
