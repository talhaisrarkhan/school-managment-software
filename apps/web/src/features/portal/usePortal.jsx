'use client';

// Shared state for the student & parent portal: which child is being viewed.
// Parents choose among their children (remembered on this device); students always see themselves.
import { useCallback, useEffect, useState } from 'react';
import { get } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { Avatar, Card, Empty, ErrorBox, Loading, PageHeader } from '../../components/ui.jsx';
import './portal.css';

const KEY = 't360.child';
let cache = null; // { userId, rows } — avoids a loading flash when moving between portal pages

export function usePortal() {
  const { user } = useAuth();
  const fresh = cache && cache.userId === user?.id ? cache.rows : null;
  const [children, setChildren] = useState(fresh || []);
  const [loading, setLoading] = useState(!fresh);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(() => Number(localStorage.getItem(KEY)) || null);

  useEffect(() => {
    if (!user || !['student', 'parent'].includes(user.role)) { setLoading(false); return undefined; }
    let alive = true;
    get('/portal/children')
      .then((d) => {
        cache = { userId: user.id, rows: d.rows };
        if (alive) { setChildren(d.rows); setLoading(false); }
      })
      .catch((e) => { if (alive) { setError(e); setLoading(false); } });
    return () => { alive = false; };
  }, [user]);

  const setChild = useCallback((id) => {
    localStorage.setItem(KEY, String(id));
    setSelected(Number(id));
  }, []);

  const child = children.find((c) => c.id === selected) || children[0] || null;
  return { child, children, setChild, loading, error, isParent: user?.role === 'parent' };
}

export function ChildSwitcher({ portal }) {
  const { children, child, setChild } = portal;
  if (children.length < 2) return null;
  return (
    <div className="chip-group child-switch no-print" role="group" aria-label="Choose child">
      {children.map((c) => (
        <button key={c.id} type="button" className={`chip${child?.id === c.id ? ' active' : ''}`} aria-pressed={child?.id === c.id} onClick={() => setChild(c.id)}>
          <Avatar name={c.name} />
          <span>{c.name.split(' ')[0]} <span style={{ opacity: 0.75 }}>· {c.class_name}</span></span>
        </button>
      ))}
    </div>
  );
}

/**
 * Frame for every portal page: title, child switcher, and the loading / error / no-child states.
 * `children` is a render function that receives the selected child record.
 */
export function PortalPage({ title, subtitle, actions, children }) {
  const portal = usePortal();
  const { child, loading, error, isParent } = portal;
  const sub = typeof subtitle === 'function' ? (child ? subtitle(child) : undefined) : subtitle;
  return (
    <>
      <div className="no-print">
        <PageHeader title={title} subtitle={sub} actions={typeof actions === 'function' ? (child ? actions(child) : null) : actions} />
      </div>
      <ChildSwitcher portal={portal} />
      {error ? <ErrorBox error={error} />
        : loading ? <Loading />
          : !child ? (
            <Card>
              <Empty icon="students" title={isParent ? 'No children are linked to your account' : 'Your student record is not linked'}>
                Please contact the school office to link your login with the student record.
              </Empty>
            </Card>
          ) : children(child, portal)}
    </>
  );
}

/** Today's weekday as used in the timetable (Mon…Sat); Sunday maps to Monday. */
export function todayDay() {
  const d = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];
  return d === 'Sun' ? 'Mon' : d;
}
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAY_NAME = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' };
