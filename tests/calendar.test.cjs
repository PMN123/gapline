'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ics } = require('../src/calendar.js');
const { example, apply } = require('../src/model.js');
const solver = require('../src/solver.js');

const date = '2028-02-29';
const stamp = new Date('2026-12-26T13:02:01.555-08:00');

function repaired() {
  const day = example();
  return apply(day, solver.solve(day).best);
}

function custom() {
  const day = example('custom');
  day.nodes = [
    { id: 'one', name: 'West Hall' },
    { id: 'two', name: 'South Hall' },
  ];
  day.edges = [{ id: 'walk', name: 'Greenway', kind: 'path', a: 'one', b: 'two', meters: 0, wait: 300 }];
  // Input order deliberately differs from chronological order.
  day.events = [
    {
      id: 'b',
      title: 'Recitation',
      locked: true,
      options: [{ id: 1, node: 'two', start: 720, end: 755 }],
    },
    { id: 'a', title: 'Lecture', locked: true, options: [{ id: 2, node: 'one', start: 600, end: 660 }] },
  ];
  return day;
}

function blocks(text) {
  assert.equal(text.endsWith('END:VCALENDAR\r\n'), true);
  assert.doesNotMatch(text.replaceAll('\r\n', ''), /[\n\r]/);
  for (const line of text.split('\r\n')) assert.ok(Buffer.byteLength(line, 'utf8') <= 75);
  const unfolded = text.replace(/\r\n /g, '');
  return Array.from(unfolded.matchAll(/BEGIN:VEVENT\r\n(.*?)\r\nEND:VEVENT/gs), (m) => {
    const fields = {};
    for (const line of m[1].split('\r\n')) {
      const colon = line.indexOf(':');
      assert.ok(colon > 0);
      const name = line.slice(0, colon);
      assert.equal(Object.hasOwn(fields, name), false, 'duplicate field ' + name);
      fields[name] = line.slice(colon + 1);
    }
    return fields;
  });
}

test('the applied Alder day has class blocks and second-accurate estimated transfers', () => {
  const day = repaired();
  const before = structuredClone(day);
  const file = ics(day, date, stamp);
  const events = blocks(file);
  assert.equal(events.length, 7);
  assert.deepEqual(
    events.slice(0, 3).map((e) => [e.SUMMARY, e.DTSTART, e.DTEND]),
    [
      ['Linear Algebra', '20280229T090000', '20280229T095000'],
      ['Estimated transfer to Commons', '20280229T095000', '20280229T095455'],
      ['Materials Lab', '20280229T100000', '20280229T105000'],
    ],
  );
  for (const block of events) {
    assert.equal(block.DTSTAMP, '20261226T210201Z');
    assert.equal(block.CLASS, 'PRIVATE');
    assert.equal(block.TRANSP, 'OPAQUE');
    assert.match(block.DESCRIPTION, /Fictional Alder demo campus/);
    assert.match(block.LOCATION, /demo campus/);
  }
  assert.match(events[1].DESCRIPTION, /Birch Hall → Commons/);
  assert.match(events[1].DESCRIPTION, /Colonnade/);
  assert.match(events[1].DESCRIPTION, /2 min 55 sec/);
  assert.match(events[1].DESCRIPTION, /2 min arrival buffer/);
  assert.doesNotMatch(file, /VALARM|ATTENDEE|ORGANIZER|METHOD:|TZID=/);
  assert.deepEqual(day, before);
});

test('custom plan is chronological with route notes, free time and no fictional label', () => {
  const events = blocks(ics(custom(), date));
  assert.deepEqual(
    events.map((e) => e.SUMMARY),
    ['Lecture', 'Estimated transfer to South Hall', 'Recitation'],
  );
  assert.equal(events[1].DTSTART, '20280229T110000');
  assert.equal(events[1].DTEND, '20280229T110700');
  assert.match(events[1].DESCRIPTION, /West Hall → South Hall/);
  assert.match(events[1].DESCRIPTION, /Greenway/);
  for (const event of events) {
    assert.match(event.DESCRIPTION, /Personal map with estimated times/);
    assert.doesNotMatch(event.DESCRIPTION, /demo campus/);
  }
});

test('a same-place arrival buffer is reserved, zero-length transfers are skipped', () => {
  const day = custom();
  day.events[0].options[0].node = 'one';
  const events = blocks(ics(day, date));
  assert.equal(events[1].SUMMARY, 'Arrival buffer at West Hall');
  assert.equal(events[1].DTEND, '20280229T110200');
  day.policy.buffer = 0;
  assert.equal(blocks(ics(day, date)).length, 2);
});

test('single late class uses next-day midnight and no phantom transfer', () => {
  const day = custom();
  day.events.pop();
  day.events[0].options[0].end = 1440;
  const events = blocks(ics(day, '2027-12-31'));
  assert.equal(events.length, 1);
  assert.equal(events[0].DTEND, '20280101T000000');
});

test('no empty plan, unresolved conflict or unavailable route can be exported', () => {
  assert.throws(() => ics(example('empty'), date), /at least one class/);
  assert.throws(() => ics(example(), date), /conflict/); // There is a fix, but it is unapplied.
  const day = custom();
  day.policy.closed = ['walk'];
  assert.throws(() => ics(day, date), /conflict/);
});

test('reject invalid or normalized dates and non-Date stamps', () => {
  for (const value of [
    null,
    '2027-02-29',
    '0000-01-01',
    '2027-2-2',
    '2027-13-01',
    '2027-01-01T00:00Z',
    '2027-01-01\r\nBEGIN:VALARM',
    '2027-04-31',
  ]) {
    assert.throws(() => ics(custom(), value), /valid date/);
  }
  assert.throws(() => ics(custom(), date, new Date('invalid')), /timestamp/);
  assert.throws(() => ics(custom(), date, '2026-12-26'), TypeError);
});

test('folds UTF-8 safely and escapes property injection, punctuation and backslashes', () => {
  const day = custom();
  const unicode = '🧭地图ø'.repeat(40);
  day.events[1].title = unicode + ', x;y\\z\r\nATTENDEE:untrusted';
  day.nodes[1].name = 'Hall\nBEGIN:VEVENT';
  day.edges[0].name = 'Path\rEND:VCALENDAR';
  const text = ics(day, date);
  const events = blocks(Buffer.from(text, 'utf8').toString('utf8'));
  assert.equal(events.length, 3);
  assert.equal(events[0].SUMMARY, unicode + '\\, x\\;y\\\\z\\nATTENDEE:untrusted');
  assert.equal(events[2].LOCATION, 'Hall\\nBEGIN:VEVENT');
  assert.ok(events[1].DESCRIPTION.includes('Path\\nEND:VCALENDAR'));
  assert.doesNotMatch(text, /\r\nATTENDEE:/);
});

test('opaque UIDs are unique even if the supplied event IDs contain unsafe text', () => {
  const day = custom();
  day.events[1].id = 'identifier-leak\nBEGIN:VALARM';
  const file = ics(day, date, stamp);
  const uids = blocks(file).map((e) => e.UID);
  assert.equal(new Set(uids).size, 3);
  assert.doesNotMatch(file, /identifier-leak|VALARM/);
  for (const uid of uids) assert.match(uid, /^[a-f0-9]{32}-(class|transfer)-\d+@gapline\.invalid$/);
  assert.notEqual(blocks(ics(day, date, stamp))[0].UID, uids[0]);
});

test('the browser script works with GapSolver and Web Crypto', () => {
  const vm = require('node:vm');
  const fs = require('node:fs');
  const context = { GapSolver: solver, crypto: require('node:crypto').webcrypto };
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/calendar.js'), 'utf8'), context);
  assert.equal(blocks(context.GapCalendar.ics(custom(), date, stamp)).length, 3);
});
