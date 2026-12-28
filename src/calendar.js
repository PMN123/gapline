// Offline iCalendar export. The date belongs to the student, not a server
// time zone. Class and transfer times float in the importing calendar.
(function (root) {
  'use strict';

  const commonJS = typeof module === 'object' && module.exports;
  const solver = commonJS ? require('./solver.js') : root.GapSolver;

  function dayStart(date) {
    if (typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date) && !date.startsWith('0000')) {
      const midnight = new Date(date + 'T00:00:00Z');
      // Reject normalization such as February 30 silently becoming March 2.
      if (Number.isFinite(midnight.getTime()) && midnight.toISOString().slice(0, 10) === date) {
        return midnight.getTime();
      }
    }
    throw new TypeError('Choose a valid date in YYYY-MM-DD format.');
  }

  function basicTime(value) {
    const date = new Date(Date.prototype.getTime.call(value));
    if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() < 1 || date.getUTCFullYear() > 9999) {
      throw new RangeError('Invalid calendar timestamp.');
    }
    return date.toISOString().slice(0, 19).replace(/[-:]/g, '');
  }

  // Escape TEXT before folding. A literal newline in a supplied title
  // cannot introduce a new property, event or alarm.
  function escapeText(value) {
    return value
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
      .replace(/[\\,;]/g, '\\$&')
      .replace(/\r\n?|\n/g, '\\n');
  }

  function fold(line) {
    // RFC 5545 limits physical lines to 75 octets, including the initial
    // space on each continuation. Iterate code points, never UTF-16 halves.
    let bytes = 0;
    let result = '';
    for (const character of line) {
      const code = character.codePointAt(0);
      const size = code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
      if (bytes + size > 75) {
        result += '\r\n ';
        bytes = 1;
      }
      result += character;
      bytes += size;
    }
    return result;
  }

  // Each export is an independent snapshot. Random identifiers keep names,
  // device identifiers and user-supplied IDs out of the calendar metadata.
  function exportId() {
    const source = commonJS ? require('node:crypto').webcrypto : root.crypto;
    const bytes = source.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('');
  }

  function ics(day, date, stamp = new Date()) {
    const midnight = dayStart(date);
    const created = basicTime(stamp) + 'Z';
    if (!day?.events?.length) throw new TypeError('Add at least one class before exporting.');
    const current = solver.assess(day);
    if (current.failures) throw new Error('Resolve every conflict and apply the plan before exporting.');

    const snapshot = exportId();
    const places = new Map(day.nodes.map((node) => [node.id, node.name]));
    const paths = new Map(day.edges.map((edge) => [edge.id, edge.name]));
    const demo = day.mode === 'alder';
    const note = demo
      ? 'Gapline · Fictional Alder demo campus.'
      : 'Gapline · Personal map with estimated times.';
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Gapline//Day Planner 1.0//EN',
      'CALSCALE:GREGORIAN',
    ];

    // Use UTC only as calendar arithmetic to avoid the exporting device's
    // offset and daylight saving changes. Only DTSTAMP ends with Z.
    const floating = (seconds) => basicTime(new Date(midnight + 1000 * seconds));
    function block(id, start, end, title, location, details) {
      lines.push(
        'BEGIN:VEVENT',
        `UID:${snapshot}-${id}@gapline.invalid`,
        'DTSTAMP:' + created,
        'DTSTART:' + floating(start),
        'DTEND:' + floating(end),
        'CLASS:PRIVATE',
        'TRANSP:OPAQUE',
        'SUMMARY:' + escapeText(title),
        'LOCATION:' + escapeText(location + (demo ? ' (demo campus)' : '')),
        'DESCRIPTION:' + escapeText([note, ...details].join('\n')),
        'END:VEVENT',
      );
    }

    current.order.forEach((index, position) => {
      const event = day.events[index];
      const section = event.options[0]; // Only the applied day, never a preview.
      const end = section.end * 60;
      block('class-' + position, section.start * 60, end, event.title, places.get(section.node), []);

      const leg = current.legs[position];
      if (!leg) return;
      // Reserve just the estimated crossing and arrival buffer, not the
      // entire gap. Any remaining time stays free on the student's calendar.
      const travel = leg.route.seconds;
      const buffer = day.policy.buffer;
      const reserved = travel + 60 * buffer;
      if (!reserved) return;
      const stops = leg.route.nodes.map((id) => places.get(id));
      const destination = stops[stops.length - 1];
      const title = travel ? 'Estimated transfer to ' + destination : 'Arrival buffer at ' + destination;
      const details = [];
      if (travel) {
        const duration = Math.floor(travel / 60) + ' min ' + (travel % 60) + ' sec';
        details.push(
          `Estimated travel takes ${duration}.`,
          'Follow ' + stops.join(' → ') + '.',
          'Use ' + leg.route.edges.map((id) => paths.get(id)).join(' → ') + '.',
        );
        if (day.policy.stepFree) details.push('Stairs excluded.');
      }
      details.push(`Includes a ${buffer} min arrival buffer.`);
      block('transfer-' + position, end, end + reserved, title, destination, details);
    });
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  const api = Object.freeze({ ics });
  if (commonJS) module.exports = api;
  else root.GapCalendar = api;
})(globalThis);
