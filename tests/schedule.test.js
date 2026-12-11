import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterSessions, findConflicts, parseSchedule, timeRange, zoneLabel } from '../src/schedule.js';

const fixture = JSON.parse(readFileSync(new URL('../src/data/harbor-sound.json', import.meta.url), 'utf8'));
const { sessions, timezone } = parseSchedule(fixture);

test('validates and orders the festival schedule by actual instants', () => {
  assert.equal(sessions.length, 21);
  assert.equal(sessions[0].title, 'Maya Vale');
  const unsorted = parseSchedule({ ...fixture, sessions: [...fixture.sessions].reverse() });
  assert.deepEqual(unsorted.sessions, sessions);

  const sample = fixture.sessions[0];
  for (const broken of [
    null, { ...fixture, days: [] }, { ...fixture, timezone: 'Invalid/Zone' },
    { ...fixture, days: [{ ...fixture.days[0], id: '2027-06-31' }] },
    { ...fixture, stages: [{ ...fixture.stages[0], id: 'two spaces' }] },
    { ...fixture, stages: [fixture.stages[0], fixture.stages[0]] },
    { ...fixture, sessions: [sample, sample] },
  ]) assert.throws(() => parseSchedule(broken));
  for (const field of [
    { day: '2027-06-13' }, { stage: 'missing' }, { start: '2027-06-11T18:00:00-04:00' },
    { start: '2027-06-11T25:00:00Z' }, { end: sample.start }, { title: '<'.repeat(125) },
  ]) assert.throws(() => parseSchedule({ ...fixture, sessions: [{ ...sample, ...field }] }));
});

test('combines independent day, stage, and accent-insensitive search terms', () => {
  const filtered = filterSessions(sessions, { day: '2027-06-11', stage: 'deck', query: 'ÉLECTRONIC sunset' });
  assert.deepEqual(filtered.map(({ id }) => id), ['soft-signals']);
  assert.equal(filterSessions(sessions, { day: '2027-06-12', query: '  ' }).length, 7);
  assert.deepEqual(filterSessions(sessions, { day: '2027-06-12', query: 'Maya' }), []);
});

test('detects inclusive starts and exclusive ends, even across the calendar boundary', () => {
  const times = [
    { id: 'a', startsAt: 0, endsAt: 15 },
    { id: 'b', startsAt: 15, endsAt: 20 },
    { id: 'c', startsAt: 12, endsAt: 20 },
    { id: 'd', startsAt: 20, endsAt: 60 },
  ];
  const conflicts = findConflicts(times);
  assert.deepEqual(conflicts.get('a'), ['c']);
  assert.deepEqual(conflicts.get('b'), ['c']);
  assert.equal(conflicts.has('d'), false);
  assert.deepEqual([...findConflicts([])], []);
  const late = sessions.find(({ id }) => id === 'lantern-mix');
  const midnight = { id: 'after-midnight', startsAt: Date.parse('2027-06-13T04:10:00Z'), endsAt: Date.parse('2027-06-13T04:30:00Z') };
  assert.deepEqual(findConflicts([late, midnight]).get(late.id), [midnight.id]);
});

test('formats the same instant in festival, local, and UTC zones with shifted calendar dates', () => {
  const first = sessions[0];
  assert.deepEqual(timeRange(first, timezone),
    { start: '6:00 PM', end: '6:50 PM', startDay: null, endDay: null });
  assert.equal(zoneLabel(timezone, first.startsAt), 'EDT');
  assert.equal(timeRange(first, 'UTC').start, '10:00 PM');
  assert.deepEqual(timeRange(first, 'Europe/Istanbul'),
    { start: '1:00 AM', end: '1:50 AM', startDay: 'Sat, Jun 12', endDay: null });
  const late = sessions.find(({ id }) => id === 'lantern-mix');
  assert.deepEqual(timeRange(late, timezone),
    { start: '11:30 PM', end: '12:20 AM', startDay: 'Sat, Jun 12', endDay: 'Sun, Jun 13' });
  assert.equal(zoneLabel(timezone, Date.parse('2027-01-01T00:00:00Z')), 'EST');
});
