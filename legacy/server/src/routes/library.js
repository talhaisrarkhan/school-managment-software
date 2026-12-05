import { Router } from 'express';
import { get, run, tx, audit, getSetting } from '../db.js';
import { requireRole, MANAGEMENT } from '../auth.js';
import { bad, int, isDate, today, addDays, daysBetween, round, notFound } from '../util.js';

const router = Router();
const LIB = [...MANAGEMENT, 'librarian'];
const MAX_BOOKS = 3;

router.post('/library/issue', requireRole(LIB), (req, res) => {
  const { book_id, borrower_type, student_id, staff_id, due_date } = req.body || {};
  if (!['Student', 'Staff'].includes(borrower_type)) throw bad('Choose whether the borrower is a student or staff member.');
  const sid = borrower_type === 'Student' ? int(student_id) : null;
  const tid = borrower_type === 'Staff' ? int(staff_id) : null;
  if (!sid && !tid) throw bad('Choose the borrower.');
  const due = due_date || addDays(today(), 14);
  if (!isDate(due) || due < today()) throw bad('Due date must be today or later.');
  const issue = tx(() => {
    const book = get('SELECT * FROM books WHERE id = ?', int(book_id));
    if (!book) throw notFound('Book not found.');
    if (book.available < 1) throw bad(`All copies of "${book.title}" are issued.`);
    const active = get(`SELECT COUNT(*) n FROM book_issues WHERE status = 'Issued' AND ${sid ? 'student_id' : 'staff_id'} = ?`, sid || tid).n;
    if (active >= MAX_BOOKS) throw bad(`This borrower already has ${active} books. Limit is ${MAX_BOOKS}.`);
    const id = Number(run('INSERT INTO book_issues (book_id, borrower_type, student_id, staff_id, issue_date, due_date) VALUES (?, ?, ?, ?, ?, ?)',
      book.id, borrower_type, sid, tid, today(), due).lastInsertRowid);
    run('UPDATE books SET available = available - 1 WHERE id = ?', book.id);
    audit(req.user, 'issue-book', 'book_issues', id, { book: book.title });
    return get('SELECT * FROM book_issues WHERE id = ?', id);
  });
  res.status(201).json(issue);
});

router.post('/library/return/:id', requireRole(LIB), (req, res) => {
  const id = int(req.params.id);
  const lost = !!req.body?.lost;
  const out = tx(() => {
    const issue = get('SELECT * FROM book_issues WHERE id = ?', id);
    if (!issue) throw notFound();
    if (issue.status !== 'Issued') throw bad('This book has already been returned.');
    const perDay = Number(getSetting('library_fine_per_day', '10')) || 0;
    const late = Math.max(daysBetween(issue.due_date, today()), 0);
    let fine = round(late * perDay);
    if (lost) {
      fine += Number(getSetting('lost_book_fine', '1000')) || 0;
      run("UPDATE book_issues SET status = 'Lost', return_date = ?, fine = ? WHERE id = ?", today(), fine, id);
      run('UPDATE books SET copies = MAX(copies - 1, 0) WHERE id = ?', issue.book_id);
    } else {
      run("UPDATE book_issues SET status = 'Returned', return_date = ?, fine = ? WHERE id = ?", today(), fine, id);
      run('UPDATE books SET available = MIN(available + 1, copies) WHERE id = ?', issue.book_id);
    }
    audit(req.user, lost ? 'book-lost' : 'return-book', 'book_issues', id, { fine });
    return { fine, lateDays: late };
  });
  res.json(out);
});

export default router;
