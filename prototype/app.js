/* Coffee Brewers — requirements prototype. Plain JS, no build step, no network calls.
   Mirrors docs/PRODUCT_REQUIREMENTS.md: catalog items (Managing catalog items, Catalog fields),
   brew reports (Brew reports), Validation, Plans and accounts, Community, App catalog, and Map of roasters and shops.
   All data lives in memory; reload resets it. The community server, sign-in and store purchase are simulated. */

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
    // spec: Community — posts are copies (text and numbers), never links to local items. Names and counts are illustrative.
    // up/down are other people's reactions; the viewer's own reaction is kept in S.react.
    posts: [
      { id: 'p1', kind: 'brew', by: 'u1', byName: 'Lena P.', at: '2026-12-04T07:40', coffee: 'Kenya Nyeri AA', roaster: 'Small Batch Co.', origin: 'Kenya', process: 'Washed', roastLevel: 'Light', method: 'Pour-over', brewer: 'V60 02', basket: '', grinder: 'Hand grinder', grind: '22 clicks', dose: 15, yield: 250, yLabel: 'Water', temp: 94, time: 170, rating: 5, acidity: 5, sweetness: 4, bitterness: 1, body: 2, notes: 'Blackcurrant and grapefruit. Bloom for 45 s.', up: 18, down: 1,
        comments: [{ id: 'cm1', by: 'u2', byName: 'Tomas R.', at: '2026-12-04T08:15', text: 'Tried this with a different Kenyan. 22 clicks was a touch fine on my grinder; 24 was sweeter.' }, { id: 'cm2', by: 'me', byName: 'Home Barista', at: '2026-12-04T09:02', text: 'Thanks for the bloom tip!' }] },
      { id: 'p2', kind: 'recipe', by: 'u2', byName: 'Tomas R.', at: '2026-12-03T19:10', title: 'Sweet, low-bitterness AeroPress', method: 'Immersion', coffee: 'Any medium roast', dose: 16, yield: 220, temp: 85, time: 120, grind: 'Medium-fine', steps: 'Use the inverted position.\nAdd 220 g of water at 85 °C.\nStir 10 times and steep until 1:30.\nFlip and press for 30 s.', up: 32, down: 4,
        comments: [{ id: 'cm3', by: 'u1', byName: 'Lena P.', at: '2026-12-03T20:40', text: 'Dropping to 85 °C made a big difference for me too.' }] },
      { id: 'p3', kind: 'brew', by: 'u3', byName: 'Kai M.', at: '2026-12-02T08:15', coffee: 'Brazil Mogiana', roaster: 'Dock Street Roasters', origin: 'Brazil', process: 'Natural', roastLevel: 'Medium-dark', method: 'Espresso', brewer: 'Dual-boiler machine', basket: '18 g precision basket', grinder: 'Flat-burr grinder', grind: '1.8', dose: 18, yield: 38, yLabel: 'Yield', temp: 93, time: 29, rating: 3, acidity: 1, sweetness: 3, bitterness: 4, body: 5, notes: '', up: 4, down: 6,
        comments: [{ id: 'cm4', by: 'u1', byName: 'Lena P.', at: '2026-12-02T09:30', text: 'Try a slightly coarser grind: at 1:2.1 in 29 s it often runs bitter.' }] },
      { id: 'p4', kind: 'recipe', by: 'me', byName: 'Home Barista', at: '2026-11-30T09:00', title: 'My everyday V60', method: 'Pour-over', coffee: 'Light-roast washed coffees', dose: 15, yield: 250, temp: 96, time: 180, grind: '24 clicks on a hand grinder', steps: 'Bloom with 45 g for 45 s.\nPour to 150 g by 1:15.\nPour to 250 g by 1:45.\nSwirl; drawdown done by 3:00.', up: 9, down: 0,
        comments: [{ id: 'cm5', by: 'u3', byName: 'Kai M.', at: '2026-11-30T12:10', text: 'Clean and easy. Works with naturals too.' }, { id: 'cm6', by: 'u2', byName: 'Tomas R.', at: '2026-12-01T07:55', text: 'What water do you use?' }] },
      { id: 'p5', kind: 'recipe', by: 'u1', byName: 'Lena P.', at: '2026-11-28T21:30', title: 'Overnight fridge cold brew', method: 'Cold brew', coffee: 'Medium roast, natural process', dose: 60, yield: 600, temp: 20, time: 57600, grind: 'Coarse', steps: 'Stir the grounds into cold water.\nCover and leave in the fridge for 16 hours.\nFilter twice; dilute 1:1 to serve.', up: 21, down: 2, comments: [] },
    ],
  };
}
const VIEW = ['platform', 'big', 'acct'];
function reset() {
  const q = new URLSearchParams(location.search);
  const view = S.platform ? Object.fromEntries(VIEW.map(k => [k, S[k]])) : {
    platform: PLATFORMS.some(([k]) => k === q.get('platform')) ? q.get('platform') : 'ios', big: false, acct: 'none',
  };
  Object.assign(S, view, seed(), {
    device: 'phone', orient: 'portrait', screen: 'brews', type: null, id: null, bid: null, stack: [],
    sheet: null, showArch: false, draft: {}, errs: {}, jumped: null,
    pid: null, uid: null, follows: ['u2'], filter: 'all', react: {}, blocked: [], failNext: false, paying: false, payErr: false, after: null, shareBid: null, shareNotes: false,
    plid: null, mapSel: null, mapCoffee: '', mapQ: '', near: false, loc: 'ask', mz: 1, mc: [241, 165],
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
  map: '<path d="M12 21s-6.5-6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.3"/>',
  community: '<circle cx="8.5" cy="9" r="3"/><circle cx="16" cy="10" r="2.4"/><path d="M3.5 19c.6-3 2.6-4.6 5-4.6s4.4 1.6 5 4.6M14 15.2c.6-.5 1.3-.8 2-.8 2 0 3.5 1.4 4 4.1"/>',
};
const byNewest = list => [...list].sort((a, b) => b.at.localeCompare(a.at));
const visible = type => S.items[type].filter(i => S.showArch || !i.archived);
const empty = (h, p) => `<div class="empty"><h3>${h}</h3><p class="muted">${p}</p></div>`;

// ------------------------------------------------------ app catalog (spec: App catalog) ---
// Maintained by the app team, read-only for users. Entries are illustrative; refs are by name.
const CATALOG = {
  roaster: [{ name: 'Small Batch Co.', location: 'Berlin' }, { name: 'Dock Street Roasters', location: 'London' }, { name: 'Northbound Roasters', location: 'Sofia' }],
  coffee: [
    { name: 'Kenya Nyeri AA', roaster: 'Small Batch Co.', origin: 'Kenya', process: 'Washed', roastLevel: 'Light' },
    { name: 'Ethiopia Guji Hambela', roaster: 'Northbound Roasters', origin: 'Ethiopia', process: 'Natural', roastLevel: 'Light' },
    { name: 'House Espresso Blend', roaster: 'Northbound Roasters', origin: 'Brazil, Ethiopia', process: 'Mixed', roastLevel: 'Medium-dark' },
    { name: 'Guatemala Huehuetenango', roaster: 'Northbound Roasters', origin: 'Guatemala', process: 'Washed', roastLevel: 'Medium' },
    { name: 'Brazil Mogiana', roaster: 'Dock Street Roasters', origin: 'Brazil', process: 'Natural', roastLevel: 'Medium-dark' },
    { name: 'Colombia Huila', roaster: 'Hill & Kiln', origin: 'Colombia', process: 'Washed', roastLevel: 'Medium' },
  ],
  method: [{ name: 'Espresso' }, { name: 'Pour-over' }, { name: 'Immersion' }, { name: 'Cold brew' }, { name: 'Moka pot' }],
  brewer: [
    { name: 'Dual-boiler espresso machine', kind: 'machine', method: 'Espresso' },
    { name: 'Flat-bottom dripper 185', kind: 'manual', method: 'Pour-over' },
    { name: 'Glass pour-over carafe, 6 cups', kind: 'manual', method: 'Pour-over' },
    { name: 'Immersion dripper with valve', kind: 'manual', method: 'Immersion' },
    { name: 'Stovetop moka pot, 3 cups', kind: 'manual', method: 'Moka pot' },
  ],
  basket: [{ name: '20 g precision basket', dose: 20 }, { name: '15 g precision basket', dose: 15 }, { name: 'Stock single basket', dose: 8 }],
  grinder: [{ name: 'Conical-burr hand grinder' }, { name: '64 mm flat-burr grinder' }, { name: 'Electric conical grinder' }],
};
const byName = (type, n) => active(type).find(i => i.name.toLowerCase() === String(n).toLowerCase());
const catSub = (type, e) => type === 'coffee' ? [e.roaster, e.origin, e.process].join(' · ') : type === 'brewer' ? [KINDS.find(k => k[0] === e.kind)[1], e.method].join(' · ')
  : type === 'basket' ? `${e.dose} g` : type === 'roaster' ? e.location : '';
const catList = () => {
  const q = (S.catQ || '').trim().toLowerCase();
  const list = CATALOG[S.type].map((e, n) => [e, n]).filter(([e]) => !q || [e.name, catSub(S.type, e)].join(' ').toLowerCase().includes(q));
  return list.length ? list.map(([e, n]) => {
    const have = active(S.type).some(i => i.name.toLowerCase() === e.name.toLowerCase() && (S.type !== 'coffee' || nameOf('roaster', i.roaster).toLowerCase() === e.roaster.toLowerCase()));
    return `<button class="row-link" data-a="pickCatalog" data-i="${n}"><span>${esc(e.name)}${catSub(S.type, e) ? `<span class="muted small block">${esc(catSub(S.type, e))}</span>` : ''}</span>${have ? '<span class="tag">In your list</span>' : '<span class="chev" aria-hidden="true">›</span>'}</button>`;
  }).join('') : `<div class="empty small-empty"><p class="muted">No ${T[S.type].many.toLowerCase()} in the catalog match “${esc(S.catQ)}”.</p><button class="btn" data-a="manualItem" data-name="${esc(S.catQ.trim())}">Add “${esc(S.catQ.trim())}” by hand</button></div>`;
};
// spec: App catalog — an entry becomes a filled-in draft of the user's own item.
function catalogDraft(type, e) {
  const d = { name: e.name, _from: e.name, notes: '' };
  for (const fd of T[type].fields) if (fd.type !== 'ref' && e[fd.k] !== undefined) d[fd.k] = e[fd.k];
  if (type === 'coffee') { const r = byName('roaster', e.roaster); d.roaster = r ? r.id : '__new'; d._newRoaster = r ? '' : e.roaster; d._newRoasterLoc = CATALOG.roaster.find(x => x.name === e.roaster)?.location; }
  if (type === 'brewer') d.method = byName('method', e.method)?.id || '';
  if (type === 'basket') d.machine = S.draft.machine || '';
  return d;
}
// Subscribers reach the form from the catalog search (catalogPick), so the form only notes where the values came from.
const catalogBox = () => sub()
  ? (S.draft._from ? `<p class="note">Filled in from the catalog: “${esc(S.draft._from)}”. It becomes your own copy; change anything before saving.</p>` : '')
  : `<div class="cat-btn locked"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg><span><b>Skip the typing</b><small>Subscribers pick coffees and gear from the catalog.</small></span><button type="button" class="link" data-a="subscribe">Subscribe</button></div>`;

// ----------------------------------------- map (spec: Map of roasters and shops) ---
// Places are maintained by the app team; names, addresses and stock are illustrative. Coffees are app-catalog keys (name|roaster).
const ck = e => `${e.name}|${e.roaster}`.toLowerCase();
const PLACES = [
  { id: 'pl1', kind: 'roaster', name: 'Northbound Roasters', city: 'Sofia', address: '12 Example St, Lozenets', lon: 23.33, lat: 42.67, coffees: ['ethiopia guji hambela|northbound roasters', 'house espresso blend|northbound roasters', 'guatemala huehuetenango|northbound roasters'] },
  { id: 'pl2', kind: 'shop', name: 'Third Wave Corner', city: 'Sofia', address: '4 Sample Blvd, Center', lon: 23.30, lat: 42.71, coffees: ['kenya nyeri aa|small batch co.', 'ethiopia guji hambela|northbound roasters', 'brazil mogiana|dock street roasters'] },
  { id: 'pl3', kind: 'roaster', name: 'Hill & Kiln', city: 'Plovdiv', address: '8 Demo St, Kapana', lon: 24.75, lat: 42.15, coffees: ['colombia huila|hill & kiln'] },
  { id: 'pl4', kind: 'shop', name: 'Old Town Beans', city: 'Plovdiv', address: '21 Example St, Old Town', lon: 24.73, lat: 42.12, coffees: ['colombia huila|hill & kiln', 'house espresso blend|northbound roasters'] },
  { id: 'pl5', kind: 'shop', name: 'Sea Breeze Coffee', city: 'Varna', address: '3 Sample Sq, Center', lon: 27.92, lat: 43.21, coffees: ['kenya nyeri aa|small batch co.', 'colombia huila|hill & kiln'] },
  { id: 'pl6', kind: 'roaster', name: 'Harbour Roastery', city: 'Burgas', address: '15 Demo Quay', lon: 27.47, lat: 42.50, coffees: ['brazil mogiana|dock street roasters'] },
  { id: 'pl7', kind: 'shop', name: 'Tsarevets Coffee House', city: 'Veliko Tarnovo', address: '7 Example Hill', lon: 25.63, lat: 43.08, coffees: ['ethiopia guji hambela|northbound roasters'] },
  { id: 'pl8', kind: 'shop', name: 'Danube Coffee Lab', city: 'Ruse', address: '2 Sample Embankment', lon: 25.96, lat: 43.85, coffees: ['guatemala huehuetenango|northbound roasters', 'kenya nyeri aa|small batch co.'] },
];
// Bulgaria, its neighbours and rivers come from map-data.js (Natural Earth, public domain). Not for navigation.
// Cities: [name, lon, lat, tier]; labels sit under the dot because pins point down onto it. Tier 1 shows at every zoom, tier 2 from 3×, tier 3 from 6×.
const CITIES = [['Sofia', 23.32, 42.70, 1], ['Plovdiv', 24.75, 42.15, 1], ['Varna', 27.92, 43.21, 1], ['Burgas', 27.47, 42.51, 1], ['Ruse', 25.96, 43.85, 1],
  ['Stara Zagora', 25.63, 42.43, 2], ['Pleven', 24.62, 43.42, 2], ['Veliko Tarnovo', 25.63, 43.08, 2], ['Blagoevgrad', 23.10, 42.02, 2], ['Shumen', 26.93, 43.27, 2], ['Haskovo', 25.56, 41.93, 2], ['Vidin', 22.88, 43.99, 2], ['Dobrich', 27.83, 43.57, 2], ['Sliven', 26.32, 42.68, 2],
  ['Pernik', 23.04, 42.61, 2], ['Yambol', 26.51, 42.48, 3], ['Pazardzhik', 24.33, 42.19, 3], ['Gabrovo', 25.32, 42.87, 3], ['Vratsa', 23.55, 43.21, 3], ['Kardzhali', 25.37, 41.65, 3], ['Montana', 23.23, 43.41, 3], ['Lovech', 24.72, 43.14, 3], ['Smolyan', 24.70, 41.58, 3], ['Kyustendil', 22.69, 42.28, 3], ['Silistra', 27.26, 44.12, 3], ['Targovishte', 26.57, 43.25, 3], ['Razgrad', 26.52, 43.53, 3], ['Sandanski', 23.28, 41.57, 3], ['Bansko', 23.49, 41.84, 3], ['Nesebar', 27.73, 42.66, 3], ['Sozopol', 27.70, 42.42, 3]];
const AREAS = [['Romania', 24.6, 44.25], ['Serbia', 22.25, 43.45], ['North Macedonia', 22.25, 41.5], ['Greece', 24.6, 41.15], ['Türkiye', 27.2, 41.45], ['Black Sea', 28.25, 42.75]];
const proj = (lon, lat) => [(lon - 22.2) * 73, (44.4 - lat) * 100];
const ME_AT = [23.32, 42.69]; // simulated location for Near me (Sofia)
const km = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dLa = r(b[1] - a[1]), dLo = r(b[0] - a[0]); return 2 * R * Math.asin(Math.sqrt(Math.sin(dLa / 2) ** 2 + Math.cos(r(a[1])) * Math.cos(r(b[1])) * Math.sin(dLo / 2) ** 2)); };
const place = (id = S.plid) => PLACES.find(x => x.id === id);
const catCoffee = key => CATALOG.coffee.find(e => ck(e) === key);
// spec: Map — a user's coffee matches a catalog coffee with the same name and roaster name, ignoring case.
const coffeeKey = c => c ? `${c.name}|${nameOf('roaster', c.roaster)}`.toLowerCase() : '';
const sellers = key => PLACES.filter(x => x.coffees.includes(key));
// spec: Map — search matches a place's name or city, or the name or roaster of a coffee it offers.
const matchOf = (x, q) => {
  if (!q || [x.name, x.city].some(v => v.toLowerCase().includes(q))) return { ok: true };
  const e = x.coffees.map(catCoffee).find(e => e && [e.name, e.roaster].some(v => v.toLowerCase().includes(q)));
  return e ? { ok: true, via: e.name } : { ok: false };
};
const mapPlaces = () => {
  const q = (S.mapQ || '').trim().toLowerCase();
  const list = (S.mapCoffee ? sellers(S.mapCoffee) : PLACES).map(x => ({ x, m: matchOf(x, q) })).filter(r => r.m.ok);
  return S.near ? list.sort((a, b) => km(ME_AT, [a.x.lon, a.x.lat]) - km(ME_AT, [b.x.lon, b.x.lat])) : list;
};
const PIN = { roaster: '<ellipse cx="12" cy="12" rx="4.6" ry="6.4" transform="rotate(30 12 12)"/><path d="M14 6.6c-2.2 1.4-.2 3.6-2 5.4s-.4 4.2-2 5.4"/>', shop: '<path d="M6 9h10v4a5 5 0 0 1-5 5h0a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.2a2.2 2.2 0 0 1 0 4.4H16"/>' };
const placeSub = x => `${x.kind === 'roaster' ? 'Roaster' : 'Shop'} · ${x.city}${S.near ? ` · ${km(ME_AT, [x.lon, x.lat]).toFixed(1)} km` : ''}`;
// spec: Map — zoom (buttons, double-tap; pinch on the phone) and drag to move. S.mz = zoom, S.mc = centre in map units.
const MAP_W = 482, MAP_H = 330, ZMAX = 16;
const viewBox = () => {
  const w = MAP_W / S.mz, h = MAP_H / S.mz, cl = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
  S.mc = [cl(S.mc[0], w / 2, MAP_W - w / 2), cl(S.mc[1], h / 2, MAP_H - h / 2)];
  return [S.mc[0] - w / 2, S.mc[1] - h / 2, w, h];
};
const setZoom = (z, at) => { S.mz = Math.min(ZMAX, Math.max(1, z)); if (at) S.mc = at; };
function mapView() {
  const vb = viewBox(), [ux, uy] = proj(...ME_AT), k = ($('.map')?.clientWidth || 350) / vb[2]; // screen px per map unit
  // spec: Map — pins closer than about 20 px are grouped with a count; at the closest zoom every pin shows.
  const groups = [];
  for (const { x } of mapPlaces()) {
    const [px, py] = proj(x.lon, x.lat), g = S.mz < ZMAX && groups.find(g => Math.hypot(g.px - px, g.py - py) * k < 20);
    if (g) g.items.push(x); else groups.push({ px, py, items: [x] });
  }
  const pos = (px, py) => [(px - vb[0]) / vb[2] * 100, (py - vb[1]) / vb[3] * 100];
  const pins = groups.map(g => {
    const [l, t] = pos(g.px, g.py); if (l < -3 || l > 103 || t < -3 || t > 103) return '';
    const st = `style="left:${l.toFixed(2)}%;top:${t.toFixed(2)}%"`;
    if (g.items.length > 1) return `<button class="pin group" ${st} data-a="zoomGroup" data-x="${g.px.toFixed(1)}" data-y="${g.py.toFixed(1)}" aria-label="${g.items.length} places: ${esc(g.items.map(x => x.name).join(', '))}. Zoom in">${g.items.length}</button>`;
    const x = g.items[0];
    return `<button class="pin ${x.kind} ${S.mapSel === x.id ? 'sel' : ''}" ${st} data-a="selPlace" data-id="${x.id}" aria-label="${esc(x.name)}, ${x.kind}, ${esc(x.city)}" aria-pressed="${S.mapSel === x.id}"><svg viewBox="0 0 24 24" aria-hidden="true">${PIN[x.kind]}</svg></button>`;
  }).join('');
  return `<div class="map" title="Drag to move · double-click to zoom in">
    <svg viewBox="${vb.map(n => n.toFixed(2)).join(' ')}" aria-hidden="true">
      <path class="near" d="${MAP_DATA.near}"/><path class="land" d="${MAP_DATA.bg}"/>
      ${MAP_DATA.rivers.map(([n, d]) => `<path class="river ${n === 'Danube' ? 'big' : ''}" d="${d}"/>`).join('')}
      ${S.mz <= 3 ? AREAS.map(([n, lo, la]) => { const [x, y] = proj(lo, la); return `<text x="${x}" y="${y}" class="area" text-anchor="middle" font-size="${(10 / k).toFixed(2)}">${n}</text>`; }).join('') : ''}
      ${CITIES.filter(c => S.mz >= [0, 1, 3, 6][c[3]]).map(([n, lo, la, t]) => { const [x, y] = proj(lo, la), f = (t === 1 ? 11 : 10) / k, under = groups.some(g => g.items.length > 1 && Math.hypot(g.px - x, g.py - y) * k < 20) ? 22 / k : 0; return `<circle cx="${x}" cy="${y}" r="${((t === 1 ? 2.6 : 2) / k).toFixed(2)}" class="dot"/><text x="${x.toFixed(2)}" y="${(y + under + f * 1.25).toFixed(2)}" text-anchor="middle" class="city t${t}" font-size="${f.toFixed(2)}">${n}</text>`; }).join('')}
      ${S.near ? `<circle cx="${ux}" cy="${uy}" r="${(12 / k).toFixed(2)}" class="me-halo"/><circle cx="${ux}" cy="${uy}" r="${(5 / k).toFixed(2)}" class="me"/>` : ''}</svg>
    ${pins}
    <div class="zoom"><button data-a="zoom" data-v="in" aria-label="Zoom in" ${S.mz >= ZMAX ? 'disabled' : ''}>+</button><button data-a="zoom" data-v="out" aria-label="Zoom out" ${S.mz <= 1 ? 'disabled' : ''}>−</button></div>
    <p class="map-note">${S.near ? 'Near you (simulated: Sofia)' : 'Bulgaria'}${S.mz > 1 ? ` · ${S.mz}×` : ''}</p>
  </div>`;
}
const redrawMap = () => { const m = $('.map'); if (m) m.outerHTML = mapView(); };

// ------------------------------------------- community (spec: Plans and accounts, Community) ---
const ME = { id: 'me', name: 'Home Barista' }; // illustrative display name
const sub = () => S.acct === 'sub';
const STORE = () => S.platform === 'android' ? 'Google Play' : 'App Store';
const post = (id = S.pid) => S.posts.find(p => p.id === id);
const mine = p => p?.by === ME.id;
const count = (p, r) => p[r] + (S.react[p.id] === r ? 1 : 0);
const feed = () => byNewest(S.posts.filter(p => !S.blocked.includes(p.by) && (S.filter === 'all' || (S.filter === 'following' ? follows(p.by) : p.kind === S.filter))));
// spec: Community — following. One-way, no approval. Counts are illustrative and exclude the viewer's own follow.
const USERS = { u1: { name: 'Lena P.', followers: 124, following: 31 }, u2: { name: 'Tomas R.', followers: 58, following: 40 }, u3: { name: 'Kai M.', followers: 12, following: 7 } };
const MY_FOLLOWERS = 3; // illustrative
const follows = id => S.follows.includes(id);
const followers = id => USERS[id].followers + (follows(id) ? 1 : 0);
const followBtn = id => id === ME.id || !USERS[id] ? '' : `<button class="btn follow ${follows(id) ? 'ghost' : ''}" data-a="follow" data-id="${id}" aria-label="${follows(id) ? 'Following' : 'Follow'} ${esc(USERS[id].name)}">${follows(id) ? 'Following' : 'Follow'}</button>`;
const who = x => mine(x) ? 'You' : `<button class="who" data-a="openProfile" data-id="${x.by}">${esc(x.byName)}</button>`;
const authorStrip = p => mine(p) || !USERS[p.by] ? '' : `<div class="author"><span class="av" aria-hidden="true">${esc(p.byName[0])}</span><span>${who(p)}<span class="muted small block">${plural(followers(p.by), 'follower')}</span></span>${followBtn(p.by)}</div>`;
const THUMB = '<path d="M7.5 10.5v9h-3v-9zM7.5 10.5l3.6-6.8c1.5 0 2.6 1.1 2.3 2.7l-.7 3.6h5.2a2 2 0 0 1 2 2.4l-1.3 6.2a2 2 0 0 1-2 1.4H7.5"/>';
// spec: Community — comments: oldest first; blocked users' comments are hidden.
const cmts = p => (p.comments ||= []).filter(c => !S.blocked.includes(c.by));
const BUBBLE = '<path d="M5 5.5h14v10H10l-4.5 3.5V15.5H5z"/>';
const CMAX = 500;
const reactRow = (p, card) => {
  const b = r => `<button data-a="react" data-id="${p.id}" data-v="${r}" aria-pressed="${S.react[p.id] === r}" ${mine(p) ? 'disabled' : ''} aria-label="Thumbs ${r}, ${count(p, r)}"><svg viewBox="0 0 24 24" aria-hidden="true" ${r === 'down' ? 'style="transform:rotate(180deg)"' : ''}>${THUMB}</svg>${count(p, r)}</button>`;
  const n = cmts(p).length, cc = card ? `<button class="cc" data-a="openPost" data-id="${p.id}" data-to="comments" aria-label="${plural(n, 'comment')}"><svg viewBox="0 0 24 24" aria-hidden="true">${BUBBLE}</svg>${n}</button>` : '';
  return `<div class="react">${b('up')}${b('down')}${cc}${mine(p) ? `<span class="muted small">${card ? 'Your post' : 'Your post · you can’t react to it'}</span>` : ''}</div>`;
};
const byLine = p => `${mine(p) ? 'You' : esc(p.byName)} · ${esc(fmtWhen(p.at))}`;
const postCard = p => `<article class="post">
    <button class="post-open" data-a="openPost" data-id="${p.id}">
      <span class="post-k">${p.kind === 'brew' ? 'Brew' : 'Recipe'} · ${byLine(p)}</span>
      <span class="post-t">${esc(p.kind === 'brew' ? p.coffee : p.title)}</span>
      <span class="post-s">${esc((p.kind === 'brew' ? [p.roaster, p.method, p.brewer] : [p.method, p.coffee]).filter(Boolean).join(' · '))}</span>
      ${cup(p)}
      ${p.kind === 'brew' ? `<span class="post-side"><span role="img" aria-label="${tasteLabel(p)}">${diamond(p, 46)}</span>${beans(p.rating)}</span>` : ''}
    </button>${reactRow(p, true)}</article>`;
const avatar = () => S.acct === 'none' ? '' : `<button class="av" data-a="openAccount" aria-label="Account: ${esc(ME.name)}">${ME.name[0]}</button>`;
// Shared by the brew report and a shared brew.
const statsOf = (x, yl) => [['Dose', x.dose ? `${x.dose} g` : '—'], [yl, x.yield ? `${x.yield} g` : '—'], ['Time', x.time ? fmtDur(+x.time) : '—'], ['Temp', x.temp ? `${x.temp} °C` : '—']];
const heroBlock = (k, title, m, x, yl, corner = '') => `<section class="hero">
        <div class="hero-top"><p class="hero-k">${esc(k)}</p>${corner}</div>
        <h1 class="hero-t">${title}</h1>
        <p class="hero-m">${m}</p>
        <p class="hero-ratio"><span>${ratio(x.dose, x.yield) || '—'}</span><small>brew ratio</small></p>
        <dl class="stats">${statsOf(x, yl).map(([k2, v]) => `<div><dt>${k2}</dt><dd class="mono">${v}</dd></div>`).join('')}</dl>
      </section>`;
const tastingBlock = x => `<section class="tasting" role="img" aria-label="${(x.rating ? `Rating ${x.rating} of 5. ` : '') + tasteLabel(x)}">
        <div class="t-dg" aria-hidden="true">${diamond(x, 132)}${AX.map(([k]) => `<span class="t-ax ${k}">${TASTE.find(t => t[0] === k)[1]}</span>`).join('')}</div>
        <div class="t-side" aria-hidden="true">${beans(x.rating)}
          <dl>${TASTE.map(([k, l]) => `<div><dt>${l}</dt><dd class="mono">${x[k] || '–'}<small>/5</small></dd></div>`).join('')}</dl></div>
      </section>`;
const facts = rows => { rows = rows.filter(([, v]) => v); return rows.length ? `<dl class="facts">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''; };
// spec: Community — what a shared brew publishes (a copy; notes only when chosen).
const snapshot = (b, notes) => {
  const c = item('coffee', b.coffee) || {};
  return { kind: 'brew', coffee: c.name || '', roaster: nameOf('roaster', c.roaster), origin: c.origin || '', process: c.process || '', roastLevel: c.roastLevel || '',
    method: nameOf('method', b.method), brewer: nameOf('brewer', b.brewer), basket: nameOf('basket', b.basket), grinder: nameOf('grinder', b.grinder), grind: b.grind || '',
    dose: b.dose, yield: b.yield, yLabel: yLabel(b), temp: b.temp, time: b.time, rating: b.rating, ...Object.fromEntries(TASTE.map(([k]) => [k, b[k]])), notes: notes ? b.notes || '' : '' };
};

// spec: Map — where to buy a coffee (subscribers); a pointer to the subscription for everyone else.
const whereToBuy = c => {
  if (!sub()) return `<div class="cat-btn locked"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6-5.6-6-10a6 6 0 0 1 12 0c0 4.4-6 10-6 10z"/><circle cx="12" cy="11" r="2"/></svg><span><b>Where to buy</b><small>Subscribers see roasters and shops that offer this coffee.</small></span><button type="button" class="link" data-a="subscribe">Subscribe</button></div>`;
  const key = coffeeKey(c), list = sellers(key);
  return `<h2 class="day">Where to buy</h2>${list.length ? `<div class="list">${list.map(x => `<button class="row-link" data-a="openPlace" data-id="${x.id}"><span>${esc(x.name)}<span class="muted small block">${esc(placeSub(x))}</span></span><span class="chev" aria-hidden="true">›</span></button>`).join('')}</div>
    <button class="btn ghost full" data-a="showOnMap" data-key="${esc(key)}">Show on the map</button>` : '<p class="muted">This coffee isn’t in the app catalog, so no places are listed for it.</p>'}`;
};

const SCREENS = {
  map: () => {
    if (!sub()) return `<header class="page-h"><h1>Map</h1></header>
      <section class="hero lock">
        <p class="hero-k">Subscription</p>
        <h2 class="hero-t">Find where to buy your coffee</h2>
        <ul class="perks"><li>Roasters and coffee shops across Bulgaria</li><li>See which coffees each place offers</li><li>Search by coffee, roaster or shop, or find places near you</li></ul>
        <button class="btn crema full" data-a="subscribe">Subscribe</button>
        ${S.acct === 'none' ? '<button class="btn ghost on-dark full" data-a="signIn">Already subscribed? Sign in</button>' : ''}
      </section>`;
    const list = mapPlaces(), sel = place(S.mapSel), q = (S.mapQ || '').trim();
    return `<header class="page-h"><h1>Map</h1><p class="muted">Roasters and shops that offer the coffees</p></header>
      <form data-form="mapFilter" class="map-tools" role="search" novalidate>
        <label class="field search"><span class="sr">Search coffees, roasters and shops</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg><input name="q" type="search" value="${esc(S.mapQ || '')}" placeholder="Coffee, roaster or shop" autocomplete="off"></label>
        <button type="button" class="btn ${S.near ? '' : 'ghost'} near-btn" data-a="nearMe" aria-pressed="${!!S.near}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 17-7-4-7 4z"/></svg>${S.near ? 'Whole country' : 'Near me'}</button>
      </form>
      ${S.mapCoffee ? `<div class="filters"><button class="fchip" data-a="clearCoffee" aria-label="Remove filter: offers ${esc(catCoffee(S.mapCoffee)?.name)}">Offers ${esc(catCoffee(S.mapCoffee)?.name)} <span aria-hidden="true">×</span></button></div>` : ''}
      ${mapView()}
      <p class="legend"><span><i class="lg roaster"></i>Roaster</span><span><i class="lg shop"></i>Shop</span><span><i class="lg group"></i>Group, tap to zoom</span></p>
      ${sel ? `<button class="place-card" data-a="openPlace" data-id="${sel.id}"><span><b>${esc(sel.name)}</b><span class="muted small block">${esc(placeSub(sel))} · ${plural(sel.coffees.length, 'coffee')}</span></span><span class="chev" aria-hidden="true">›</span></button>` : ''}
      <h2 class="day" id="map-count">${S.near ? 'Nearest first' : q || S.mapCoffee ? 'Matching places' : 'All places'} <span class="muted">· ${plural(list.length, 'place')}</span></h2>
      <div class="list">${list.length ? list.map(({ x, m }) => `<button class="row-link" data-a="openPlace" data-id="${x.id}"><span>${esc(x.name)}<span class="muted small block">${esc(placeSub(x))}${m.via ? ` · offers ${esc(m.via)}` : ''}</span></span><span class="muted small">${plural(x.coffees.length, 'coffee')} ›</span></button>`).join('') : `<p class="muted">No roaster, shop or coffee matches “${esc(q)}”${S.mapCoffee ? ' with this filter' : ''}.</p>`}</div>`;
  },

  place: () => {
    const x = place(); if (!x) return SCREENS.map();
    return `${bar('', true)}
      <section class="hero">
        <p class="hero-k">${x.kind === 'roaster' ? 'Roaster' : 'Coffee shop'} · ${esc(x.city)}</p>
        <h1 class="hero-t">${esc(x.name)}</h1>
        <p class="hero-m">${esc(x.address)}, ${esc(x.city)}${S.near ? ` · ${km(ME_AT, [x.lon, x.lat]).toFixed(1)} km away` : ''}</p>
      </section>
      <h2 class="day">Coffees offered</h2>
      <div class="list">${x.coffees.map(key => {
        const e = catCoffee(key); if (!e) return '';
        const have = active('coffee').some(c => coffeeKey(c) === key);
        return `<div class="offer"><span><b>${esc(e.name)}</b><span class="muted small block">${esc([e.roaster, e.origin, e.process].join(' · '))}</span></span>${have ? '<span class="tag">In your coffees</span>' : `<button class="btn ghost small-btn" data-a="addOffered" data-key="${esc(key)}">Add</button>`}</div>`;
      }).join('')}</div>
      <p class="note">Offered coffees are reported by the Coffee Brewers team and can change. Sample data.</p>`;
  },

  community: () => {
    if (!sub()) return `<header class="page-h with-av"><h1>Community</h1>${avatar()}</header>
      <section class="hero lock">
        <p class="hero-k">Subscription</p>
        <h2 class="hero-t">Brew alongside other brewers</h2>
        <ul class="perks"><li>Browse recipes and brews shared by home brewers</li><li>Share your own brews and recipes</li><li>React with thumbs up or thumbs down</li><li>Follow brewers whose taste you share</li></ul>
        <button class="btn crema full" data-a="subscribe">Subscribe</button>
        ${S.acct === 'none' ? '<button class="btn ghost on-dark full" data-a="signIn">Already subscribed? Sign in</button>' : `<p class="hero-m small signed">Signed in as ${esc(ME.name)} · no active subscription</p>`}
      </section>
      <p class="note">Your coffees, gear and brew reports stay on this phone and stay free${S.acct === 'none' ? ', with no account' : ''}.</p>`;
    const list = feed(), f = [['all', 'All'], ['recipe', 'Recipes'], ['brew', 'Brews'], ['following', 'Following']];
    return `<header class="page-h with-av"><div><h1>Community</h1><p class="muted">Recipes and brews from other brewers</p></div>${avatar()}</header>
      <div class="seg" role="group" aria-label="Show">${f.map(([v, l]) => `<button data-a="filter" data-v="${v}" aria-pressed="${S.filter === v}">${l}</button>`).join('')}</div>
      ${list.length ? list.map(postCard).join('') : S.filter === 'following' ? empty('No posts from people you follow', 'Open a brewer’s name on a post and press Follow.') : empty('Nothing here yet', 'Be the first to share one.')}
      <button class="fab" data-a="shareWhat"><span aria-hidden="true">+</span> Share</button>`;
  },

  post: () => {
    const p = post(); if (!p) return SCREENS.community();
    const own = mine(p);
    const list = cmts(p), len = (S.cText || '').length;
    const comments = `<section id="comments" aria-labelledby="cm-h"><h2 class="day" id="cm-h">Comments <span class="muted">· ${list.length}</span></h2>
      ${list.length ? list.map(c => `<div class="cmt"><p class="cmt-h"><b>${who(c)}</b>${c.by === p.by ? ' <span class="tag">Author</span>' : ''} <span class="muted small">· ${esc(fmtWhen(c.at))}</span></p>
        <p class="cmt-t">${esc(c.text)}</p>
        <p class="cmt-a">${mine(c) || own ? `<button class="link danger-link" data-a="askDeleteComment" data-id="${c.id}">Delete</button>` : ''}${mine(c) ? '' : `<button class="link" data-a="reportComment" data-id="${c.id}">Report</button>`}</p></div>`).join('') : '<p class="muted">No comments yet. Start the conversation.</p>'}
      <form data-form="comment" class="cmt-form" novalidate>
        <label class="field"><span class="sr">Comment</span><textarea name="text" rows="2" placeholder="Add a comment as ${esc(ME.name)}" ${inv('comment')}>${esc(S.cText || '')}</textarea></label>
        <div class="cmt-bar"><span class="muted small mono" id="cm-n" aria-live="polite">${len}/${CMAX}</span><button class="btn">Post</button></div>${err('comment')}
      </form></section>`;
    const tail = comments + (own ? `<button class="btn ghost danger-ink full" data-a="askDeletePost">Delete post</button>`
      : `<div class="row"><button class="link" data-a="report">Report post</button><button class="link danger-link" data-a="askBlock">Block ${esc(p.byName)}</button></div>`);
    if (p.kind === 'brew') return `${bar('', true, authorStrip(p))}
      ${heroBlock(p.roaster || 'Shared brew', esc(p.coffee), `by ${byLine(p)}`, p, p.yLabel, reactRow(p))}
      ${tastingBlock(p)}
      ${p.notes ? `<p class="words">${esc(p.notes)}</p>` : ''}
      <h2 class="day">Coffee</h2>${facts([['Origin', p.origin], ['Process', p.process], ['Roast level', p.roastLevel]])}
      <h2 class="day">Equipment</h2>${facts([['Brew method', p.method], ['Brewer', p.brewer], ['Basket', p.basket], ['Grinder', [p.grinder, p.grind].filter(Boolean).join(' · ')]])}
      ${tail}`;
    return `${bar('', true, authorStrip(p))}
      ${heroBlock('Recipe · ' + p.method, esc(p.title), `by ${byLine(p)}`, p, 'Water', reactRow(p))}
      ${facts([['Coffee', p.coffee], ['Grind', p.grind]])}
      ${p.steps ? `<h2 class="day">Steps</h2><ol class="steps">${p.steps.split('\n').filter(Boolean).map(l => `<li>${esc(l)}</li>`).join('')}</ol>` : ''}
      ${tail}`;
  },

  // spec: Community — following: a profile shows the name, counts and the user's posts.
  profile: () => {
    const u = USERS[S.uid]; if (!u || S.blocked.includes(S.uid)) return SCREENS.community();
    const list = byNewest(S.posts.filter(p => p.by === S.uid));
    return `${bar('', true)}
      <section class="acct"><span class="av big" aria-hidden="true">${esc(u.name[0])}</span>
        <div><h1 class="acct-n">${esc(u.name)}</h1><p class="muted small">${plural(followers(S.uid), 'follower')} · ${u.following} following</p></div>${followBtn(S.uid)}</section>
      <h2 class="day">Posts <span class="muted">· ${list.length}</span></h2>
      ${list.length ? list.map(postCard).join('') : '<p class="muted">No posts yet.</p>'}`;
  },

  recipeForm: () => {
    const d = S.draft, methods = active('method');
    const num = (k, label, unit) => `<label class="io"><span>${label}</span><input name="${k}" inputmode="decimal" placeholder="0" value="${esc(d[k] ?? '')}" ${inv(k)}><em>${unit}</em></label>`;
    return `${bar('', true)}
      <form data-form="recipe" novalidate>
        <h1 class="fs-k">Share a recipe</h1>
        <section class="fs"><h2 class="fs-h">Recipe</h2>
          <label class="field"><span>Fill in from one of your brews</span><select name="from"><option value="">Start empty</option>${byNewest(S.brews).map(b => `<option value="${b.id}" ${d.from === b.id ? 'selected' : ''}>${esc(nameOf('coffee', b.coffee))} · ${esc(nameOf('method', b.method))} · ${esc(fmtWhen(b.at))}</option>`).join('')}</select></label>
          <label class="field"><span>Title <i class="req">required</i></span><input name="title" value="${esc(d.title ?? '')}" placeholder="e.g. My everyday V60" ${inv('title')}></label>${err('title')}
          <fieldset class="chips" ${S.errs.method ? 'aria-describedby="e-method"' : ''}><legend>Brew method <i class="req">required</i></legend><div>${methods.map(m => `<label class="chip"><input type="radio" name="method" value="${esc(m.name)}" ${d.method === m.name ? 'checked' : ''}><span>${esc(m.name)}</span></label>`).join('')}</div></fieldset>${err('method')}
          <label class="field"><span>Coffee</span><input name="coffee" value="${esc(d.coffee ?? '')}" placeholder="e.g. Light-roast washed coffees"></label>
        </section>
        <section class="fs"><h2 class="fs-h">Numbers</h2>
          <div class="io-row">${num('dose', 'Dose', 'g')}<span class="io-mid" aria-hidden="true"><b class="io-ratio">${ratio(d.dose, d.yield) || '1:—'}</b><small>ratio</small></span>${num('yield', 'Yield or water', 'g')}</div>
          ${err('dose')}${err('yield')}
          <div class="grid2"><label class="field num"><span>Water temp (°C)</span><input name="temp" inputmode="decimal" value="${esc(d.temp ?? '')}" ${inv('temp')}></label><label class="field num"><span>Brew time</span><input name="time" value="${esc(d.time ?? '')}" placeholder="m:ss" ${inv('time')}></label></div>
          ${err('temp')}${err('time')}
          <label class="field"><span>Grind</span><input name="grind" value="${esc(d.grind ?? '')}" placeholder="e.g. 24 clicks on a hand grinder"></label>
        </section>
        <section class="fs"><h2 class="fs-h">Steps</h2>
          <label class="field"><span>One step per line</span><textarea name="steps" rows="5" placeholder="Bloom with 45 g for 45 s.">${esc(d.steps ?? '')}</textarea></label>
        </section>
        <div class="savebar"><button class="btn full">Publish recipe</button></div>
      </form>`;
  },

  account: () => `${bar('Account', true)}
    <section class="acct">
      <span class="av big" aria-hidden="true">${ME.name[0]}</span>
      <div><p class="acct-n">${esc(ME.name)}</p><p class="muted small">Display name, shown on your posts${sub() ? ` · ${plural(MY_FOLLOWERS, 'follower')} · ${S.follows.length} following` : ''}</p></div>
    </section>
    <div class="plan-line ${sub() ? 'on' : ''}"><b>${sub() ? 'Subscribed' : 'Free'}</b><span class="muted small">${sub() ? `Renews 4 January 2027 via the ${STORE()} (illustrative)` : 'No active subscription · no community access'}</span></div>
    ${sub() ? `<button class="btn ghost full" data-a="manageSub">Manage subscription</button>` : '<button class="btn full" data-a="subscribe">Subscribe</button>'}
    ${sub() ? `<h2 class="day">Following <span class="muted">· ${S.follows.length}</span></h2>
    <div class="list">${S.follows.length ? S.follows.map(id => `<button class="row-link" data-a="openProfile" data-id="${id}"><span>${esc(USERS[id].name)}</span><span class="muted small">${plural(followers(id), 'follower')} ›</span></button>`).join('') : '<p class="muted">You don’t follow anyone yet.</p>'}</div>` : ''}
    <p class="note">Your coffees, gear and brew reports are on this phone. They are not part of your account and stay when you sign out.</p>
    <button class="btn ghost full" data-a="signOut">Sign out</button>
    <button class="btn ghost danger-ink full" data-a="askDeleteAccount">Delete account</button>`,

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
      ${whereToBuy(c)}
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
        ${i ? '' : catalogBox()}
        <label class="name-field"><span class="sr">Name, required</span><textarea name="name" class="name-in" rows="1" placeholder="${PH[S.type]}" autocomplete="off" ${inv('name')}>${esc(d.name ?? '')}</textarea></label>
        ${err('name')}${t.fields[0].hint ? `<p class="muted small">${t.fields[0].hint}</p>` : ''}
        ${S.type === 'coffee' ? bagPreview(d) : ''}
        ${t.fields.length > 1 ? `<section class="fs">${t.fields.slice(1).map(fd => field(fd, d[fd.k])).join('')}</section>` : ''}
        ${foot}
        <div class="savebar"><button class="btn full">${i ? 'Save changes' : `Add ${esc(t.one)}`}</button></div>
      </form>`;
  },

  // spec: App catalog — for subscribers, adding a coffee or gear item starts with the catalog search.
  catalogPick: () => `${bar('', true)}
      <h1 class="fs-k">New ${esc(T[S.type].one)}</h1>
      <h2 class="cat-h">Find it in the catalog</h2>
      <form data-form="catalog" class="cat-search" role="search" novalidate><label class="field search"><span class="sr">Search the catalog</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg><input name="q" type="search" value="${esc(S.catQ || '')}" placeholder="Search ${esc(T[S.type].many.toLowerCase())}" autocomplete="off"></label></form>
      <div class="list" id="cat-list">${catList()}</div>
      <p class="muted small">Kept up to date by the Coffee Brewers team. Entries shown are sample data.</p>
      <div class="savebar pinned"><button class="btn ghost full manual" data-a="manualItem">Not in the catalog? Add it by hand</button></div>`,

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
    return `${bar('', true, `<button class="link" data-a="editBrew">Edit</button>`)}
      ${heroBlock(nameOf('roaster', c?.roaster) || 'Brew report', `${esc(c?.name || 'Brew report')} ${c?.archived ? archTag : ''}`, esc(fmtWhen(b.at)), b, yLabel(b))}
      ${tastingBlock(b)}
      ${b.notes ? `<p class="words">${esc(b.notes)}</p>` : ''}
      <h2 class="day">Equipment</h2>
      <dl class="facts">${gear.map(([l, v, a]) => `<dt>${l}</dt><dd>${esc(v)} ${a ? archTag : ''}</dd>`).join('')}</dl>
      <button class="btn ghost full" data-a="shareBrew">Share to community${sub() ? '' : ' <span class="tag">Subscription</span>'}</button>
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
    const pending = fd.k === 'roaster' && S.draft._newRoaster ? `<option value="__new" ${val === '__new' ? 'selected' : ''}>${esc(S.draft._newRoaster)} (new, from the catalog)</option>` : '';
    input = `<select id="${id}" name="${fd.k}" ${inv(fd.k)}><option value="">${fd.req ? 'Choose…' : 'None'}</option>${list.map(i => `<option value="${i.id}" ${i.id === val ? 'selected' : ''}>${esc(i.name)}${i.archived ? ' (archived)' : ''}</option>`).join('')}${pending}</select>`;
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
    <span class="bag-r">${esc(nameOf('roaster', d.roaster) || (d.roaster === '__new' ? d._newRoaster : '') || 'Roaster')}</span>
    <span class="bag-n">${esc(d.name || 'Coffee name')}</span>
    <span class="bag-m">${esc([d.origin, d.process].filter(Boolean).join(' · ') || 'Origin · process')}</span>
    <span class="bag-f">${roastScale(d.roastLevel) || '<span class="small">Roast level</span>'}<span class="mono small">${d.roastDate ? 'Roasted ' + esc(d.roastDate) : ''}</span></span></div>`;
function refreshPreview() {
  const p = $('#preview'); if (!p) return;
  const html = S.screen === 'brewForm' ? brewPreview(S.draft) : S.type === 'coffee' ? bagPreview(S.draft) : '';
  if (html) p.outerHTML = html;
}
const TABS = [['brews', 'Brews'], ['coffees', 'Coffees'], ['gear', 'Gear'], ['map', 'Map'], ['community', 'Community']];
const TAB_OF = { brews: 'brews', brew: 'brews', brewForm: 'brews', coffees: 'coffees', coffee: 'coffees', gear: 'gear', list: 'gear', form: null, community: 'community', post: 'community', profile: 'community', account: 'community', recipeForm: 'community', map: 'map', place: 'map' };
const NO_TABS = ['form', 'brewForm', 'recipeForm', 'catalogPick'];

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
  locPerm: () => `<p class="muted small">System prompt (simulated)</p>
    <h2 id="sh-t" tabindex="-1">Allow “Coffee Brewers” to use your location?</h2>
    <p class="muted">Used to show roasters and shops near you. The prototype places you in Sofia.</p>
    <div class="stack"><button class="btn full" data-a="locAllow">${S.platform === 'android' ? 'While using the app' : 'Allow While Using App'}</button><button class="btn ghost full" data-a="locDeny">${S.platform === 'android' ? 'Don’t allow' : 'Don’t Allow'}</button></div>`,
  signIn: () => `<h2 id="sh-t" tabindex="-1">Sign in</h2>
    <p class="muted">An account is only needed for the community. Your own brews stay on this phone either way.</p>
    <div class="stack">${['Continue with Apple', 'Continue with Google', 'Continue with email'].map(l => `<button class="btn ghost full" data-a="doSignIn">${l}</button>`).join('')}</div>
    <p class="muted small">Sign-in methods are not decided yet (PD-08). Any button signs in (prototype).</p>
    <div class="row end"><button class="btn ghost" data-a="closeSheet">Cancel</button></div>`,
  subscribe: () => S.acct === 'none' ? SHEETS.signIn() : `<h2 id="sh-t" tabindex="-1">Join the community</h2>
    <div class="plan"><span class="plan-p"><b>€3.99</b> / month</span><span class="tag">Illustrative price</span>
      <ul class="perks dark"><li>Recipes and brews from other brewers</li><li>Share your own</li><li>Thumbs up and down</li></ul></div>
    <p class="muted small">Billed through the ${STORE()} as an in-app subscription; cancel in your ${STORE()} settings. Price and trial are not decided yet (PD-07).</p>
    ${S.payErr ? `<p class="err" role="alert">The ${STORE()} couldn’t complete the purchase. You weren’t charged. Try again.</p>` : ''}
    <div class="row end"><button class="btn ghost" data-a="closeSheet">Not now</button><button class="btn" data-a="buy" ${S.paying ? 'disabled' : ''}>${S.paying ? `Confirming with the ${STORE()}…` : S.payErr ? 'Try again' : 'Subscribe'}</button></div>`,
  shareWhat: () => `<h2 id="sh-t" tabindex="-1">Share with the community</h2>
    <div class="stack"><button class="btn full" data-a="pickBrew">Share one of your brews</button><button class="btn ghost full" data-a="writeRecipe">Write a recipe</button></div>
    <div class="row end"><button class="btn ghost" data-a="closeSheet">Cancel</button></div>`,
  pickBrew: () => `<h2 id="sh-t" tabindex="-1">Which brew?</h2>
    <div class="list">${byNewest(S.brews).map(b => `<button class="row-link" data-a="chooseBrew" data-id="${b.id}"><span>${esc(nameOf('coffee', b.coffee))}<span class="muted small block">${esc([nameOf('method', b.method), fmtWhen(b.at)].join(' · '))}</span></span>${beans(b.rating)}</button>`).join('') || '<p class="muted">You have no brew reports yet.</p>'}</div>
    <div class="row end"><button class="btn ghost" data-a="closeSheet">Cancel</button></div>`,
  shareBrew: () => {
    const b = brew(S.shareBid); if (!b) return '<h2 id="sh-t" tabindex="-1">Brew not found</h2><button class="btn ghost" data-a="closeSheet">Close</button>';
    const x = snapshot(b, S.shareNotes);
    return `<h2 id="sh-t" tabindex="-1">Share this brew?</h2>
    <p class="muted small">This is what other brewers will see, as ${esc(ME.name)}. It’s a copy: later changes to your report don’t change the post.</p>
    ${facts([['Coffee', [x.coffee, x.roaster].filter(Boolean).join(' · ')], ['Origin', [x.origin, x.process, x.roastLevel].filter(Boolean).join(' · ')], ['Method', x.method], ['Brewer', [x.brewer, x.basket].filter(Boolean).join(' · ')], ['Grinder', [x.grinder, x.grind].filter(Boolean).join(' · ')],
      ['Recipe', [recipeLine(x), ratio(x.dose, x.yield), x.temp ? x.temp + ' °C' : '', x.time ? fmtDur(+x.time) : ''].filter(Boolean).join(' · ')], ['Rating', x.rating ? `${x.rating} of 5` : ''], ['Taste', TASTE.some(([k]) => x[k]) ? tasteLabel(x) : '']])}
    ${b.notes ? `<label class="switch"><input type="checkbox" data-ctl-local="shareNotes" ${S.shareNotes ? 'checked' : ''}> Include my notes</label>${S.shareNotes ? `<p class="words">${esc(b.notes)}</p>` : ''}` : '<p class="muted small">This report has no notes.</p>'}
    <div class="row end"><button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn" data-a="publishBrew">Publish</button></div>`;
  },
  deleteComment: () => `<h2 id="sh-t" tabindex="-1">Delete this comment?</h2>
    <p class="muted">${mine((post()?.comments || []).find(c => c.id === S.cid)) ? 'It disappears from the post.' : 'You can delete comments on your own post. The commenter isn’t told.'} This can’t be undone.</p>
    <div class="row end"><button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn danger" data-a="confirmDeleteComment">Delete</button></div>`,
  deletePost: () => `<h2 id="sh-t" tabindex="-1">Delete this post?</h2>
    <p class="muted">It disappears from the community, with its reactions and comments. Your own brew reports don’t change. This can’t be undone.</p>
    <div class="row end"><button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn danger" data-a="confirmDeletePost">Delete</button></div>`,
  report: () => `<h2 id="sh-t" tabindex="-1">Report this ${S.reportCid ? 'comment' : 'post'}</h2>
    <form data-form="report" novalidate>
      <fieldset class="chips" ${S.errs.reason ? 'aria-describedby="e-reason"' : ''}><legend>Reason <i class="req">required</i></legend><div>${['Spam', 'Offensive', 'Unsafe advice', 'Something else'].map(r => `<label class="chip"><input type="radio" name="reason" value="${r}" ${S.draft.reason === r ? 'checked' : ''}><span>${r}</span></label>`).join('')}</div></fieldset>${err('reason')}
      <label class="field"><span>Note (optional)</span><textarea name="note" rows="2">${esc(S.draft.note ?? '')}</textarea></label>
      <div class="row end"><button type="button" class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn">Send report</button></div>
    </form>`,
  block: () => `<h2 id="sh-t" tabindex="-1">Block ${esc(post()?.byName)}?</h2>
    <p class="muted">You won’t see their posts or comments${follows(post()?.by) ? ', and you stop following them' : ''}. They aren’t told.</p>
    <div class="row end"><button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn danger" data-a="confirmBlock">Block</button></div>`,
  deleteAccount: () => `<h2 id="sh-t" tabindex="-1">Delete your account?</h2>
    <p>Your posts, comments and reactions are deleted from the community. ${sub() ? `Cancel the subscription in your ${STORE()} settings to stop billing.` : ''}</p>
    <p class="muted">Your coffees, gear and brew reports stay on this phone. This can’t be undone.</p>
    <div class="row end"><button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn danger" data-a="confirmDeleteAccount">Delete account</button></div>`,
  deleteBrew: () => `<h2 id="sh-t" tabindex="-1">Delete this brew report?</h2>
    <p class="muted">${esc(nameOf('coffee', brew()?.coffee))} · ${esc(brew() ? fmtWhen(brew().at) : '')}. This can’t be undone.</p>
    <div class="row end"><button class="btn ghost" data-a="closeSheet">Cancel</button><button class="btn danger" data-a="confirmDeleteBrew">Delete</button></div>`,
};

// ------------------------------------------------------------ navigation ---
// A small stack: go() pushes the current place, back() pops it; tabs start a new stack.
const here = () => ({ screen: S.screen, type: S.type, id: S.id, bid: S.bid, pid: S.pid, plid: S.plid, uid: S.uid });
function go(screen, patch = {}, push = true) {
  if (push) S.stack.push(here());
  Object.assign(S, { screen, sheet: null, jumped: null }, patch); render();
}
const gone = () => (['brew', 'brewForm'].includes(S.screen) && S.bid && !brew()) || (['coffee', 'form'].includes(S.screen) && S.id && !item()) || (S.screen === 'post' && S.pid && !post()) || (S.screen === 'place' && !place());
function back() {
  do { Object.assign(S, S.stack.pop() || { screen: TAB_OF[S.screen] || 'brews', type: null, id: null, bid: null, pid: null, plid: null }); } while (gone());
  S.draft = {}; S.errs = {}; S.sheet = null; S.jumped = null; render();
}
const openItemForm = (type, id) => { S.draft = id ? { ...item(type, id) } : {}; S.errs = {}; go('form', { type, id: id || null }); };
const brewToDraft = b => ({ ...b, time: b.time ? fmtDur(+b.time) : '' });
const openBrewForm = (bid, coffee) => { S.draft = bid ? brewToDraft(brew(bid)) : { at: nowLocal(), coffee: coffee || '' }; S.errs = {}; go('brewForm', { bid: bid || null }); };

// ------------------------------------------------------------ actions ---
const A = {
  back: () => back(),
  tab: t => { S.stack = []; S.draft = {}; S.errs = {}; go(t.dataset.v, { type: null, id: null, bid: null, pid: null, plid: null }, false); },
  openBrew: t => go('brew', { bid: t.dataset.id }),
  openCoffee: t => go('coffee', { type: 'coffee', id: t.dataset.id }),
  openType: t => go('list', { type: t.dataset.v, id: null }),
  newItem: t => { if (!sub()) return openItemForm(t.dataset.v); S.catQ = ''; S.draft = {}; S.errs = {}; go('catalogPick', { type: t.dataset.v, id: null }); },
  manualItem: t => { S.draft = t.dataset.name ? { name: t.dataset.name } : {}; S.errs = {}; go('form', { type: S.type, id: null }); },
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
  selPlace: t => { S.mapSel = S.mapSel === t.dataset.id ? null : t.dataset.id; render(false); $(`.pin[data-id="${t.dataset.id}"]`)?.focus({ preventScroll: true }); },
  openPlace: t => sub() && go('place', { plid: t.dataset.id }),
  // spec: Map — location permission is asked only when the user chooses Near me.
  nearMe: () => {
    if (!sub()) return;
    if (S.near) { S.near = false; setZoom(1); return render(false); }
    if (S.loc === 'on') { S.near = true; setZoom(4, proj(...ME_AT)); return render(false); }
    if (S.loc === 'off') return toast('Location is off for Coffee Brewers. Turn it on in Settings to see places near you.');
    sheet('locPerm');
  },
  locAllow: () => { S.loc = 'on'; S.near = true; setZoom(4, proj(...ME_AT)); closeSheet(); render(false); },
  zoom: t => { const v = t.dataset.v; setZoom(v === 'in' ? S.mz * 2 : S.mz / 2); redrawMap(); ($(`.zoom [data-v="${v}"]:not([disabled])`) || $('.zoom button:not([disabled])'))?.focus({ preventScroll: true }); },
  zoomGroup: t => { setZoom(S.mz * 2, [+t.dataset.x, +t.dataset.y]); redrawMap(); },
  clearCoffee: () => { S.mapCoffee = ''; render(false); $('[name="q"]')?.focus({ preventScroll: true }); },
  locDeny: () => { S.loc = 'off'; S.near = false; closeSheet(); render(false); toast('No location. The map shows all of Bulgaria.'); },
  showOnMap: t => { S.mapCoffee = t.dataset.key; S.mapQ = ''; S.mapSel = null; S.near = false; setZoom(1); S.stack = []; go('map', { type: null, id: null, plid: null }, false); },
  // spec: Map — add a place's coffee through the app catalog form.
  addOffered: t => { const e = catCoffee(t.dataset.key); if (!sub() || !e) return; S.draft = catalogDraft('coffee', e); S.errs = {}; go('form', { type: 'coffee', id: null }); },
  // spec: App catalog — the entry fills the form; the user saves their own copy.
  pickCatalog: t => {
    const e = CATALOG[S.type]?.[+t.dataset.i]; if (!sub() || !e) return;
    const d = catalogDraft(S.type, e);
    S.draft = d; S.errs = {}; go('form', { type: S.type, id: null });
    toast(S.type === 'brewer' && !d.method ? `Filled in. You have no “${e.method}” brew method, so the default method is empty.` : 'Filled in from the catalog. Check it and save.');
  },
  // Community: every action that changes community data checks the subscription (sub()).
  signIn: () => { S.after = null; sheet('signIn'); },
  doSignIn: () => { S.acct = 'free'; S.jumped = null; toast(`Signed in as ${ME.name} (prototype).`); if (S.after === 'subscribe') { S.after = null; S.sheet = null; render(false); return sheet('subscribe'); } closeSheet(); render(false); },
  subscribe: () => { S.payErr = false; S.after = S.acct === 'none' ? 'subscribe' : null; sheet('subscribe'); },
  buy: () => {
    if (S.acct === 'none' || S.paying) return;
    S.paying = true; S.payErr = false; renderLayer();
    setTimeout(() => {
      S.paying = false; if (S.sheet !== 'subscribe') return;
      if (S.failNext) { S.failNext = false; S.payErr = true; renderLayer(); renderCtl(); return; }
      S.acct = 'sub'; S.jumped = null; closeSheet(); render(false); toast('Subscribed. Welcome to the community.');
    }, 1200);
  },
  openAccount: () => go('account'),
  manageSub: () => toast(`Opens subscription settings in the ${STORE()} (prototype).`),
  signOut: () => { S.acct = 'none'; S.react = {}; S.stack = []; go('community', { pid: null }, false); toast('Signed out. Your brews are still here.'); },
  askDeleteAccount: () => sheet('deleteAccount'),
  confirmDeleteAccount: () => { S.follows = []; S.posts = S.posts.filter(p => !mine(p)); S.posts.forEach(p => { p.comments = (p.comments || []).filter(c => !mine(c)); }); S.react = {}; S.acct = 'none'; S.sheet = null; renderLayer(); S.stack = []; go('community', { pid: null }, false); toast('Account deleted. Your brews are still on this phone.'); },
  filter: t => { S.filter = t.dataset.v; render(false); $(`[data-a="filter"][data-v="${t.dataset.v}"]`)?.focus({ preventScroll: true }); },
  openPost: t => { if (!sub()) return; S.cText = ''; S.errs = {}; S.scrollTo = t.dataset.to || null; go('post', { pid: t.dataset.id }); },
  askDeleteComment: t => { const p = post(), c = p?.comments.find(c => c.id === t.dataset.id); if (!sub() || !c || !(mine(c) || mine(p))) return; S.cid = c.id; sheet('deleteComment'); },
  confirmDeleteComment: () => { const p = post(); if (!p) return; p.comments = p.comments.filter(c => c.id !== S.cid); closeSheet(); render(false); toast('Comment deleted.'); },
  reportComment: t => { if (!sub()) return; S.reportCid = t.dataset.id; S.draft = {}; S.errs = {}; sheet('report'); },
  react: t => {
    const p = post(t.dataset.id); if (!sub() || !p || mine(p)) return;
    const r = t.dataset.v; if (S.react[p.id] === r) delete S.react[p.id]; else S.react[p.id] = r;
    render(false); $(`[data-a="react"][data-id="${p.id}"][data-v="${r}"]`)?.focus({ preventScroll: true });
  },
  shareWhat: () => sub() && sheet('shareWhat'),
  pickBrew: () => sub() && sheet('pickBrew'),
  chooseBrew: t => { if (!sub()) return; S.shareBid = t.dataset.id; S.shareNotes = false; sheet('shareBrew'); },
  shareBrew: () => { if (!sub()) return A.subscribe(); S.shareBid = S.bid; S.shareNotes = false; sheet('shareBrew'); },
  publishBrew: () => {
    const b = brew(S.shareBid); if (!sub() || !b) return;
    const id = 'p' + Date.now(); S.posts.push({ id, by: ME.id, byName: ME.name, at: nowLocal(), up: 0, down: 0, comments: [], ...snapshot(b, S.shareNotes) });
    S.sheet = null; renderLayer(); S.filter = 'all'; S.stack = [{ screen: 'community' }]; go('post', { pid: id, bid: null }, false); toast('Shared with the community.');
  },
  writeRecipe: () => { if (!sub()) return; S.sheet = null; renderLayer(); S.draft = {}; S.errs = {}; go('recipeForm'); },
  askDeletePost: () => mine(post()) && sheet('deletePost'),
  confirmDeletePost: () => { S.posts = S.posts.filter(p => p.id !== S.pid); delete S.react[S.pid]; closeSheet(); back(); toast('Post deleted.'); },
  report: () => { if (!sub()) return; S.reportCid = null; S.draft = {}; S.errs = {}; sheet('report'); },
  askBlock: () => sub() && sheet('block'),
  openProfile: t => { if (!sub() || !USERS[t.dataset.id]) return; go('profile', { uid: t.dataset.id }); },
  follow: t => {
    const id = t.dataset.id; if (!sub() || !USERS[id] || S.blocked.includes(id)) return;
    const was = follows(id); S.follows = was ? S.follows.filter(x => x !== id) : [...S.follows, id];
    render(false); $(`[data-a="follow"][data-id="${id}"]`)?.focus({ preventScroll: true });
    toast(was ? `Unfollowed ${USERS[id].name}.` : `Following ${USERS[id].name}. Their posts show under Following.`);
  },
  confirmBlock: () => { const p = post(); if (!sub() || !p) return; S.blocked.push(p.by); S.follows = S.follows.filter(x => x !== p.by); closeSheet(); back(); toast(`${p.byName} is blocked. You won’t see their posts.`); },
  clearField: t => { S.draft[t.dataset.v] = ''; render(false); },
  pickRoast: t => { S.draft.roastLevel = t.dataset.v; render(false); $(`[data-a="pickRoast"][data-v="${t.dataset.v}"]`)?.focus({ preventScroll: true }); },
};
// spec: Validation
function checkNums(pairs) { for (const [k, v] of pairs) if (!posNum(v)) S.errs[k] = 'Enter a number greater than 0.'; }
function showErrors() { render(false); const k = Object.keys(S.errs)[0]; $(`[name="${k}"]`)?.focus(); }
const FORMS = {
  catalog: () => {},
  mapFilter: () => {},
  // spec: Community — share a recipe (title* and brew method* required; Validation applies).
  recipe: fm => {
    if (!sub()) return;
    const d = S.draft; S.errs = {};
    for (const el of fm.elements) if (el.name && el.type !== 'radio' && el.name !== 'from') d[el.name] = el.value.trim();
    if (!d.title) S.errs.title = 'Enter a title.';
    if (!d.method) S.errs.method = 'Choose a brew method.';
    checkNums([['dose', d.dose], ['yield', d.yield], ['temp', d.temp]]);
    if (d.time && !(parseDur(d.time) > 0)) S.errs.time = 'Enter the time as m:ss (for example 3:30) or h:mm:ss, greater than 0.';
    if (Object.keys(S.errs).length) return showErrors();
    const n = v => v === '' || v == null ? '' : +v, id = 'p' + Date.now();
    S.posts.push({ id, kind: 'recipe', by: ME.id, byName: ME.name, at: nowLocal(), title: d.title, method: d.method, coffee: d.coffee, grind: d.grind, steps: d.steps,
      dose: n(d.dose), yield: n(d.yield), temp: n(d.temp), time: d.time ? parseDur(d.time) : '', up: 0, down: 0, comments: [] });
    S.draft = {}; S.filter = 'all'; S.stack = [{ screen: 'community' }]; go('post', { pid: id }, false); toast('Recipe shared with the community.');
  },
  // spec: Community — a comment is required plain text, up to 500 characters.
  comment: () => {
    const p = post(), text = (S.cText || '').trim(); if (!sub() || !p) return;
    S.errs = {};
    if (!text) S.errs.comment = 'Write a comment first.';
    else if (text.length > CMAX) S.errs.comment = `Comments can be up to ${CMAX} characters (this one has ${text.length}).`;
    if (S.errs.comment) { render(false); return $('[name="text"]')?.focus({ preventScroll: true }); }
    p.comments.push({ id: 'cm' + Date.now(), by: ME.id, byName: ME.name, at: nowLocal(), text }); S.cText = '';
    render(false); toast('Comment posted.');
  },
  report: fm => {
    S.draft.reason = fm.querySelector('[name="reason"]:checked')?.value || ''; S.draft.note = fm.note.value;
    if (!S.draft.reason) { S.errs = { reason: 'Choose a reason.' }; renderLayer(); return $('#layer [name="reason"]')?.focus(); }
    S.errs = {}; S.draft = {}; S.reportCid = null; closeSheet(); toast('Report sent. Thanks for keeping the community useful.');
  },
  item: fm => {
    const t = T[S.type], d = S.draft; S.errs = {};
    for (const fd of t.fields) d[fd.k] = (fm[fd.k]?.value ?? '').trim();
    for (const fd of t.fields) if (fd.req && !d[fd.k]) S.errs[fd.k] = fd.msg;
    if (d.name && clash(S.type, d, S.id)) S.errs.name = `You already have a ${t.one} called “${d.name}”${S.type === 'coffee' ? ' from this roaster' : ''}.`;
    if (S.type === 'brewer' && S.id && d.kind === 'manual' && S.items.basket.some(b => b.machine === S.id)) S.errs.kind = 'Baskets belong to this espresso machine. Move or delete them first.';
    checkNums(t.fields.filter(fd => fd.type === 'num').map(fd => [fd.k, d[fd.k]]));
    if (Object.keys(S.errs).length) return showErrors();
    // spec: App catalog — a coffee's roaster is added when the coffee is saved, if the user doesn't have it.
    if (d.roaster === '__new') { const r = byName('roaster', d._newRoaster); d.roaster = r ? r.id : 'r' + Date.now(); if (!r) S.items.roaster.push({ id: d.roaster, archived: false, name: d._newRoaster, location: d._newRoasterLoc || '', notes: '' }); }
    const vals = Object.fromEntries(t.fields.map(fd => [fd.k, fd.type === 'num' && d[fd.k] !== '' ? +d[fd.k] : d[fd.k]]));
    if (S.id) Object.assign(item(), vals); else S.items[S.type].push({ id: S.type[0] + Date.now(), archived: false, ...vals });
    const isNew = !S.id; if (isNew && S.stack.at(-1)?.screen === 'catalogPick') S.stack.pop(); back(); toast(isNew ? `${t.one[0].toUpperCase() + t.one.slice(1)} added.` : 'Saved.');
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
  // spec: Plans and accounts — without an active subscription the community shows no shared content.
  if (!sub() && S.screen === 'place') Object.assign(S, { screen: 'map', stack: [], plid: null });
  if ((!sub() && ['post', 'recipeForm', 'profile'].includes(S.screen)) || (S.acct === 'none' && S.screen === 'account')) Object.assign(S, { screen: 'community', stack: [], pid: null });
  const s = SCREENS[S.screen] ? S.screen : 'brews', key = [s, S.type, S.id, S.bid, S.pid, S.plid, S.uid].join(':');
  const y = $('#scroll')?.scrollTop || 0;
  const d = $('#device'); Object.assign(d.dataset, { platform: S.platform, device: S.device, orient: S.orient }); d.classList.toggle('big', S.big);
  const cur = TAB_OF[s] ?? (S.type === 'coffee' ? 'coffees' : 'gear');
  const tabs = NO_TABS.includes(s) ? '' : `<nav class="tabs" aria-label="Sections">${TABS.map(([k, l]) => `<button data-a="tab" data-v="${k}" ${cur === k ? 'aria-current="page"' : ''}><span class="ti"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg></span><span>${l}</span></button>`).join('')}</nav>`;
  $('#app').innerHTML = frameTop() + `<div class="body"><main class="scroll" id="scroll" tabindex="-1">${SCREENS[s]()}</main></div>` + tabs + '<span class="home-ind" aria-hidden="true"></span>';
  const sc = $('#scroll');
  if (key !== lastKey) { sc.scrollTop = 0; if (enter && !calm()) sc.classList.add('enter'); } else sc.scrollTop = y;
  lastKey = key;
  if (S.scrollTo) { const el = $('#' + S.scrollTo), z = sc.getBoundingClientRect().height / sc.offsetHeight || 1; if (el) sc.scrollTop += (el.getBoundingClientRect().top - sc.getBoundingClientRect().top) / z - 12; S.scrollTo = null; }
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
  ['Community', [['community-locked', 'Community, no account (free)'], ['community-signed', 'Community, signed in without subscription'], ['sign-in', 'Sign in'], ['subscribe', 'Subscribe'], ['subscribe-fail', 'Subscribe, purchase fails'], ['feed', 'Community feed'], ['post-brew', 'Shared brew'], ['post-recipe', 'Shared recipe'], ['own-post', 'Your post (delete)'], ['comments', 'Comments on a brew'], ['comment-own', 'Comments on your post'], ['comment-error', 'Empty comment'], ['profile', 'A brewer’s profile (follow)'], ['feed-following', 'Feed: people you follow'], ['share-brew', 'Share a brew'], ['write-recipe', 'Write a recipe'], ['recipe-errors', 'Recipe with errors'], ['report', 'Report a post'], ['account', 'Account'], ['delete-account', 'Delete account']]],
  ['Map', [['map-locked', 'Map, free'], ['map', 'Map of Bulgaria'], ['map-search', 'Search “hill” (shop, roaster, coffee)'], ['map-filter', 'Filtered to one coffee'], ['map-zoom', 'Zoomed in on Sofia'], ['map-near', 'Near me (asks for location)'], ['place', 'A shop and its coffees'], ['coffee-where', 'Coffee: where to buy'], ['coffee-nowhere', 'Coffee not in the catalog']]],
  ['App catalog', [['catalog-coffee', 'Pick a coffee from the catalog'], ['catalog-brewer', 'Pick a brewer from the catalog'], ['catalog-free', 'Add a coffee, free (no catalog)']]],
  ['Display', [['android', 'Android'], ['bigtext', 'Large text']]],
];
const on = s => S.screen === s && !S.sheet;
const formOf = type => on('form') && S.type === type;
const REQS = [
  { sec: 'Platforms and scope', id: 'P1', text: 'iOS and Android', prov: true, shows: () => true, go: 'android', how: 'Switch Platform above the device.' },
  { sec: 'Platforms and scope', id: 'P2', text: 'Own data stays on the device; free use needs no account; everything but the community works offline', shows: () => on('brews') && S.acct === 'none', go: 'free-brews', how: 'Use Brews, Coffees and Gear with Account set to “No account”.' },
  { sec: 'Plans and accounts', id: 'A1', text: 'Community tab always visible; free users see what it offers and how to subscribe, but no shared content', shows: () => on('community') && !sub(), go: 'community-locked' },
  { sec: 'Plans and accounts', id: 'A2', text: 'Signed in without an active subscription (never or lapsed) counts as Free; own data is unaffected', shows: () => on('community') && S.acct === 'free', go: 'community-signed', how: 'Switch Account to “Signed in, not subscribed” while on a post: the community locks, your brews stay.' },
  { sec: 'Plans and accounts', id: 'A3', text: 'Subscribed users have the community', shows: () => (on('community') || on('post')) && sub(), go: 'feed' },
  { sec: 'Plans and accounts', id: 'A4', text: 'Subscription is an App Store / Google Play in-app purchase', shows: () => S.sheet === 'subscribe' && S.acct !== 'none', go: 'subscribe', how: 'Press Subscribe: after a moment the community opens. Switch Platform to see Google Play.' },
  { sec: 'Plans and accounts', id: 'A5', text: 'An account has a display name, shown on posts', shows: () => on('account') || on('post'), go: 'account' },
  { sec: 'Plans and accounts', id: 'A6', text: 'Sign out; delete the account after confirmation (deletes posts and reactions, not own data)', shows: () => on('account') || S.sheet === 'deleteAccount', go: 'delete-account', how: 'Press Delete account: your post leaves the feed; Brews are unchanged.' },
  { sec: 'Community', id: 'K1', text: 'Feed, newest first, filtered to all, recipes or brews', shows: () => on('community') && sub(), go: 'feed', how: 'Press Recipes, then Brews.' },
  { sec: 'Community', id: 'K2', text: 'Opening a post shows its details', shows: () => on('post'), go: 'post-brew' },
  { sec: 'Community', id: 'K3', text: 'Share a brew: preview of the published fields; notes only if included; the post is a copy', prov: true, shows: () => S.sheet === 'shareBrew', go: 'share-brew', how: 'Tick “Include my notes” and Publish: the post opens and leads the feed.' },
  { sec: 'Community', id: 'K4', text: 'Share a recipe: title*, brew method*, coffee, numbers, grind, steps; can be filled from a brew', prov: true, shows: () => on('recipeForm'), go: 'write-recipe', how: 'Pick a brew under “Fill in from one of your brews”: the fields fill in.' },
  { sec: 'Community', id: 'K5', text: 'Recipe form shows missing fields and invalid numbers', prov: true, shows: () => on('recipeForm') && Object.keys(S.errs).length > 0, go: 'recipe-errors' },
  { sec: 'Community', id: 'K6', text: 'The author deletes their own post after confirmation; no editing in this version', prov: true, shows: () => S.sheet === 'deletePost' || (on('post') && mine(post())), go: 'own-post', how: 'Press Delete post.' },
  { sec: 'Community', id: 'K7', text: 'One reaction per post: thumbs up or down; again removes, the other switches; both counts shown; none on own posts', prov: true, shows: () => (on('community') || on('post')) && sub(), go: 'feed', how: 'Press thumbs up, then thumbs down, then thumbs down again: the counts follow.' },
  { sec: 'Community', id: 'K9', text: 'Comment on any shared brew or recipe: plain text up to 500 characters, shown oldest first with name and time; the feed shows the count', prov: true, shows: () => on('post'), go: 'comments', how: 'Write a comment and press Post: it appears last, and the feed count goes up.' },
  { sec: 'Community', id: 'K10', text: 'Delete your own comment; the post’s author deletes any comment on their post; no editing, replies or comment reactions', prov: true, shows: () => S.sheet === 'deleteComment' || (on('post') && (mine(post()) ? cmts(post()).length > 0 : cmts(post()).some(c => mine(c)))), go: 'comment-own', how: 'On your post, delete Tomas’s comment.' },
  { sec: 'Community', id: 'K11', text: 'An empty comment or one over 500 characters is refused with a message', prov: true, shows: () => on('post') && !!S.errs.comment, go: 'comment-error' },
  { sec: 'Community', id: 'K12', text: 'Follow and unfollow other users from a post’s author strip or their profile; one-way, no approval, not yourself', prov: true, shows: () => sub() && (on('profile') || (on('post') && !mine(post()))), go: 'profile', how: 'Press Following: it turns back to Follow and the follower count drops.' },
  { sec: 'Community', id: 'K13', text: 'Author names open a profile with follower and following counts and the user’s posts', prov: true, shows: () => on('profile'), go: 'profile' },
  { sec: 'Community', id: 'K14', text: 'The feed’s Following filter shows posts by followed users; the account lists who you follow', prov: true, shows: () => sub() && ((on('community') && S.filter === 'following') || on('account')), go: 'feed-following', how: 'Unfollow Tomas from his profile: his posts leave this filter.' },
  { sec: 'Community', id: 'K8', text: 'Report a post or comment with a reason and note; block a user to hide their posts and comments', shows: () => ['report', 'block'].includes(S.sheet), go: 'report', how: 'Send without a reason: an error appears. Then Block from a post.' },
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
  { sec: 'App catalog', id: 'G1', text: 'For subscribers, adding a coffee or gear item opens the catalog search first; a picked entry opens the form filled in', shows: () => on('catalogPick') || (on('form') && !!S.draft._from), go: 'catalog-coffee', how: 'Type “kenya” and pick Kenya Nyeri AA: the form opens filled in.' },
  { sec: 'App catalog', id: 'G1a', text: 'Adding by hand is a button on the catalog search; with no match it starts the form with the searched name', shows: () => on('catalogPick'), go: 'catalog-coffee', how: 'Search “my local blend”, then press Add … by hand: the form opens with that name.' },
  { sec: 'App catalog', id: 'G2', text: 'The saved item is the user’s own copy on the device, editable like any other', shows: () => on('form') && !!S.draft._from, go: 'catalog-coffee', how: 'Pick an entry, change the roast level, and add it: it appears in Coffees and opens for editing.' },
  { sec: 'App catalog', id: 'G3', text: 'A picked coffee fills in its roaster; a missing roaster is added on save', shows: () => formOf('coffee') && !!S.draft._newRoaster, go: 'catalog-coffee', how: 'Pick Kenya Nyeri AA: Roaster shows “Small Batch Co. (new)”; after saving it is in Gear › Roasters.' },
  { sec: 'App catalog', id: 'G4', text: 'A picked brewer fills in its default method when the user has one of that name; a basket still needs the user’s machine', shows: () => formOf('brewer') || formOf('basket'), go: 'catalog-brewer', how: 'Pick “Stovetop moka pot”: there is no Moka pot method, so the default method stays empty.' },
  { sec: 'App catalog', id: 'G5', text: 'Picking an item the user already has is refused as a duplicate', shows: () => on('form') && !!S.draft._from && !!S.errs.name, go: 'catalog-coffee', how: 'Pick Colombia Huila (“In your list”) and add it: a duplicate-name error appears.' },
  { sec: 'App catalog', id: 'G6', text: 'Free users enter everything by hand; the add form says the catalog comes with a subscription', shows: () => on('form') && !S.id && !sub(), go: 'catalog-free' },
  { sec: 'Map of roasters and shops', id: 'R1', text: 'Subscribers have a map of roasters and shops in Bulgaria; free users see what it offers and how to subscribe', shows: () => on('map'), go: 'map' },
  { sec: 'Map of roasters and shops', id: 'R2', text: 'Pins tell roasters and shops apart; places are also listed; a place shows kind, name, city, address and coffees offered', prov: true, shows: () => (on('map') && sub()) || on('place'), go: 'place', how: 'On the map, tap a pin: a card opens; tap it for the place.' },
  { sec: 'Map of roasters and shops', id: 'R3', text: 'One search finds places by name (roaster or shop) or city, or by a coffee (name or roaster) they offer; matches through a coffee say which', shows: () => on('map') && sub() && !!S.mapQ.trim(), go: 'map-search', how: 'Type “small batch”: shops that sell Small Batch coffees appear, with the coffee named.' },
  { sec: 'Map of roasters and shops', id: 'R3a', text: 'Filter to the places offering one coffee, shown as a removable chip that combines with the search', shows: () => on('map') && sub() && !!S.mapCoffee, go: 'map-filter', how: 'Press × on the chip: all places return.' },
  { sec: 'Map of roasters and shops', id: 'R8', text: 'Zoom in and out and drag the map; pins too close together are grouped with a count, and choosing a group zooms in', shows: () => on('map') && sub(), go: 'map-zoom', how: 'Press − to see Sofia’s two places grouped as “2”; tap the group to zoom back in. Drag to move.' },
  { sec: 'Map of roasters and shops', id: 'R4', text: 'A coffee shows where to buy it, matched to the app catalog by name and roaster; unmatched coffees say so', prov: true, shows: () => on('coffee') && sub(), go: 'coffee-where', how: 'Press Show on the map: the map opens filtered to this coffee.' },
  { sec: 'Map of roasters and shops', id: 'R5', text: 'Add a coffee a place offers to my coffees, through the app catalog form', shows: () => on('place') || (formOf('coffee') && !!S.draft._from), go: 'place', how: 'Press Add next to Kenya Nyeri AA: the new-coffee form opens filled in.' },
  { sec: 'Map of roasters and shops', id: 'R6', text: 'Near me asks for location only when chosen; with it, the map centres on you and sorts by distance; without it, the whole country stays usable', shows: () => S.sheet === 'locPerm' || (on('map') && S.near), go: 'map-near', how: 'Allow: the map zooms to Sofia and the list sorts by distance. Reset and choose Don’t allow to see the fallback.' },
  { sec: 'Map of roasters and shops', id: 'R7', text: 'The place view says offered coffees can change', prov: true, shows: () => on('place'), go: 'place' },
  { sec: 'Open product decisions', id: 'PD-05', text: 'Data export and backup', status: 'open', go: null },
  { sec: 'Open product decisions', id: 'PD-06', text: 'Further features (statistics, brew again, photos, comments, TDS)', status: 'open', go: null },
  { sec: 'Open product decisions', id: 'PD-07', text: 'Subscription price and trial (price shown is illustrative)', status: 'open', go: null },
  { sec: 'Open product decisions', id: 'PD-08', text: 'Sign-in methods (buttons shown are placeholders)', status: 'open', go: null },
  { sec: 'Open product decisions', id: 'PD-09', text: 'What happens to a lapsed subscriber’s posts', status: 'open', go: null },
  { sec: 'Open product decisions', id: 'PD-10', text: 'Moderation of reported posts', status: 'open', go: null },
  { sec: 'Open product decisions', id: 'PD-12', text: 'Map coverage after Bulgaria; opening hours, contacts, directions', status: 'open', go: null },
  { sec: 'Open product decisions', id: 'PD-11', text: 'App catalog contents and requests for missing items', status: 'open', go: null },
];
// Jumps keep the reviewer's data; ensure() re-adds a sample item only if it was deleted.
function ensure(type, id) {
  if (type === 'brew') { if (!brew(id)) S.brews.push(seed().brews.find(b => b.id === id)); return; }
  if (!item(type, id)) S.items[type].push(seed().items[type].find(i => i.id === id));
}
const at = (stack, screen, patch = {}) => { S.stack = stack.map(s => typeof s === 'string' ? { screen: s } : s); Object.assign(S, { type: null, id: null, bid: null, pid: null, plid: null, uid: null, screen }, patch); };
const mapReset = () => Object.assign(S, { acct: 'sub', mapCoffee: '', mapQ: '', mapSel: null, near: false, mz: 1, mc: [241, 165] });
const ensurePost = id => { if (!post(id)) S.posts.push(seed().posts.find(p => p.id === id)); };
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
  'free-brews': () => { S.acct = 'none'; at([], 'brews'); },
  'map-locked': () => { S.acct = 'none'; at([], 'map'); },
  map: () => { mapReset(); at([], 'map'); },
  'map-search': () => { mapReset(); S.mapQ = 'hill'; at([], 'map'); },
  'map-filter': () => { mapReset(); S.mapCoffee = 'kenya nyeri aa|small batch co.'; at([], 'map'); },
  'map-zoom': () => { mapReset(); setZoom(16, proj(23.315, 42.69)); at([], 'map'); },
  'map-near': () => { mapReset(); S.loc = 'ask'; at([], 'map'); S.sheet = 'locPerm'; },
  place: () => { S.acct = 'sub'; at(['map'], 'place', { plid: 'pl2' }); },
  'coffee-where': () => { S.acct = 'sub'; ensure('coffee', 'c1'); ensure('roaster', 'r1'); at(['coffees'], 'coffee', { type: 'coffee', id: 'c1' }); },
  'coffee-nowhere': () => { S.acct = 'sub'; ensure('coffee', 'c4'); at(['coffees'], 'coffee', { type: 'coffee', id: 'c4' }); },
  'catalog-coffee': () => { S.acct = 'sub'; S.catQ = ''; at(['coffees'], 'catalogPick', { type: 'coffee' }); },
  'catalog-brewer': () => { S.acct = 'sub'; S.catQ = ''; at(['gear', { screen: 'list', type: 'brewer' }], 'catalogPick', { type: 'brewer' }); },
  'catalog-free': () => { S.acct = 'none'; itemForm(['coffees'], 'coffee'); },
  'community-locked': () => { S.acct = 'none'; at([], 'community'); },
  'community-signed': () => { S.acct = 'free'; at([], 'community'); },
  'sign-in': () => { S.acct = 'none'; at([], 'community'); S.sheet = 'signIn'; },
  subscribe: () => { S.acct = 'free'; S.payErr = false; at([], 'community'); S.sheet = 'subscribe'; },
  'subscribe-fail': () => { S.acct = 'free'; S.failNext = true; S.payErr = false; at([], 'community'); S.sheet = 'subscribe'; },
  feed: () => { S.acct = 'sub'; S.filter = 'all'; at([], 'community'); },
  'post-brew': () => { S.acct = 'sub'; ensurePost('p1'); at(['community'], 'post', { pid: 'p1' }); },
  profile: () => { S.acct = 'sub'; ensurePost('p1'); S.blocked = S.blocked.filter(u => u !== 'u1'); at(['community', { screen: 'post', pid: 'p1' }], 'profile', { uid: 'u1' }); },
  'feed-following': () => { S.acct = 'sub'; S.filter = 'following'; at([], 'community'); },
  'post-recipe': () => { S.acct = 'sub'; ensurePost('p2'); at(['community'], 'post', { pid: 'p2' }); },
  'own-post': () => { S.acct = 'sub'; ensurePost('p4'); at(['community'], 'post', { pid: 'p4' }); },
  'share-brew': () => { S.acct = 'sub'; ensure('brew', 'w2'); at(['brews'], 'brew', { bid: 'w2' }); S.shareBid = 'w2'; S.shareNotes = false; S.sheet = 'shareBrew'; },
  'write-recipe': () => { S.acct = 'sub'; at(['community'], 'recipeForm'); },
  'recipe-errors': () => { S.acct = 'sub'; at(['community'], 'recipeForm'); S.draft = { coffee: 'Ethiopian naturals', dose: '15', yield: '-250', time: '3' }; S.errs = { title: 'Enter a title.', method: 'Choose a brew method.', yield: 'Enter a number greater than 0.', time: 'Enter the time as m:ss (for example 3:30) or h:mm:ss, greater than 0.' }; },
  comments: () => { S.acct = 'sub'; ensurePost('p1'); S.cText = ''; at(['community'], 'post', { pid: 'p1' }); S.scrollTo = 'comments'; },
  'comment-own': () => { S.acct = 'sub'; ensurePost('p4'); S.cText = ''; at(['community'], 'post', { pid: 'p4' }); S.scrollTo = 'comments'; },
  'comment-error': () => { S.acct = 'sub'; ensurePost('p2'); S.cText = ''; at(['community'], 'post', { pid: 'p2' }); S.errs = { comment: 'Write a comment first.' }; S.scrollTo = 'comments'; },
  report: () => { S.acct = 'sub'; ensurePost('p3'); S.blocked = S.blocked.filter(u => u !== 'u3'); at(['community'], 'post', { pid: 'p3' }); S.sheet = 'report'; },
  account: () => { S.acct = 'sub'; at(['community'], 'account'); },
  'delete-account': () => { S.acct = 'sub'; at(['community'], 'account'); S.sheet = 'deleteAccount'; },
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
  $('#ctl').innerHTML = `<div class="ctl-row">${g('Platform', 'platform', PLATFORMS)}<div class="ctl-g" role="group" aria-label="Accessibility"><span class="ctl-l">Accessibility</span><button data-ctl="big" aria-pressed="${S.big}">Large text</button></div></div>
    <div class="ctl-row">${g('Account', 'acct', [['none', 'No account (free)'], ['free', 'Signed in, not subscribed'], ['sub', 'Subscribed']])}<div class="ctl-g" role="group" aria-label="Simulate"><span class="ctl-l">Simulate</span><button data-ctl="failNext" aria-pressed="${S.failNext}">Next purchase fails</button></div></div>`;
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
    if (c === 'acct') { S.sheet = null; S.paying = false; S.payErr = false; if (S.acct === 'none') S.react = {}; }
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
  if (fm.dataset.form === 'comment') { S.cText = e.target.value; const n = $('#cm-n'); if (n) { n.textContent = `${S.cText.length}/${CMAX}`; n.classList.toggle('over', S.cText.length > CMAX); } return; }
  if (fm.dataset.form === 'mapFilter') { S.mapQ = e.target.value; S.mapSel = null; render(false); const i = $('[name="q"]'); i?.focus({ preventScroll: true }); return i?.setSelectionRange(i.value.length, i.value.length); }
  if (fm.dataset.form === 'catalog') { S.catQ = e.target.value; $('#cat-list').innerHTML = catList(); return; }
  const name = e.target.name, prev = S.draft[name]; S.draft[name] = e.target.value;
  if (name === 'brewer' && fm.dataset.form === 'brew') onBrewer(prev);
  if (name === 'method' && fm.dataset.form === 'brew') onMethod();
  if (name === 'from' && fm.dataset.form === 'recipe') return prefillRecipe();
  if (fm.dataset.form === 'report') return;
  // Chips, beans and bars redraw to show the choice; typed fields only refresh the preview (keeps the caret).
  if (e.target.type === 'radio') { delete S.errs[name]; render(false); return $(`[name="${name}"]:checked`)?.focus({ preventScroll: true }); }
  if (['dose', 'yield'].includes(name) && $('.io-ratio')) $('.io-ratio').textContent = ratio(S.draft.dose, S.draft.yield) || '1:—';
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
// spec: Community — a recipe can be pre-filled from one of the user's brew reports.
function prefillRecipe() {
  const d = S.draft, b = brew(d.from); if (!b) return render(false);
  Object.assign(d, { method: nameOf('method', b.method), coffee: nameOf('coffee', b.coffee), dose: b.dose ?? '', yield: b.yield ?? '', temp: b.temp ?? '', time: b.time ? fmtDur(+b.time) : '',
    grind: [b.grind, nameOf('grinder', b.grinder)].filter(Boolean).join(' on '), title: d.title || `${nameOf('coffee', b.coffee)} ${nameOf('method', b.method).toLowerCase()}` });
  render(false); $('[name="from"]')?.focus({ preventScroll: true });
}
// spec: Brew reports — the brewer list shows only brewers for the chosen method (or with no default method);
// changing the method clears a brewer, and its basket, that no longer fits.
const fitsMethod = (brewer, method) => !method || !brewer?.method || brewer.method === method;
function onMethod() {
  const d = S.draft;
  if (d.brewer && !fitsMethod(item('brewer', d.brewer), d.method)) { d.brewer = ''; d.basket = ''; }
}
// spec: Map — drag to move, double-click (double-tap) to zoom in at that point.
let drag = null;
document.addEventListener('pointerdown', e => {
  const m = e.target.closest('.map'); if (!m || e.target.closest('button')) return;
  drag = { x: e.clientX, y: e.clientY, mc: [...S.mc], w: m.getBoundingClientRect().width }; m.classList.add('dragging');
});
document.addEventListener('pointermove', e => {
  if (!drag || S.mz === 1) return;
  const k = drag.w / (MAP_W / S.mz); S.mc = [drag.mc[0] - (e.clientX - drag.x) / k, drag.mc[1] - (e.clientY - drag.y) / k]; redrawMap(); $('.map')?.classList.add('dragging');
});
document.addEventListener('pointerup', () => { drag = null; $('.map')?.classList.remove('dragging'); });
document.addEventListener('dblclick', e => {
  const m = e.target.closest('.map'); if (!m || e.target.closest('button')) return;
  const r = m.getBoundingClientRect(), vb = viewBox();
  setZoom(S.mz * 2, [vb[0] + (e.clientX - r.left) / r.width * vb[2], vb[1] + (e.clientY - r.top) / r.height * vb[3]]); redrawMap();
});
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
