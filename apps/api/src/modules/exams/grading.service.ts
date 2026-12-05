import { Injectable } from '@nestjs/common';
import { DatabaseService, type Row } from '../../database/database.service.js';

/**
 * Grades come from the editable grading_scales table so a school can follow its own board
 * (IBCC 2026 40% pass, legacy BISE 33% pass, HEC GPA for BS…).
 */
@Injectable()
export class GradingService {
  constructor(private readonly db: DatabaseService) {}

  schemeFor(level: string | undefined) {
    return level === 'Undergraduate'
      ? this.db.getSetting('grading_scheme_ug', 'HEC (BS)')
      : this.db.getSetting('grading_scheme_school', 'IBCC 2026 (40% pass)');
  }

  scale(scheme: string): Row[] {
    return this.db.all('SELECT * FROM grading_scales WHERE scheme = ? ORDER BY min_percent DESC', scheme);
  }

  gradeFor(pct: number, bands: Row[]): Row {
    for (const r of bands) if (pct >= r.min_percent) return r;
    return bands[bands.length - 1] || { grade: '-', remarks: '', is_fail: 0, grade_point: null };
  }

  passMark(bands: Row[]) {
    const passing = bands.filter((r) => !r.is_fail);
    return passing.length ? Math.min(...passing.map((r) => r.min_percent)) : 33;
  }
}
