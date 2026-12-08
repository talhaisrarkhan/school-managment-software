import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentGroup, isActive, menuFor } from '../src/lib/menu.js';

test('every titled sidebar section has an icon', () => {
  for (const role of ['superadmin', 'admin', 'principal', 'teacher', 'accountant', 'librarian', 'receptionist', 'transport', 'warden', 'student', 'parent']) {
    for (const g of menuFor(role)) if (g.title) assert.ok(g.icon, `${role}: "${g.title}" has no icon`);
  }
});

test('the category holding the current page supplies the tabs', () => {
  const groups = menuFor('admin');
  const title = (p) => currentGroup(groups, p)?.title;
  assert.equal(title('/admission'), 'Students');
  assert.equal(title('/m/visitors'), 'Front Office');
  assert.equal(title('/students/promote'), 'Students');
  assert.equal(currentGroup(groups, '/students').items[0].to, '/students', 'the category link opens its first page');
});

test('top-level and unknown pages show no tabs', () => {
  const groups = menuFor('admin');
  assert.equal(currentGroup(groups, '/dashboard'), null);
  assert.equal(currentGroup(groups, '/no-such-page'), null);
});

test('exact-match links do not light up on their sub-pages', () => {
  assert.equal(isActive('/students/promote', '/students'), false);
  assert.equal(isActive('/fees/collection/12', '/fees/collection'), true);
});
