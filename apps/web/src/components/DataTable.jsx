'use client';

import Icon from './Icon.jsx';
import { Empty, Loading } from './ui.jsx';

/**
 * columns: [{ key, label, render?(row), className?, sortable?, align?: 'right' }]
 * sort: { key, dir } + onSort(key) for server-side sorting; omit to disable.
 */
export default function DataTable({ columns, rows, loading, sort, onSort, onRowClick, empty, footer, compact, rowKey = 'id', actions }) {
  if (loading && !rows) return <Loading />;
  if (!rows?.length) return <Empty title={empty || 'No records found'} />;
  return (
    <div className="table-wrap">
      <table className={`table${compact ? ' compact' : ''}`}>
        <thead>
          <tr>
            {columns.map((c) => {
              const sortable = onSort && c.sortable !== false && !c.render?.noSort;
              const active = sort?.key === c.key;
              return (
                <th
                  key={c.key} scope="col"
                  className={`${sortable ? 'sortable' : ''} ${c.align === 'right' ? 'num' : ''}`}
                  aria-sort={active ? (sort.dir === 'desc' ? 'descending' : 'ascending') : undefined}
                  onClick={sortable ? () => onSort(c.key) : undefined}
                  tabIndex={sortable ? 0 : undefined}
                  onKeyDown={sortable ? (e) => { if (e.key === 'Enter') onSort(c.key); } : undefined}
                >
                  {c.label}
                  {active && <Icon name={sort.dir === 'desc' ? 'arrowdown' : 'arrowup'} size={12} style={{ marginLeft: 4, verticalAlign: -1 }} />}
                </th>
              );
            })}
            {actions && <th className="actions"><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody style={{ opacity: loading ? 0.55 : 1 }}>
          {rows.map((r, i) => (
            <tr
              key={r[rowKey] ?? i}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
              style={onRowClick ? { cursor: 'pointer' } : undefined}
            >
              {columns.map((c) => (
                <td key={c.key} className={`${c.className || ''} ${c.align === 'right' ? 'num' : ''}`}>
                  {c.render ? c.render(r) : (r[c.key] ?? '—')}
                </td>
              ))}
              {actions && <td className="actions" onClick={(e) => e.stopPropagation()}>{actions(r)}</td>}
            </tr>
          ))}
        </tbody>
        {footer && <tfoot>{footer}</tfoot>}
      </table>
    </div>
  );
}

export function Pagination({ page, pageSize, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return total ? <div className="pagination"><span>{total} record{total === 1 ? '' : 's'}</span></div> : null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="pagination no-print">
      <span>{from}–{to} of {total.toLocaleString()}</span>
      <div className="row" style={{ gap: 6 }}>
        <button type="button" className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}><Icon name="chevronleft" /> Previous</button>
        <span>Page {page} of {pages}</span>
        <button type="button" className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next <Icon name="chevronright" /></button>
      </div>
    </div>
  );
}
