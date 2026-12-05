'use client';

// Weekly timetable grid shared by /timetable and /me/timetable.
import { time } from '../../lib/format.js';
import './academics.css';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAY_NAMES = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' };
export const todayKey = () => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];

/**
 * slots: [{ day, period, start_time, end_time, title, sub, room }]
 * Rows are periods, columns are days; today's column is highlighted (label + colour).
 */
export default function TimetableGrid({ slots, caption }) {
  const periods = [...new Set(slots.map((s) => s.period))].sort((a, b) => a - b);
  const days = DAYS.filter((d) => d !== 'Sat' || slots.some((s) => s.day === 'Sat'));
  const timeFor = (p) => slots.find((s) => s.period === p && s.start_time);
  const today = todayKey();
  const at = new Map(slots.map((s) => [`${s.day}|${s.period}`, s]));
  return (
    <div className="table-wrap">
      <table className="table ac-tt">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            <th scope="col">Period</th>
            {days.map((d) => (
              <th key={d} scope="col" className={d === today ? 'ac-today' : ''}>
                {DAY_NAMES[d]}{d === today && <span className="sr-only"> (today)</span>}
                {d === today && <span aria-hidden="true"> · Today</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {periods.map((p) => {
            const t = timeFor(p);
            return (
              <tr key={p}>
                <th scope="row" className="ac-period">
                  Period {p}
                  {t && <span>{time(t.start_time)} – {time(t.end_time)}</span>}
                </th>
                {days.map((d) => {
                  const s = at.get(`${d}|${p}`);
                  return (
                    <td key={d} className={d === today ? 'ac-today' : ''}>
                      {s ? (
                        <div className="ac-slot">
                          <b>{s.title || 'Free period'}</b>
                          {s.sub && <span>{s.sub}</span>}
                          {s.room && <span>Room {s.room}</span>}
                        </div>
                      ) : <div className="ac-slot free">Free</div>}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
