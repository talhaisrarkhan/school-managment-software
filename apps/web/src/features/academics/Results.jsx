'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../lib/auth.jsx';
import { get, post } from '../../lib/api.js';
import { useApi, useOptions, useQueryParam } from '../../lib/hooks.js';
import { date as fmtDate, today } from '../../lib/format.js';
import { PageHeader, Card, Field, Stat, Badge, Tabs, Alert, ErrorBox, Loading, Empty, Progress, useUi } from '../../components/ui.jsx';
import { RefSelect } from '../../components/FormFields.jsx';
import { DocPage, Letterhead, PrintButton, Signatures } from '../../components/Print.jsx';
import { HBarList } from '../../components/Charts.jsx';
import Icon from '../../components/Icon.jsx';
import './academics.css';

const resultTone = (r) => (r === 'Pass' ? 'success' : r?.startsWith('Fail') ? 'danger' : 'neutral');
const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd']; const v = n % 100; return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`; };

/** Detailed Marks Certificate for one student (data from GET /results/card). */
export function ResultCard({ card }) {
  const { student: s, exam, totals: t, subjects, attendance: att, isUndergraduate: ug, bands, passMark, school } = card;
  const attPct = att?.total ? Math.round((att.present / att.total) * 100) : null;
  return (
    <DocPage title={ug ? 'Semester Result Card' : 'Detailed Marks Certificate'} school={school} subtitle={exam.name}>
      <div className="ac-dmc">
        <div className="ac-info">
          <div><span>Student name</span><b>{s.name}</b></div>
          <div><span>{s.gender === 'Female' ? 'Daughter of' : 'Son of'}</span><b>{s.father_name || s.parent_name || '—'}</b></div>
          <div><span>Class / section</span><b>{s.class_section}</b></div>
          <div><span>Roll no.</span><b>{s.roll_no || '—'}</b></div>
          <div><span>Admission no.</span><b>{s.admission_no}</b></div>
          <div><span>Examination</span><b>{exam.name}</b></div>
          {s.board_reg_no && <div><span>Board reg. no.</span><b>{s.board_reg_no}</b></div>}
          {exam.start_date && <div><span>Held</span><b>{fmtDate(exam.start_date)}{exam.end_date ? ` – ${fmtDate(exam.end_date)}` : ''}</b></div>}
        </div>
        <table>
          <thead>
            <tr>
              <th>Subject</th><th style={{ textAlign: 'right' }}>Total</th><th style={{ textAlign: 'right' }}>Obtained</th>
              <th style={{ textAlign: 'right' }}>%</th><th>Grade</th>{ug && <th style={{ textAlign: 'right' }}>Cr. hrs</th>}<th>Status</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((x) => {
              const fail = x.absent || x.pct < passMark;
              return (
                <tr key={x.id}>
                  <td>{x.name}{x.code ? <span style={{ color: '#666' }}> ({x.code})</span> : null}</td>
                  <td style={{ textAlign: 'right' }}>{x.total}</td>
                  <td style={{ textAlign: 'right' }}>{x.absent ? 'Absent' : x.obtained}</td>
                  <td style={{ textAlign: 'right' }}>{x.absent ? '—' : x.pct}</td>
                  <td>{x.grade}</td>
                  {ug && <td style={{ textAlign: 'right' }}>{x.credit_hours ?? 3}</td>}
                  <td style={fail ? { color: '#b91c1c', fontWeight: 700 } : undefined}>{x.absent ? 'Absent' : fail ? 'Fail' : 'Pass'}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th>Grand total</th><th style={{ textAlign: 'right' }}>{t.total}</th><th style={{ textAlign: 'right' }}>{t.obtained}</th>
              <th style={{ textAlign: 'right' }}>{t.pct}</th><th>{t.grade}</th>{ug && <th />}<th>{t.result}</th>
            </tr>
          </tfoot>
        </table>
        <div className="ac-result">
          <div><small>Percentage</small><b>{t.pct}%</b></div>
          <div><small>{ug ? 'GPA' : 'Grade'}</small><b>{ug ? (t.gpa ?? '—') : t.grade}</b></div>
          <div><small>Result</small><b style={t.result !== 'Pass' ? { color: '#b91c1c' } : undefined}>{t.result}</b></div>
          <div><small>Position</small><b>{t.position ? `${ordinal(t.position)} of ${t.of}` : '—'}</b></div>
        </div>
        <div className="ac-info" style={{ marginTop: 12, marginBottom: 0 }}>
          <div><span>Remarks</span><b>{t.remarks || '—'}</b></div>
          <div><span>Attendance</span><b>{att?.total ? `${att.present} / ${att.total} days (${attPct}%)` : '—'}</b></div>
        </div>
        <div className="ac-scale">
          <b>Grading scheme — {card.scheme}:</b>{' '}
          {bands.map((b) => `${b.grade} ${b.min_percent}%+${b.grade_point != null ? ` (${b.grade_point})` : ''}`).join(' · ')} · Pass mark {passMark}% in each subject
        </div>
        <Signatures items={['Class Teacher', 'Controller of Examinations', 'Principal']} />
        <div className="ac-foot"><span>Computer-generated result card. Errors and omissions excepted.</span><span>Issued {fmtDate(today())}</span></div>
      </div>
    </DocPage>
  );
}

async function loadCards(examId, ids, onProgress) {
  const out = new Array(ids.length);
  let done = 0;
  let next = 0;
  async function worker() {
    while (next < ids.length) {
      const i = next++;
      try { out[i] = await get('/results/card', { exam_id: examId, student_id: ids[i] }); } catch { out[i] = null; }
      onProgress(++done);
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, ids.length) }, worker));
  return out.filter(Boolean);
}

export default function Results() {
  const { user } = useAuth();
  const manage = ['admin', 'principal'].includes(user.role);
  const { toast, confirm } = useUi();
  const exams = useApi('/r/exams', { pageSize: 100 });
  const sections = useOptions('sections');
  const [exam, setExam] = useQueryParam('exam');
  const [section, setSection] = useQueryParam('section');
  const [tab, setTab] = useState('sheet');
  const [filter, setFilter] = useState('all');
  const [order, setOrder] = useState('roll');
  const [cards, setCards] = useState(null);
  const [progress, setProgress] = useState(null);
  const [publishing, setPublishing] = useState(false);

  const examId = exam || (exams.data?.rows?.find((e) => e.is_published)?.id ?? exams.data?.rows?.[0]?.id ?? '');
  const sectionId = section || (sections?.[0]?.id ? String(sections[0].id) : '');
  const { data, loading, error, reload } = useApi(examId && sectionId ? '/results' : null, { exam_id: examId, section_id: sectionId });
  const examRow = exams.data?.rows?.find((e) => String(e.id) === String(examId));
  const published = data ? !!data.exam.is_published : !!examRow?.is_published;

  const rows = useMemo(() => {
    let list = (data?.students || []).filter((s) => s.total);
    if (filter === 'pass') list = list.filter((s) => s.result === 'Pass');
    if (filter === 'fail') list = list.filter((s) => s.result.startsWith('Fail'));
    if (order === 'position') list = [...list].sort((a, b) => (a.position || 999) - (b.position || 999));
    return list;
  }, [data, filter, order]);
  const pending = (data?.students || []).filter((s) => !s.total);

  const analysis = useMemo(() => {
    if (!data) return null;
    const subjectAvg = data.subjects.map((sub) => {
      const ms = data.students.map((s) => s.marks[sub.id]).filter((m) => m && !m.absent);
      return { label: sub.name, value: ms.length ? Math.round(ms.reduce((a, m) => a + m.pct, 0) / ms.length) : 0 };
    });
    const grades = data.bands.map((b) => ({ label: `${b.grade} — ${b.remarks || ''}`.replace(/ — $/, ''), value: data.students.filter((s) => s.total && s.grade === b.grade).length }));
    const top = [...data.students].filter((s) => s.position).sort((a, b) => a.position - b.position).slice(0, 3);
    return { subjectAvg, grades, top };
  }, [data]);

  async function togglePublish() {
    const next = !published;
    const ok = await confirm({
      title: next ? 'Publish results?' : 'Un-publish results?',
      message: next
        ? `Students and parents will be able to see ${examRow?.name || 'this exam'} results in their portal, and teachers can no longer change marks.`
        : 'Results will be hidden from students and parents, and teachers can edit marks again.',
      confirmLabel: next ? 'Publish' : 'Un-publish', danger: !next,
    });
    if (!ok) return;
    setPublishing(true);
    try {
      await post(`/exams/${examId}/publish`, { publish: next });
      toast(next ? 'Results published to the student & parent portal.' : 'Results un-published.');
      exams.reload(); reload();
    } catch (e) { toast(e.message, 'error'); } finally { setPublishing(false); }
  }

  async function openCards(ids) {
    setProgress({ done: 0, total: ids.length });
    const list = await loadCards(examId, ids, (done) => setProgress({ done, total: ids.length }));
    setProgress(null);
    if (!list.length) { toast('No result cards could be prepared.', 'error'); return; }
    setCards(list);
    window.scrollTo(0, 0);
  }

  // ── print preview of one or many DMCs ──
  if (cards) {
    return (
      <>
        <div className="no-print"><PageHeader
          title={cards.length === 1 ? `Result card — ${cards[0].student.name}` : `Result cards — ${data?.section?.label || ''}`}
          subtitle={`${cards[0].exam.name} · ${cards.length} card${cards.length === 1 ? '' : 's'} · one per printed page`}
          actions={(
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setCards(null)}><Icon name="chevronleft" /> Back to results</button>
              <PrintButton label={cards.length === 1 ? 'Print card' : `Print ${cards.length} cards`} className="btn btn-primary" />
            </>
          )}
        /></div>
        {cards.map((c) => <ResultCard key={c.student.id} card={c} />)}
      </>
    );
  }

  return (
    <>
      <div className="no-print"><PageHeader
        title="Results & DMC"
        subtitle={data ? `${data.exam.name} · ${data.section.label}` : 'Tabulation sheets, positions and result cards'}
        actions={(
          <>
            <Link href={`/exams/marks?exam=${examId}&section=${sectionId}`} className="btn btn-secondary"><Icon name="pencil" /> Enter marks</Link>
            {manage && examId && (
              <button type="button" className={`btn ${published ? 'btn-secondary' : 'btn-success'}`} onClick={togglePublish} disabled={publishing || !data}>
                <Icon name={published ? 'eye' : 'send'} /> {published ? 'Un-publish' : 'Publish results'}
              </button>
            )}
          </>
        )}
      /></div>

      <Card className="no-print" style={{ marginBottom: 16 }}>
        <div className="ac-toolbar">
          <Field label="Exam" htmlFor="rs-exam">
            <select id="rs-exam" value={examId} onChange={(e) => setExam(e.target.value)} disabled={!exams.data}>
              {!exams.data && <option value="">Loading…</option>}
              {(exams.data?.rows || []).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </Field>
          <Field label="Class / section" htmlFor="rs-section">
            <RefSelect id="rs-section" resource="sections" value={sectionId} onChange={(v) => setSection(v ? String(v) : '')} />
          </Field>
          <div className="grow" />
          {data && <Badge tone={published ? 'success' : 'warning'} dot>{published ? 'Published to portal' : 'Not published'}</Badge>}
        </div>
      </Card>

      {(error || exams.error) && <ErrorBox error={error || exams.error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && (
        <div className="stack">
          <div className="grid grid-4 keep-2 no-print">
            <Stat label="Appeared" value={data.summary.appeared} hint={pending.length ? `${pending.length} without marks` : 'All students have marks'} icon="students" tone="primary" />
            <Stat label="Passed" value={data.summary.passed} hint={`${data.summary.appeared - data.summary.passed} failed`} icon="checkcircle" tone="success" />
            <Stat label="Pass percentage" value={`${data.summary.passPct}%`} hint={`Pass mark ${data.passMark}% per subject`} icon="percent" tone={data.summary.passPct >= 75 ? 'success' : 'warning'} />
            <Stat label="Class average" value={`${data.summary.average}%`} hint={data.scheme} icon="chart" tone="neutral" />
          </div>

          {progress && (
            <Card className="no-print">
              <div className="small" style={{ marginBottom: 8 }}>Preparing result cards… {progress.done} of {progress.total}</div>
              <Progress value={(progress.done / progress.total) * 100} />
            </Card>
          )}

          <Tabs tabs={[{ value: 'sheet', label: 'Tabulation sheet' }, { value: 'analysis', label: 'Analysis' }]} value={tab} onChange={setTab} />

          {tab === 'sheet' ? (
            <>
              <div className="print-only"><Letterhead subtitle={`Tabulation sheet — ${data.exam.name} — ${data.section.label}`} /></div>
              <Card
                flush
                title="Tabulation sheet"
                sub={`${data.subjects.length} subjects · ${data.scheme}`}
                actions={(
                  <div className="row no-print" style={{ gap: 6 }}>
                    <PrintButton label="Print sheet" className="btn btn-secondary btn-sm" />
                    <button type="button" className="btn btn-primary btn-sm" disabled={!data.summary.appeared || !!progress} onClick={() => openCards(data.students.filter((s) => s.total).map((s) => s.id))}>
                      <Icon name="printer" /> All DMCs
                    </button>
                  </div>
                )}
              >
                <div className="row no-print" style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', gap: 12 }}>
                  <div className="chip-group" role="group" aria-label="Filter by result">
                    {[['all', 'All'], ['pass', 'Passed'], ['fail', 'Failed']].map(([v, l]) => (
                      <button key={v} type="button" className={`chip${filter === v ? ' active' : ''}`} aria-pressed={filter === v} onClick={() => setFilter(v)}>{l}</button>
                    ))}
                  </div>
                  <div className="chip-group" role="group" aria-label="Order">
                    {[['roll', 'By roll no.'], ['position', 'By position']].map(([v, l]) => (
                      <button key={v} type="button" className={`chip${order === v ? ' active' : ''}`} aria-pressed={order === v} onClick={() => setOrder(v)}>{l}</button>
                    ))}
                  </div>
                </div>
                {!data.summary.appeared ? (
                  <Empty icon="exam" title="No marks entered yet">Enter marks for this exam and section to build the tabulation sheet.</Empty>
                ) : !rows.length ? <Empty title="No students match this filter" /> : (
                  <div className="table-wrap">
                    <table className="table compact ac-tab">
                      <thead>
                        <tr>
                          <th scope="col">Pos.</th><th scope="col">Roll</th><th scope="col">Student</th>
                          {data.subjects.map((sub) => <th key={sub.id} scope="col" className="ac-sub-col" title={sub.name}>{sub.code || sub.name}</th>)}
                          <th scope="col" className="num">Total</th><th scope="col" className="num">%</th>
                          <th scope="col">{data.isUndergraduate ? 'GPA' : 'Grade'}</th><th scope="col">Result</th>
                          <th scope="col" className="no-print"><span className="sr-only">Result card</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((s) => (
                          <tr key={s.id}>
                            <td>{s.position ? <b>{ordinal(s.position)}</b> : '—'}</td>
                            <td className="muted">{s.roll_no || '—'}</td>
                            <td><div className="cell-title">{s.name}</div><div className="cell-sub">{s.father_name}</div></td>
                            {data.subjects.map((sub) => {
                              const m = s.marks[sub.id];
                              const fail = m && (m.absent || m.pct < data.passMark);
                              return (
                                <td key={sub.id} className="ac-sub-col">
                                  {!m ? <span className="muted">—</span> : (
                                    <span className={fail ? 'ac-fail' : undefined}>
                                      {m.absent ? 'Abs' : m.obtained}
                                      <span className="ac-cell-sub">{m.absent ? 'Absent' : `${m.grade}${fail ? ' · F' : ''}`}</span>
                                    </span>
                                  )}
                                </td>
                              );
                            })}
                            <td className="num"><b>{s.obtained}</b><span className="ac-cell-sub">/ {s.total}</span></td>
                            <td className="num">{s.pct}</td>
                            <td>{data.isUndergraduate ? (s.gpa ?? '—') : s.grade}</td>
                            <td><Badge tone={resultTone(s.result)}>{s.result}</Badge></td>
                            <td className="no-print">
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => openCards([s.id])} disabled={!!progress} aria-label={`Result card for ${s.name}`}>
                                <Icon name="award" /> DMC
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {pending.length > 0 && data.summary.appeared > 0 && (
                  <div className="no-print" style={{ padding: '12px 16px', borderTop: '1px solid var(--border)' }}>
                    <span className="small muted">No marks yet: {pending.map((s) => s.name).join(', ')}</span>
                  </div>
                )}
              </Card>
              <div className="print-only doc"><Signatures items={['Class Teacher', 'Controller of Examinations', 'Principal']} /></div>
            </>
          ) : (
            <div className="grid grid-3">
              <Card title="Top positions" flush>
                {analysis.top.length ? (
                  <ul className="list">
                    {analysis.top.map((s) => (
                      <li key={s.id}>
                        <span className="badge badge-primary">{ordinal(s.position)}</span>
                        <div style={{ flex: 1, minWidth: 0 }}><div className="cell-title">{s.name}</div><div className="cell-sub">{s.obtained} / {s.total} marks</div></div>
                        <b>{s.pct}%</b>
                      </li>
                    ))}
                  </ul>
                ) : <Empty title="No positions yet" />}
              </Card>
              <Card title="Subject averages" sub="Average % of students who sat the paper">
                {analysis.subjectAvg.length ? <HBarList data={analysis.subjectAvg} format={(v) => `${v}%`} /> : <Empty title="No subjects marked" />}
              </Card>
              <Card title="Grade distribution" sub="Students per overall grade">
                <HBarList data={analysis.grades} />
              </Card>
            </div>
          )}
          {!published && manage && data.summary.appeared > 0 && (
            <Alert tone="info">Results are not visible to students and parents until you publish them.</Alert>
          )}
        </div>
      )}
    </>
  );
}
