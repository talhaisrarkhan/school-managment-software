import { Injectable } from '@nestjs/common';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { AccessService } from '../access/access.service.js';
import { bad, notFound } from '../../common/errors.js';
import type { AuthUser } from '../../common/roles.js';
import { addDays, daysBetween, isDate, today } from '../../common/utils/dates.js';
import { int, round } from '../../common/utils/numbers.js';

const MAX_BOOKS = 3;

@Injectable()
export class LibraryService {
  constructor(private readonly db: DatabaseService, private readonly access: AccessService) {}

  async issue(user: AuthUser, { book_id, borrower_type, student_id, staff_id, due_date }: Row) {
    const schoolId = this.access.schoolId(user);
    if (!['Student', 'Staff'].includes(borrower_type)) throw bad('Choose whether the borrower is a student or staff member.');
    const sid = borrower_type === 'Student' ? int(student_id) : null;
    const tid = borrower_type === 'Staff' ? int(staff_id) : null;
    if (!sid && !tid) throw bad('Choose the borrower.');
    const due = due_date || addDays(today(), 14);
    if (!isDate(due) || due < today()) throw bad('Due date must be today or later.');
    return await this.db.tx(async () => {
      const book = await this.db.get('SELECT * FROM books WHERE id = ? AND school_id = ?', int(book_id), schoolId);
      if (!book) throw notFound('Book not found.');
      const borrower = sid
        ? await this.db.get('SELECT status FROM students WHERE id = ? AND school_id = ?', sid, schoolId)
        : await this.db.get('SELECT status FROM staff WHERE id = ? AND school_id = ?', tid, schoolId);
      if (!borrower) throw notFound(sid ? 'Student not found.' : 'Staff member not found.');
      if (!['Active', 'On Leave'].includes(borrower.status)) throw bad(`Books can only be issued to active ${sid ? 'students' : 'staff'} (this one is ${String(borrower.status).toLowerCase()}).`);
      if (book.available < 1) throw bad(`All copies of "${book.title}" are issued.`);
      const active = await this.db.num(`SELECT COUNT(*) n FROM book_issues WHERE school_id = ? AND status = 'Issued' AND ${sid ? 'student_id' : 'staff_id'} = ?`, schoolId, sid || tid);
      if (active >= MAX_BOOKS) throw bad(`This borrower already has ${active} books. Limit is ${MAX_BOOKS}.`);
      const id = await this.db.insert('book_issues', { school_id: schoolId, book_id: book.id, borrower_type, student_id: sid, staff_id: tid, issue_date: today(), due_date: due });
      await this.db.run('UPDATE books SET available = available - 1 WHERE id = ? AND school_id = ?', book.id, schoolId);
      await this.db.audit(user, 'issue-book', 'book_issues', id, { book: book.title });
      return await this.db.get('SELECT * FROM book_issues WHERE id = ?', id);
    });
  }

  async returnBook(user: AuthUser, id: number, lost: boolean) {
    const schoolId = this.access.schoolId(user);
    return await this.db.tx(async () => {
      const issue = await this.db.get('SELECT * FROM book_issues WHERE id = ? AND school_id = ?', id, schoolId);
      if (!issue) throw notFound();
      if (issue.status !== 'Issued') throw bad('This book has already been returned.');
      const perDay = Number(await this.db.getSetting('library_fine_per_day', '10', schoolId)) || 0;
      const lateDays = Math.max(daysBetween(issue.due_date, today()), 0);
      let fine = round(lateDays * perDay);
      if (lost) {
        fine += Number(await this.db.getSetting('lost_book_fine', '1000', schoolId)) || 0;
        await this.db.run("UPDATE book_issues SET status = 'Lost', return_date = ?, fine = ? WHERE id = ? AND school_id = ?", today(), fine, id, schoolId);
        await this.db.run('UPDATE books SET copies = GREATEST(copies - 1, 0) WHERE id = ? AND school_id = ?', issue.book_id, schoolId);
      } else {
        await this.db.run("UPDATE book_issues SET status = 'Returned', return_date = ?, fine = ? WHERE id = ? AND school_id = ?", today(), fine, id, schoolId);
        await this.db.run('UPDATE books SET available = LEAST(available + 1, copies) WHERE id = ? AND school_id = ?', issue.book_id, schoolId);
      }
      await this.db.audit(user, lost ? 'book-lost' : 'return-book', 'book_issues', id, { fine });
      return { fine, lateDays };
    });
  }
}
