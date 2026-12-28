'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { route, assess, solve } = require('../src/solver.js');

function campus() {
  return {
    nodes: ['A', 'B', 'C', 'D'].map((id) => ({ id })),
    edges: [
      { id: 'short', a: 'A', b: 'B', kind: 'stairs', meters: 12 },
      { id: 'up', a: 'A', b: 'B', kind: 'lift', meters: 0, wait: 80 },
      { id: 'arc', a: 'A', b: 'C', kind: 'ramp', meters: 60 },
      { id: 'back', a: 'B', b: 'C', kind: 'path', meters: 60 },
    ],
    policy: { stepFree: true, speed: 60, buffer: 0, closed: [] },
    events: [],
  };
}

function slot(id, ...times) {
  return {
    id,
    title: 'Session ' + id,
    locked: false,
    options: times.map(([node, start, end], i) => ({ id: i, node, start, end })),
  };
}

test('stairs, lift, detour, then no path as conditions change', () => {
  const map = campus();
  map.policy.stepFree = false;
  assert.deepEqual(route(map, 'B', 'A'), {
    nodes: ['B', 'A'],
    edges: ['short'],
    seconds: 12,
    meters: 12,
  });
  map.policy.stepFree = true;
  assert.deepEqual(route(map, 'A', 'B'), {
    nodes: ['A', 'B'],
    edges: ['up'],
    seconds: 80,
    meters: 0,
  });
  map.policy.closed = ['up'];
  assert.deepEqual(route(map, 'A', 'B'), {
    nodes: ['A', 'C', 'B'],
    edges: ['arc', 'back'],
    seconds: 120,
    meters: 120,
  });
  map.policy.closed.push('back');
  assert.equal(route(map, 'A', 'B'), null);
  assert.equal(route(map, 'B', 'A'), null);
});

test('round each edge up and charge the wait in seconds, once', () => {
  const map = campus();
  map.policy.closed = ['up'];
  map.policy.speed = 110;
  map.edges[2].meters = 2;
  map.edges[3].meters = 2;
  map.edges[2].wait = 9;
  assert.equal(route(map, 'B', 'A').seconds, 2 + 2 + 9);
});

test('a slower lift loses to an open ramp, even though it is shorter', () => {
  const map = campus();
  map.edges[1].wait = 121;
  assert.deepEqual(route(map, 'A', 'B').edges, ['arc', 'back']);
});

test('zero-cost loop is harmless, and an isolated node can reach itself', () => {
  const map = campus();
  map.edges.forEach((edge) => {
    edge.wait = 0;
    edge.meters = 0;
  });
  map.edges.push({ id: 'loop', a: 'B', b: 'B', kind: 'path', meters: 0 });
  assert.deepEqual(route(map, 'A', 'B').edges, ['up']);
  assert.deepEqual(route(map, 'D', 'D'), { nodes: ['D'], edges: [], seconds: 0, meters: 0 });
});

test('the arrival buffer is charged even at the same location; exact fit passes', () => {
  const map = campus();
  map.policy.buffer = 1;
  map.events = [slot('last', ['C', 20, 21]), slot('first', ['A', 0, 10]), slot('middle', ['A', 11, 18])];
  const day = assess(map);
  assert.deepEqual(day.order, [1, 2, 0]);
  assert.deepEqual(
    day.legs.map((l) => [l.from, l.to, l.gap, l.slack, l.ok]),
    [
      [1, 2, 60, 0, true],
      [2, 0, 120, 0, true],
    ],
  );
  assert.equal(day.travel, 60);
  assert.equal(day.minSlack, 0);
  map.edges[2].wait = 1;
  assert.equal(assess(map).minSlack, -1);
  assert.equal(solve(map).best, null);
});

test('overlap and unreachable are separate failures, no partial travel total', () => {
  const map = campus();
  map.events = [
    slot('early', ['A', 15, 35]),
    slot('same', ['B', 15, 30]),
    slot('remote', ['D', 40, 1440]),
  ];
  const { current, best, examined, feasible, alternatives } = solve(map);
  assert.deepEqual(current.order, [0, 1, 2]);
  assert.deepEqual(
    current.legs.map((l) => [l.gap, l.slack, l.ok]),
    [
      [-1200, -1280, false],
      [600, null, false],
    ],
  );
  assert.equal(current.failures, 2);
  assert.equal(current.legs[1].route, null);
  assert.equal(current.travel, null);
  assert.equal(current.minSlack, null);
  assert.deepEqual([best, examined, feasible, alternatives], [null, 1, 0, []]);
});

test('fixing one conflict can cause another; a later section can reorder the day', () => {
  const map = campus();
  map.events = [
    slot('studio', ['A', 0, 10]),
    slot('lab', ['B', 11, 14], ['B', 12, 16], ['B', 24, 28]),
    slot('meal', ['C', 16, 22]),
  ];
  const original = structuredClone(map);
  assert.deepEqual(
    assess(map).legs.map((l) => l.ok),
    [false, true],
  );
  assert.deepEqual(
    assess(map, [0, 1, 0]).legs.map((l) => l.ok),
    [true, false],
  );
  const result = solve(map);
  assert.deepEqual(result.best.choices, [0, 2, 0]);
  assert.deepEqual(result.best.order, [0, 2, 1]);
  assert.deepEqual([result.examined, result.feasible], [3, 1]);
  assert.deepEqual(result.best, assess(map, [0, 2, 0]));
  assert.deepEqual(map, original);
  map.events[1].locked = true;
  assert.equal(solve(map).examined, 1);
  assert.equal(solve(map).best, null);
  assert.throws(() => assess(map, [0, 2, 0]), /locked/);
});

test('rank by fewest changes, widest minimum slack, then least travel', () => {
  const map = campus();
  map.policy.closed = ['up'];
  map.events = [
    slot('fixed', ['A', 0, 1]),
    slot('choice', ['B', 1, 10], ['A', 3, 10], ['B', 6, 10], ['C', 5, 10]),
    slot('end', ['C', 20, 21], ['A', 45, 46]),
  ];
  const { best, alternatives, examined, feasible } = solve(map);
  assert.deepEqual([examined, feasible], [8, 6]);
  assert.deepEqual(
    [best, ...alternatives].map((p) => [p.choices, p.changes, p.minSlack, p.travel]),
    [
      [[0, 3, 0], 1, 180, 60],
      [[0, 2, 0], 1, 180, 180],
      [[0, 1, 0], 1, 120, 60],
      [[0, 3, 1], 2, 180, 120],
    ],
  );
});

test('a valid plan can require changing two sections at once', () => {
  const map = campus();
  map.events = [
    slot('one', ['A', 0, 10]),
    slot('two', ['B', 10, 18], ['B', 12, 20]),
    slot('three', ['C', 19, 25], ['C', 21, 27]),
  ];
  const { best, feasible, examined } = solve(map);
  assert.deepEqual(best.choices, [0, 1, 1]);
  assert.equal(best.minSlack, 0);
  assert.deepEqual([examined, feasible], [4, 1]);
});

test('final tie-break is lexicographic and feasible current plan always wins', () => {
  const map = campus();
  map.events = [
    slot('one', ['A', 0, 1], ['A', 0, 1]),
    slot('two', ['A', 2, 3], ['A', 2, 3]),
    slot('three', ['A', 4, 5], ['A', 4, 5]),
  ];
  const { current, best, alternatives, feasible } = solve(map);
  assert.equal(feasible, 8);
  assert.deepEqual(current, best);
  assert.deepEqual(
    alternatives.map((p) => p.choices),
    [
      [0, 0, 1],
      [0, 1, 0],
      [1, 0, 0],
    ],
  );
});

test('the eight-by-four limit examines each day and retains just four plans', () => {
  const map = campus();
  map.events = Array.from({ length: 8 }, (_, i) =>
    slot(i, ...['A', 'B', 'C', 'A'].map((node) => [node, i * 10, i * 10 + 5])),
  );
  const { best, alternatives, examined, feasible } = solve(map);
  assert.deepEqual([examined, feasible], [65536, 65536]);
  assert.equal(alternatives.length, 3);
  assert.equal(best.changes, 0);
});

test('empty day and one meeting require no travel', () => {
  const map = campus();
  const result = solve(map);
  assert.deepEqual(result.best, {
    choices: [],
    order: [],
    legs: [],
    changes: 0,
    failures: 0,
    minSlack: null,
    travel: 0,
  });
  assert.deepEqual([result.examined, result.feasible], [1, 1]);
  map.events = [slot('only', ['D', 0, 1440], ['A', 1, 2])];
  const single = solve(map);
  assert.equal(single.best.minSlack, null);
  assert.equal(single.best.travel, 0);
  assert.equal(single.alternatives[0].changes, 1);
});

test('reject invalid measurements, structure, identifiers and search sizes', () => {
  const invalid = [
    [(m) => m.nodes.push({ id: 'A' }), /Duplicate/],
    [(m) => m.nodes.push({ id: ' ' }), /invalid ID/],
    [(m) => (m.edges[0].b = 'X'), /endpoint/],
    [(m) => (m.edges[0].kind = 'closed'), /kind/],
    [(m) => (m.edges[0].meters = -1), /distance/],
    [(m) => (m.edges[1].wait = 1.5), /wait/],
    [(m) => (m.policy.closed = ['unknown']), /closed edge/],
    [(m) => (m.policy.speed = 0), /Speed/],
    [(m) => (m.policy.speed = 121), /Speed/],
    [(m) => (m.policy.buffer = 31), /Buffer/],
    [(m) => (m.policy.stepFree = 'no'), /stepFree/],
    [(m) => (m.events[0].options = []), /options/],
    [(m) => (m.events[0].options[0].end = 1441), /End/],
    [(m) => (m.events[0].options[0].end = 1), /after start/],
    [(m) => (m.events[0].options[0].node = 'X'), /location/],
    [(m) => m.events[0].options.push({ ...m.events[0].options[0] }), /Duplicate/],
    [(m) => (m.events[0].options.length = 5), /options/],
    [(m) => (m.events.length = 9), /events/],
    [(m) => (m.nodes.length = 257), /nodes/],
    [(m) => (m.edges.length = 1025), /edges/],
  ];
  for (const [corrupt, message] of invalid) {
    const map = campus();
    map.events = [slot('one', ['A', 1, 2])];
    corrupt(map);
    assert.throws(() => solve(map), message, corrupt.toString());
  }
  assert.throws(() => route(campus(), 'A', 'missing'), /location/);
  assert.throws(() => assess(campus(), [0]), /one option/);
  const map = campus();
  map.events = [slot('one', ['A', 1, 2])];
  assert.throws(() => assess(map, [1]), /index/);
});

test('works as a classic script in a plain global environment', () => {
  const vm = require('node:vm');
  const fs = require('node:fs');
  const context = {};
  const source = fs.readFileSync(require.resolve('../src/solver.js'), 'utf8');
  vm.runInNewContext(source, context);
  assert.equal(context.GapSolver.route(campus(), 'A', 'B').seconds, 80);
});
