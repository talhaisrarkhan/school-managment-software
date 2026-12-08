import type { AuthUser, Role } from '../../common/roles.js';
import type { Row } from '../../database/database.service.js';

export type FieldType = 'text' | 'textarea' | 'number' | 'money' | 'bool' | 'date' | 'time' | 'select' | 'ref' | 'cnic' | 'phone' | 'email' | 'password';

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  /** Shown as a column in list views. */
  list?: boolean;
  options?: readonly string[];
  /** For type 'ref': the resource key it points to. */
  ref?: string;
  min?: number;
  max?: number;
  /** Accepted in requests but not a table column (e.g. users.password). */
  virtual?: boolean;
  readonly?: boolean;
  help?: string;
  placeholder?: string;
  optionFilter?: Record<string, string>;
}

export type ScopeRule = { where: string; params?: unknown[] } | null;
type AfterSave = [string, ...unknown[]][] | undefined;

// Hooks may query the database, so each one may return a promise; callers always await them.
export interface ResourceDef {
  key: string;
  table: string;
  label: string;
  singular: string;
  read: readonly Role[];
  write: readonly Role[];
  readOnly?: boolean;
  orderBy?: string;
  search?: string[];
  filters?: string[];
  pageMax?: number;
  fields: FieldDef[];
  extraCols?: { name: string; label: string; sql: string }[];
  /** Delete is refused while any of these counts is above zero. */
  inUse?: { sql: string; label: string }[];
  /** Extra columns the server writes that are not form fields. */
  hiddenCols?: string[];
  /** Row-level filter for this user, e.g. a teacher only sees own sections. */
  scope?: (user: AuthUser) => Promise<ScopeRule> | ScopeRule;
  validate?: (row: Row) => Promise<void> | void;
  beforeSave?: (row: Row, user: AuthUser, existing: Row | null) => Promise<void> | void;
  beforeDelete?: (existing: Row, user: AuthUser) => Promise<void> | void;
  /** Follow-up statements to run in the same transaction: [sql, ...params]. */
  afterSave?: (row: Row, user: AuthUser) => Promise<AfterSave> | AfterSave;
}
