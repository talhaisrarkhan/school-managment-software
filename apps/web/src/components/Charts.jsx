'use client';

// Lightweight SVG charts. Rules: one y-axis, fixed series order (--series-1..3), thin marks with
// 4px rounded data-ends and 2px gaps, hover tooltips, a legend for ≥2 series, and a table view.
import { useState } from 'react';
import { useWidth } from '../lib/hooks.js';
import Icon from './Icon.jsx';

const SERIES = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)'];

function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}
const compact = (v) => (Math.abs(v) >= 1e7 ? `${+(v / 1e7).toFixed(1)}Cr` : Math.abs(v) >= 1e5 ? `${+(v / 1e5).toFixed(1)}L` : Math.abs(v) >= 1e3 ? `${+(v / 1e3).toFixed(0)}k` : `${v}`);

/** Rect with only the top corners rounded (the data end); baseline stays square. */
function barPath(x, y, w, h, r = 4) {
  if (h <= 0) return '';
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

function Legend({ series }) {
  if (series.length < 2) return null;
  return (
    <div className="chart-legend" style={{ marginBottom: 10 }}>
      {series.map((s, i) => <span key={s.key}><i style={{ background: s.color || SERIES[i] }} />{s.label}</span>)}
    </div>
  );
}

function ViewToggle({ table, setTable }) {
  return (
    <button type="button" className="btn btn-ghost btn-sm no-print" onClick={() => setTable(!table)} aria-pressed={table} title={table ? 'Show chart' : 'Show as table'}>
      <Icon name={table ? 'chart' : 'table'} /> {table ? 'Chart' : 'Table'}
    </button>
  );
}

function DataTableView({ data, series, format, labelHeader }) {
  return (
    <div className="table-wrap">
      <table className="table compact">
        <thead><tr><th>{labelHeader}</th>{series.map((s) => <th key={s.key} className="num">{s.label}</th>)}</tr></thead>
        <tbody>{data.map((d) => <tr key={d.label}><td>{d.label}</td>{series.map((s) => <td key={s.key} className="num">{format(d[s.key] ?? 0)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/**
 * Grouped vertical bar chart.
 * data: [{ label, value, value2 }]; series: [{ key, label }] in fixed order.
 */
export function BarChart({ data, series, format = (v) => v.toLocaleString('en-PK'), height = 240, labelHeader = 'Period' }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  const pad = { top: 10, right: 8, bottom: 26, left: 44 };
  const w = Math.max(width, 200);
  const innerW = w - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(1, ...data.flatMap((d) => series.map((s) => d[s.key] || 0))));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const band = innerW / Math.max(1, data.length);
  const barW = Math.max(6, Math.min(28, (band * 0.62 - (series.length - 1) * 2) / series.length));
  const groupW = barW * series.length + (series.length - 1) * 2;
  const y = (v) => pad.top + innerH - (v / max) * innerH;

  return (
    <div>
      <div className="row between" style={{ marginBottom: 6 }}>
        <Legend series={series} />
        <span style={{ marginLeft: 'auto' }}><ViewToggle table={table} setTable={setTable} /></span>
      </div>
      {table ? <DataTableView data={data} series={series} format={format} labelHeader={labelHeader} /> : (
        <div className="chart" ref={ref} onMouseLeave={() => setHover(null)}>
          {width > 0 && (
            <svg width={w} height={height} role="img" aria-label={`Bar chart: ${series.map((s) => s.label).join(' and ')} by ${labelHeader.toLowerCase()}`}>
              {ticks.map((t) => (
                <g key={t}>
                  <line className="grid-line" x1={pad.left} x2={w - pad.right} y1={y(t)} y2={y(t)} />
                  <text className="axis-label" x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end">{compact(t)}</text>
                </g>
              ))}
              {data.map((d, i) => {
                const gx = pad.left + band * i + (band - groupW) / 2;
                return (
                  <g key={d.label}>
                    {hover === i && <rect x={pad.left + band * i} y={pad.top} width={band} height={innerH} fill="var(--color-primary-50)" />}
                    {series.map((s, k) => {
                      const v = d[s.key] || 0;
                      return <path key={s.key} d={barPath(gx + k * (barW + 2), y(v), barW, pad.top + innerH - y(v))} fill={s.color || SERIES[k]} />;
                    })}
                    <text className="axis-label" x={pad.left + band * i + band / 2} y={height - 8} textAnchor="middle">{d.label}</text>
                    <rect x={pad.left + band * i} y={pad.top} width={band} height={innerH + pad.bottom} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={-1} />
                  </g>
                );
              })}
              <line x1={pad.left} x2={w - pad.right} y1={pad.top + innerH} y2={pad.top + innerH} stroke="var(--color-neutral-300)" />
            </svg>
          )}
          {hover !== null && data[hover] && (
            <div className="chart-tooltip" style={{ left: pad.left + band * hover + band / 2, top: y(Math.max(...series.map((s) => data[hover][s.key] || 0))) }}>
              <b>{data[hover].label}</b>
              {series.map((s, k) => (
                <div key={s.key}><i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: s.color || SERIES[k], marginRight: 6 }} />{s.label}: {format(data[hover][s.key] || 0)}</div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Single-series line chart (e.g. attendance % over days) with crosshair tooltip. */
export function LineChart({ data, label = 'Value', format = (v) => `${v}%`, height = 220, domain, labelHeader = 'Day' }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  const pad = { top: 12, right: 14, bottom: 26, left: 40 };
  const w = Math.max(width, 200);
  const innerW = w - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const vals = data.map((d) => d.value);
  const lo = domain ? domain[0] : Math.max(0, Math.floor((Math.min(...vals, 100) - 10) / 10) * 10);
  const hi = domain ? domain[1] : 100;
  const x = (i) => pad.left + (data.length <= 1 ? innerW / 2 : (innerW * i) / (data.length - 1));
  const y = (v) => pad.top + innerH - ((v - lo) / (hi - lo || 1)) * innerH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => lo + t * (hi - lo));
  const path = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.value)}`).join('');
  const series = [{ key: 'value', label }];

  function onMove(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    let best = 0;
    data.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
    setHover(best);
  }

  return (
    <div>
      <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 6 }}><ViewToggle table={table} setTable={setTable} /></div>
      {table || !data.length ? <DataTableView data={data} series={series} format={format} labelHeader={labelHeader} /> : (
        <div className="chart" ref={ref} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
          {width > 0 && (
            <svg width={w} height={height} role="img" aria-label={`Line chart of ${label.toLowerCase()}`}>
              {ticks.map((t) => (
                <g key={t}>
                  <line className="grid-line" x1={pad.left} x2={w - pad.right} y1={y(t)} y2={y(t)} />
                  <text className="axis-label" x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end">{Math.round(t)}{format(0).toString().endsWith('%') ? '%' : ''}</text>
                </g>
              ))}
              {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + innerH} stroke="var(--color-neutral-400)" strokeDasharray="3 3" />}
              <path d={path} fill="none" stroke="var(--series-1)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              {data.map((d, i) => (
                <circle key={d.label} cx={x(i)} cy={y(d.value)} r={hover === i ? 5 : 4} fill="var(--series-1)" stroke="var(--surface)" strokeWidth="2" />
              ))}
              {data.map((d, i) => (
                (data.length <= 8 || i % Math.ceil(data.length / 8) === 0) && <text key={`l${d.label}`} className="axis-label" x={x(i)} y={height - 8} textAnchor="middle">{d.label}</text>
              ))}
            </svg>
          )}
          {hover !== null && data[hover] && (
            <div className="chart-tooltip" style={{ left: x(hover), top: y(data[hover].value) }}>
              <b>{data[hover].label}</b><div>{label}: {format(data[hover].value)}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Horizontal bar list with direct labels — for strength by class, route occupancy, etc. */
export function HBarList({ data, capacityKey, format = (v) => v.toLocaleString('en-PK') }) {
  const max = Math.max(1, ...data.map((d) => (capacityKey ? d[capacityKey] || d.value : d.value)));
  return (
    <div>
      {data.map((d) => {
        const cap = capacityKey ? d[capacityKey] : null;
        const pctOf = cap ? (d.value / cap) * 100 : (d.value / max) * 100;
        const over = cap && d.value > cap;
        return (
          <div className="hbar" key={d.label}>
            <span title={d.label} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.label}</span>
            <div className="bar"><span style={{ width: `${Math.min(100, pctOf)}%`, background: over ? 'var(--color-danger-600)' : undefined }} /></div>
            <span className="num">{format(d.value)}{cap ? <span className="muted">/{cap}</span> : null}</span>
          </div>
        );
      })}
    </div>
  );
}
