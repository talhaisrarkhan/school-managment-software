'use client';

import { useApi, useQueryParam } from '../../lib/hooks.js';
import { date, time, initials } from '../../lib/format.js';
import { PageHeader, Card, Field, Tabs, Empty, Loading, ErrorBox } from '../../components/ui.jsx';
import { RefSelect } from '../../components/FormFields.jsx';
import { PrintButton } from '../../components/Print.jsx';
import './people.css';

function IdCard({ s, school, session }) {
  return (
    <article className="idcard" aria-label={`ID card for ${s.name}`}>
      <div className="idcard-top">
        <img src="/icon.svg" alt="" />
        <div className="t"><b>{school.school_name}</b><span>{school.city}{school.phone ? ` · ${school.phone}` : ''}</span></div>
        <span className="tag">Student</span>
      </div>
      <div className="idcard-body">
        <div className="idcard-photo" aria-hidden="true">{initials(s.name)}</div>
        <div className="idcard-info">
          <div className="idcard-name">{s.name}</div>
          <dl>
            <dt>{s.gender === 'Female' ? 'D/o' : 'S/o'}</dt><dd>{s.parent_name || s.father_name || '—'}</dd>
            <dt>Class</dt><dd>{s.class_section}{s.roll_no ? ` · Roll ${s.roll_no}` : ''}</dd>
            <dt>Adm #</dt><dd>{s.admission_no}</dd>
            <dt>Blood</dt><dd>{s.blood_group || '—'}</dd>
            <dt>Emergency</dt><dd>{s.father_phone || s.phone || '—'}</dd>
          </dl>
        </div>
      </div>
      <div className="idcard-foot"><span>Session {session || '—'}</span><span>Principal ______</span></div>
    </article>
  );
}

function Slip({ s, school, exam, schedule, session }) {
  return (
    <div className="slip">
      <div className="slip-head">
        <img src="/icon.svg" alt="" />
        <div style={{ flex: 1 }}>
          <h3>{school.school_name}</h3>
          <div className="small">Roll number slip · {exam?.name} · Session {session}</div>
        </div>
        <div style={{ textAlign: 'right' }}><div className="small">Roll #</div><div style={{ fontSize: 22, fontWeight: 800, color: 'var(--color-primary-900)' }}>{s.roll_no || '—'}</div></div>
      </div>
      <div className="row" style={{ gap: '6px 24px', marginBottom: 8, fontSize: 12.5 }}>
        <span><b>Name:</b> {s.name}</span><span><b>Father:</b> {s.parent_name || s.father_name}</span><span><b>Class:</b> {s.class_section}</span><span><b>Adm #:</b> {s.admission_no}</span>
      </div>
      {schedule.length ? (
        <table>
          <thead><tr><th>Date</th><th>Subject</th><th>Time</th><th>Room</th><th>Invigilator sign</th></tr></thead>
          <tbody>{schedule.map((x) => <tr key={x.id}><td>{date(x.date, { withDay: true })}</td><td>{x.subject}</td><td>{time(x.start_time)} – {time(x.end_time)}</td><td>{x.room || '—'}</td><td /></tr>)}</tbody>
        </table>
      ) : <p className="small">The date sheet for this class has not been entered yet.</p>}
      <div className="row between" style={{ marginTop: 18, fontSize: 11.5 }}>
        <span>Bring this slip to every paper. No slip, no entry.</span><span>Controller of Examinations ______</span>
      </div>
    </div>
  );
}

export default function Cards() {
  const [section, setSection] = useQueryParam('section');
  const [kind, setKind] = useQueryParam('kind', 'id');
  const [examId, setExamId] = useQueryParam('exam');
  const needExam = kind === 'slips';
  const ready = section && (!needExam || examId);
  const { data, loading, error, reload } = useApi(ready ? '/students/cards' : null, { section_id: section, exam_id: needExam ? examId : undefined });
  const students = data?.students || [];

  return (
    <>
      <div className="no-print">
        <PageHeader
          title="ID cards & roll-number slips"
          subtitle="Print a whole section at once — ID cards come out 8 per A4 sheet at CR80 size"
          crumbs={[{ label: 'Students', to: '/students' }, { label: 'ID cards' }]}
          actions={students.length > 0 && <PrintButton label={`Print ${students.length} ${needExam ? 'slips' : 'cards'}`} className="btn btn-primary" />}
        />
        <Tabs tabs={[{ value: 'id', label: 'Student ID cards' }, { value: 'slips', label: 'Roll-number slips' }]} value={kind} onChange={setKind} />
        <Card>
          <div className="form-grid">
            <Field label="Class / section" htmlFor="sec"><RefSelect id="sec" resource="sections" value={section ? Number(section) : ''} onChange={(v) => setSection(v ? String(v) : '')} /></Field>
            {needExam && <Field label="Exam" htmlFor="exam"><RefSelect id="exam" resource="exams" value={examId ? Number(examId) : ''} onChange={(v) => setExamId(v ? String(v) : '')} /></Field>}
          </div>
        </Card>
        <div style={{ height: 16 }} />
      </div>

      {!ready ? <div className="no-print"><Card><Empty icon="idcard" title={needExam ? 'Choose a section and an exam' : 'Choose a section to preview its cards'} /></Card></div>
        : error ? <ErrorBox error={error} onRetry={reload} />
          : loading && !data ? <Loading />
            : !students.length ? <Card><Empty icon="students" title="No active students in this section" /></Card>
              : needExam ? (
                <div>{students.map((s) => <Slip key={s.id} s={s} school={data.school} exam={data.exam} schedule={data.schedule} session={data.session} />)}</div>
              ) : (
                <div className="idcards">{students.map((s) => <IdCard key={s.id} s={s} school={data.school} session={data.session} />)}</div>
              )}
    </>
  );
}
