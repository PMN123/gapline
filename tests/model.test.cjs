const test = require('node:test'),
  assert = require('node:assert/strict');
const { parse, example, apply, duration, clock } = require('../src/model.js');
const { solve, assess } = require('../src/solver.js');
const round = (d) => parse(JSON.stringify(d));
test('the ten-minute example has two feasible choices and the less rushed wins', () => {
  const d = example(),
    before = structuredClone(d);
  const { current, best, examined, feasible, alternatives } = solve(d);
  assert.deepEqual([current.legs[0].slack, examined, feasible], [-150, 6, 2]);
  assert.deepEqual(best.choices, [0, 2, 0, 0]);
  assert.equal(best.minSlack, 245);
  assert.equal(alternatives[0].minSlack, 180);
  const fixed = round(apply(d, best));
  assert.equal(assess(fixed).failures, 0);
  assert.deepEqual(d, before);
  assert.equal(fixed.events[1].options[1].node, 'east');
});
test('chain day requires two simultaneous swaps', () => {
  const d = round(example('chain'));
  assert.equal(assess(d, [0, 1, 0, 0]).failures, 1);
  assert.equal(assess(d, [0, 0, 1, 0]).failures, 1);
  assert.equal(solve(d).best.changes, 2);
});
test('an outage can defeat every allowed choice until a lock is released', () => {
  const d = round(example('closed'));
  assert.equal(solve(d).best, null);
  assert.equal(assess(d).legs[0].slack, -115);
  d.events[1].locked = false;
  assert.equal(solve(d).best.changes, 1);
});
test('the demo rebuilds geometry locally on import', () => {
  const d = example();
  d.edges[0].meters = 1;
  d.nodes[1].name = 'invented';
  d.secret = 'unused';
  assert.deepEqual(round(d), example());
});
test('personal paths can combine, unknown links can block travel, cursor labels are stable', () => {
  const d = example('custom');
  d.nodes = ['a', 'b', 'c'].map((id) => ({ id, name: id }));
  d.edges = ['ab', 'bc'].map((id) => ({
    id,
    name: id,
    a: id[0],
    b: id[1],
    wait: 300,
    meters: 0,
    kind: 'path',
  }));
  d.events = ['a', 'c'].map((id, k) => ({
    id,
    title: id,
    locked: false,
    options: [{ id, node: id, start: 540 + 60 * k, end: 588 + 60 * k }],
  }));
  assert.deepEqual(round(d), d);
  assert.equal(solve(d).current.minSlack, 0);
  d.policy.closed.push('bc');
  assert.equal(solve(round(d)).best, null);
  assert.equal(duration(150), '2m 30s');
  assert.equal(clock(25), '00:25');
});
test('malformed plans fail before use', () => {
  for (const corrupt of [
    (d) => d.version++,
    (d) => (d.events[0].options[0].end = 1440),
    (d) => d.events[0].options.push(d.events[0].options[0]),
    (d) => (d.events[0].options[0].node = 'nowhere'),
    (d) => (d.events[0].options[0].start = -5),
    (d) => (d.name = ' '),
    (d) => (d.name = 'bad\nname'),
    (d) => (d.policy.closed = ['lift', 'lift']),
    (d) => (d.policy.speed = 0),
    (d) => (d.events[1].id = d.events[2].id),
    (d) => (d.events[0].title = 'x'.repeat(49)),
  ]) {
    const d = example();
    corrupt(d);
    assert.throws(() => round(d));
  }
});
test('custom inputs enforce stable IDs and equal-time two-way paths', () => {
  const d = example('custom');
  d.nodes = ['a', 'b'].map((id) => ({ id, name: id }));
  d.edges = [{ id: 'ab', name: 'ab', a: 'a', b: 'b', meters: 0, kind: 'stairs', wait: 300 }];
  for (const corrupt of [
    (d) => (d.nodes[0].id = 'a" onclick="'),
    (d) => (d.nodes[1].name = 'A'),
    (d) => (d.edges[0].wait = null),
    (d) => (d.edges[0].wait = 61),
    (d) => (d.edges[0].b = 'a'),
    (d) => (d.edges[0].meters = 1),
    (d) => d.edges.push({ ...d.edges[0], id: 'ba', a: 'b', b: 'a' }),
  ]) {
    const bad = structuredClone(d);
    corrupt(bad);
    assert.throws(() => round(bad));
  }
});
test('what-if outages simulate exactly one extra closure with no mutation', () => {
  const { outages } = require('../src/model.js');
  const d = example(),
    pristine = structuredClone(d);
  const checks = outages(d, 0);
  assert.deepEqual(
    checks.map((c) => c.id),
    ['walk', 'lift', 'north', 'lab'],
  );
  assert.equal(checks[1].extra, 265);
  assert.equal(checks[1].leg.slack, -415);
  assert.equal(checks[3].leg.route, null);
  assert.equal(checks[3].newFailures, 1);
  assert.equal(checks[3].failures, 2);
  for (const c of checks) {
    const closed = structuredClone(d);
    closed.policy.closed.push(c.id);
    const ref = assess(closed);
    assert.deepEqual(c.leg, ref.legs[0]);
    assert.equal(c.failures, ref.failures);
  }
  assert.deepEqual(d, pristine);
  d.policy.closed = ['lab'];
  assert.deepEqual(outages(d, 0), []);
  assert.deepEqual(outages(d, 45), []);
});
test('parallel stairs and step-free paths can have distinct closures and times', () => {
  const { outages } = require('../src/model.js');
  const d = example('custom');
  d.nodes = ['a', 'b'].map((id) => ({ id, name: id }));
  d.edges = ['path', 'stairs'].map((kind, i) => ({
    id: kind,
    a: i ? 'b' : 'a',
    b: i ? 'a' : 'b',
    name: kind,
    meters: 0,
    kind,
    wait: i ? 180 : 720,
  }));
  d.events = d.nodes.map(({ id }, k) => ({
    id,
    title: id,
    locked: false,
    options: [{ id, node: id, start: 540 + 60 * k, end: 590 + 60 * k }],
  }));
  assert.equal(assess(round(d)).minSlack, -240);
  d.policy.stepFree = false;
  assert.equal(assess(round(d)).minSlack, 300);
  assert.equal(outages(d, 0)[0].extra, 540);
  d.policy.closed = ['stairs'];
  assert.equal(assess(round(d)).minSlack, -240);
  d.policy.closed.push('path');
  assert.equal(assess(round(d)).minSlack, null);
  d.edges[1].kind = 'path';
  assert.throws(() => round(d), /at most one/i);
});
test('time estimates show exact seconds and preserve next-day rollover', () => {
  const { readyAt } = require('../src/model.js');
  assert.equal(readyAt(590, 750), '10:02:30');
  assert.equal(readyAt(590, 600), '10:00');
  assert.equal(readyAt(1439, 91), '00:00:31 (+1d)');
  assert.equal(readyAt(0, 0), '00:00');
});
