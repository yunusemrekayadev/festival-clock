import { test } from 'node:test';
import assert from 'node:assert/strict';
import { oppositeTheme, readTheme, resolveTheme } from '../src/theme.js';

test('follows the system theme until a valid choice is stored', () => {
  assert.equal(resolveTheme(null, true), 'dark');
  assert.equal(resolveTheme(null, false), 'light');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('sepia', true), 'dark');
  assert.equal(readTheme(undefined), null);
});

test('toggles between light and dark', () => {
  assert.equal(oppositeTheme('light'), 'dark');
  assert.equal(oppositeTheme('dark'), 'light');
});
