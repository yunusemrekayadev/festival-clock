import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPreferences, resolveZone, serializePreferences } from '../src/preferences.js';

const validIds = new Set(['one', 'two']);

test('round-trips normalized selections without restoring removed or repeated IDs', () => {
  const saved = new Set(['one', 'two', 'retired']);
  const normalized = readPreferences(serializePreferences({ saved, zone: 'utc' }), validIds);
  assert.deepEqual(normalized, { zone: 'utc', saved: new Set(['one', 'two']) });
  assert.equal(readPreferences('{"version":1,"saved":["one","one"]}', validIds).saved.size, 1);
});

test('recovers from missing, malformed, unsupported, or partly invalid storage', () => {
  for (const input of [null, '[', '{"version":5}', '{"version":1,"saved":3,"zone":"somewhere"}']) {
    assert.deepEqual(readPreferences(input, validIds), { zone: 'festival', saved: new Set() });
  }
});

test('resolves the selected display zone with a festival fallback', () => {
  assert.equal(resolveZone('festival', 'America/New_York'), 'America/New_York');
  assert.equal(resolveZone('local', 'America/New_York', 'Asia/Tokyo'), 'Asia/Tokyo');
  assert.equal(resolveZone('local', 'America/New_York', ''), 'America/New_York');
  assert.equal(resolveZone('utc', 'America/New_York'), 'UTC');
});
