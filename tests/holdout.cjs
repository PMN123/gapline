'use strict';
// Independent evaluation. Only evaluate() imports the candidate, after checking the lock.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const evidence = name => path.join(__dirname, '..', 'evidence', name);
const groups = ['ordinary', 'tight', 'bridge', 'reshuffle'];
const seed = 0x26121907, perGroup = 80;

function makeDay(group, state) {
  // Each day owns a seed. Randomness in one day never affects the next one.
  function int(lo, hi) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return lo + Math.floor(state * (hi - lo + 1) / 4294967296);
  }
  const pick = a => a[int(0, a.length - 1)];
  const chance = pct => int(1, 100) <= pct;
  const bridge = group === 'bridge', shuffle = group === 'reshuffle';
  const n = 2 * int(3, 5);
  const nodes = Array.from({length: n}, (_, i) => ({id: 'n' + i}));
  const policy = {
    stepFree: chance(bridge ? 80 : 50), speed: int(40, 92),
    buffer: int(0, 5), closed: []
  };
  const edges = [];
  function link(a, b, kind, outage = 0) {
    const id = 'e' + edges.length;
    edges.push({id, a: nodes[a].id, b: nodes[b].id, kind,
      meters: kind === 'lift' ? int(4, 12) : int(32, 172),
      wait: kind === 'lift' ? int(45, 155) : 0});
    if (chance(outage)) policy.closed.push(id);
  }
  // Inside each connected region the perimeter paths remain usable.
  function ring(start, size) {
    for (let i = 0; i < size; i++) {
      link(start + i, start + (i + 1) % size, pick(['path', 'path', 'ramp']));
      for (let j = i + 2; j < size; j++) {
        if ((i > 0 || j < size - 1) && chance(21)) {
          link(start + i, start + j, pick(['stairs', 'ramp', 'lift', 'path']), 18);
        }
      }
    }
  }
  if (bridge) {
    ring(0, n/2);
    ring(n/2, n/2);
    link(0, n/2, 'stairs');
    link(1, n/2 + 1, 'lift', 65);
  } else ring(0, n);

  const [minGap, maxGap] = {
    ordinary: [7, 22], tight: [-5, 10], bridge: [5, 16], reshuffle: [1, 13]
  }[group];
  const events = [];
  let start = 480;
  const size = int(3, 6);
  for (let i = 0; i < size; i++) {
    const duration = int(30, 65);
    const count = shuffle ? int(2, 4) : int(1, 3);
    const options = Array.from({length: count}, (_, k) => {
      const shift = !k ? 0 : shuffle ? int(-17, 17)*5 : int(-6, 6)*5;
      const time = start + shift;
      return {id:'s'+i+'-'+k, node:pick(nodes).id, start:time, end:time + duration};
    });
    events.push({id:'c'+i, title:'Activity '+i, locked:chance(shuffle ? 12 : 22), options});
    start += duration + int(minGap, maxGap);
  }
  for (let i = events.length - 1; i > 0; i--) {
    const k = int(0, i);
    [events[k], events[i]] = [events[i], events[k]];
  }
  return {nodes, edges, policy, events};
}

const passable = (p,e) => !p.closed.includes(e.id) && !(p.stepFree && e.kind === 'stairs');
const seconds = (p,e) => Math.ceil(60 * e.meters / p.speed) + e.wait;

function oracle(day) {
  // Floyd–Warshall uses only distances. A tie in route geometry is acceptable.
  const {nodes, edges, events, policy} = day;
  const ids = nodes.map(n => n.id);
  const d = ids.map(a => ids.map(b => a === b ? 0 : Infinity));
  for (const edge of edges.filter(e => passable(policy, e))) {
    const a = ids.indexOf(edge.a), b = ids.indexOf(edge.b);
    d[a][b] = d[b][a] = Math.min(d[a][b], seconds(policy, edge));
  }
  for (let k = 0; k < ids.length; k++)
    for (const row of d)
      for (let j = 0; j < ids.length; j++)
        row[j] = Math.min(row[j], row[k] + d[k][j]);

  const radix = events.map(e => e.locked ? 1 : e.options.length);
  const examined = radix.reduce((a,b) => a*b, 1);
  function score(choices) {
    const slots = choices.map((c,i) => events[i].options[c]);
    const order = slots.map((_,i) => i).sort((i,j) => slots[i].start - slots[j].start || i - j);
    const legs = order.slice(1).map((to,i) => {
      const from = order[i];
      const a = slots[from], b = slots[to];
      const gap = 60 * (b.start - a.end);
      const cost = d[ids.indexOf(a.node)][ids.indexOf(b.node)];
      const slack = gap - cost - 60 * policy.buffer;
      return {from, to, gap, cost, a:a.node, b:b.node,
        slack:Number.isFinite(slack) ? slack : null, ok:slack >= 0};
    });
    const broken = legs.some(l => !Number.isFinite(l.cost));
    return {choices, order, legs,
      changes:choices.filter(Boolean).length,
      failures:legs.filter(l => !l.ok).length,
      minSlack:broken ? null : Math.min(...legs.map(l => l.slack)),
      travel:broken ? null : legs.reduce((sum,l) => sum + l.cost, 0)};
  }
  // Independent mixed-radix iteration enumerates every unlocked tuple exactly once.
  const plans = Array.from({length:examined}, (_,index) => {
    const choices = radix.map(r => {
      const digit = index % r;
      index = Math.floor(index / r);
      return digit;
    });
    return score(choices);
  });
  // Choices have one digit each and equal lengths, even when a class is locked.
  function rank(a,b) {
    return a.failures - b.failures || a.changes - b.changes ||
      (b.minSlack ?? -Infinity) - (a.minSlack ?? -Infinity) ||
      (a.travel ?? Infinity) - (b.travel ?? Infinity) ||
      Math.sign(Number(a.choices.join('')) - Number(b.choices.join('')));
  }
  const feasible = plans.filter(p => !p.failures).sort(rank);
  // Simple repair baseline gets the same exact costs. Change any single unlocked
  // event, but commit only a strict reduction in the number of bad transitions.
  let greedy = plans[0];
  while (greedy.failures) {
    const moves = [];
    radix.forEach((r,i) => {
      for (let c = 0; c < r; c++) {
        const next = score(greedy.choices.with(i,c));
        if (next.failures < greedy.failures) moves.push(next);
      }
    });
    if (!moves.length) break;
    greedy = moves.sort(rank)[0];
  }
  return {current:plans[0], feasible, greedy, examined};
}

function verifyPlan(day, actual, expected) {
  for (const key of ['choices','order','changes','failures','minSlack','travel']) {
    assert.deepEqual(actual[key], expected[key], key);
  }
  assert.equal(actual.legs.length, expected.legs.length);
  expected.legs.forEach((leg,i) => {
    const got = actual.legs[i];
    for (const key of ['from','to','gap','slack','ok']) assert.equal(got[key], leg[key], key);
    const route = got.route;
    if (!Number.isFinite(leg.cost)) return assert.equal(route, null);
    assert.equal(route.nodes[0], leg.a);
    assert.equal(route.nodes.at(-1), leg.b);
    assert.equal(route.nodes.length, route.edges.length + 1);
    let time = 0, meters = 0;
    route.edges.forEach((id,j) => {
      const edge = day.edges.find(e => e.id === id);
      assert.ok(edge && passable(day.policy, edge), 'invalid or unavailable edge');
      const u = route.nodes[j], v = route.nodes[j+1];
      assert.ok(edge.a === u && edge.b === v || edge.a === v && edge.b === u);
      time += seconds(day.policy,edge);
      meters += edge.meters;
    });
    assert.equal(time, leg.cost);
    assert.equal(route.seconds, time);
    assert.equal(route.meters, meters);
  });
}

const cases = groups.flatMap((group,g) => Array.from({length:perGroup}, (_,i) => {
  const s = (seed + Math.imul(1 + g * perGroup + i, 0x9e3779b9)) >>> 0;
  return {group, seed:s, day:makeDay(group,s)};
}));
const lock = {
  seed, groups, perGroup, protocolSHA256:hash(fs.readFileSync(__filename)),
  casesSHA256:hash(JSON.stringify(cases))
};

function evaluate() {
  const {solve} = require('../src/solver.js');
  function counters() {
    return {days:0, tuples:0, blockedDays:0, calendarFlags:0, calendarMisses:0,
      disconnectedDays:0, repairableDays:0, jointRepairRequired:0, greedyRepairs:0,
      greedyOptimalRepairs:0, solverRepairs:0, impossibleDays:0, exactDays:0};
  }
  const byGroup = Object.fromEntries(groups.map(g => [g,counters()]));
  const total = counters();
  let firstGreedyMiss = null;
  for (const {group, seed, day} of cases) {
    const {current, feasible, greedy, examined} = oracle(day);
    let output;
    try {
      output = solve(structuredClone(day));
      assert.equal(output.examined, examined);
      assert.equal(output.feasible, feasible.length);
      verifyPlan(day, output.current, current);
      if (feasible.length) verifyPlan(day, output.best, feasible[0]);
      else assert.equal(output.best, null);
      const alternatives = feasible.slice(1,4);
      assert.equal(output.alternatives.length, alternatives.length);
      alternatives.forEach((plan,i) => verifyPlan(day, output.alternatives[i], plan));
    } catch (err) {
      console.error('First difference', {group, seed});
      throw err; // Never issue a passing report after an oracle disagreement.
    }
    const blocked = current.failures > 0;
    const flagged = current.legs.some(l => l.gap < 0);
    const repairable = blocked && feasible.length > 0;
    if (!firstGreedyMiss && repairable && greedy.failures) {
      firstGreedyMiss = {group, seed, day, initialFailures:current.failures,
        greedyChoices:greedy.choices, remainingFailures:greedy.failures,
        optimalChoices:feasible[0].choices, minimumSlackSeconds:feasible[0].minSlack};
    }
    for (const t of [byGroup[group], total]) {
      t.days++;
      t.tuples += examined;
      t.blockedDays += Number(blocked);
      t.calendarFlags += Number(flagged);
      t.calendarMisses += Number(blocked && !flagged);
      t.disconnectedDays += Number(current.travel === null);
      t.repairableDays += Number(repairable);
      t.jointRepairRequired += Number(repairable && feasible[0].changes > 1);
      t.greedyRepairs += Number(repairable && !greedy.failures);
      t.greedyOptimalRepairs += Number(repairable && !greedy.failures &&
        greedy.choices.join() === feasible[0].choices.join());
      t.solverRepairs += Number(repairable && output.best?.failures === 0);
      t.impossibleDays += Number(!feasible.length);
      t.exactDays++;
    }
  }
  return {casesSHA256:lock.casesSHA256, total, byGroup, firstGreedyMiss};
}

const mode = process.argv[2] ?? '--check';
const fixture = evidence('holdout-lock.json');
const results = evidence('holdout.json');
const saveOnce = (file,obj) => fs.writeFileSync(file, JSON.stringify(obj,null,2)+'\n', {flag:'wx'});
if (mode === '--freeze') {
  saveOnce(fixture, {...lock, frozenUTC:new Date().toISOString()});
  console.log(lock);
} else {
  assert.ok(['--check','--record'].includes(mode));
  const {frozenUTC, ...reference} = JSON.parse(fs.readFileSync(fixture,'utf8'));
  assert.deepEqual(lock,reference,'Generator, protocol or corpus changed since freeze');
  const report = evaluate();
  if (mode === '--record') saveOnce(results,report);
  else assert.deepEqual(report,JSON.parse(fs.readFileSync(results,'utf8')));
  console.log(mode, 'PASS', report.total);
}
