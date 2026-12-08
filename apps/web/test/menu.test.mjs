import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeGroup, isActive, menuFor } from '../src/lib/menu.js';

test('every titled sidebar section has an icon', () => {
  for (const role of ['superadmin', 'admin', 'principal', 'teacher', 'accountant', 'librarian', 'receptionist', 'transport', 'warden', 'student', 'parent']) {
    for (const g of menuFor(role)) if (g.title) assert.ok(g.icon, `${role}: "${g.title}" has no icon`);
  }
});

test('the section holding the current page is the one that opens', () => {
  const groups = menuFor('admin');
  assert.equal(activeGroup(groups, '/admission'), 'Students');
  assert.equal(activeGroup(groups, '/m/visitors'), 'Front Office');
  assert.equal(activeGroup(groups, '/students/promote'), 'Students');
});

test('top-level and unknown pages open no section', () => {
  const groups = menuFor('admin');
  assert.equal(activeGroup(groups, '/dashboard'), '');
  assert.equal(activeGroup(groups, '/no-such-page'), '');
});

test('exact-match links do not light up on their sub-pages', () => {
  assert.equal(isActive('/students/promote', '/students'), false);
  assert.equal(isActive('/fees/collection/12', '/fees/collection'), true);
});
