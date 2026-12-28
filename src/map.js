// An original, schematic SVG. All structure is local. The same edge IDs
// drive the timing calculation, highlight, closures and text itinerary.
(function (root) {
  'use strict';
  const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const colors = ['#6ea582', '#8db27b', '#78ad90', '#afc781', '#699b70', '#8fb985'];
  function tree(x, y, k, i) {
    const r = k * 0.76;
    return `<g transform="translate(${x} ${y})">
      <ellipse cx="3" cy="3" rx="${k}" ry="${r}" fill="#387852" opacity=".16"/>
      <circle cy="-2" r="${r}" fill="#588863"/>
      <circle cy="-4" r="${r}" fill="${colors[i % colors.length]}"/>
      <ellipse cx="${-r * 0.28}" cy="${-4 - r * 0.25}" rx="${r * 0.52}" ry="${r * 0.55}" fill="#e5f9b3" opacity=".29"/>
    </g>`;
  }
  function hall(x, y, w, h, roof = '#d18c64', towers = false) {
    const wall = (x, y, w, h) => `<g transform="translate(${x} ${y})">
      <rect x="5" y="8" width="${w + 1}" height="${h + 5}" fill="#395d4d" opacity=".18" rx="3"/>
      <rect y="5" width="${w}" height="${h + 4}" fill="#b6a48b" stroke="#988e7a"/>
      ${Array.from({ length: Math.floor(w / 11) }, (_, i) => `<rect x="${5 + i * 11}" y="${h + 1}" width="4" height="6" fill="#766d62"/>`).join('')}
      <rect width="${w}" height="${h}" rx="2" fill="${roof}" stroke="#fff9e6" stroke-width="2"/>
      <path d="M1 1H${w - 1}L${w - 11} ${h / 2}H11Z" fill="#fff3cd" opacity=".35"/>
      <path d="M${w - 1} 0V${h}H0L11 ${h / 2}H${w - 11}Z" fill="#553f30" opacity=".17"/>
      <path d="M11 ${h / 2}H${w - 11}" stroke="#805c49" opacity=".4" stroke-width="1.5"/>
      <rect x="5" y="4" width="5" height="5" fill="#eaddbf"/><rect x="${w - 10}" y="4" width="5" height="5" fill="#eaddbf"/>
    </g>`;
    return `<g transform="translate(${x} ${y})">${wall(0, 0, w, h)}${towers ? wall(-3, -7, 24, h + 20) + wall(w - 21, -7, 24, h + 20) : ''}</g>`;
  }
  function scene() {
    const trees = [];
    // Seeded decoration keeps the illustration stable on every render.
    let seed = 56;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    for (const [x, y, w, h, n] of [
      [0, 5, 53, 150, 12],
      [103, 12, 117, 23, 10],
      [128, 143, 89, 44, 14],
      [18, 324, 57, 87, 14],
      [8, 190, 53, 61, 8],
      [216, 204, 36, 37, 6],
      [251, 120, 46, 50, 7],
      [349, 167, 36, 31, 6],
      [376, 4, 74, 44, 9],
      [463, 68, 32, 48, 7],
      [476, 163, 29, 47, 6],
      [590, 2, 32, 96, 11],
      [645, 16, 130, 19, 8],
      [793, 58, 56, 130, 16],
      [661, 176, 99, 41, 9],
      [796, 224, 48, 154, 16],
      [458, 296, 23, 47, 6],
      [598, 269, 19, 51, 6],
      [548, 382, 94, 44, 10],
      [356, 392, 92, 51, 9],
      [223, 311, 47, 48, 5],
      [163, 370, 108, 56, 12],
      [704, 379, 64, 52, 7],
      [310, 20, 44, 26, 4],
    ])
      for (let i = 0; i < n; i++)
        trees.push(
          tree(Math.round(x + rand() * w), Math.round(y + rand() * h), 7 + Math.round(rand() * 10), i),
        );
    for (const [x, y, dx, dy, n] of [
      [145, 285, 21, 0, 7],
      [148, 246, 22, 0, 7],
      [120, 96, 22, 0, 6],
      [660, 56, 24, 0, 6],
      [382, 371, 23, 0, 5],
      [649, 193, 0, 19, 4],
      [329, 105, 16, 0, 4],
      [323, 316, 14, 13, 2],
    ]) {
      for (let i = 0; i < n; i++) trees.push(tree(x + i * dx, y + i * dy, 8, i));
    }
    const streets =
      'M-5 298H79L188 189V45L188 -5M-5 60H180L223 17H379L451 89V146M-5 160H93M276 440V375L306 345V266M300 268V116M333 440V405L463 275M-5 407H129L180 356H306M619 -5V91L685 157M855 61H769L741 89V231M860 250H712L630 331V440M748 440V331L864 215M459 440V354M430 146V37M307 269H627M94 113V-5M818 440V-5';
    return `<defs>
      <pattern id="lawn" width="21" height="19" patternUnits="userSpaceOnUse"><path d="M2 2l1 1m7 9l1 1" stroke="#76a684" opacity=".25" stroke-width="2"/></pattern>
      <pattern id="pitch" width="22" height="35" patternUnits="userSpaceOnUse"><rect width="11" height="35" fill="#72b491" opacity=".4"/></pattern>
    </defs>
    <rect width="860" height="440" fill="#dfebce"/>
    <path d="M0 0H214L195 88L90 204L0 212ZM0 319L190 306L168 440H0ZM359 25L505 0L479 201L295 244ZM642 0H860V218L619 273ZM637 300L860 289V440H614Z" fill="#cde4c2"/>
    <rect width="860" height="440" fill="url(#lawn)"/>
    <path d="${streets}" fill="none" stroke="#f8f6e8" stroke-width="10" stroke-linejoin="round"/>
    <path d="M-5 338H82L133 389H284L337 442M851 0V444M52 440V0M0 16H860" fill="none" stroke="#c1cebc" stroke-width="23"/>
    <path d="M-5 338H82L133 389H284L337 442M851 0V444M52 440V0M0 16H860" fill="none" stroke="#f7f2df" stroke-width="18"/>
    <path d="M570 -31C493 90 594 181 532 261S575 400 498 474" stroke="#f6f5df" stroke-width="83" fill="none"/>
    <path d="M570 -31C493 90 594 181 532 261S575 400 498 474" stroke="#83c7cd" stroke-width="60" fill="none"/>
    <path d="M570 -31C493 90 594 181 532 261S575 400 498 474" stroke="#a2d9dc" stroke-width="55" fill="none"/>
    <path d="M561 -31C493 90 594 181 527 261S575 400 490 474M586 -31C514 90 606 185 545 261S589 400 508 474" stroke-dasharray="3 14 25 23" stroke-linecap="round" stroke="#d8f2ef" stroke-width="2" fill="none"/>
    <g fill="#f6f5e1" stroke="#a1afa1" stroke-width="2">
      <rect x="505" y="133" width="91" height="26" rx="3"/><rect x="477" y="342" width="89" height="24" rx="3"/>
    </g>
    <rect x="69" y="353" width="92" height="57" fill="#99c69a" stroke="#fdf9ed" stroke-width="3" rx="5"/>
    <path d="M74 358H156V405H74ZM74 381H156M92 358V405M138 358V405M115 353V410" fill="none" stroke="#f6f6dd" stroke-width="2"/>
    <g transform="translate(679 235)"><rect width="111" height="79" rx="18" fill="#cb9c73" stroke="#faf3de" stroke-width="3"/>
      <rect x="8" y="8" width="95" height="63" rx="11" fill="#a3cd9b"/><rect x="8" y="8" width="95" height="63" rx="11" fill="url(#pitch)"/>
      <path d="M13 14H98V65H13ZM55 14V65M13 28H25V51H13M98 28H86V51H98" fill="none" stroke="white"/>
      <circle cx="55" cy="39" r="10" stroke="white" fill="none"/></g>
    <circle cx="306" cy="266" r="38" fill="#abc99b" stroke="#ffffef" stroke-width="9"/>
    <circle cx="306" cy="266" r="24" fill="#c4ded9" stroke="#fbefda" stroke-width="5"/>
    ${trees.join('')}
    ${hall(95, 196, 84, 35, '#cc8161', true)}${hall(676, 80, 94, 38, '#6d929c', true)}
    ${hall(66, 60, 71, 31)}${hall(244, 31, 92, 35, '#bb8061')}${hall(364, 301, 79, 33, '#b97e66', true)}
    ${hall(674, 350, 92, 31, '#779599')}${hall(397, 43, 54, 24, '#899b97')}
    ${hall(210, 132, 32, 58, '#b7a58c')}${hall(208, 360, 52, 22, '#ccaa81')}
    ${hall(0, 237, 34, 48, '#ccaa81')}${hall(800, 391, 33, 63, '#b18e6c')}
    ${hall(305, 163, 32, 52, '#cf9b7c')}${hall(580, 209, 33, 32, '#af9b87')}
    `;
  }
  const backdrop = scene();
  const offsets = {
    birch: [0, 36],
    east: [0, 36],
    library: [0, 27],
    quad: [0, 29],
    studio: [0, 32],
    terrace: [0, -30],
    field: [0, 63],
    bridge: [0, -27],
    commons: [0, 28],
  };
  const points = (a) => a.map((p) => p.join(',')).join(' ');
  // Custom places have no verified coordinates. Show the chosen itinerary
  // as a sequence of stops, never as an invented geographical map. With no
  // selected crossing the cards show what is in the notebook.
  function personalDiagram(day, from, to, leg) {
    const route = leg?.route;
    const ids = route?.nodes || (leg ? [from, to] : day.nodes.map((n) => n.id));
    const nodes = ids.map((id) => day.nodes.find((n) => n.id === id));
    const ink = leg && !leg.ok ? '#b23d22' : '#165846';
    const inventory = !leg;
    const n = nodes.length,
      cols = Math.min(n, 4),
      rows = Math.ceil(n / cols);
    const pos = Array.from({ length: n }, (_, i) => {
      const r = Math.floor(i / cols),
        c = r % 2 ? cols - 1 - (i % cols) : i % cols;
      return [
        cols === 1 ? 430 : Math.round(130 + (600 * c) / (cols - 1)),
        rows === 1 ? 212 : Math.round(110 + (325 * r) / rows),
      ];
    });
    const pieces = [
      `<defs>
      <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="3" r="1.35" fill="#bed3c1"/>
      </pattern>
      </defs><rect width="860" height="440" fill="#eef4e8"/>
      <rect width="860" height="440" fill="url(#dots)"/>
      <path d="M0 385C150 415 258 311 419 393S688 470 890 356V440H0Z" fill="#e0ebdc"/>
      <path d="M0 413C221 311 279 450 451 413S701 310 900 391" stroke="#c4d9c7" stroke-width="2"/>
      <text x="812" y="45" font-size="16" letter-spacing="1" text-anchor="end" fill="#334f43">${inventory ? countLabel(n, 'PLACE') : route ? countLabel(n, 'STOP') : 'NO ROUTE'}</text>`,
    ];
    const text = (x, y, val, size, colour = '#183e34', extra = '') =>
      `<text x="${x}" y="${y}" font-size="${size}" fill="${colour}" ${extra}>${esc(val)}</text>`;
    function countLabel(num, word) {
      return num + ' ' + word + (num === 1 ? '' : 'S');
    }
    function pill(x, y, val, w, color, stroke = 'none') {
      return `<rect x="${x - w / 2}" y="${y - 18}" width="${w}" height="36" rx="13" fill="white" stroke="${stroke}" stroke-width="1.4"/>${text(x, y + 6, val, 17, color)}`;
    }
    if (leg && !route) {
      pieces.push(
        `<path d="M150 212H322M538 212H710" stroke="#a65840" stroke-dasharray="5 11" stroke-width="4"/>`,
        pill(430, 212, 'No open route', 177, ink),
      );
    }
    if (route) {
      route.edges.forEach((id, i) => {
        const edge = day.edges.find((e) => e.id === id);
        const [x, y] = pos[i],
          [xx, yy] = pos[i + 1];
        const ty = (y + yy) / 2,
          tx = (x + xx) / 2;
        const vert = x === xx;
        const label = String(edge.wait / 60) + 'm' + (edge.kind === 'stairs' ? ' ↑' : '');
        pieces.push(
          `<path d="M${x} ${y}L${xx} ${yy}" stroke="#fffef6" stroke-width="16"/><path d="M${x} ${y}L${xx} ${yy}" stroke="${ink}" stroke-width="8"/>`,
        );
        const side = x < 430 ? -1 : 1;
        pieces.push(
          pill(
            vert ? x + side * 79 : tx,
            vert ? ty - 15 : ty - 3,
            label,
            label.length > 4 ? 84 : 67,
            ink,
            '#c9d8cb',
          ),
        );
      });
    }
    for (let i = 0; i < n; i++) {
      const node = nodes[i],
        [x, y] = pos[i],
        end = i === n - 1;
      const mark = inventory
        ? String(i + 1)
        : n === 1
          ? 'A+B'
          : i === 0
            ? 'A'
            : end
              ? 'B'
              : String(i + 1);
      const chars = Array.from(node.name);
      const shortName = chars.length > 12 ? chars.slice(0, 10).join('') + '…' : node.name;
      if (inventory) {
        const open = day.edges.filter(
          (e) =>
            (e.a === node.id || e.b === node.id) &&
            !day.policy.closed.includes(e.id) &&
            !(day.policy.stepFree && e.kind === 'stairs'),
        ).length;
        pieces.push(
          `<rect x="${x - 93}" y="${y - 42}" width="186" height="91" rx="17" fill="#fffefa" stroke="#c8d8c8" stroke-width="2"/>`,
          text(x, y - 4, shortName, 18),
          text(x, y + 25, open + (open === 1 ? ' open path' : ' open paths'), 15, '#57695b'),
        );
      } else {
        pieces.push(
          `<circle cx="${x}" cy="${y}" r="27" fill="#fcfffb" stroke="#cad8cb" stroke-width="2"/>
          <circle cx="${x}" cy="${y}" r="21" fill="#174f43"/>`,
          text(x, y + 7, mark, mark.length > 1 ? 15 : 20, 'white'),
          pill(
            x,
            y + 50,
            shortName,
            Math.min(187, Math.max(112, Array.from(shortName).length * 13 + 31)),
            '#153f35',
            '#c7d5c8',
          ),
        );
      }
    }
    if (rows === 1) {
      const note = inventory
        ? 'Add two classes to check a crossing'
        : !route
          ? 'Check closures and path types'
          : n === 1
            ? 'Same place · buffer still applies'
            : 'Estimated travel · ' +
              route.seconds / 60 +
              ' min' +
              (route.edges.some((id) => day.edges.find((e) => e.id === id).kind === 'stairs')
                ? ' · includes stairs'
                : '');
      pieces.push(text(430, 340, note, 19, '#395d4e'));
    }
    return `<svg viewBox="0 0 860 440" fill="none" stroke-linejoin="round" stroke-linecap="round" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" aria-hidden="true">${pieces.join('')}</svg>`;
  }

  function render(day, from, to, leg) {
    if (day.mode === 'custom') return personalDiagram(day, from, to, leg);
    const positions = new Map(day.nodes.map((n) => [n.id, [n.x, n.y]]));
    const pieces = [backdrop];
    const highlight = [];
    for (const edge of day.edges) {
      const line = points([positions.get(edge.a), ...(edge.via || []), positions.get(edge.b)]);
      const closed = day.policy.closed.includes(edge.id);
      const stairs = edge.kind === 'stairs' && day.policy.stepFree;
      pieces.push(
        `<polyline points="${line}" stroke="#ced5bd" stroke-width="17"/><polyline points="${line}" stroke="#fffbed" stroke-width="14"/>`,
      );
      pieces.push(
        `<polyline points="${line}" stroke="${closed ? '#a84c37' : stairs ? '#938e81' : '#768d79'}" stroke-width="${closed ? 5 : 3}" stroke-dasharray="${closed ? '8 10' : stairs ? '2 9' : '2 7'}" opacity="${closed ? 1 : 0.55}"/>`,
      );
      if (leg?.route?.edges.includes(edge.id)) highlight.push(line);
    }
    const ink = '#174f43';
    const stroke = leg?.ok ? '#006852' : '#c74324';
    for (const [width, color] of [
      [15, '#fffdf5'],
      [9, stroke],
    ])
      for (const line of highlight)
        pieces.push(`<polyline points="${line}" stroke="${color}" stroke-width="${width}"/>`);
    const labels = [];
    for (const n of day.nodes) {
      const [x, y] = positions.get(n.id);
      const mark = n.id === from && n.id === to ? 'A+B' : n.id === from ? 'A' : n.id === to ? 'B' : '';
      const onPath = leg?.route?.nodes.includes(n.id);
      const [dx, dy] = offsets[n.id] ? offsets[n.id] : [0, 32];
      const name = n.name;
      if (mark) {
        const w = Math.max(84, name.length * 10 + 45);
        const tx = Math.max(w / 2 + 3, Math.min(857 - w / 2, x + dx));
        const ty = y + (dy < 0 ? -40 : Math.max(38, dy));
        labels.push(`<g transform="translate(${tx} ${ty})">
        <rect x="${-w / 2}" y="-18" width="${w}" height="39" rx="11" fill="#214234" opacity=".19"/>
        <rect x="${-w / 2}" y="-20" width="${w}" height="38" rx="10" fill="#fffef7" stroke="#bfcec1"/>
        <text y="5" fill="#153d34" font-size="19">${esc(name)}</text></g>
        <g transform="translate(${x} ${y})"><circle r="${mark.length > 1 ? 23 : 18}" fill="${ink}" stroke="#fffef7" stroke-width="4"/>
        <text y="6" fill="white" font-size="${mark.length > 1 ? 14 : 19}">${mark}</text></g>`);
      } else {
        pieces.push(
          `<circle cx="${x}" cy="${y}" r="${onPath ? 6 : 4}" fill="white" stroke="${onPath ? stroke : '#72816b'}" stroke-width="${onPath ? 4 : 2}"/>`,
        );
        if (['bridge', 'terrace'].includes(n.id)) continue;
        pieces.push(
          `<text x="${x + dx}" y="${y + dy}" fill="#476052" stroke="#f7f8e9" stroke-width="4.5" paint-order="stroke" font-size="17">${esc(name)}</text>`,
        );
      }
    }
    if (day.policy.closed.includes('lift') || leg?.route?.edges.includes('lift')) {
      const shut = day.policy.closed.includes('lift');
      pieces.push(`<g transform="translate(385 218)"><rect x="-34" y="-17" width="91" height="31" rx="9" fill="${shut ? '#98331c' : '#fffdf5'}" stroke="#cbcdbf"/>
        <text x="11" y="4" font-size="16" fill="${shut ? '#fff' : '#343e35'}">${shut ? 'Lift off' : '↕   Lift'}</text></g>`);
    }
    return `<svg viewBox="0 0 860 440" fill="none" stroke-linejoin="round" stroke-linecap="round" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" aria-hidden="true">${pieces.join('')}${labels.join('')}</svg>`;
  }
  root.GapMap = { render };
})(globalThis);
