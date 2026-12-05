'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../lib/auth.jsx';
import { useApi, useQueryParam, useOptions } from '../../lib/hooks.js';
import { PageHeader, Card, Empty, ErrorBox, Loading, Tabs, Field } from '../../components/ui.jsx';
import { RefSelect } from '../../components/FormFields.jsx';
import { Letterhead, PrintButton } from '../../components/Print.jsx';
import Icon from '../../components/Icon.jsx';
import TimetableGrid from './TimetableGrid.jsx';

export default function Timetable() {
  const { user } = useAuth();
  const manage = ['admin', 'principal'].includes(user.role);
  const [view, setView] = useState('section');
  const [section, setSection] = useQueryParam('section');
  const [teacher, setTeacher] = useQueryParam('teacher');
  const sections = useOptions('sections');
  const teachers = useOptions(view === 'teacher' ? 'staff' : null, { staff_type: 'Teaching' });
  const sectionId = section || (sections?.[0]?.id ? String(sections[0].id) : '');

  const filter = view === 'section' ? (sectionId ? { f_section_id: sectionId } : null) : (teacher ? { f_teacher_id: teacher } : null);
  const { data, loading, error, reload } = useApi(filter ? '/r/timetable' : null, { ...filter, pageSize: 1000 });

  const slots = (data?.rows || []).map((r) => ({
    day: r.day, period: r.period, start_time: r.start_time, end_time: r.end_time, room: r.room,
    title: r.subject_id__label,
    sub: view === 'section' ? r.teacher_id__label : r.section_id__label,
  }));
  const label = view === 'section'
    ? sections?.find((s) => String(s.id) === String(sectionId))?.label
    : teachers?.find((t) => String(t.id) === String(teacher))?.label;
  const periodsPerWeek = slots.filter((s) => s.title).length;

  return (
    <>
      <div className="no-print">
        <PageHeader
          title="Timetable"
          subtitle="Weekly periods by class or by teacher"
          actions={(
            <>
              {slots.length > 0 && <PrintButton />}
              {manage && <Link href="/m/timetable" className="btn btn-primary"><Icon name="edit" /> Edit periods</Link>}
            </>
          )}
        />
      </div>
      {manage && <Tabs tabs={[{ value: 'section', label: 'By class' }, { value: 'teacher', label: 'By teacher' }]} value={view} onChange={setView} />}

      <Card className="no-print" style={{ marginBottom: 16 }}>
        <div className="ac-toolbar">
          {view === 'section' ? (
            <Field label="Class / section" htmlFor="tt-section">
              <RefSelect id="tt-section" resource="sections" value={sectionId} onChange={(v) => setSection(v ? String(v) : '')} />
            </Field>
          ) : (
            <Field label="Teacher" htmlFor="tt-teacher">
              <RefSelect id="tt-teacher" resource="staff" filter={{ staff_type: 'Teaching' }} value={teacher} onChange={(v) => setTeacher(v ? String(v) : '')} placeholder="Choose a teacher…" />
            </Field>
          )}
          <div className="grow" />
          {slots.length > 0 && (
            <div className="ac-summary" style={{ marginBottom: 2 }}>
              <span className="ac-pill"><b>{periodsPerWeek}</b> periods / week</span>
              <span className="ac-pill"><b>{new Set(slots.map((s) => s.title).filter(Boolean)).size}</b> subjects</span>
            </div>
          )}
        </div>
      </Card>

      <div className="print-only"><Letterhead subtitle={`Timetable — ${label || ''}`} /></div>
      {error ? <ErrorBox error={error} onRetry={reload} /> : !filter ? (
        <Card><Empty icon="timetable" title={view === 'teacher' ? 'Choose a teacher to see their week' : 'Choose a class to see its timetable'} /></Card>
      ) : loading && !data ? <Loading /> : (
        <Card title={label ? `${label}` : 'Timetable'} sub={view === 'section' ? 'Subject · teacher' : 'Subject · class'} flush>
          {slots.length ? <TimetableGrid slots={slots} caption={`Weekly timetable for ${label}`} /> : (
            <Empty icon="timetable" title="No periods scheduled yet">
              {manage ? <Link href="/m/timetable">Add periods for this class</Link> : 'The timetable for this class has not been set up.'}
            </Empty>
          )}
        </Card>
      )}
    </>
  );
}
