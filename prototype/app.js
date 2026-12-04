/* Coffee Brewers — requirements prototype. Plain JS, no build step, no network calls.
   Mirrors docs/PRODUCT_REQUIREMENTS.md: catalog items (Managing catalog items, Catalog fields),
   brew reports (Brew reports) and Validation. All data lives in memory; reload resets it. */

// ------------------------------------------------------------- helpers ---
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pad2 = n => String(n).padStart(2, '0');
const nowLocal = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const fmtWhen = at => new Date(at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtDur = s => s >= 3600 ? `${Math.floor(s / 3600)}:${pad2(Math.floor(s % 3600 / 60))}:${pad2(s % 60)}` : `${Math.floor(s / 60)}:${pad2(s % 60)}`;
// spec: Brew reports — brew time is m:ss or h:mm:ss. Returns seconds, or NaN when the format is wrong.
const parseDur = v => {
  const m = /^(?:(\d+):)?(\d+):([0-5]\d)$/.exec(String(v).trim());
  return !m || (m[1] !== undefined && +m[2] > 59) ? NaN : (+(m[1] || 0)) * 3600 + +m[2] * 60 + +m[3];
};
console.assert(parseDur('0:28') === 28 && parseDur('3:30') === 210 && parseDur('16:00:00') === 57600
  && isNaN(parseDur('90')) && isNaN(parseDur('1:75')) && isNaN(parseDur('1:60:00'))
  && fmtDur(210) === '3:30' && fmtDur(57600) === '16:00:00', 'duration self-check');
const ratio = (dose, yld) => +dose > 0 && +yld > 0 ? '1:' + (+yld / +dose).toFixed(1) : '';
const posNum = v => v === '' || v == null || (Number.isFinite(+v) && +v > 0);

// ------------------------------------------------------ model (spec: Catalog fields) ---
// f(key, label, type, extra). Types: text, area, date, num (with unit), choice (options), ref (another catalog type, optional where filter).
const f = (k, label, type = 'text', x = {}) => ({ k, label, type, ...x });
const NAME = f('name', 'Name', 'text', { req: true, msg: 'Enter a name.' }), NOTES = f('notes', 'Notes', 'area');
const KINDS = [['machine', 'Espresso machine'], ['manual', 'Manual brewer']];
const T = {
  roaster: { one: 'roaster', many: 'Roasters', fields: [NAME, f('location', 'Location'), NOTES] },
  coffee: { one: 'coffee', many: 'Coffees', fields: [NAME, f('roaster', 'Roaster', 'ref', { ref: 'roaster' }), f('origin', 'Origin'), f('process', 'Process'), f('roastLevel', 'Roast level'), f('roastDate', 'Roast date', 'date'), NOTES] },
  method: { one: 'brew method', many: 'Brew methods', fields: [{ ...NAME, hint: 'For example espresso, pour-over, immersion' }, NOTES] },
  brewer: { one: 'brewer', many: 'Brewers', fields: [{ ...NAME, hint: 'For example V60, AeroPress, or your espresso machine' }, f('kind', 'Kind', 'choice', { req: true, options: KINDS, msg: 'Choose a kind.' }), f('method', 'Default brew method', 'ref', { ref: 'method', hint: 'Filled in when you pick this brewer in a brew report' }), NOTES] },
  basket: { one: 'basket', many: 'Baskets', fields: [NAME, f('machine', 'Espresso machine', 'ref', { ref: 'brewer', where: i => i.kind === 'machine', req: true, msg: 'Choose the espresso machine this basket belongs to.' }), f('dose', 'Nominal dose', 'num', { unit: 'g' }), NOTES] },
  grinder: { one: 'grinder', many: 'Grinders', fields: [NAME, NOTES] },
};
const GEAR = ['roaster', 'method', 'brewer', 'basket', 'grinder'];
const TASTE = [['acidity', 'Acidity'], ['sweetness', 'Sweetness'], ['bitterness', 'Bitterness'], ['body', 'Body']];
const BREW_NUM = [['dose', 'Dose', 'g'], ['yield', 'Yield', 'g'], ['temp', 'Water temperature', '°C']];

// ------------------------------------------------------------ review controls ---
const PLATFORMS = [['ios', 'iOS'], ['android', 'Android']];
const DEVICE_SIZE = { phone: [390, 844] };

// ------------------------------------------------- state and sample data ---
const S = {};
function seed() { // illustrative sample data; covers active, archived, used and unused items
  const it = (id, name, x = {}) => ({ id, name, archived: false, notes: '', ...x });
  return {
    items: {
      roaster: [it('r1', 'Northbound Roasters', { location: 'Sofia' }), it('r2', 'Hill & Kiln', { location: 'Plovdiv' })],
      coffee: [
        it('c1', 'Ethiopia Guji Hambela', { roaster: 'r1', origin: 'Ethiopia', process: 'Natural', roastLevel: 'Light', roastDate: '2026-11-20' }),
        it('c2', 'Colombia Huila', { roaster: 'r2', origin: 'Colombia', process: 'Washed', roastLevel: 'Medium', roastDate: '2026-11-14' }),
        it('c3', 'House Espresso Blend', { roaster: 'r1', origin: 'Brazil, Ethiopia', process: 'Mixed', roastLevel: 'Medium-dark', roastDate: '2026-11-25' }),
        it('c4', 'Brazil Cerrado', { roaster: 'r2', origin: 'Brazil', process: 'Natural', roastLevel: 'Medium', roastDate: '2026-10-02', archived: true }),
      ],
      method: [it('m1', 'Espresso'), it('m2', 'Pour-over'), it('m3', 'Immersion'), it('m4', 'Cold brew')],
      brewer: [it('mc1', 'Single-boiler espresso machine', { kind: 'machine', method: 'm1' }), it('br1', 'V60 02', { kind: 'manual', method: 'm2' }), it('br2', 'AeroPress', { kind: 'manual', method: 'm3' }), it('br3', 'French press', { kind: 'manual', method: 'm3' })],
      basket: [it('b1', '18 g precision basket', { machine: 'mc1', dose: 18 }), it('b2', 'Stock double basket', { machine: 'mc1', dose: 16 })],
      grinder: [it('g1', 'Flat-burr grinder'), it('g2', 'Hand grinder'), it('g3', 'Blade grinder', { archived: true })],
    },
    brews: [
      { id: 'w1', coffee: 'c3', method: 'm1', at: '2026-12-03T08:10', grinder: 'g1', grind: '2.5', brewer: 'mc1', basket: 'b1', dose: 18, yield: 36, temp: 93, time: 28, rating: 4, acidity: 2, sweetness: 4, bitterness: 3, body: 4, notes: 'Chocolate and hazelnut. Slightly short on sweetness.' },
      { id: 'w2', coffee: 'c1', method: 'm2', at: '2026-12-02T09:30', grinder: 'g2', grind: '24 clicks', brewer: 'br1', basket: '', dose: 15, yield: 250, temp: 96, time: 180, rating: 5, acidity: 4, sweetness: 4, bitterness: 1, body: 2, notes: 'Bergamot and peach. Repeat this one.' },
      { id: 'w3', coffee: 'c1', method: 'm2', at: '2026-12-01T07:45', grinder: 'g2', grind: '20 clicks', brewer: 'br1', basket: '', dose: 15, yield: 250, temp: 96, time: 215, rating: 3, acidity: 5, sweetness: 2, bitterness: 2, body: 2, notes: 'Sharp and thin.' },
      { id: 'w4', coffee: 'c2', method: 'm3', at: '2026-11-28T18:20', grinder: 'g2', grind: '30 clicks', brewer: 'br3', basket: '', dose: 30, yield: 500, temp: 95, time: 240, rating: 4, acidity: 3, sweetness: 3, bitterness: 2, body: 4, notes: '' },
      { id: 'w5', coffee: 'c4', method: 'm1', at: '2026-11-10T08:05', grinder: 'g3', grind: '', brewer: 'mc1', basket: 'b2', dose: 16, yield: 32, temp: 92, time: 24, rating: 2, acidity: 1, sweetness: 2, bitterness: 4, body: 3, notes: 'Bitter and uneven. Grind looked inconsistent.' },
      { id: 'w6', coffee: 'c2', method: 'm4', at: '2026-11-26T21:00', grinder: 'g2', grind: '40 clicks', brewer: 'br3', basket: '', dose: 60, yield: 600, temp: 20, time: 57600, rating: 4, acidity: 1, sweetness: 4, bitterness: 1, body: 3, notes: 'Steeped overnight in the fridge. Smooth.' },
    ],
  };
}
const VIEW = ['platform', 'big'];
function reset() {
  const q = new URLSearchParams(location.search);
  const view = S.platform ? Object.fromEntries(VIEW.map(k => [k, S[k]])) : {
    platform: PLATFORMS.some(([k]) => k === q.get('platform')) ? q.get('platform') : 'ios', big: false,
  };
  Object.assign(S, view, seed(), {
    device: 'phone', orient: 'portrait', screen: 'brews', type: null, id: null, bid: null, stack: [],
    sheet: null, showArch: false, draft: {}, errs: {}, jumped: null,
  });
}
const item = (type = S.type, id = S.id) => S.items[type]?.find(x => x.id === id);
const brew = (id = S.bid) => S.brews.find(b => b.id === id);
const nameOf = (type, id) => { const i = item(type, id); return i ? i.name : ''; };
const active = type => S.items[type].filter(i => !i.archived);
const kindOf = id => item('brewer', id)?.kind;
// spec: Managing catalog items — in use = referenced by a brew report or by another catalog item.
const REFS = { roaster: ['coffee', 'roaster'], brewer: ['basket', 'machine'], method: ['brewer', 'method'] }; // [referencing type, its field]
function usage(type, id) {
  const brews = S.brews.filter(b => b[type] === id).length;
  const refs = REFS[type] ? S.items[REFS[type][0]].filter(x => x[REFS[type][1]] === id).length : 0;
  return { brews, refs, used: brews + refs > 0 };
}
// spec: Validation — names unique per type among non-archived items; coffees unique per roaster.
const clash = (type, cand, selfId) => active(type).some(x => x.id !== selfId && x.name.toLowerCase() === cand.name.toLowerCase()
  && (type !== 'coffee' || (x.roaster || '') === (cand.roaster || '')));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// ------------------------------------------------------------ screens ---
const BACK = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const bar = (title, back, right = '') => `<div class="bar">${back ? `<button class="back" data-a="back" aria-label="Back">${BACK}</button>` : ''}${title ? `<h1>${esc(title)}</h1>` : '<span class="grow"></span>'}${right}</div>`;
const err = k => S.errs[k] ? `<p class="err" id="e-${k}">${esc(S.errs[k])}</p>` : '';
const inv = k => S.errs[k] ? `aria-invalid="true" aria-describedby="e-${k}"` : '';
const archTag = '<span class="tag">Archived</span>';
const archToggle = () => `<label class="switch"><input type="checkbox" data-ctl-local="showArch" ${S.showArch ? 'checked' : ''}> Show archived</label>`;

// Signature: the taste diamond (acidity top, sweetness right, bitterness bottom, body left; 1–5 outward),
// coffee-bean rating, and the recipe in monospace numerals.
const AX = [['acidity', 0, -1], ['sweetness', 1, 0], ['bitterness', 0, 1], ['body', -1, 0]];
function diamond(b, size) {
  const c = size / 2, R = c - 3, pt = (x, y, v) => `${(c + x * R * v / 5).toFixed(1)},${(c + y * R * v / 5).toFixed(1)}`;
  const poly = v => AX.map(([, x, y]) => pt(x, y, v)).join(' ');
  const has = AX.some(([k]) => b[k]);
  return `<svg class="diamond" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
    <polygon class="dg-ring" points="${poly(5)}"/><polygon class="dg-ring" points="${poly(2.5)}"/>
    <path class="dg-ax" d="M${c} ${c - R}V${c + R}M${c - R} ${c}H${c + R}"/>
    ${has ? `<polygon class="dg-shape" points="${AX.map(([k, x, y]) => pt(x, y, Math.max(+b[k] || 0, .35))).join(' ')}"/>` : ''}</svg>`;
}
const BEAN = '<ellipse cx="6" cy="8" rx="4.6" ry="6.6"/><path d="M6.6 1.8C4.6 4.6 7.6 6 6 8s-2 4.4.2 6.3"/>';
const beans = r => r ? `<span class="beans" role="img" aria-label="Rating ${r} of 5">${[1, 2, 3, 4, 5].map(n => `<svg viewBox="0 0 12 16" class="bean ${n <= r ? 'on' : ''}" aria-hidden="true">${BEAN}</svg>`).join('')}</span>` : '<span class="muted small">Not rated</span>';
const tasteLabel = b => TASTE.filter(([k]) => b[k]).map(([k, l]) => `${l} ${b[k]} of 5`).join(', ') || 'No taste notes';
const yLabel = b => kindOf(b.brewer) === 'machine' ? 'Yield' : 'Water';
const recipeLine = b => [b.dose ? `${b.dose} g` : '', b.yield ? `${b.yield} g` : ''].filter(Boolean).join(' → ');
const cup = b => `<p class="cup mono">${esc(recipeLine(b) || 'No recipe')}${ratio(b.dose, b.yield) ? `<b>${ratio(b.dose, b.yield)}</b>` : ''}${b.time ? `<span>${fmtDur(+b.time)}</span>` : ''}</p>`;
const brewCard = (b, showCoffee = true) => `<button class="brew-row" data-a="openBrew" data-id="${b.id}">
    <span class="br-dg" role="img" aria-label="${tasteLabel(b)}">${diamond(b, 46)}</span>
    <span class="br-main">
      <span class="br-name">${esc(showCoffee ? nameOf('coffee', b.coffee) : nameOf('method', b.method))}</span>
      <span class="br-sub">${esc([showCoffee ? nameOf('method', b.method) : '', nameOf('brewer', b.brewer), fmtTimeOfDay(b.at)].filter(Boolean).join(' · '))}</span>
      ${cup(b)}
    </span>
    ${beans(b.rating)}</button>`;
const fmtTimeOfDay = at => at.slice(11, 16);
const fmtDay = at => new Date(at.slice(0, 10) + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const byDay = list => { const g = []; for (const b of list) { const k = b.at.slice(0, 10); (g.at(-1)?.[0] === k ? g.at(-1)[1] : g[g.push([k, []]) - 1][1]).push(b); } return g; };
const ROAST = ['light', 'medium-light', 'medium', 'medium-dark', 'dark'];
const roastIdx = lv => ROAST.indexOf(String(lv || '').trim().toLowerCase()) + 1; // 0 = unknown
const roastScale = lv => { const n = roastIdx(lv); return n ? `<span class="roast" role="img" aria-label="Roast: ${esc(lv)}">${ROAST.map((_, i) => `<i class="r${i + 1} ${i + 1 === n ? 'on' : ''}"></i>`).join('')}</span>` : ''; };
const ICON = {
  brews: '<path d="M4 9h12v4.5A5.5 5.5 0 0 1 10.5 19h-1A5.5 5.5 0 0 1 4 13.5z"/><path d="M16 10.5h1.2a2.6 2.6 0 0 1 0 5.2H15.6"/><path d="M8 3.5c-.9 1 .9 1.8 0 3M12 3.5c-.9 1 .9 1.8 0 3"/>',
  coffees: '<ellipse cx="12" cy="12" rx="6.5" ry="8.5" transform="rotate(35 12 12)"/><path d="M15.6 5.4c-3.6 1.6-.4 5.4-3.6 6.6s-.6 5.6-3.6 6.6"/>',
  gear: '<path d="M5 6h14l-5.5 8h-3z"/><path d="M8.5 19h7"/><path d="M12 14v5"/>',
};
const byNewest = list => [...list].sort((a, b) => b.at.localeCompare(a.at));
const visible = type => S.items[type].filter(i => S.showArch || !i.archived);
const empty = (h, p) => `<div class="empty"><h3>${h}</h3><p class="muted">${p}</p></div>`;

const SCREENS = {
  brews: () => {
    const list = byNewest(S.brews), [top, ...rest] = list;
    const fab = '<button class="fab" data-a="newBrew"><span aria-hidden="true">+</span> New brew</button>';
    if (!top) return `<header class="page-h"><h1>Brews</h1></header>${empty('No brew reports yet', 'Record your first brew: pick a coffee and a brew method. Everything else is optional.')}${fab}`;
    return `<header class="page-h"><h1>Brews</h1><p class="muted">${plural(S.brews.length, 'report')} · ${plural(new Set(S.brews.map(b => b.coffee)).size, 'coffee')}</p></header>
      <button class="feature" data-a="openBrew" data-id="${top.id}">
        <span class="ft-k">Latest · ${esc(fmtDay(top.at))}</span>
        <span class="ft-t">${esc(nameOf('coffee', top.coffee))}</span>
        <span class="ft-s">${esc([nameOf('method', top.method), nameOf('brewer', top.brewer)].filter(Boolean).join(' · '))}</span>
        <span class="ft-body"><span class="ft-ratio">${ratio(top.dose, top.yield) || '—'}</span><span class="ft-dg" role="img" aria-label="${tasteLabel(top)}">${diamond(top, 92)}</span></span>
        <span class="ft-foot"><span class="mono">${esc(recipeLine(top))}${top.time ? ' · ' + fmtDur(+top.time) : ''}</span>${beans(top.rating)}</span>
      </button>
      ${byDay(rest).map(([k, bs]) => `<h2 class="day">${esc(fmtDay(k + 'T00:00'))}</h2>${bs.map(b => brewCard(b)).join('')}`).join('')}
      ${fab}`;
  },

  coffees: () => `<header class="page-h"><h1>Coffees</h1><p class="muted">${plural(active('coffee').length, 'coffee')} on the shelf</p></header>
    <div class="row"><button class="btn" data-a="newItem" data-v="coffee">Add coffee</button>${archToggle()}</div>
    ${visible('coffee').length ? visible('coffee').map(c => {
      const n = S.brews.filter(b => b.coffee === c.id).length;
      return `<button class="bag r${roastIdx(c.roastLevel)}" data-a="openCoffee" data-id="${c.id}">
        <span class="bag-r">${esc(nameOf('roaster', c.roaster) || 'No roaster')}</span>
        <span class="bag-n">${esc(c.name)} ${c.archived ? archTag : ''}</span>
        <span class="bag-m">${esc([c.origin, c.process].filter(Boolean).join(' · '))}</span>
        <span class="bag-f">${roastScale(c.roastLevel)}<span class="mono small">${plural(n, 'brew')}</span></span></button>`;
    }).join('') : empty('No coffees yet', 'Add the coffees you brew so you can record reports for them.')}`,

  coffee: () => {
    const c = item('coffee', S.id); if (!c) return SCREENS.coffees();
    const rows = [['Origin', c.origin], ['Process', c.process], ['Roast level', c.roastLevel], ['Roast date', c.roastDate ? new Date(c.roastDate + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '']].filter(([, v]) => v);
    const brews = byNewest(S.brews.filter(b => b.coffee === c.id));
    const roaster = nameOf('roaster', c.roaster) + (item('roaster', c.roaster)?.archived ? ' (archived)' : '');
    return `${bar('', true, `<button class="link" data-a="editItem" data-v="coffee" data-id="${c.id}">Edit</button>`)}
      <section class="label r${roastIdx(c.roastLevel)}">
        <p class="bag-r">${esc(roaster || 'No roaster')}</p>
        <h1 class="label-t">${esc(c.name)}</h1>
        ${roastScale(c.roastLevel)}
        <dl class="facts">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      </section>
      ${c.archived ? `<p class="note">Archived: hidden when picking a coffee for a new brew. <button class="link" data-a="unarchive" data-v="coffee" data-id="${c.id}">Unarchive</button></p>` : ''}
      ${c.notes ? `<p class="words">${esc(c.notes)}</p>` : ''}
      ${c.archived ? '' : `<button class="btn full" data-a="newBrew" data-coffee="${c.id}">New brew report</button>`}
      <h2 class="day">Brew reports <span class="muted">· newest first</span></h2>
      ${brews.length ? brews.map(b => brewCard(b, false)).join('') : '<p class="muted">No brew reports for this coffee yet.</p>'}`;
  },

  gear: () => `<header class="page-h"><h1>Gear</h1><p class="muted">Everything you brew with. Items in use are archived instead of deleted.</p></header>
    <div class="list">${GEAR.map(t => {
      const all = S.items[t], a = all.filter(i => i.archived).length;
      return `<button class="gear-row" data-a="openType" data-v="${t}"><span class="g-n mono">${all.length - a}</span><span class="g-l">${T[t].many}${a ? `<span class="muted small block">${a} archived</span>` : ''}</span><span class="chev" aria-hidden="true">›</span></button>`;
    }).join('')}</div>`,

  list: () => {
    const t = T[S.type], items = visible(S.type);
    const sub = i => S.type === 'basket' ? [nameOf('brewer', i.machine), i.dose ? `${i.dose} g` : ''].filter(Boolean).join(' · ')
      : S.type === 'brewer' ? [KINDS.find(k => k[0] === i.kind)?.[1], nameOf('method', i.method)].filter(Boolean).join(' · ')
      : S.type === 'roaster' ? i.location : '';
    return `${bar(t.many, true)}
      <div class="row"><button class="btn" data-a="newItem" data-v="${S.type}">Add ${t.one}</button>${archToggle()}</div>
      <div class="list">${items.length ? items.map(i => {
        const u = usage(S.type, i.id);
        return `<button class="row-link" data-a="editItem" data-v="${S.type}" data-id="${i.id}"><span>${esc(i.name)} ${i.archived ? archTag : ''}${sub(i) ? `<span class="muted small block">${esc(sub(i))}</span>` : ''}</span><span class="muted small">${u.brews ? plural(u.brews, 'brew') : u.refs ? 'In use' : 'Unused'} ›</span></button>`;
      }).join('') : empty(`No ${t.many.toLowerCase()} yet`, `Add one to pick it in brew reports.`)}</div>`;
  },

  form: () => {
    const t = T[S.type], i = S.id ? item() : null, d = S.draft;
    if (S.id && !i) return SCREENS.list();
    const foot = !i ? '' : i.archived
      ? `<p class="note">Archived: hidden in pickers, still shown where it is already used. <button type="button" class="link" data-a="unarchive" data-v="${S.type}" data-id="${i.id}">Unarchive</button></p>`
      : `<button type="button" class="quiet-danger" data-a="askDelete">Delete ${esc(t.one)}</button>`;
    return `${bar('', true)}
      <form data-form="item" novalidate>
        <h1 class="fs-k">${i ? 'Edit' : 'New'} ${esc(t.one)}</h1>
        <label class="name-field"><span class="sr">Name, required</span><textarea name="name" class="name-in" rows="1" placeholder="${PH[S.type]}" autocomplete="off" ${inv('name')}>${esc(d.name ?? '')}</textarea></label>
        ${err('name')}${t.fields[0].hint ? `<p class="muted small">${t.fields[0].hint}</p>` : ''}
        ${S.type === 'coffee' ? bagPreview(d) : ''}
        ${t.fields.length > 1 ? `<section class="fs">${t.fields.slice(1).map(fd => field(fd, d[fd.k])).join('')}</section>` : ''}
        ${foot}
        <div class="savebar"><button class="btn full">${i ? 'Save changes' : `Add ${esc(t.one)}`}</button></div>
      </form>`;
  },

  brewForm: () => {
    const b = S.bid ? brew() : null, d = S.draft;
    if (S.bid && !b) return SCREENS.brews();
    const pick = (type, label, req) => {
      const cur = d[type] ?? '', list = S.items[type].filter(i => !i.archived || i.id === cur);
      return `<label class="field"><span>${label}${req ? ' <i class="req">required</i>' : ''}</span><select name="${type}" ${inv(type)}>
        <option value="">${req ? 'Choose…' : 'None'}</option>${list.map(i => `<option value="${i.id}" ${i.id === cur ? 'selected' : ''}>${esc(i.name)}${i.archived ? ' (archived)' : ''}</option>`).join('')}</select></label>${err(type)}`;
    };
    // Few options: tappable chips (radios). Archived items appear only when already chosen.
    const chips = (type, label, req, where = () => true, sub = () => '') => {
      const cur = d[type] ?? '', list = S.items[type].filter(i => (!i.archived && where(i)) || i.id === cur);
      const opt = (v, l, s2) => `<label class="chip"><input type="radio" name="${type}" value="${v}" ${v === cur ? 'checked' : ''}><span>${esc(l)}${s2 ? `<small>${esc(s2)}</small>` : ''}</span></label>`;
      return `<fieldset class="chips" ${S.errs[type] ? `aria-describedby="e-${type}"` : ''}><legend>${label}${req ? ' <i class="req">required</i>' : ''}</legend><div>${req ? '' : opt('', 'None')}${list.map(i => opt(i.id, i.name + (i.archived ? ' (archived)' : ''), sub(i))).join('')}</div></fieldset>${err(type)}`;
    };
    const machine = kindOf(d.brewer) === 'machine', yieldLabel = machine ? 'Yield' : 'Water';
    const io = (k, label) => `<label class="io"><span>${label}</span><input name="${k}" inputmode="decimal" placeholder="0" value="${esc(d[k] ?? '')}" ${inv(k)}><em>g</em></label>`;
    const clear = k => +d[k] ? `<button type="button" class="clear" data-a="clearField" data-v="${k}">Clear</button>` : '';
    const bars = ([k, label]) => { const v = +d[k] || 0; return `<fieldset class="bars"><legend>${label} <b class="mono">${v || '–'}</b></legend>
      <div>${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="${k}" value="${n}" ${v === n ? 'checked' : ''}><span class="bar-i ${n <= v ? 'on' : ''}" style="--h:${n}"></span><span class="sr">${n}</span></label>`).join('')}</div>${clear(k)}</fieldset>`; };
    const r = +d.rating || 0;
    return `${bar('', true)}
      <form data-form="brew" novalidate>
        <h1 class="fs-k">${b ? 'Edit brew report' : 'New brew report'}</h1>
        ${brewPreview(d)}
        <section class="fs"><h2 class="fs-h">Coffee &amp; method</h2>
          ${pick('coffee', 'Coffee', true)}
          ${chips('method', 'Brew method', true)}
          <label class="field"><span>Date and time <i class="req">required</i></span><input type="datetime-local" name="at" value="${esc(d.at ?? '')}" ${inv('at')}></label>${err('at')}
        </section>
        <section class="fs"><h2 class="fs-h">Equipment</h2>
          ${chips('brewer', 'Brewer', false, i => fitsMethod(i, d.method), i => KINDS.find(k => k[0] === i.kind)?.[1])}
          ${machine ? chips('basket', 'Basket', false, i => i.machine === d.brewer, i => i.dose ? `${i.dose} g` : '') : ''}
          <div class="grid2">${pick('grinder', 'Grinder')}<label class="field"><span>Grind setting</span><input name="grind" value="${esc(d.grind ?? '')}" placeholder="e.g. 24 clicks"></label></div>
        </section>
        <section class="fs"><h2 class="fs-h">Recipe</h2>
          <div class="io-row">${io('dose', 'Dose')}<span class="io-mid"><b id="ratio">${ratio(d.dose, d.yield) || '1:—'}</b><small>ratio</small></span>${io('yield', yieldLabel)}</div>
          ${err('dose')}${err('yield')}
          <div class="grid2"><label class="field num"><span>Water temp</span><span class="unit"><input name="temp" inputmode="decimal" placeholder="93" value="${esc(d.temp ?? '')}" ${inv('temp')}><em>°C</em></span></label>
            <label class="field num"><span>Brew time</span><input name="time" value="${esc(d.time ?? '')}" placeholder="m:ss" ${inv('time')}></label></div>
          ${err('temp')}${err('time')}
        </section>
        <section class="fs"><h2 class="fs-h">Tasting</h2>
          <fieldset class="beanpick"><legend>Overall rating <span class="muted small">1 poor – 5 excellent</span></legend>
            <div>${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="rating" value="${n}" ${r === n ? 'checked' : ''}><svg viewBox="0 0 12 16" class="bean ${n <= r ? 'on' : ''}" aria-hidden="true">${BEAN}</svg><span class="sr">${n}</span></label>`).join('')}${clear('rating')}</div></fieldset>
          <p class="muted small intensity">Intensity · 1 low – 5 high</p>
          <div class="taste-grid">${TASTE.map(bars).join('')}</div>
          <label class="field"><span>Notes</span><textarea name="notes" class="words-in" rows="3" placeholder="What did you taste? What would you change?">${esc(d.notes ?? '')}</textarea></label>
        </section>
        ${b ? '<button type="button" class="quiet-danger" data-a="askDeleteBrew">Delete brew report</button>' : ''}
        <div class="savebar"><button class="btn full">${b ? 'Save changes' : 'Save brew report'}</button></div>
      </form>`;
  },

  brew: () => {
    const b = brew(); if (!b) return SCREENS.brews();
    const gear = [['Brew method', 'method'], ['Grinder', 'grinder'], ['Brewer', 'brewer'], ['Basket', 'basket']]
      .filter(([, k]) => b[k]).map(([l, k]) => [l, nameOf(k, b[k]) + (k === 'grinder' && b.grind ? ` · ${b.grind}` : ''), item(k, b[k])?.archived]);
    const c = item('coffee', b.coffee);
    const stats = [['Dose', b.dose ? `${b.dose} g` : '—'], [yLabel(b), b.yield ? `${b.yield} g` : '—'], ['Time', b.time ? fmtDur(+b.time) : '—'], ['Temp', b.temp ? `${b.temp} °C` : '—']];
    return `${bar('', true, `<button class="link" data-a="editBrew">Edit</button>`)}
      <section class="hero">
        <p class="hero-k">${esc(nameOf('roaster', c?.roaster) || 'Brew report')}</p>
        <h1 class="hero-t">${esc(c?.name || 'Brew report')} ${c?.archived ? archTag : ''}</h1>
        <p class="hero-m">${esc(fmtWhen(b.at))}</p>
        <p class="hero-ratio"><span>${ratio(b.dose, b.yield) || '—'}</span><small>brew ratio</small></p>
        <dl class="stats">${stats.map(([k, v]) => `<div><dt>${k}</dt><dd class="mono">${v}</dd></div>`).join('')}</dl>
      </section>
      <section class="tasting" role="img" aria-label="${(b.rating ? `Rating ${b.rating} of 5. ` : '') + tasteLabel(b)}">
        <div class="t-dg" aria-hidden="true">${diamond(b, 132)}${AX.map(([k]) => `<span class="t-ax ${k}">${TASTE.find(t => t[0] === k)[1]}</span>`).join('')}</div>
        <div class="t-side" aria-hidden="true">${beans(b.rating)}
          <dl>${TASTE.map(([k, l]) => `<div><dt>${l}</dt><dd class="mono">${b[k] || '–'}<small>/5</small></dd></div>`).join('')}</dl></div>
      </section>
      ${b.notes ? `<p class="words">${esc(b.notes)}</p>` : ''}
      <h2 class="day">Equipment</h2>
      <dl class="facts">${gear.map(([l, v, a]) => `<dt>${l}</dt><dd>${esc(v)} ${a ? archTag : ''}</dd>`).join('')}</dl>
      <button class="btn ghost danger-ink full" data-a="askDeleteBrew">Delete brew report</button>`;
  },
};
function field(fd, val) {
  const id = `f-${fd.k}`, lab = `<span>${fd.label}${fd.req ? ' <i class="req">required</i>' : ''}</span>`, hint = fd.hint ? `<span class="muted small block">${fd.hint}</span>` : '';
  if (fd.k === 'kind') return `<fieldset class="kinds" ${S.errs.kind ? 'aria-describedby="e-kind"' : ''}><legend>${fd.label} <i class="req">required</i></legend><div>${fd.options.map(([v, l]) => `<label class="kind"><input type="radio" name="kind" value="${v}" ${val === v ? 'checked' : ''}>
      <span><svg viewBox="0 0 24 24" aria-hidden="true">${KIND_ICON[v]}</svg><b>${l}</b><small>${v === 'machine' ? 'Espresso; holds baskets' : 'Pour-over, immersion and more'}</small></span></label>`).join('')}</div></fieldset>${err('kind')}`;
  let input;
  if (fd.type === 'area') input = `<textarea id="${id}" name="${fd.k}" rows="3">${esc(val ?? '')}</textarea>`;
  else if (fd.type === 'ref' || fd.type === 'choice') {
    const list = fd.type === 'choice' ? fd.options.map(([v, l]) => ({ id: v, name: l }))
      : S.items[fd.ref].filter(i => (!i.archived && (!fd.where || fd.where(i))) || i.id === val);
    input = `<select id="${id}" name="${fd.k}" ${inv(fd.k)}><option value="">${fd.req ? 'Choose…' : 'None'}</option>${list.map(i => `<option value="${i.id}" ${i.id === val ? 'selected' : ''}>${esc(i.name)}${i.archived ? ' (archived)' : ''}</option>`).join('')}</select>`;
  } else if (fd.type === 'num') input = `<span class="unit"><input id="${id}" name="${fd.k}" inputmode="decimal" value="${esc(val ?? '')}" ${inv(fd.k)}><em>${fd.unit}</em></span>`;
  else input = `<input id="${id}" name="${fd.k}" type="${fd.type === 'date' ? 'date' : 'text'}" value="${esc(val ?? '')}" ${inv(fd.k)}>`;
  // Roast level stays free text (spec); quick picks fill it.
  const extra = fd.k === 'roastLevel' ? `<span class="quick">${ROAST.map((lv, n) => `<button type="button" class="qp r${n + 1}" data-a="pickRoast" data-v="${lv[0].toUpperCase() + lv.slice(1)}" aria-pressed="${roastIdx(val) === n + 1}">${lv[0].toUpperCase() + lv.slice(1)}</button>`).join('')}</span>` : '';
  return `<label class="field">${lab}${hint}${input}</label>${extra}${err(fd.k)}`;
}
const PH = { roaster: 'Roaster name', coffee: 'Coffee name', method: 'e.g. Pour-over', brewer: 'e.g. V60 02', basket: 'e.g. 18 g precision', grinder: 'e.g. Hand grinder' };
const KIND_ICON = {
  machine: '<rect x="4" y="3.5" width="16" height="8" rx="2"/><path d="M8 11.5v2.5M16 11.5v2.5M8.5 20.5h7M9.5 14h5v3.5a2.5 2.5 0 0 1-5 0z"/>',
  manual: '<path d="M4.5 6h15l-5.5 8.5h-4z"/><path d="M8 20h8M12 14.5V20"/>',
};
// Live previews in forms: they repeat the form's content, so they are hidden from assistive tech.
const brewPreview = d => {
  const c = item('coffee', d.coffee), t = parseDur(d.time ?? '');
  return `<div id="preview" class="feature pv" aria-hidden="true">
    <span class="ft-k">${esc(nameOf('roaster', c?.roaster) || 'Live preview')}</span>
    <span class="ft-t">${esc(c?.name || 'Choose a coffee')}</span>
    <span class="ft-s">${esc([nameOf('method', d.method), nameOf('brewer', d.brewer), nameOf('basket', d.basket)].filter(Boolean).join(' · ') || 'Method · brewer')}</span>
    <span class="ft-body"><span class="ft-ratio">${ratio(d.dose, d.yield) || '<span class="dim">1:—</span>'}</span><span class="ft-dg">${diamond(d, 84)}</span></span>
    <span class="ft-foot"><span class="mono">${esc(recipeLine(d) || '— g → — g')}${t > 0 ? ' · ' + fmtDur(t) : ''}</span>${beans(+d.rating || 0)}</span></div>`;
};
const bagPreview = d => `<div id="preview" class="bag pv-bag r${roastIdx(d.roastLevel)}" aria-hidden="true">
    <span class="bag-r">${esc(nameOf('roaster', d.roaster) || 'Roaster')}</span>
    <span class="bag-n">${esc(d.name || 'Coffee name')}</span>
    <span class="bag-m">${esc([d.origin, d.process].filter(Boolean).join(' · ') || 'Origin · process')}</span>
    <span class="bag-f">${roastScale(d.roastLevel) || '<span class="small">Roast level</span>'}<span class="mono small">${d.roastDate ? 'Roasted ' + esc(d.roastDate) : ''}</span></span></div>`;
function refreshPreview() {
  const p = $('#preview'); if (!p) return;
  const html = S.screen === 'brewForm' ? brewPreview(S.draft) : S.type === 'coffee' ? bagPreview(S.draft) : '';
  if (html) p.outerHTML = html;
}
const TABS = [['brews', 'Brews'], ['coffees', 'Coffees'], ['gear', 'Gear']];
const TAB_OF = { brews: 'brews', brew: 'brews', brewForm: 'brews', coffees: 'coffees', coffee: 'coffees', gear: 'gear', list: 'gear', form: null };

// ------------------------------------------------------------ sheets ---
const SHEETS = {
  delete: () => {
    const i = item(), t = T[S.type], u = usage(S.type, i?.id);
    if (!i) return '<h2 id="sh-t" tabindex="-1">Item not found</h2><button class="btn ghost" data-a="closeSheet">Close</button>';
    const why = [u.brews ? plural(u.brews, 'brew report') : '', u.refs ? plural(u.refs, T[REFS[S.type][0]].one) : ''].filter(Boolean).join(' and ');
    return u.used
      ? `<h2 id="sh-t" tabindex="-1">“${esc(i.name)}” will be archived</h2>
        <p>It is used by ${why}, so it can’t be deleted. Archiving hides it from pickers; records that use it keep showing it. You can unarchive it later.</p>
        <div class="row end"><button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn" data-a="confirmDelete">Archive</button></div>`
      : `<h2 id="sh-t" tabindex="-1">Delete “${esc(i.name)}”?</h2>
        <p class="muted">No brew report uses it. This can’t be undone.</p>
        <div class="row end"><button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn danger" data-a="confirmDelete">Delete</button></div>`;
  },
  deleteBrew: () => `<h2 id="sh-t" tabindex="-1">Delete this brew report?</h2>
    <p class="muted">${esc(nameOf('coffee', brew()?.coffee))} · ${esc(brew() ? fmtWhen(brew().at) : '')}. This can’t be undone.</p>
    <div class="row end"><button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn danger" data-a="confirmDeleteBrew">Delete</button></div>`,
};

// ------------------------------------------------------------ navigation ---
// A small stack: go() pushes the current place, back() pops it; tabs start a new stack.
const place = () => ({ screen: S.screen, type: S.type, id: S.id, bid: S.bid });
function go(screen, patch = {}, push = true) {
  if (push) S.stack.push(place());
  Object.assign(S, { screen, sheet: null, jumped: null }, patch); render();
}
const gone = () => (['brew', 'brewForm'].includes(S.screen) && S.bid && !brew()) || (['coffee', 'form'].includes(S.screen) && S.id && !item());
function back() {
  do { Object.assign(S, S.stack.pop() || { screen: TAB_OF[S.screen] || 'brews', type: null, id: null, bid: null }); } while (gone());
  S.draft = {}; S.errs = {}; S.sheet = null; S.jumped = null; render();
}
const openItemForm = (type, id) => { S.draft = id ? { ...item(type, id) } : {}; S.errs = {}; go('form', { type, id: id || null }); };
const brewToDraft = b => ({ ...b, time: b.time ? fmtDur(+b.time) : '' });
const openBrewForm = (bid, coffee) => { S.draft = bid ? brewToDraft(brew(bid)) : { at: nowLocal(), coffee: coffee || '' }; S.errs = {}; go('brewForm', { bid: bid || null }); };

// ------------------------------------------------------------ actions ---
const A = {
  back: () => back(),
  tab: t => { S.stack = []; S.draft = {}; S.errs = {}; go(t.dataset.v, { type: null, id: null, bid: null }, false); },
  openBrew: t => go('brew', { bid: t.dataset.id }),
  openCoffee: t => go('coffee', { type: 'coffee', id: t.dataset.id }),
  openType: t => go('list', { type: t.dataset.v, id: null }),
  newItem: t => openItemForm(t.dataset.v),
  editItem: t => openItemForm(t.dataset.v, t.dataset.id),
  newBrew: t => openBrewForm(null, t.dataset.coffee),
  editBrew: () => openBrewForm(S.bid),
  askDelete: t => { if (item()) sheet('delete'); },
  askDeleteBrew: () => brew() && sheet('deleteBrew'),
  confirmDelete: () => {
    const i = item(), u = usage(S.type, i.id), label = T[S.type].one;
    if (u.used) { i.archived = true; S.draft.archived = true; closeSheet(); render(false); return toast(`Archived. Records that use this ${label} still show it.`); }
    S.items[S.type] = S.items[S.type].filter(x => x.id !== i.id); closeSheet(); back(); toast('Deleted.');
  },
  confirmDeleteBrew: () => { S.brews = S.brews.filter(b => b.id !== S.bid); closeSheet(); back(); toast('Brew report deleted.'); },
  unarchive: t => {
    const type = t.dataset.v, i = item(type, t.dataset.id);
    if (clash(type, i, i.id)) return toast(`Another ${T[type].one} is already called “${i.name}”. Rename one first.`);
    i.archived = false; if (S.screen === 'form') S.draft.archived = false; render(false); toast('Unarchived.');
  },
  closeSheet: () => closeSheet(),
  clearField: t => { S.draft[t.dataset.v] = ''; render(false); },
  pickRoast: t => { S.draft.roastLevel = t.dataset.v; render(false); $(`[data-a="pickRoast"][data-v="${t.dataset.v}"]`)?.focus({ preventScroll: true }); },
};
// spec: Validation
function checkNums(pairs) { for (const [k, v] of pairs) if (!posNum(v)) S.errs[k] = 'Enter a number greater than 0.'; }
function showErrors() { render(false); const k = Object.keys(S.errs)[0]; $(`[name="${k}"]`)?.focus(); }
const FORMS = {
  item: fm => {
    const t = T[S.type], d = S.draft; S.errs = {};
    for (const fd of t.fields) d[fd.k] = (fm[fd.k]?.value ?? '').trim();
    for (const fd of t.fields) if (fd.req && !d[fd.k]) S.errs[fd.k] = fd.msg;
    if (d.name && clash(S.type, d, S.id)) S.errs.name = `You already have a ${t.one} called “${d.name}”${S.type === 'coffee' ? ' from this roaster' : ''}.`;
    if (S.type === 'brewer' && S.id && d.kind === 'manual' && S.items.basket.some(b => b.machine === S.id)) S.errs.kind = 'Baskets belong to this espresso machine. Move or delete them first.';
    checkNums(t.fields.filter(fd => fd.type === 'num').map(fd => [fd.k, d[fd.k]]));
    if (Object.keys(S.errs).length) return showErrors();
    const vals = Object.fromEntries(t.fields.map(fd => [fd.k, fd.type === 'num' && d[fd.k] !== '' ? +d[fd.k] : d[fd.k]]));
    if (S.id) Object.assign(item(), vals); else S.items[S.type].push({ id: S.type[0] + Date.now(), archived: false, ...vals });
    const isNew = !S.id; back(); toast(isNew ? `${t.one[0].toUpperCase() + t.one.slice(1)} added.` : 'Saved.');
  },
  brew: fm => {
    const d = S.draft; S.errs = {};
    for (const el of fm.elements) if (el.name && el.type !== 'radio') d[el.name] = el.value.trim();
    if (!d.coffee) S.errs.coffee = 'Choose a coffee.';
    if (!d.method) S.errs.method = 'Choose a brew method.';
    if (!d.at) S.errs.at = 'Enter the date and time of the brew.';
    checkNums(BREW_NUM.map(([k]) => [k, d[k]]));
    if (d.time && !(parseDur(d.time) > 0)) S.errs.time = 'Enter the time as m:ss (for example 3:30) or h:mm:ss, greater than 0.';
    if (Object.keys(S.errs).length) return showErrors();
    if (kindOf(d.brewer) !== 'machine') d.basket = '';
    const n = v => v === '' || v == null ? '' : +v;
    const vals = { ...d, time: d.time ? parseDur(d.time) : '', ...Object.fromEntries([...BREW_NUM.map(([k]) => k), 'rating', ...TASTE.map(([k]) => k)].map(k => [k, n(d[k])])) };
    if (S.bid) { Object.assign(brew(), vals); back(); toast('Saved.'); }
    else { const id = 'w' + Date.now(); S.brews.push({ ...vals, id }); S.draft = {}; S.errs = {}; go('brew', { bid: id }, false); toast('Brew report saved.'); }
  },
};

// ------------------------------------------------------------- render ---
const signal = on => `<svg width="17" height="11" viewBox="0 0 17 11">${[[0, 7, 4], [4.5, 5, 6], [9, 2.5, 8.5], [13.5, 0, 11]].map(([x, y, h]) => `<rect x="${x}" y="${y}" width="3" height="${h}" rx="1" opacity="${on ? 1 : .3}"/>`).join('')}</svg>`;
const BATTERY_IOS = '<svg width="25" height="12" viewBox="0 0 25 12"><rect x=".5" y=".5" width="21" height="11" rx="3.2" fill="none" stroke="currentColor" opacity=".45"/><rect x="2" y="2" width="15" height="8" rx="1.8"/><path d="M23 4v4a2 2 0 0 0 0-4z" opacity=".45"/></svg>';
const BATTERY_ANDROID = '<svg width="9" height="14" viewBox="0 0 9 14"><rect x="2.5" y="0" width="4" height="1.6" rx=".5"/><rect x=".6" y="1.6" width="7.8" height="11.8" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="2" y="4.6" width="5" height="7.4" rx=".6"/></svg>';
function frameTop() {
  const ios = S.platform === 'ios';
  return `<div class="sb" aria-hidden="true"><span>9:41</span>${ios ? '<span class="isl"></span>' : ''}<span class="sb-r">${signal(true)}${ios ? BATTERY_IOS : BATTERY_ANDROID}</span></div>`;
}
let lastKey = '';
function render(enter = true) {
  const s = SCREENS[S.screen] ? S.screen : 'brews', key = [s, S.type, S.id, S.bid].join(':');
  const y = $('#scroll')?.scrollTop || 0;
  const d = $('#device'); Object.assign(d.dataset, { platform: S.platform, device: S.device, orient: S.orient }); d.classList.toggle('big', S.big);
  const cur = TAB_OF[s] ?? (S.type === 'coffee' ? 'coffees' : 'gear');
  const tabs = ['form', 'brewForm'].includes(s) ? '' : `<nav class="tabs" aria-label="Sections">${TABS.map(([k, l]) => `<button data-a="tab" data-v="${k}" ${cur === k ? 'aria-current="page"' : ''}><span class="ti"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg></span><span>${l}</span></button>`).join('')}</nav>`;
  $('#app').innerHTML = frameTop() + `<div class="body"><main class="scroll" id="scroll" tabindex="-1">${SCREENS[s]()}</main></div>` + tabs + '<span class="home-ind" aria-hidden="true"></span>';
  const sc = $('#scroll');
  if (key !== lastKey) { sc.scrollTop = 0; if (enter && !calm()) sc.classList.add('enter'); } else sc.scrollTop = y;
  lastKey = key;
  if (!S.jumped && location.hash) history.replaceState(null, '', location.pathname + location.search);
  renderLayer(); renderCtl(); renderRails(); fit();
}

let opener = null;
function sheet(key) { opener = document.activeElement; S.sheet = key; renderLayer(); renderRails(); }
function closeSheet() { S.sheet = null; renderLayer(); renderRails(); (opener?.isConnected ? opener : $('#scroll'))?.focus({ preventScroll: true }); opener = null; }
function renderLayer() {
  const L = $('#layer'), on = !!S.sheet && SHEETS[S.sheet];
  $('#app').inert = !!on; L.hidden = !on;
  L.innerHTML = on ? `<div class="scrim" data-a="closeSheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t">${SHEETS[S.sheet]()}</div>` : '';
  if (on) $('#sh-t')?.focus({ preventScroll: true });
}
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2800); }

function fit() {
  const [w, h] = DEVICE_SIZE.phone, box = $('#stageIn'), pad = 28;
  const z = Math.min(1, (box.clientWidth - pad) / (w + 24), (Math.max(box.clientHeight, 420) - pad) / (h + 24));
  const d = $('#device'); d.style.width = w + 'px'; d.style.height = h + 'px'; d.style.zoom = z.toFixed(3);
}
new ResizeObserver(() => fit()).observe($('#stageIn'));

// --------------------------------------------------- review rails ---
const FLOW = [
  ['Brew reports', [['brews', 'Brew list'], ['no-brews', 'No brews yet (clears reports)'], ['new-brew', 'New brew report'], ['brew-errors', 'Brew form with errors'], ['espresso-brew', 'New espresso brew (basket)'], ['brew', 'Brew report'], ['brew-cold', 'Cold brew (hours)'], ['brew-archived', 'Report using archived items'], ['edit-brew', 'Edit a brew report'], ['delete-brew', 'Delete a brew report']]],
  ['Coffees', [['coffees', 'Coffee list'], ['coffee', 'Coffee with its reports'], ['new-coffee', 'Add a coffee'], ['coffee-dup', 'Duplicate coffee name']]],
  ['Gear', [['gear', 'Gear overview'], ['grinders', 'Grinders'], ['roaster', 'Edit a roaster'], ['edit-brewer', 'Edit an espresso machine'], ['new-basket', 'Add a basket'], ['delete-unused', 'Delete an unused item'], ['archive-used', 'Delete a used item (archives)'], ['archive-roaster', 'Delete a roaster used by a coffee'], ['archived', 'Archived items, unarchive']]],
  ['Display', [['android', 'Android'], ['bigtext', 'Large text']]],
];
const on = s => S.screen === s && !S.sheet;
const formOf = type => on('form') && S.type === type;
const REQS = [
  { sec: 'Platforms and scope', id: 'P1', text: 'iOS and Android', prov: true, shows: () => true, go: 'android', how: 'Switch Platform above the device.' },
  { sec: 'Platforms and scope', id: 'P2', text: 'Single user, data on the device, no sign-in, works offline', shows: () => on('brews'), go: 'brews', how: 'There is no sign-in and no network call anywhere in the prototype.' },
  { sec: 'Managing catalog items', id: 'M1', text: 'Each item type has a list to add, edit and delete items', shows: () => on('list') || on('coffees'), go: 'grinders', how: 'Add, open and edit an item from the list.' },
  { sec: 'Managing catalog items', id: 'M2', text: 'Deleting an unused item removes it after confirmation', shows: () => S.sheet === 'delete' && !usage(S.type, S.id).used, go: 'delete-unused', how: 'Press Delete: the item leaves the list.' },
  { sec: 'Managing catalog items', id: 'M3', text: 'Deleting a used item archives it instead, and says so', shows: () => S.sheet === 'delete' && usage(S.type, S.id).used, go: 'archive-used', how: 'Press Archive: a message confirms it, the form shows “Archived”.' },
  { sec: 'Managing catalog items', id: 'M4', text: 'Archived items are hidden from pickers', shows: () => on('brewForm') && !S.bid, go: 'new-brew', how: 'Open the Grinder picker: “Blade grinder” (archived) is not offered.' },
  { sec: 'Managing catalog items', id: 'M5', text: 'Existing reports still show archived items', shows: () => on('brew') && ['coffee', 'grinder', 'basket', 'brewer', 'method'].some(k => item(k, brew()?.[k])?.archived), go: 'brew-archived' },
  { sec: 'Managing catalog items', id: 'M6', text: 'Show archived items in a list and unarchive them', shows: () => (on('list') || on('coffees')) && S.showArch, go: 'archived', how: 'Open “Blade grinder” and press Unarchive.' },
  { sec: 'Managing catalog items', id: 'M7', text: 'Items referenced by other items are in use: roaster by a coffee, espresso machine by a basket, brew method by a brewer', shows: () => S.sheet === 'delete' && usage(S.type, S.id).refs > 0, go: 'archive-roaster', how: 'Press Archive: the roaster stays on its coffees.' },
  { sec: 'Catalog fields', id: 'C1', text: 'Coffee: name*, roaster, origin, process, roast level, roast date, notes', prov: true, shows: () => formOf('coffee'), go: 'new-coffee' },
  { sec: 'Catalog fields', id: 'C2', text: 'Roaster: name*, location, notes', prov: true, shows: () => formOf('roaster'), go: 'roaster' },
  { sec: 'Catalog fields', id: 'C3', text: 'Basket: name*, espresso machine*, nominal dose (g), notes', prov: true, shows: () => formOf('basket'), go: 'new-basket' },
  { sec: 'Catalog fields', id: 'C4', text: 'Brewer: name*, kind* (espresso machine or manual brewer), default brew method, notes', prov: true, shows: () => formOf('brewer'), go: 'edit-brewer' },
  { sec: 'Catalog fields', id: 'C5', text: 'Brew method, grinder: name*, notes', prov: true, shows: () => ['method', 'grinder'].some(formOf), go: 'edit-grinder' },
  { sec: 'Catalog fields', id: 'C6', text: 'A brewer’s kind can’t change to manual while baskets belong to it', prov: true, shows: () => formOf('brewer') && !!S.errs.kind, go: 'edit-brewer', how: 'Set Kind to Manual brewer and Save: an error appears.' },
  { sec: 'Brew reports', id: 'B1', text: 'Report fields: what was brewed, equipment, recipe, result', prov: true, shows: () => on('brewForm'), go: 'new-brew' },
  { sec: 'Brew reports', id: 'B2', text: 'Coffee, brew method and date/time are required; date defaults to now', shows: () => on('brewForm') && !S.bid, go: 'new-brew', how: 'Save without a method: an error appears.' },
  { sec: 'Brew reports', id: 'B3', text: 'Ratio is calculated from yield ÷ dose, not entered', shows: () => (on('brew') && ratio(brew()?.dose, brew()?.yield)) || on('brewForm'), go: 'brew', how: 'In the form, change dose or yield: the ratio updates.' },
  { sec: 'Brew reports', id: 'B4', text: 'Edit a report; delete it after confirmation', shows: () => S.sheet === 'deleteBrew' || (on('brewForm') && !!S.bid), go: 'delete-brew' },
  { sec: 'Brew reports', id: 'B5', text: 'A coffee shows its brew reports, newest first', shows: () => on('coffee'), go: 'coffee' },
  { sec: 'Brew reports', id: 'B6', text: 'Picking a brewer fills in its default brew method', shows: () => on('brewForm'), go: 'new-brew', how: 'Pick Brewer “V60 02”: Brew method becomes Pour-over.' },
  { sec: 'Brew reports', id: 'B6a', text: 'Brewers are limited to the chosen brew method; changing the method clears a brewer that no longer fits', shows: () => on('brewForm') && !!S.draft.method, go: 'espresso-brew', how: 'Pick Brew method “Pour-over”: the espresso machine and basket are cleared and only V60 02 is listed.' },
  { sec: 'Brew reports', id: 'B7', text: 'Basket appears only for an espresso machine and lists its baskets', shows: () => on('brewForm') && kindOf(S.draft.brewer) === 'machine', go: 'espresso-brew', how: 'Pick Brewer “None”: the Basket field disappears and is cleared.' },
  { sec: 'Brew reports', id: 'B8', text: 'Second weight is labelled Yield for an espresso machine, Water otherwise', shows: () => on('brewForm'), go: 'espresso-brew' },
  { sec: 'Brew reports', id: 'B9', text: 'Brew time as m:ss, or h:mm:ss for long brews', shows: () => on('brewForm') || (on('brew') && brew()?.time >= 3600), go: 'brew-cold' },
  { sec: 'Brew reports', id: 'B10', text: 'Rating is quality (1 poor – 5 excellent); taste attributes are intensity (1 low – 5 high)', prov: true, shows: () => on('brewForm'), go: 'new-brew' },
  { sec: 'Validation', id: 'V1', text: 'Numbers and brew time must be greater than zero', prov: true, shows: () => Object.values(S.errs).some(e => e.includes('greater than 0')), go: 'brew-errors' },
  { sec: 'Validation', id: 'V2', text: 'Names are unique per type among non-archived items (any case); coffees per roaster', prov: true, shows: () => !!S.errs.name?.includes('already have'), go: 'coffee-dup' },
  { sec: 'Validation', id: 'V3', text: 'Missing required fields are shown; entered values are kept', prov: true, shows: () => on('brewForm') && (S.errs.coffee || S.errs.method || S.errs.at), go: 'brew-errors' },
  { sec: 'Managing catalog items', id: 'M8', text: 'Unarchiving is refused while an active item has the same name', prov: true, shows: () => false, go: 'archived', how: 'Add a grinder named “Blade grinder”, then unarchive the archived one: it is refused.' },
  { sec: 'Open product decisions', id: 'PD-05', text: 'Data export and backup', status: 'open', go: null },
  { sec: 'Open product decisions', id: 'PD-06', text: 'Further features (statistics, brew again, photos, TDS)', status: 'open', go: null },
];
// Jumps keep the reviewer's data; ensure() re-adds a sample item only if it was deleted.
function ensure(type, id) {
  if (type === 'brew') { if (!brew(id)) S.brews.push(seed().brews.find(b => b.id === id)); return; }
  if (!item(type, id)) S.items[type].push(seed().items[type].find(i => i.id === id));
}
const at = (stack, screen, patch = {}) => { S.stack = stack.map(s => typeof s === 'string' ? { screen: s } : s); Object.assign(S, { type: null, id: null, bid: null, screen }, patch); };
const itemForm = (stack, type, id) => { if (id) ensure(type, id); at(stack, 'form', { type, id: id || null }); S.draft = id ? { ...item(type, id) } : {}; };
const brewDraft = bid => { ensure('brew', bid); S.draft = brewToDraft(brew(bid)); };
const JUMPS = { // never deletes, archives or saves on the reviewer's behalf
  brews: () => at([], 'brews'),
  'no-brews': () => { S.brews = []; at([], 'brews'); },
  'new-brew': () => { at(['brews'], 'brewForm'); S.draft = { at: nowLocal(), coffee: '' }; },
  'brew-errors': () => { at(['brews'], 'brewForm'); S.draft = { at: nowLocal(), coffee: 'c1', dose: '15', yield: '0', grind: '22 clicks', time: '90' }; S.errs = { method: 'Choose a brew method.', yield: 'Enter a number greater than 0.', time: 'Enter the time as m:ss (for example 3:30) or h:mm:ss, greater than 0.' }; },
  'espresso-brew': () => { ensure('brewer', 'mc1'); ensure('basket', 'b1'); at(['brews'], 'brewForm'); S.draft = { at: nowLocal(), coffee: 'c3', brewer: 'mc1', method: 'm1', basket: 'b1' }; },
  'brew-cold': () => { ensure('brew', 'w6'); at(['brews'], 'brew', { bid: 'w6' }); },
  brew: () => { ensure('brew', 'w2'); at(['brews'], 'brew', { bid: 'w2' }); },
  'brew-archived': () => { ensure('brew', 'w5'); at(['brews'], 'brew', { bid: 'w5' }); },
  'edit-brew': () => { brewDraft('w1'); at(['brews', { screen: 'brew', bid: 'w1' }], 'brewForm', { bid: 'w1' }); },
  'delete-brew': () => { ensure('brew', 'w3'); at(['brews'], 'brew', { bid: 'w3' }); S.sheet = 'deleteBrew'; },
  coffees: () => at([], 'coffees'),
  coffee: () => { ensure('coffee', 'c1'); at(['coffees'], 'coffee', { type: 'coffee', id: 'c1' }); },
  'new-coffee': () => itemForm(['coffees'], 'coffee'),
  'coffee-dup': () => { itemForm(['coffees'], 'coffee'); S.draft = { name: 'colombia huila', roaster: 'r2', origin: 'Colombia' }; S.errs = { name: 'You already have a coffee called “colombia huila” from this roaster.' }; },
  gear: () => at([], 'gear'),
  grinders: () => at(['gear'], 'list', { type: 'grinder' }),
  roaster: () => itemForm(['gear', { screen: 'list', type: 'roaster' }], 'roaster', 'r1'),
  'edit-grinder': () => itemForm(['gear', { screen: 'list', type: 'grinder' }], 'grinder', 'g2'),
  'archive-roaster': () => { itemForm(['gear', { screen: 'list', type: 'roaster' }], 'roaster', 'r2'); if (!item().archived) S.sheet = 'delete'; },
  'edit-brewer': () => itemForm(['gear', { screen: 'list', type: 'brewer' }], 'brewer', 'mc1'),
  'new-basket': () => itemForm(['gear', { screen: 'list', type: 'basket' }], 'basket'),
  'delete-unused': () => { itemForm(['gear', { screen: 'list', type: 'brewer' }], 'brewer', 'br2'); if (!usage('brewer', 'br2').used && !item().archived) S.sheet = 'delete'; },
  'archive-used': () => { itemForm(['gear', { screen: 'list', type: 'grinder' }], 'grinder', 'g1'); if (!item().archived) S.sheet = 'delete'; },
  archived: () => { S.showArch = true; at(['gear'], 'list', { type: 'grinder' }); },
  android: () => { S.platform = 'android'; at([], 'brews'); },
  bigtext: () => { S.big = true; ensure('brew', 'w2'); at(['brews'], 'brew', { bid: 'w2' }); },
};
function jump(key, push = true) {
  if (!JUMPS[key]) return;
  Object.assign(S, { sheet: null, errs: {}, draft: {} }); opener = null;
  JUMPS[key](); S.jumped = key;
  if (push && location.hash !== '#' + key) history.pushState(null, '', '#' + key);
  render();
}
function renderRails() {
  $('#flow').innerHTML = `<h2>Flow</h2>` + FLOW.map(([t, items]) => `<h3>${t}</h3>${items.map(([k, l]) => `<button data-jump="${k}" aria-current="${S.jumped === k}">${l}</button>`).join('')}`).join('')
    + `<button class="reset" data-ctl="reset">Reset demo data</button>`;
  const confirmed = REQS.filter(r => !r.status);
  const here = confirmed.filter(r => r.shows()), gaps = confirmed.filter(r => !r.go);
  const open = REQS.filter(r => r.status), rest = confirmed.filter(r => !here.includes(r) && !gaps.includes(r));
  const body = r => `<span class="rq-id">${r.id}</span><span>${esc(r.text)}${r.prov ? '<span class="rq-st prov">provisional</span>' : ''}${r.status ? `<span class="rq-st">${r.status}</span>` : ''}${r.how ? `<span class="rq-how">Try: ${esc(r.how)}</span>` : ''}<span class="rq-sec">${esc(r.sec)}</span></span>`;
  const row = (r, hit) => r.go ? `<button class="rq ${hit ? 'on' : ''}" data-jump="${r.go}">${body(r)}</button>` : `<div class="rq gap">${body(r)}</div>`;
  $('#reqs').innerHTML = `<h2>Requirements<span>${here.length} shown here · ${confirmed.length} in scope${gaps.length ? ` · ${gaps.length} with no evidence yet` : ''}</span></h2>
    <h3>On this screen</h3>${here.map(r => row(r, true)).join('') || '<p class="muted">None.</p>'}
    ${gaps.length ? `<h3>Coverage gaps</h3>${gaps.map(r => row(r, false)).join('')}` : ''}
    <h3>Elsewhere in the prototype</h3>${rest.map(r => row(r, false)).join('')}
    <h3>Open, not prototyped</h3>${open.map(r => row(r, false)).join('')}`;
}
function renderCtl() {
  const g = (label, ctl, opts) => `<div class="ctl-g" role="group" aria-label="${label}"><span class="ctl-l">${label}</span>${opts.map(([v, l]) => `<button data-ctl="${ctl}" data-v="${v}" aria-pressed="${S[ctl] === v}">${l}</button>`).join('')}</div>`;
  $('#ctl').innerHTML = `<div class="ctl-row">${g('Platform', 'platform', PLATFORMS)}<div class="ctl-g" role="group" aria-label="Accessibility"><span class="ctl-l">Accessibility</span><button data-ctl="big" aria-pressed="${S.big}">Large text</button></div></div>`;
}

// ------------------------------------------------------------- wiring ---
document.addEventListener('click', e => {
  const t = e.target.closest('[data-jump],[data-ctl],[data-a]'); if (!t) return;
  const refocus = sel => $(sel)?.focus({ preventScroll: true });
  if (t.dataset.jump) { const k = t.dataset.jump, inRail = !!t.closest('#reqs'); jump(k); return S.sheet || refocus(`${inRail ? '#reqs' : '#flow'} [data-jump="${k}"]`); }
  if (t.dataset.ctl) {
    const c = t.dataset.ctl, sel = `[data-ctl="${c}"]${t.dataset.v ? `[data-v="${t.dataset.v}"]` : ''}`;
    if (c === 'reset') { reset(); history.pushState(null, '', location.pathname + location.search); render(); return refocus(sel); }
    if (t.dataset.v) S[c] = t.dataset.v; else S[c] = !S[c];
    S.jumped = null; render(false); return refocus(sel);
  }
  if (t.disabled) return;
  if (!S.sheet) S.jumped = null;
  A[t.dataset.a]?.(t, e);
});
document.addEventListener('change', e => {
  if (e.target.dataset.ctlLocal) { S[e.target.dataset.ctlLocal] = e.target.checked; S.jumped = null; render(false); $(`[data-ctl-local="${e.target.dataset.ctlLocal}"]`)?.focus({ preventScroll: true }); }
});
document.addEventListener('submit', e => {
  const fm = e.target.closest('form[data-form]'); if (!fm) return;
  e.preventDefault(); S.jumped = null; FORMS[fm.dataset.form](fm);
});
// Keep typed values in state, so a redraw (a preview control) never loses them.
document.addEventListener('input', e => {
  const fm = e.target.closest('form[data-form]'); if (!fm || !e.target.name) return;
  const name = e.target.name, prev = S.draft[name]; S.draft[name] = e.target.value;
  if (name === 'brewer' && fm.dataset.form === 'brew') onBrewer(prev);
  if (name === 'method' && fm.dataset.form === 'brew') onMethod();
  // Chips, beans and bars redraw to show the choice; typed fields only refresh the preview (keeps the caret).
  if (e.target.type === 'radio') { delete S.errs[name]; render(false); return $(`[name="${name}"]:checked`)?.focus({ preventScroll: true }); }
  if (['dose', 'yield'].includes(name) && $('#ratio')) $('#ratio').textContent = ratio(S.draft.dose, S.draft.yield) || '1:—';
  refreshPreview();
});
// spec: Brew reports — picking a brewer fills its default method (if the method is empty or still the old default)
// and clears a basket that does not belong to it.
function onBrewer(prev) {
  const d = S.draft, b = item('brewer', d.brewer), def = b?.method;
  if (def && !item('method', def)?.archived && (!d.method || d.method === item('brewer', prev)?.method)) d.method = def;
  if (d.basket && item('basket', d.basket)?.machine !== d.brewer) d.basket = '';
}
// spec: Brew reports — the brewer list shows only brewers for the chosen method (or with no default method);
// changing the method clears a brewer, and its basket, that no longer fits.
const fitsMethod = (brewer, method) => !method || !brewer?.method || brewer.method === method;
function onMethod() {
  const d = S.draft;
  if (d.brewer && !fitsMethod(item('brewer', d.brewer), d.method)) { d.brewer = ''; d.basket = ''; }
}
document.addEventListener('keydown', e => {
  // The name field wraps long names but stays one line: Enter saves.
  if (e.key === 'Enter' && e.target.classList?.contains('name-in')) { e.preventDefault(); return e.target.form.requestSubmit(); }
  if (!S.sheet) return;
  if (e.key === 'Escape') return closeSheet();
  if (e.key === 'Tab') {
    const fs = [...$('#layer').querySelectorAll('button, [href], input, select, textarea, [tabindex="-1"]')].filter(x => !x.disabled);
    const first = fs[0], last = fs.at(-1);
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
addEventListener('popstate', () => { const k = location.hash.slice(1); if (JUMPS[k]) jump(k, false); else { S.sheet = null; S.stack = []; go('brews', { type: null, id: null, bid: null }, false); } });

reset();
if (JUMPS[location.hash.slice(1)]) jump(location.hash.slice(1), false); else render();
