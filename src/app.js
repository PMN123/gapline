/* Gapline UI. State changes are transactions. A new day must pass the same
   checks as an imported file before it can replace the last good snapshot. */
(() => {
  'use strict';
  const { example, parse, apply, clock, duration: dur } = GapModel;
  const $ = (selector) => document.querySelector(selector);
  const html = (value) =>
    String(value).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const icons = {
    book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    folder: 'M3 19V5h7l2 3h9v11ZM3 11h18',
    down: 'M6 9l6 6 6-6',
    right: 'm9 6 6 6-6 6',
    arrow: 'M3 12h18m-7-7 7 7-7 7',
    'up-right': 'M6 18 18 6M7 6h11v11',
    close: 'M6 6l12 12M18 6 6 18',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3h.01',
    pencil: 'M16 4l4 4M4 16l13-13q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Z',
    shield: 'M12 2 3 6v5c0 5 5 9 9 11 4-2 9-6 9-11V6ZM8 12l3 3 5-6',
    tune: 'M3 7h8m4 0h6M3 17h3m4 0h11M15 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    plus: 'M5 12h14M12 5v14',
    lock: 'M7 10V7a5 5 0 1 1 10 0v3M5 10H19v11H5Zm7 4v3',
    open: 'M7 10V7a5 5 0 1 1 10 0M5 10H19v11H5Zm7 4v3',
    alert: 'M12 3 2 21h20ZM12 10v4m0 3h.01',
    check: 'M5 12l5 5L20 6',
    route:
      'M7 18h10a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h10m4 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0M7 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    time: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
    undo: 'm9 5-6 6 6 6M3 11h11a6 6 0 0 1 6 6v2',
    swap: 'M3 8h17l-5-5m6 13H4l5 5',
    expand: 'M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5',
    download: 'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',
    upload: 'M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6',
    calendar: 'M3 6h18v15H3ZM3 10h18M8 3v5m8-5v5M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1',
    leaf: 'M5 18C1 7 12 6 20 3c0 12-3 20-15 15ZM3 21 15 10',
    trash: 'M3 6h18M6 6l1 15h10l1-15M9 3h6M10 10v7m4-7v7',
    timer: 'M21 14a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 2v3M9 2h6M12 14l4-4',
  };
  const I = (name) =>
    `<svg class="icon i-${name}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${icons[name]}"/></svg>`;
  document.querySelectorAll('[data-icon]').forEach((i) => (i.outerHTML = I(i.dataset.icon)));
  const sheet = $('#sheet');
  let day = example(),
    result,
    active = 0,
    timer;
  const history = [];
  const custom = () => day.mode === 'custom';
  const selected = () => result.current.legs[active];
  const place = (id, data = day) => data.nodes.find((n) => n.id === id).name;
  const option = (i, plan = result.current) => day.events[i].options[plan.choices[i]];
  const section = (opt) => `${clock(opt.start)}–${clock(opt.end)} · ${html(place(opt.node))}`;
  const count = (n, word, suffix = 's') => `${n} ${word}${n === 1 ? '' : suffix}`;
  const when = (gap) => (gap < 0 ? dur(gap) + ' overlap' : dur(gap) + ' gap');
  const status = (leg) =>
    !leg.route
      ? 'No route'
      : leg.slack === 0
        ? 'Exact fit'
        : dur(leg.slack) + (leg.ok ? ' spare' : ' short');
  const short = (leg) =>
    `<span class="status ${leg.ok ? 'ok' : 'bad'}">${I(leg.ok ? 'check' : 'alert')}${status(leg)}</span>`;
  function speak(message, show = true) {
    $('#announce').textContent = message;
    if (!show) return;
    clearTimeout(timer);
    $('#toast').textContent = message;
    $('#toast').hidden = false;
    timer = setTimeout(() => ($('#toast').hidden = true), 3200);
  }
  // Make focus visible after a rerender, including inside a sticky dialog.
  function focusControl(el) {
    if (!el) return;
    el.focus({ preventScroll: true });
    const rect = el.getBoundingClientRect();
    const inner = sheet.open && sheet.contains(el);
    const top = inner ? $('.dialog-heading').getBoundingClientRect().bottom : 0;
    const bottom = inner
      ? ($('.actions') || sheet).getBoundingClientRect()[$('.actions') ? 'top' : 'bottom']
      : innerHeight;
    if (rect.top < top || rect.bottom > bottom)
      el.scrollIntoView({ block: 'center', inline: 'nearest' });
  }
  function commit(next, msg, index, remember = true, focusSelector) {
    try {
      const checked = parse(JSON.stringify(next));
      const solved = GapSolver.solve(checked);
      if (remember) {
        history.push({ day, active });
        if (history.length > 30) history.shift();
      }
      day = checked;
      result = solved;
      active =
        index ??
        Math.max(
          0,
          result.current.legs.findIndex((leg) => !leg.ok),
        );
      if (!selected()) active = 0;
      if (sheet.open) dismiss();
      render();
      const target =
        (focusSelector && $(focusSelector)) ||
        $('.transfer.fail') ||
        $('.event') ||
        $('[data-act="add"]');
      focusControl(target);
      speak(msg + (result.current.failures ? ' · ' + count(result.current.failures, 'conflict') : ''));
      return true;
    } catch (error) {
      errorText(error.message);
      return false;
    }
  }
  function errorText(msg) {
    if (!sheet.open || !$('#error')) return speak(msg);
    const el = $('#error');
    el.textContent = msg;
    el.hidden = false;
    el.scrollIntoView({ block: 'nearest' });
  }

  function render() {
    const { failures, legs, order } = result.current;
    const p = day.policy;
    $('#toolbar').innerHTML = `<div class="heading">
      <h1><button data-act="rename" class="day" aria-label="${html(day.name)}, rename day" title="Rename day">${html(day.name)}${I('pencil')}</button></h1>
      <span class="tag ${failures ? 'warn' : ''}">${failures ? count(failures, 'conflict') : legs.length ? 'All clear' : 'Planning'}</span></div>
      <div class="controls">
        ${history.length ? '<button data-act="undo" title="Undo last change">' + I('undo') + 'Undo</button>' : ''}
        <button data-act="settings" class="outline">${I('tune')}Route settings${p.closed.length ? ' (' + p.closed.length + ')' : ''}</button>
        <button class="primary" data-act="add" ${order.length >= 8 ? 'disabled' : ''}>${I('plus')}Add class</button>
      </div>`;
    $('#places').innerHTML = I('pin') + (custom() ? 'Edit campus' : 'My campus');
    const rows = order
      .map((i, k) => {
        const event = day.events[i],
          opt = option(i),
          leg = legs[k];
        return `<div class="entry">
        <button class="event" aria-label="Edit ${html(event.title)}, ${clock(opt.start)} to ${clock(opt.end)}, ${html(place(opt.node))}, ${count(event.options.length, 'section')}" data-act="edit" data-id="${i}" title="Edit class and sections">
          <span class="times"><b>${clock(opt.start)}</b><span>${clock(opt.end)}</span></span>
          <span class="bullet"></span>
          <span class="class-name"><b>${html(event.title)}</b><small>${html(place(opt.node))}${event.options.length > 1 ? ' · ' + event.options.length + ' sections' : ''}</small></span>
        </button>
        <button class="square lock" data-act="lock" data-id="${i}" title="${event.locked ? 'Unlock' : 'Lock'} section" aria-label="${event.locked ? 'Unlock' : 'Lock'} ${html(event.title)}">${I(event.locked ? 'lock' : 'open')}</button>
      </div>
      ${
        leg
          ? `<button data-act="leg" data-id="${k}" aria-controls="detail" aria-label="${when(leg.gap)}, ${status(leg)}, ${html(event.title)} to ${html(day.events[leg.to].title)}" aria-pressed="${k === active}" class="transfer ${leg.ok ? 'pass' : 'fail'}">
        <span>${when(leg.gap)}</span>${short(leg)}${I('right')}</button>`
          : ''
      }`;
      })
      .join('');
    const solution = failures
      ? `<div class="fix ${result.best ? '' : 'stuck'}"><div><b>${result.best ? count(result.best.changes, 'section swap') + ' can fix this' : 'No workable swap'}</b>
      <small>${result.best ? 'Keeps your locked classes' : 'Check locks, paths or sections'}</small></div>
      <button class="lime" data-act="fix">${result.best ? 'Review fix' : 'See why'}${I('arrow')}</button></div>`
      : legs.length
        ? `<div class="fix"><div><b>Every transfer fits</b><small>${dur(result.current.minSlack)} minimum spare time</small></div>
      <button class="lime" data-act="calendar">${I('calendar')}Export</button></div>`
        : '';
    $('#timeline').innerHTML =
      `<div class="card-top"><h2>Schedule</h2><span>${count(order.length, 'class', 'es')} · ${count(legs.length, 'transfer')}</span></div>
      <div class="rows">${rows || '<div class="empty">Choose <b>Add class</b> to start your schedule.</div>'}</div>
      ${order.length === 8 ? '<small class="limit">Eight-class limit reached</small>' : ''}${solution}`;
    renderDetail();
  }

  function renderDetail() {
    const leg = selected(),
      p = day.policy,
      { speed, stepFree, buffer } = p;
    const from = leg && option(leg.from).node,
      to = leg && option(leg.to).node;
    const route = leg?.route;
    const label = custom() ? 'Personal map' : 'Alder College';
    const names = leg
      ? `<span>${html(place(from))}</span><span class="spoken">to</span>${I('arrow')}<span>${html(place(to))}</span>`
      : 'Your campus';
    const map = `<div class="map">${GapMap.render(day, from, to, leg)}
      <div class="map-label">${I('pin')}${label}<span>${custom() ? 'Estimated' : 'Fictional'}</span></div>
      <button class="square" data-act="expand" title="Enlarge map" aria-label="Enlarge map">${I('expand')}</button></div>`;
    const details = !leg
      ? '<p>Add two classes to check your first transfer.</p>'
      : `<div class="route-title"><h2 tabindex="-1" id="crossing">${names}</h2>${short(leg)}</div>
        <div class="subline">${stepFree ? 'Step-free only' : 'Stairs allowed'} · ${custom() ? 'Your travel estimates' : speed + ' m/min'} · ${buffer} min buffer</div>
        ${route ? timing(leg) : '<p class="warning">No open path connects these places under the current settings. Check closures or add a path.</p>'}
        <div class="detail-foot">
        <span>${route ? (custom() ? '' : route.meters + ' m · ') + 'Ready ' + GapModel.readyAt(option(leg.from).end, route.seconds + p.buffer * 60) : when(leg.gap)}</span>
        ${route?.edges.length ? '<button class="text" data-act="outages">' + I('alert') + 'Test a closure</button>' : ''}
        <button class="text" data-act="route">${I('route')}Route details${I('right')}</button></div>
        <button class="text back-gap" data-act="back">Back to selected gap</button>`;
    $('#detail').innerHTML = map + '<div class="info">' + details + '</div>';
  }
  function timing(leg) {
    const { route, gap, slack } = leg;
    const move = route.seconds,
      cushion = day.policy.buffer * 60;
    const span = Math.max(1, move + cushion, gap);
    const pct = (n) => (100 * n) / span + '%';
    const available = Math.max(0, gap);
    return `<div class="meter" aria-hidden="true">
      <div style="width:${pct(move)}"></div><div style="width:${pct(cushion)}"></div>
      ${slack < 0 ? '<div class="over" style="left:' + pct(available) + '"></div>' : ''}
      <span class="tick" style="left:${pct(available)}"></span>
    </div><div class="key">
      <span><i></i>Travel <b>${dur(move)}</b></span>
      <span><i></i>Buffer <b>${dur(cushion)}</b></span>
      <strong>${when(gap)}</strong>
    </div>`;
  }
  // Native modal focus containment. The current invoking button is retained
  // on close unless a transaction replaces it. All actions use delegation.
  let save;
  function modal(title, body, submit, label = 'Save', extra = '', size = '') {
    save = submit;
    sheet.className = size;
    $('#sheet-body').innerHTML =
      `<div class="dialog-heading"><h2 id="heading" tabindex="-1">${html(title)}</h2>
      <button type="button" class="square" data-act="close" aria-label="Close">${I('close')}</button></div>
      <form><div class="body">${body}<p id="error" class="warning" role="alert" hidden></p></div>
      ${submit ? `<div class="actions">${extra}<span class="spacer"></span><button type="button" data-act="close">Cancel</button><button type="submit" class="primary">${label}</button></div>` : ''}</form>`;
    if (!sheet.open) sheet.showModal();
    $('#heading').focus({ preventScroll: true });
    sheet.scrollTop = 0;
  }
  const row = (
    action,
    icon,
    title,
    description,
    id = '',
  ) => `<button class="choice" type="button" data-act="${action}" data-id="${id}">
    ${I(icon)}<span><b>${title}</b><small>${description}</small></span>${I('right')}</button>`;
  const check = (name, text, value) =>
    `<label class="check"><input type="checkbox" name="${name}" ${value ? 'checked' : ''}>${text}</label>`;
  const num = (name, text, min, max, value) =>
    `<label>${text}<input type="number" required name="${name}" min="${min}" max="${max}" value="${value}"></label>`;
  const field = (name, text, value, limit = 48) =>
    `<label>${text}<input required type="text" name="${name}" autocomplete="off" maxlength="${limit}" value="${html(value)}"></label>`;
  const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const fresh = (arr, prefix) => {
    let n = 1;
    while (arr.some((o) => o.id === prefix + n)) ++n;
    return prefix + n;
  };
  function settings() {
    const { stepFree, speed, buffer, closed } = day.policy;
    modal(
      'Route settings',
      `
      ${check('access', 'Step-free only', stepFree)}
      <p>Exclude all stairs from the search. Paths and ramps are assumed passable unless closed below.</p>
      <div class="pair">${custom() ? '' : num('speed', 'Pace (m/min)', 20, 120, speed)}${num('buffer', 'Buffer (minutes)', 0, 30, buffer)}</div>
      <p>${custom() ? 'Your path times already include your pace. ' : ''}Reserve the buffer before each class after the first, even in the same room.</p>
      <h3>Closed paths</h3><p>Check any path to remove it in both directions.</p>
      <div class="closure ${custom() ? 'single' : ''}">${day.edges.map((e, i) => check('edge' + i, custom() ? html(place(e.a)) + ' ↔ ' + html(place(e.b)) + ' (' + dur(e.wait) + (e.kind === 'stairs' ? ', stairs' : ', step-free') + ')' : html(e.name), closed.includes(e.id))).join('') || 'No paths added yet.'}</div>`,
      (data) => {
        const next = structuredClone(day);
        next.policy = {
          stepFree: data.has('access'),
          speed: custom() ? speed : +data.get('speed'),
          buffer: +data.get('buffer'),
          closed: day.edges.filter((e, i) => data.has('edge' + i)).map((e) => e.id),
        };
        commit(next, 'Routes recalculated');
      },
      'Update routes',
    );
  }
  function pathName(e) {
    return custom()
      ? html(place(e.a)) +
          ' ↔ ' +
          html(place(e.b)) +
          ' · ' +
          (e.kind === 'stairs' ? 'Stairs' : 'Step-free')
      : html(e.name);
  }
  function testClosures() {
    const checks = GapModel.outages(day, active);
    const rows = checks
      .map((test) => {
        const edge = day.edges.find((e) => e.id === test.id);
        const delta =
          test.extra === null
            ? 'No alternate route'
            : test.extra
              ? dur(test.extra) + ' extra travel'
              : 'Same travel time';
        return `<li><div><b>${pathName(edge)}</b><small>${delta} · ${status(test.leg)}</small>
        <small>${count(test.failures, 'conflict')} across the day</small></div>
        <button type="button" class="outline" aria-label="Try closing ${pathName(edge)}" data-act="simulate" data-id="${edge.id}">Try</button></li>`;
      })
      .join('');
    modal(
      'What if a path closes?',
      `<p>Test one closure at a time on this crossing. Each check reroutes the whole day with your current sections and access settings.</p>
      <ul class="steps closure-list">${rows}</ul>
      <p>Choose Try to close one path in this plan. Undo restores the previous routes. These are simulations, with no live outage feed.</p>`,
    );
  }
  // Every diagram has a complete text counterpart, including the names
  // of places abbreviated to fit a narrow map and links that are excluded.
  function expandedMap() {
    const leg = selected(),
      from = leg && option(leg.from).node,
      to = leg && option(leg.to).node;
    const path = leg?.route;
    const list = day.edges
      .map((e) => {
        const state = day.policy.closed.includes(e.id)
          ? 'Closed'
          : e.kind === 'stairs' && day.policy.stepFree
            ? 'Stairs excluded'
            : path?.edges.includes(e.id)
              ? 'Selected'
              : 'Open';
        const cost = dur(Math.ceil((e.meters * 60) / day.policy.speed) + e.wait);
        return `<li><div><b>${html(place(e.a))} ↔ ${html(place(e.b))}</b>
        <small>${html(e.name)} · ${e.kind} · ${cost}</small></div><span>${state}</span></li>`;
      })
      .join('');
    const summary = leg ? `<p>A ${html(place(from))} → B ${html(place(to))} · ${status(leg)}</p>` : '';
    const itinerary = path
      ? `<p>${path.nodes.map((id) => html(place(id))).join(' → ')} · ${dur(path.seconds)} travel</p>`
      : '';
    modal(
      'Campus map',
      `
      <div class="map large" role="region" aria-label="Scrollable diagram" tabindex="0">${GapMap.render(day, from, to, leg)}</div>
      ${summary}${itinerary}
      <p>${custom() ? 'Personal estimates' : 'Fictional Alder College'} · Diagram only. Scroll sideways on smaller screens.</p>
      <h3>Places and connections</h3>
      <p>${day.nodes.map((n) => html(n.name)).join(' · ')}</p>
      <ul class="steps">${list || '<li>No connections recorded.</li>'}</ul>`,
      null,
      '',
      '',
      'full',
    );
  }
  function routeDetails() {
    const leg = selected(),
      { route, gap } = leg;
    const buffer = day.policy.buffer;
    const path = route?.edges
      .map((id, i) => {
        const e = day.edges.find((item) => item.id === id);
        const time = Math.ceil((e.meters * 60) / day.policy.speed) + e.wait;
        return `<li><div><b>${html(place(route.nodes[i + 1]))}</b><small>${html(e.name)} · ${e.kind}${custom() ? '' : ' · ' + e.meters + ' m' + (e.wait ? ' + ' + dur(e.wait) + ' wait' : '')}</small></div><b>${dur(time)}</b></li>`;
      })
      .join('');
    const extra =
      leg.slack === null
        ? 'No eligible path. Extra time alone cannot fix this transfer.'
        : leg.ok
          ? 'The transfer fits, including your buffer.'
          : `The schedule needs ${dur(leg.slack)} more between these classes, including your buffer.`;
    modal(
      'Route details',
      `<div class="route-title">${clock(option(leg.from).end)} → ${clock(option(leg.to).start)}${short(leg)}</div>
      <p>${extra}</p>
      ${
        route
          ? `<ul class="steps"><li>Leave ${html(place(route.nodes[0]))}<b>${clock(option(leg.from).end)}</b></li>${path || '<li>Stay at the same place.</li>'}
        <li>Estimated arrival<b>${GapModel.readyAt(option(leg.from).end, route.seconds)}</b></li>
        <li>Arrival buffer<b>${buffer} min</b></li>
        <li><b>Total needed</b><b>${dur(route.seconds + buffer * 60)}</b></li></ul>
        <p>Ready by ${GapModel.readyAt(option(leg.from).end, route.seconds + buffer * 60)} · ${when(gap)}. ${custom() ? 'Estimates are fixed for each path.' : 'For each path, divide distance by pace, round up to whole seconds and add the wait.'}</p>`
          : ''
      }
      ${custom() && !route ? row('places', 'pin', 'Edit campus', 'Check two-way times or add a missing connection.') : ''}
      ${row('settings', 'tune', 'Route settings', day.policy.stepFree ? 'Step-free only' : 'Stairs allowed')}`,
    );
  }
  const places = (data, node) =>
    data.nodes
      .map((n) => `<option value="${n.id}" ${n.id === node ? 'selected' : ''}>${html(n.name)}</option>`)
      .join('');
  function sectionRow(opt) {
    return `<div class="section" role="group">
      <label>Place<select name="node">${places(day, opt.node)}</select></label>
      <label>Start<input type="time" name="start" required value="${opt.start == null ? '' : clock(opt.start)}"></label>
      <label>End<input type="time" name="end" required value="${opt.end == null ? '' : clock(opt.end)}"></label>
      <button type="button" class="square" data-act="remove-section" aria-label="Remove section">${I('close')}</button>
    </div>`;
  }
  function adjustRows() {
    const rows = $('#sections').children;
    $('#add-section').disabled = rows.length >= 4;
    Array.from(rows).forEach((row, i) => {
      const label = i ? 'Alternative ' + i : 'Current section';
      row.setAttribute('aria-label', label);
      row.querySelector('button').setAttribute('aria-label', 'Remove ' + label.toLowerCase());
    });
  }
  function edit(i) {
    const event = day.events[i] || {
      id: fresh(day.events, 'e'),
      title: '',
      locked: false,
      options: [{ node: day.nodes[0].id }],
    };
    modal(
      day.events[i] ? 'Edit class' : 'Add class',
      `
      ${field('title', 'Class or commitment', event.title)}
      <h3>Sections</h3><p>The first row is your current choice. Add up to three alternatives for Gapline to try.</p>
      <div id="sections">${event.options.map(sectionRow).join('')}</div>
      <button type="button" class="text" id="add-section" data-act="add-section">${I('plus')}Add section</button>
      ${check('locked', 'Lock the current section', event.locked)}`,
      (data) => {
        const next = structuredClone(day);
        const options = data
          .getAll('node')
          .map((node, k) => ({
            id: 's' + k,
            node,
            start: mins(data.getAll('start')[k]),
            end: mins(data.getAll('end')[k]),
          }));
        const bad = options.findIndex((o) => o.end <= o.start);
        if (bad >= 0)
          return errorText('Section ' + (bad + 1) + ' must end after its start on the same day.');
        next.events[i] = { id: event.id, title: data.get('title'), locked: data.has('locked'), options };
        commit(
          next,
          day.events[i] ? 'Class updated' : 'Class added',
          undefined,
          true,
          '.event[data-id="' + i + '"]',
        );
      },
      'Save class',
      day.events[i]
        ? `<button type="button" class="danger" data-act="delete" data-id="${i}">${I('trash')}Remove</button>`
        : '',
      'wide',
    );
    adjustRows();
    if (!day.events[i]) $('[name="title"]').focus();
  }
  function review(index = 0) {
    const { best, alternatives, examined, feasible, current } = result;
    const plans = [best, ...alternatives];
    const plan = plans[index];
    if (!best) {
      const next = structuredClone(day);
      const locked = day.events.filter((e) => e.locked && e.options.length > 1);
      next.events.forEach((e) => (e.locked = false));
      const possible = locked.length && GapSolver.solve(next).best;
      const unlock = possible
        ? day.events
            .map((e, i) => (e.locked && possible.choices[i] ? html(e.title) : null))
            .filter(Boolean)
        : [];
      modal(
        'Why there’s no fix',
        `
        <p>Checked ${count(examined, 'combination')}. None fit all your classes, locks, open paths and buffer.</p>
        ${current.legs
          .filter((l) => !l.ok)
          .map(
            (l) =>
              `<div class="change"><b>${html(day.events[l.from].title)} → ${html(day.events[l.to].title)}</b>${short(l)}</div>`,
          )
          .join('')}
        <p>${possible ? 'A workable plan exists if you unlock ' + unlock.join(', ') + '. Your locks are unchanged.' : 'Add other sections by editing a class, or check whether a closure is still relevant.'}</p>
        ${possible ? '' : row('settings', 'tune', 'Review paths', 'Only reopen a path if it is available.')}`,
      );
      return;
    }
    const changes = day.events
      .map((event, i) =>
        plan.choices[i]
          ? `<div class="change"><b>${html(event.title)}</b><small>From ${section(option(i))}</small>
       <strong>To ${section(option(i, plan))}</strong></div>`
          : '',
      )
      .join('');
    modal(
      'Review fix',
      `<p>${feasible} of ${examined} schedules work with your locks. ${feasible > plans.length ? 'Showing the top four.' : ''} Fewer swaps come first, then more time on the tightest transfer, then less travel.</p>
      ${plans.length > 1 ? `<div class="picks">${plans.map((p, k) => `<button type="button" aria-pressed="${index === k}" data-act="pick" data-id="${k}">${k ? 'Option ' + (k + 1) : 'Best fit'}</button>`).join('')}</div>` : ''}
      ${changes}
      <h3>After ${count(plan.changes, 'swap')}</h3>
      <ul class="steps">${plan.legs.map((l) => `<li><div>${html(place(option(l.from, plan).node))} → ${html(place(option(l.to, plan).node))}</div>${short(l)}</li>`).join('')}</ul>
      <p>Only this plan changes. Check availability before enrolling.</p>`,
      () => commit(apply(day, plan), 'Applied ' + count(plan.changes, 'section swap')),
      'Apply fix',
    );
  }
  // For a student's own map the input is a small notebook of two-way times.
  // Unknown pairs get no edge. The router may chain known paths but never
  // fills an unknown hop with a default walking pace or a zero cost.
  let draft;
  function nextPath(nodes, edges) {
    // Prefer a missing connection. If all pairs are linked, a separate
    // stair shortcut or step-free alternative may still be useful.
    const linked = (a, b) => edges.filter((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a));
    let alternative;
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i].id,
          b = nodes[j].id;
        const seen = linked(a, b);
        if (!seen.length) return { a, b, kind: 'path' };
        if (seen.length === 1 && !alternative)
          alternative = { a, b, kind: seen[0].kind === 'stairs' ? 'path' : 'stairs' };
      }
    return alternative;
  }
  function personal(freshMap = false) {
    draft = custom() && !freshMap ? structuredClone(day) : example('custom');
    // Carry the user's buffer and stair preference, never campus-specific
    // closure identifiers, when starting a different campus.
    if (!draft.nodes.length) {
      draft.policy = { ...day.policy, closed: [] };
      draft.nodes.push({ id: 'p1', name: '' }, { id: 'p2', name: '' });
      draft.edges.push({
        id: 'r1',
        a: 'p1',
        b: 'p2',
        name: 'Path 1',
        kind: 'path',
        wait: null,
        meters: 0,
      });
    }
    drawPersonal();
  }
  function readPersonal() {
    draft.nodes.forEach((node, k) => (node.name = $('#place' + k).value.trim()));
    draft.edges.forEach((e, k) => {
      e.a = $('#a' + k).value;
      e.b = $('#b' + k).value;
      const entry = $('#minutes' + k).value;
      e.wait = entry === '' ? null : Number(entry) * 60;
      e.kind = $('#stairs' + k).checked ? 'stairs' : 'path';
    });
  }
  function labelPaths() {
    sheet.querySelectorAll('.section.path').forEach((section, k) => {
      const a = $('#a' + k).selectedOptions[0].textContent,
        b = $('#b' + k).selectedOptions[0].textContent;
      const text = a + ' ↔ ' + b;
      const label = section.querySelector('.pair-names');
      label.textContent = text;
      label.hidden = Math.max(a.length, b.length) < 14;
      section.setAttribute('aria-label', 'Path ' + (k + 1) + ', ' + a + ' to ' + b);
    });
  }
  function drawPersonal() {
    const names = structuredClone(draft);
    names.nodes.forEach((node, i) => (node.name = node.name || 'Place ' + (i + 1)));
    const pairs = draft.edges
      .map(
        (e, k) => `<div class="section path" role="group" data-index="${k}">
      <small class="pair-names" hidden></small>
      ${draft.policy.closed.includes(e.id) ? '<b class="closed">Closed in route settings</b>' : ''}
      <label>From<select id="a${k}">${places(names, e.a)}</select></label>
      <label>To<select id="b${k}">${places(names, e.b)}</select></label>
      <label>Minutes<input type="number" id="minutes${k}" min="1" max="180" required value="${e.wait === null ? '' : e.wait / 60}"></label>
      <label class="check"><input type="checkbox" id="stairs${k}" ${e.kind === 'stairs' ? 'checked' : ''}>Stairs</label>
      <button type="button" class="square" data-act="cut-path" aria-label="Remove path ${k + 1}" data-id="${k}">${I('close')}</button></div>`,
      )
      .join('');
    const nodes = draft.nodes
      .map(
        (node, i) => `<div class="place">
      <input type="text" required id="place${i}" data-place="${node.id}" aria-label="Place ${i + 1}" placeholder="Place ${i + 1}" autocomplete="off" maxlength="48" value="${html(node.name)}">
      <button type="button" data-act="cut-place" class="square" data-id="${i}" aria-label="Remove place ${i + 1}">${I('close')}</button></div>`,
      )
      .join('');
    modal(
      custom() ? 'Edit campus' : 'My campus',
      `
      <p>${custom() ? 'Use short labels and door-to-door times.' : 'Start an empty day with your own places and travel times. This replaces the example. You can undo it.'} Nothing is sent or saved automatically.</p>
      <h3>Places</h3><div class="pair">${nodes}</div>
      <button type="button" class="text" data-act="more-place" ${draft.nodes.length >= 12 ? 'disabled' : ''}>${I('plus')}Add place</button>
      <h3>Two-way paths</h3><p>Include waits in each estimate. Mark Stairs if required. A pair can have a step-free route and a separate stair shortcut. Unknown links stay unavailable.</p>
      ${pairs}
      <button type="button" class="text" data-act="more-path" ${!nextPath(draft.nodes, draft.edges) ? 'disabled' : ''}>${I('plus')}Add path</button>`,
      () => {
        readPersonal();
        draft.edges.forEach((e, k) => (e.name = 'Path ' + (k + 1)));
        commit(draft, 'Personal map saved in this tab');
      },
      custom() ? 'Update campus' : 'Start my day',
      '',
      'wide',
    );
    labelPaths();
  }
  function modifyPersonal(action, k) {
    readPersonal();
    const { nodes, edges } = draft;
    const y = sheet.scrollTop;
    if (action === 'more-place') nodes.push({ id: fresh(nodes, 'p'), name: '' });
    if (action === 'cut-place') {
      const id = nodes[k].id;
      if (nodes.length <= 1) return errorText('Keep at least one place.');
      if (
        edges.some((e) => e.a === id || e.b === id) ||
        draft.events.some((e) => e.options.some((o) => o.node === id))
      )
        return errorText('Remove the paths and class sections using this place first.');
      nodes.splice(k, 1);
    }
    if (action === 'more-path') {
      const candidate = nextPath(nodes, edges);
      if (candidate) edges.push({ id: fresh(edges, 'r'), ...candidate, meters: 0, wait: null });
    }
    if (action === 'cut-path') {
      draft.policy.closed = draft.policy.closed.filter((id) => id !== edges[k].id);
      edges.splice(k, 1);
    }
    drawPersonal();
    sheet.scrollTop = y;
    if (action === 'more-place') focusControl($('#place' + (nodes.length - 1)));
    if (action === 'more-path') focusControl($('#minutes' + (edges.length - 1)));
    if (action === 'cut-place') focusControl($('#place' + Math.min(k, nodes.length - 1)));
    if (action === 'cut-path')
      focusControl($('#minutes' + Math.min(k, edges.length - 1)) || $('[data-act=more-path]'));
  }
  function download(body, name, mime) {
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([body], { type: mime }));
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    dismiss();
    speak('Download requested · ' + name);
  }
  function calendar() {
    if (result.current.failures || !day.events.length) {
      modal(
        'Calendar export',
        '<p>Add at least one class and resolve all conflicts first. You can still save your editable plan as JSON.</p>',
      );
      return;
    }
    modal(
      'Export to calendar',
      `<p>Choose a date for ${html(day.name)}. Exports the current classes and the travel time plus buffer between them. Times follow the importing calendar’s local clock.</p>
      <label>Calendar date<input type="date" name="date" min="0001-01-01" max="9999-12-31" required></label>
      <p>Each file is a new snapshot. Importing twice may duplicate events. ${custom() ? 'Uses your estimates.' : 'This is a fictional campus.'}</p>`,
      (data) =>
        download(
          GapCalendar.ics(day, data.get('date')),
          'gapline-' + data.get('date') + '.ics',
          'text/calendar;charset=utf-8',
        ),
      'Download .ics',
    );
  }
  function files() {
    modal(
      'Plan files',
      `
      ${row('save', 'download', 'Save plan', 'Download a JSON file with the map, classes, settings and sections.')}
      ${row('load', 'upload', 'Open plan', 'Load a saved Gapline JSON file. You can undo the change.')}
      ${row('calendar', 'calendar', 'Export to calendar', 'One day of classes and transfer blocks (.ics).')}
      ${row('empty', 'plus', 'Clear schedule', 'Keep places and route settings. Remove classes from this tab.')}
      ${custom() ? row('new-campus', 'pin', 'New personal map', 'Start another map and an empty schedule. You can undo this.') : ''}
      <p>Keep your downloads private. Closing or reloading the tab resets it to the example.</p>`,
    );
  }
  function examples() {
    modal(
      'Example days',
      `<p>Open a fictional schedule at Alder College. Choose Undo to return to your previous day.</p>
      ${row('example', 'time', 'Tuesday', 'Can you reach a lab with ten minutes between classes?', 'tuesday')}
      ${row('example', 'swap', 'Lab day', 'One fix creates a second conflict. Try a joint change.', 'chain')}
      ${row('example', 'alert', 'Lift outage', 'A closed lift and a locked lab. What would have to change?', 'closed')}`,
    );
  }
  function help() {
    modal(
      'How Gapline works',
      `<h3>Can you make the next class?</h3>
      <p>Select a gap to see the fastest open path between classes. Subtract the travel time and your arrival buffer from the gap. A negative result means you’ll be short on time.</p>
      <p>Choose Test a closure to see how a single blocked path changes the route and the rest of the day. Try applies the scenario locally. Choose Undo to go back.</p>
      <h3>Try another section</h3>
      <p>Select a class to add alternatives. The lock keeps its first section fixed. Review fix compares every allowed combination across your day. It never drops a class or changes your route settings.</p>
      <h3>Plan your own day</h3>
      <p>Choose My campus to enter up to 12 places and two-way travel estimates. Add up to eight classes, with four sections each. Use File to save an editable plan or download calendar blocks.</p>
      <p>Alder College is fictional. Maps are schematic and travel times are estimates. Verify access, route conditions and section availability yourself. No enrollment, tracking or live outage feed.</p>`,
    );
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act,
      id = b.dataset.id,
      i = Number(id);
    const next = structuredClone(day);
    switch (act) {
      case 'close':
        dismiss();
        break;
      case 'undo': {
        const prior = history.pop();
        if (prior) commit(prior.day, 'Last change undone', prior.active, false);
        break;
      }
      case 'help':
        help();
        break;
      case 'rename':
        modal('Name your day', field('name', 'Day label', day.name), (data) => {
          next.name = data.get('name');
          commit(next, 'Day renamed', active);
        });
        break;
      case 'examples':
        examples();
        break;
      case 'example':
        commit(example(id), 'Example opened');
        break;
      case 'places':
        personal();
        break;
      case 'new-campus':
        personal(true);
        break;
      case 'more-place':
      case 'more-path':
      case 'cut-path':
      case 'cut-place':
        modifyPersonal(act, i);
        break;
      case 'files':
        files();
        break;
      case 'save':
        download(JSON.stringify(day, null, 2) + '\n', 'gapline.json', 'application/json');
        break;
      case 'load':
        $('#upload').click();
        break;
      case 'calendar':
        calendar();
        break;
      case 'empty':
        next.events = [];
        commit(next, 'Schedule cleared');
        break;
      case 'settings':
        settings();
        break;
      case 'add':
        edit(day.events.length);
        break;
      case 'edit':
        edit(i);
        break;
      case 'delete':
        next.events.splice(i, 1);
        commit(next, 'Class removed');
        break;
      case 'add-section': {
        const last = $('#sections').lastElementChild;
        const node = last.querySelector('select').value;
        $('#sections').insertAdjacentHTML('beforeend', sectionRow({ node }));
        adjustRows();
        focusControl($('#sections').lastElementChild.querySelector('select'));
        break;
      }
      case 'remove-section':
        b.closest('.section').remove();
        adjustRows();
        $('#add-section').focus();
        break;
      case 'lock': {
        const cls = next.events[i];
        cls.locked = !cls.locked;
        commit(
          next,
          cls.locked ? 'Section locked' : 'Section unlocked',
          active,
          true,
          '.lock[data-id="' + i + '"]',
        );
        break;
      }
      case 'leg':
        active = i;
        document
          .querySelectorAll('.transfer')
          .forEach((el) => el.setAttribute('aria-pressed', String(el === b)));
        renderDetail();
        speak($('#detail .route-title').innerText, false);
        if (window.matchMedia('(max-width: 820px)').matches) {
          $('#detail').scrollIntoView({ block: 'nearest' });
          focusControl($('#crossing'));
        }
        break;
      case 'back':
        focusControl($('.transfer[aria-pressed=true]'));
        break;
      case 'outages':
        testClosures();
        break;
      case 'simulate': {
        next.policy.closed.push(id);
        commit(
          next,
          'Simulated closure · Undo to restore',
          active,
          true,
          '.transfer[data-id="' + active + '"]',
        );
        break;
      }
      case 'route':
        routeDetails();
        break;
      case 'fix':
        review();
        break;
      case 'pick':
        review(i);
        $('.picks [aria-pressed=true]').focus({ preventScroll: true });
        break;
      case 'expand':
        expandedMap();
        break;
    }
  });
  $('#upload').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 131072) throw new Error('Choose a plan smaller than 128 KiB.');
      commit(parse(await file.text()), 'Saved plan opened');
    } catch (err) {
      errorText(
        'Could not open plan. ' +
          (err instanceof SyntaxError ? 'Choose a valid JSON file.' : err.message),
      );
    }
  });
  function clearSheet() {
    if (sheet.open) return; // A new dialog may have opened in the same task.
    $('#sheet-body').replaceChildren();
    draft = null;
    save = null;
  }
  // The native close event is queued. Remove obsolete fields immediately
  // after an import or save so the next action finds only current controls.
  function dismiss() {
    sheet.close();
    clearSheet();
  }
  sheet.addEventListener('close', clearSheet); // Also cover Escape.
  sheet.addEventListener('input', (e) => {
    // A time for the old endpoints is not an estimate for a new pair.
    if (e.target.matches('.path select')) {
      const section = e.target.closest('.path');
      const k = Number(section.dataset.index);
      const old = draft.edges[k];
      const a = $('#a' + k).value,
        b = $('#b' + k).value;
      if (a === old.a && b === old.b) return;
      // Changing destinations creates a different path. Its estimated
      // duration, accessibility assumption and closure do not carry over.
      draft.policy.closed = draft.policy.closed.filter((id) => id !== old.id);
      section.querySelector('.closed')?.remove();
      $('#minutes' + k).value = '';
      $('#stairs' + k).checked = false;
      Object.assign(old, { a, b, wait: null, kind: 'path' });
      labelPaths();
      return;
    }
    if (!e.target.dataset.place) return;
    const node = e.target.dataset.place;
    sheet.querySelectorAll('option').forEach((o) => {
      if (o.value === node) o.textContent = e.target.value.trim() || 'Unnamed';
    });
    labelPaths();
  });
  sheet.addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      if (save) save(new FormData(e.target));
    } catch (err) {
      errorText(err.message);
    }
  });
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) dismiss();
  });
  result = GapSolver.solve(day);
  render();
})();
