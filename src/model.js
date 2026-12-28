// Gapline's example is wholly fictional. Map coordinates are for illustration.
// The solver uses only the stated distances and waits, never pixel distances.
(function (root) {
  'use strict';
  const places = [
    ['birch', 'Birch Hall', 138, 266],
    ['east', 'East Lab', 727, 146],
    ['commons', 'Commons', 93, 112],
    ['library', 'Library', 292, 88],
    ['quad', 'The Quad', 306, 266],
    ['terrace', 'Terrace', 431, 146],
    ['bridge', 'Footbridge', 630, 146],
    ['studio', 'Art Studio', 415, 354],
    ['field', 'Field House', 703, 330],
  ];
  const links = [
    ['walk', 'Birch Walk', 'birch', 'quad', 150],
    ['lift', 'Quad lift', 'quad', 'terrace', 140, 'lift', 90],
    [
      'stairs',
      'Bridge stairs',
      'quad',
      'bridge',
      185,
      'stairs',
      0,
      [
        [453, 266],
        [536, 183],
      ],
    ],
    ['north', 'North crossing', 'terrace', 'bridge', 160],
    ['lab', 'Lab entrance', 'bridge', 'east', 90],
    ['colonnade', 'Colonnade', 'commons', 'birch', 175, 'path', 0, [[93, 221]]],
    ['stacks', 'Library path', 'commons', 'library', 210, 'path', 0, [[268, 112]]],
    ['ramp', 'Garden ramp', 'library', 'terrace', 260, 'ramp', 0, [[373, 88]]],
    [
      'south',
      'Studio path',
      'quad',
      'studio',
      145,
      'path',
      0,
      [
        [306, 304],
        [356, 354],
      ],
    ],
    ['river', 'River ramp', 'studio', 'field', 365, 'ramp', 0, [[679, 354]]],
    ['court', 'Court walk', 'bridge', 'field', 210, 'path', 0, [[630, 257]]],
  ];
  function alder() {
    return {
      version: 1,
      mode: 'alder',
      name: 'Tuesday',
      nodes: places.map(([id, name, x, y]) => ({ id, name, x, y })),
      edges: links.map(([id, name, a, b, meters, kind = 'path', wait = 0, via = []]) => ({
        id,
        name,
        a,
        b,
        meters,
        kind,
        wait,
        via,
      })),
      policy: { stepFree: true, speed: 60, buffer: 2, closed: [] },
      events: [],
    };
  }

  function example(which = 'tuesday') {
    const day = alder();
    function add(title, locked, ...options) {
      day.events.push({
        id: 'e' + day.events.length,
        title,
        locked,
        options: options.map(([node, start, end], index) => ({ id: 's' + index, node, start, end })),
      });
    }
    if (which === 'custom') {
      day.name = 'My day';
      day.mode = 'custom';
      day.nodes = [];
      day.edges = [];
    } else if (which === 'chain') {
      day.name = 'Lab day';
      add('Morning shift', true, ['birch', 510, 590]);
      add('Circuits', false, ['east', 600, 650], ['east', 610, 660]);
      add('Robotics lab', false, ['field', 660, 720], ['field', 670, 730]);
      add('Team meeting', true, ['studio', 750, 790]);
    } else if (which === 'closed') {
      day.name = 'Lift outage';
      day.policy.closed = ['lift'];
      add('Morning shift', true, ['birch', 510, 590]);
      add('Physics lab', true, ['east', 605, 655], ['east', 615, 665]);
      add('Office hours', true, ['field', 680, 715]);
    } else if (which !== 'empty') {
      add('Linear Algebra', true, ['birch', 540, 590]);
      add('Materials Lab', false, ['east', 600, 650], ['east', 610, 660], ['commons', 600, 650]);
      add('Kinesiology', false, ['field', 670, 720], ['field', 680, 730]);
      add('Studio critique', true, ['studio', 735, 795]);
    }
    return day;
  }

  // Reconstruct the known schema on import. Do not accept geometry, markup
  // or altered distances for the demo. Personal maps use fixed walking times.
  function parse(raw) {
    function requireThat(condition, issue) {
      if (!condition) throw new TypeError(issue);
    }
    function label(value) {
      requireThat(
        typeof value === 'string' &&
          value.trim() &&
          value.length <= 48 &&
          !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value),
        'Use a short, single-line name (1–48 characters).',
      );
      return value.trim();
    }
    function code(id) {
      requireThat(typeof id === 'string' && /^[a-zA-Z0-9_-]{1,32}$/.test(id), 'Invalid identifier.');
      return id;
    }
    function unique(items, key, msg) {
      requireThat(new Set(items.map(key)).size === items.length, msg);
    }
    const input = JSON.parse(raw);
    requireThat(
      input?.version === 1 && ['alder', 'custom'].includes(input.mode),
      'Open a Gapline v1 JSON plan.',
    );
    const day = alder();
    day.mode = input.mode;
    day.name = label(input.name);
    if (input.mode === 'custom') {
      requireThat(
        Array.isArray(input.nodes) && input.nodes.length >= 1 && input.nodes.length <= 12,
        'Use 1–12 places.',
      );
      day.nodes = input.nodes.map((n) => ({ id: code(n.id), name: label(n.name) }));
      unique(day.nodes, (n) => n.name.toLowerCase(), 'Give each place a distinct name.');
      requireThat(
        Array.isArray(input.edges) && input.edges.length <= 132,
        'Use at most two paths per pair of places.',
      );
      day.edges = input.edges.map((e) => {
        requireThat(
          e.a !== e.b &&
            e.meters === 0 &&
            Number.isInteger(e.wait) &&
            e.wait > 0 &&
            e.wait <= 10800 &&
            e.wait % 60 === 0 &&
            ['path', 'stairs'].includes(e.kind),
          'Each path needs two places and a whole time of 1–180 minutes.',
        );
        return {
          id: code(e.id),
          a: code(e.a),
          b: code(e.b),
          name: label(e.name),
          kind: e.kind,
          meters: 0,
          wait: e.wait,
        };
      });
      // A stair shortcut and a longer step-free route can share endpoints.
      unique(
        day.edges,
        (e) => [e.a, e.b].sort().join(':') + ':' + e.kind,
        'Use at most one stair path and one step-free path for each pair of places.',
      );
    }
    const { stepFree, speed, buffer, closed } = input.policy ?? {};
    day.policy = { stepFree, speed, buffer, closed };
    requireThat(Array.isArray(closed), 'Missing closures.');
    unique(closed, (id) => id, 'Duplicate closure.');
    requireThat(Array.isArray(input.events) && input.events.length <= 8, 'Use up to eight classes.');
    day.events = input.events.map((e) => {
      requireThat(
        Array.isArray(e.options) && e.options.length > 0 && e.options.length <= 4,
        'Use 1–4 sections.',
      );
      const options = e.options.map((o) => {
        requireThat(o.end < 1440, 'Classes must end before midnight.');
        return { id: code(o.id), node: code(o.node), start: o.start, end: o.end };
      });
      unique(options, (o) => [o.node, o.start, o.end].join(':'), 'Remove the duplicate section.');
      return { id: code(e.id), title: label(e.title), locked: e.locked, options };
    });
    // The solver checks numeric ranges, references and stable identities.
    const solver = typeof module === 'object' ? require('./solver.js') : root.GapSolver;
    solver.assess(day);
    return day;
  }
  function apply(day, plan) {
    const next = structuredClone(day);
    // Promote each selected option, keeping the previous one as an alternative.
    next.events.forEach((event, i) => {
      const [choice] = event.options.splice(plan.choices[i], 1);
      event.options.unshift(choice);
    });
    return next;
  }
  function clock(minute) {
    return String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
  }
  function duration(seconds) {
    const s = Math.abs(seconds);
    return [s >= 60 && Math.floor(s / 60) + 'm', s % 60 || s === 0 ? (s % 60) + 's' : '']
      .filter(Boolean)
      .join(' ');
  }
  // Re-assess all current commitments under each single interruption on
  // one crossing. No automatic swaps or changes to the applied day. Every
  // unused link can be omitted here since the current paths still exist.
  function outages(day, index) {
    const solver = typeof module === 'object' ? require('./solver.js') : root.GapSolver;
    const before = solver.assess(day);
    const leg = before.legs[index];
    if (!leg?.route) return [];
    return leg.route.edges.map((id) => {
      const policy = { ...day.policy, closed: [...day.policy.closed, id] };
      const after = solver.assess({ ...day, policy });
      const change = after.legs[index];
      return {
        id,
        before: leg,
        leg: change,
        failures: after.failures,
        newFailures: after.legs.filter((x, i) => !x.ok && before.legs[i].ok).length,
        extra: change.route ? change.route.seconds - leg.route.seconds : null,
      };
    });
  }
  function readyAt(end, seconds) {
    const total = end * 60 + seconds;
    const days = Math.floor(total / 86400);
    const t = total % 86400;
    return (
      clock(Math.floor(t / 60)) +
      (t % 60 ? ':' + String(t % 60).padStart(2, '0') : '') +
      (days ? ' (+' + days + 'd)' : '')
    );
  }
  const api = { example, parse, apply, clock, duration, outages, readyAt };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GapModel = api;
})(globalThis);
