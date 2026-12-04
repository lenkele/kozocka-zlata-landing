import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isPastPerformance, selectAfisha } from '../lib/afisha';

const now = new Date('2026-11-21T10:00:00Z'); // Noon in Israel.
const past = Array.from({ length: 12 }, (_, index) => ({ id: `past-${index + 1}`, dateIso: `2026-11-${String(index + 1).padStart(2, '0')}`, time: '18:00' }));
const future = Array.from({ length: 12 }, (_, index) => ({ id: `future-${index + 1}`, dateIso: `2026-12-${String(index + 1).padStart(2, '0')}`, time: '18:00' }));
const ids = (rows: { id: string }[]) => rows.map((row) => row.id);

test('when there are no future performances, show the eight most recent past ones', () => {
  const result = selectAfisha(past, now);
  assert.deepEqual(result.upcoming, []);
  assert.equal(result.pastKind, 'recent');
  assert.deepEqual(ids(result.past), ['past-12', 'past-11', 'past-10', 'past-9', 'past-8', 'past-7', 'past-6', 'past-5']);
});

test('three upcoming performances are followed by five most recent past ones', () => {
  const result = selectAfisha([...past, ...future.slice(0, 3)].reverse(), now);
  assert.deepEqual(ids(result.upcoming), ['future-1', 'future-2', 'future-3']);
  assert.deepEqual(ids(result.past), ['past-12', 'past-11', 'past-10', 'past-9', 'past-8']);
});

test('eight or more upcoming performances are all shown without past padding', () => {
  for (const count of [8, 9, 12]) {
    const result = selectAfisha([...past, ...future.slice(0, count)].reverse(), now);
    assert.deepEqual(result.upcoming, future.slice(0, count));
    assert.deepEqual(result.past, []);
  }
});

test('fewer than eight records show all available records without inventing duplicates', () => {
  const empty = selectAfisha([], now);
  assert.equal(empty.upcoming.length + empty.past.length, 0);
  const small = selectAfisha([...past.slice(0, 2), ...future.slice(0, 2)], now);
  assert.equal(small.upcoming.length + small.past.length, 4);
});

test('past performances older than half a year are not used as padding', () => {
  const lastWinter = [{ id: 'old', dateIso: '2025-12-20', time: '18:00' }, { id: 'edge', dateIso: '2026-05-25', time: '18:00' }];
  const result = selectAfisha([...lastWinter, ...future.slice(0, 2)], now);
  assert.deepEqual(ids(result.upcoming), ['future-1', 'future-2']);
  assert.deepEqual(ids(result.past), ['edge']);
  assert.equal(result.pastKind, 'recent');
});

test('with nothing upcoming and nothing recent, the last season is shown (four most recent)', () => {
  const lastSeason = Array.from({ length: 6 }, (_, index) => ({ id: `winter-${index + 1}`, dateIso: `2025-12-${String(index + 10)}`, time: '18:00' }));
  const result = selectAfisha(lastSeason, now);
  assert.deepEqual(result.upcoming, []);
  assert.equal(result.pastKind, 'season');
  assert.deepEqual(ids(result.past), ['winter-6', 'winter-5', 'winter-4', 'winter-3']);
});

test('old performances do not appear once there is an upcoming one', () => {
  const result = selectAfisha([{ id: 'old', dateIso: '2025-12-20', time: '18:00' }, future[0]], now);
  assert.deepEqual(ids(result.upcoming), ['future-1']);
  assert.deepEqual(result.past, []);
});

test('same-day performances are classified by their time in Israel', () => {
  assert.equal(isPastPerformance({ dateIso: '2026-11-21', time: '11:59' }, now), true);
  assert.equal(isPastPerformance({ dateIso: '2026-11-21', time: '18:00' }, now), false);
  assert.equal(isPastPerformance({ dateIso: '2026-11-21', time: '' }, now), false);
  const summerMidnight = new Date('2026-07-01T21:30:00Z'); // July 2, 00:30, daylight saving time.
  assert.equal(isPastPerformance({ dateIso: '2026-07-01', time: '23:45' }, summerMidnight), true);
  assert.equal(isPastPerformance({ dateIso: '2026-07-02', time: '0:45' }, summerMidnight), false);
});

test('invalid dates are excluded and the source list is not modified', () => {
  const rows = [...future.slice(0, 2), ...past.slice(0, 2), { id: 'invalid', dateIso: '', time: '18:00' }];
  const original = structuredClone(rows);
  const result = selectAfisha(rows, now);
  assert.deepEqual(rows, original);
  assert.equal(result.upcoming.length + result.past.length, 4);
});

test('published history immediately supplies the correct eight most recent performances', () => {
  const published = JSON.parse(readFileSync(new URL('./fixtures/published-schedule.json', import.meta.url), 'utf8')) as { id: string; dateIso: string; time: string }[];
  assert.equal(published.length, 27);
  const result = selectAfisha(published, now);
  assert.deepEqual([...ids(result.upcoming), ...ids(result.past)], [
    'marita:20261029-1800', 'marita:20261028-1800', 'marita:20261027-1800',
    'marita:20261024-1800', 'marita:20261023-1500', 'marita:20261021-1800',
    'gefilte-lid:20260627-1830', 'gefilte-lid:20260623-1800',
  ]);
});
