// One-day timetable and campus model. No network, storage, or clock reads.
// Units: options use minutes after midnight. Every duration in a result is
// integer seconds. This lets a zero-second margin count as exactly on time.
(function (root) {
  'use strict';

  function check(condition, message) {
    if (!condition) throw new TypeError(message);
  }

  function integer(value, min, max, name) {
    check(
      Number.isInteger(value) && value >= min && value <= max,
      `${name} must be a whole number from ${min} to ${max}`,
    );
  }

  function indexed(entries, min, max, name) {
    check(
      Array.isArray(entries) && entries.length >= min && entries.length <= max,
      `Expected ${min}–${max} ${name}`,
    );
    const ids = new Set();
    for (const item of entries) {
      const id = item?.id;
      check(
        Number.isSafeInteger(id) || (typeof id === 'string' && id.trim()),
        `Missing or invalid ID in ${name}`,
      );
      check(!ids.has(id), `Duplicate ID in ${name}`);
      ids.add(id);
    }
    return ids;
  }

  function prepare(input) {
    check(input && typeof input === 'object', 'Expected a campus and timetable');
    const { nodes, edges, policy, events } = input;
    const nodeIds = indexed(nodes, 1, 256, 'nodes');
    const edgeIds = indexed(edges, 0, 1024, 'edges');
    indexed(events, 0, 8, 'events');
    check(typeof policy?.stepFree === 'boolean', 'Expected a stepFree boolean');
    integer(policy.speed, 20, 120, 'Speed (m/min)');
    integer(policy.buffer, 0, 30, 'Buffer (minutes)');
    check(
      Array.isArray(policy.closed) && policy.closed.length <= 1024,
      'Expected a list of closed paths',
    );
    const closed = new Set(policy.closed);
    for (const id of closed) check(edgeIds.has(id), 'Unknown closed edge');

    // Filter before finding routes. An inaccessible shortcut must never
    // compete with an open detour, even for an already late transition.
    const graph = new Map();
    for (const id of nodeIds) graph.set(id, []);
    for (const { id, a, b, kind, meters, wait = 0 } of edges) {
      check(graph.has(a) && graph.has(b), 'Unknown edge endpoint');
      check(['path', 'stairs', 'lift', 'ramp'].includes(kind), 'Unknown edge kind');
      integer(meters, 0, 1_000_000, 'Edge distance');
      integer(wait, 0, 1_000_000, 'Edge wait');
      if (closed.has(id) || (policy.stepFree && kind === 'stairs')) continue;
      const seconds = Math.ceil((60 * meters) / policy.speed) + wait;
      graph.get(a).push({ id, to: b, meters, seconds });
      graph.get(b).push({ id, to: a, meters, seconds });
    }
    for (const event of events) {
      check(typeof event.title === 'string' && event.title.trim(), 'Missing event title');
      check(typeof event.locked === 'boolean', 'Expected a locked boolean');
      indexed(event.options, 1, 4, 'options per event');
      for (const { node, start, end } of event.options) {
        check(graph.has(node), 'Unknown option location');
        integer(start, 0, 1439, 'Start time');
        integer(end, 1, 1440, 'End time');
        check(end > start, 'End must be after start on the same day');
      }
    }
    return { events, buffer: policy.buffer * 60, route: makeRouter(graph) };
  }

  // All edge times are nonnegative. Once the nearest unsettled vertex is
  // chosen its distance is final (Dijkstra). A linear scan keeps the code
  // small for a campus-sized graph. Strict improvements prevent zero-cost
  // cycles in the predecessor tree and keep tied paths deterministic.
  function shortestTree(graph, source) {
    const distance = new Map([[source, 0]]);
    const previous = new Map();
    const unsettled = new Set(graph.keys());
    while (unsettled.size) {
      let nearest;
      let seconds = Infinity;
      for (const node of unsettled) {
        const d = distance.get(node) ?? Infinity;
        if (d < seconds) {
          nearest = node;
          seconds = d;
        }
      }
      if (seconds === Infinity) break;
      unsettled.delete(nearest);
      for (const edge of graph.get(nearest)) {
        const next = seconds + edge.seconds;
        if (next < (distance.get(edge.to) ?? Infinity)) {
          distance.set(edge.to, next);
          previous.set(edge.to, { from: nearest, edge });
        }
      }
    }
    return { distance, previous, paths: new Map() };
  }

  function makeRouter(graph) {
    // One tree per distinct departure location, one path per ordered pair.
    // These caches belong to this call only. A new closure gets a fresh graph.
    const trees = new Map();
    return function findPath(from, to) {
      check(graph.has(from) && graph.has(to), 'Unknown route location');
      if (!trees.has(from)) trees.set(from, shortestTree(graph, from));
      const { distance, previous, paths } = trees.get(from);
      if (!distance.has(to)) return null;
      if (!paths.has(to)) {
        const nodes = [to];
        const edges = [];
        let meters = 0;
        let cursor = to;
        while (cursor !== from) {
          const step = previous.get(cursor);
          meters += step.edge.meters;
          edges.push(step.edge.id);
          cursor = step.from;
          nodes.push(cursor);
        }
        paths.set(to, {
          nodes: nodes.reverse(),
          edges: edges.reverse(),
          seconds: distance.get(to),
          meters,
        });
      }
      return paths.get(to);
    };
  }

  function route(input, from, to) {
    return prepare(input).route(from, to);
  }

  function measure(model, choices) {
    const selected = model.events.map((event, i) => event.options[choices[i]]);
    // Changing a section can reorder the day. Keep the original event indices
    // as identities, including when two classes start at the same minute.
    const order = selected
      .map((_, i) => i)
      .sort((a, b) => selected[a].start - selected[b].start || a - b);
    const legs = [];
    let failures = 0;
    let travel = 0;
    let minSlack = Infinity;
    let disconnected = false;
    for (let i = 1; i < order.length; i++) {
      const from = order[i - 1];
      const to = order[i];
      const gap = (selected[to].start - selected[from].end) * 60;
      const path = model.route(selected[from].node, selected[to].node);
      const slack = path ? gap - path.seconds - model.buffer : null;
      const ok = slack !== null && slack >= 0;
      legs.push({ from, to, gap, route: path, slack, ok });
      if (!ok) failures++;
      if (path) {
        travel += path.seconds;
        minSlack = Math.min(minSlack, slack);
      } else {
        // No path is different from a long path. Do not report partial
        // travel totals or pretend extra time would repair the crossing.
        disconnected = true;
      }
    }
    return {
      choices: choices.slice(),
      order,
      legs,
      changes: choices.filter((index) => index !== 0).length,
      failures,
      minSlack: disconnected || !legs.length ? null : minSlack,
      travel: disconnected ? null : travel,
    };
  }

  function assess(input, choices) {
    const model = prepare(input);
    if (choices === undefined) choices = model.events.map(() => 0);
    check(
      Array.isArray(choices) && choices.length === model.events.length,
      'Expected one option index per event',
    );
    model.events.forEach((event, i) => {
      integer(choices[i], 0, event.options.length - 1, 'Option index');
      check(!event.locked || choices[i] === 0, 'Cannot change a locked event');
    });
    return measure(model, choices);
  }

  // Only feasible plans reach this comparator. With zero or one event
  // every plan has null minSlack, so that criterion is always a tie.
  function compare(a, b) {
    const rank = a.changes - b.changes || (b.minSlack ?? 0) - (a.minSlack ?? 0) || a.travel - b.travel;
    if (rank) return rank;
    for (let i = 0; i < a.choices.length; i++) {
      if (a.choices[i] !== b.choices[i]) return a.choices[i] - b.choices[i];
    }
    return 0;
  }

  function solve(input) {
    const model = prepare(input);
    const choices = model.events.map(() => 0);
    const top = [];
    let current;
    let examined = 0;
    let feasible = 0;

    // Enumerate the Cartesian product, capped at 4^8 days. A local fix
    // can break the next transfer, so always check the entire timetable.
    // Retain just the winner and three runners-up instead of all days.
    function visit(index) {
      if (index < model.events.length) {
        const event = model.events[index];
        const count = event.locked ? 1 : event.options.length;
        for (let option = 0; option < count; option++) {
          choices[index] = option;
          visit(index + 1);
        }
        return;
      }
      const plan = measure(model, choices);
      if (examined === 0) current = plan; // All first options, by construction.
      examined++;
      if (plan.failures) return;
      feasible++;
      const before = top.findIndex((other) => compare(plan, other) < 0);
      if (before >= 0) top.splice(before, 0, plan);
      else if (top.length < 4) top.push(plan);
      if (top.length > 4) top.pop();
    }
    visit(0);
    return { current, best: top[0] ?? null, alternatives: top.slice(1), examined, feasible };
  }

  const api = Object.freeze({ route, assess, solve });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GapSolver = api;
})(globalThis);
