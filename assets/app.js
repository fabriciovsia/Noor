'use strict';
// shows unexpected errors on screen, so they can be reported
window.onerror = (message, file, line) => {
  const box = document.createElement('div');
  box.className = 'card';
  box.textContent = 'Error: ' + message + ' (line ' + line + ')';
  document.body.prepend(box);
};
const COLORS = ['#1F6F50','#2563EB','#7C3AED','#C2410C','#BE185D','#475569'];
const DEFAULTS = { theme:'system', language:PLAN.language, accent:COLORS[0], mark:COLORS[0], style:'fill', link:COLORS[1], underline:true };
const screenEl = document.getElementById('screen');
let data = parse(Android.load()) || empty();
let view = { name:'home' };

function empty() { return { version:2, trained:{}, notes:{}, topics:{}, days:{}, settings:Object.assign({}, DEFAULTS) }; }

// Rebuilds the data from scratch so a damaged or hand-edited backup cannot inject anything
function parse(json) {
  let o;
  try { o = JSON.parse(json); } catch (e) { return null; }
  if (!o || typeof o !== 'object') return null;
  const old = o.treinos || o.notas;
  if (!old && o.version !== 2) return null;
  const clean = empty(), isDate = k => /^\d{4}-\d{2}-\d{2}$/.test(k), str = v => typeof v === 'string' ? v : '';
  Object.keys(o.trained || o.treinos || {}).filter(isDate).forEach(k => clean.trained[k] = 1);
  for (let m = 0; m < 12; m++) {
    const n = str((o.notes || o.notas || {})[m]), t = str((o.topics || {})[m]);
    if (n) clean.notes[m] = n;
    if (t) clean.topics[m] = t;
  }
  Object.keys(o.days || {}).filter(isDate).forEach(k => {
    const d = o.days[k] || {};
    clean.days[k] = {
      note: str(d.note),
      links: (Array.isArray(d.links) ? d.links : []).map(str).filter(isUrl),
      events: (Array.isArray(d.events) ? d.events : []).filter(e => e && Number.isInteger(e.id) && /^\d{2}:\d{2}$/.test(e.time))
        .map(e => ({ id:e.id, title:str(e.title), time:e.time, remind:!!e.remind, before:[0,10,60,1440].includes(e.before) ? e.before : 0 }))
    };
  });
  const s = o.settings || {}, c = clean.settings;
  if (['system','light','dark'].includes(s.theme)) c.theme = s.theme;
  if (['system','pt','en'].includes(s.language)) c.language = s.language;
  ['accent','mark','link'].forEach(f => { if (isHex(s[f])) c[f] = s[f]; });
  if (['fill','underline','outline','circle'].includes(s.style)) c.style = s.style;
  if (typeof s.underline === 'boolean') c.underline = s.underline;
  return clean;
}

const isHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const save = () => Android.save(JSON.stringify(data));
const lang = () => { const l = data.settings.language; return l === 'system' ? (Android.systemLanguage() === 'pt' ? 'pt' : 'en') : l; };
const T = () => I18N[lang()];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const keyOf = (y, m, d) => y + '-' + pad(m + 1) + '-' + pad(d);
const todayKey = () => { const n = new Date(); return keyOf(n.getFullYear(), n.getMonth(), n.getDate()); };
const isWeekday = k => { const [y, m, d] = k.split('-').map(Number), w = new Date(y, m - 1, d).getDay(); return w > 0 && w < 6; };
const canTrain = k => k.startsWith(PLAN.year + '-') && isWeekday(k) && k <= todayKey();
const topic = m => data.topics[m] || PLAN.topics[lang()][m];
const trainedIn = m => Object.keys(data.trained).filter(k => k.startsWith(PLAN.year + '-' + pad(m + 1))).length;
const weekdaysIn = m => { let n = 0; for (let d = 1; d <= new Date(PLAN.year, m + 1, 0).getDate(); d++) if (isWeekday(keyOf(PLAN.year, m, d))) n++; return n; };
const TOTAL = [...Array(12).keys()].reduce((a, m) => a + weekdaysIn(m), 0);
const $ = id => document.getElementById(id);
const all = s => screenEl.querySelectorAll(s);
function isUrl(u) { return /^https?:\/\/[^\s]+\.[^\s]+$/i.test(u); }

function dayData(k) { return data.days[k] || (data.days[k] = { note:'', links:[], events:[] }); }
function hasContent(k) { const d = data.days[k]; return !!d && (d.note.trim() !== '' || d.links.length > 0 || d.events.length > 0); }

function mix(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v + (255 - v) * amount).toString(16).padStart(2, '0')).join('');
}

function applyTheme() {
  const s = data.settings, dark = s.theme === 'dark' || (s.theme === 'system' && Android.systemDark());
  const palette = dark
    ? { bg:'#121413', card:'#1c201e', text:'#eceeed', muted:'#98a39d', line:'#2e3431' }
    : { bg:'#F6F5F2', card:'#ffffff', text:'#1c1f1d', muted:'#66706a', line:'#e2e0da' };
  const tone = c => dark && COLORS.includes(c) ? mix(c, .25) : c;
  Object.assign(palette, { accent:tone(s.accent), mark:tone(s.mark), link:tone(s.link) });
  palette.on = textOn(palette.accent);
  palette['on-mark'] = textOn(palette.mark);
  for (const k in palette) document.documentElement.style.setProperty('--' + k, palette[k]);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  document.body.className = 'mark-' + s.style + (s.underline ? ' underline-links' : '');
  Android.bars(palette.bg, !dark);
}

function textOn(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 140 ? '#08110d' : '#ffffff';
}
function hslToHex(h, s, l) {
  const a = s / 100 * Math.min(l / 100, 1 - l / 100);
  return '#' + [0, 8, 4].map(n => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join('');
}
function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round(h * 60), d ? Math.round(d / (1 - Math.abs(2 * l - 1)) * 100) : 0, Math.round(l * 100)];
}
// option buttons drawn by the app itself, instead of the system dropdown
function chips(name, options, current) {
  return '<div class="chips">' + options.map(([v, label]) => '<button type="button" data-group="' + name + '" data-value="' + v + '" class="' +
    (String(current) === String(v) ? 'selected' : '') + '">' + label + '</button>').join('') + '</div>';
}
function onChips(name, action) {
  all('[data-group="' + name + '"]').forEach(b => b.onclick = () => {
    all('[data-group="' + name + '"]').forEach(x => x.classList.toggle('selected', x === b));
    action(b.dataset.value);
  });
}
function urlsIn(text) { return (text.match(/(https?:\/\/|www\.)[^\s<>"']+/gi) || []).map(u => /^www/i.test(u) ? 'https://' + u : u).filter(isUrl); }
function showNoteLinks(text) {
  const box = $('noteLinks'), found = urlsIn(text);
  box.innerHTML = found.map((u, i) => '<div class="item"><a class="link" href="#" data-n="' + i + '">' + esc(u) + '</a></div>').join('');
  box.querySelectorAll('a').forEach(a => a.onclick = e => { e.preventDefault(); Android.open(found[+a.dataset.n]); });
}

function go(next) { view = next; render(); scrollTo(0, 0); }
function refresh() { const y = scrollY; render(); scrollTo(0, y); }
function render() {
  document.documentElement.lang = lang();
  ({ home:renderHome, month:renderMonth, day:renderDay, settings:renderSettings, plan:renderPlan })[view.name]();
  const b = $('back');
  if (b) b.onclick = back;
}
function back() {
  if (view.name === 'home') return false;
  go(view.name === 'day' ? { name:'month', month:view.month } : { name:'home' });
  return true;
}
const backButton = () => '<button id="back">' + T().back + '</button>';

function toggleTraining(k) {
  if (data.trained[k]) delete data.trained[k]; else data.trained[k] = 1;
  save();
}

function renderHome() {
  const t = T(), now = new Date(), k = todayKey(), inYear = now.getFullYear() === PLAN.year, total = Object.keys(data.trained).length;
  const label = !inYear ? (now.getFullYear() < PLAN.year ? t.starts : t.over) : !canTrain(k) ? t.rest : data.trained[k] ? t.undo : t.did;
  const gear = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-2.87 1.2V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-2.87-1.2l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 3.1 14H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.2-2.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 2.87 1.2l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 20.9 10h.1a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/></svg>';
  screenEl.innerHTML = '<div class="top"><h1>Noor</h1><button class="icon" id="gear" aria-label="' + t.settings + '">' + gear + '</button></div>' +
    '<div class="card"><div class="muted">' + t.training + ' ' + PLAN.year + '</div><div class="big">' + total + '/' + TOTAL + '</div>' +
    '<div class="bar"><i style="width:' + Math.min(100, total * 100 / TOTAL) + '%"></i></div>' +
    '<button class="primary" id="today"' + (canTrain(k) ? '' : ' disabled') + '>' + label + '</button></div><div class="grid">' +
    t.months.map((name, m) => '<button class="month' + (inYear && now.getMonth() === m ? ' current' : '') + '" data-m="' + m + '"><span><b>' + name +
      '</b><br><span class="muted">' + esc(topic(m)) + '</span></span><span class="muted">' + t.sessions(trainedIn(m)) + '</span></button>').join('') +
    '</div><div class="row"><button id="plan">' + t.myPlan + '</button></div>';
  $('gear').onclick = () => go({ name:'settings' });
  $('plan').onclick = () => go({ name:'plan' });
  $('today').onclick = () => { toggleTraining(k); refresh(); };
  all('.month').forEach(b => b.onclick = () => go({ name:'month', month:+b.dataset.m }));
}

function renderMonth() {
  const t = T(), m = view.month, y = PLAN.year, blank = (new Date(y, m, 1).getDay() + 6) % 7;
  let cells = t.week.map(x => '<span class="muted">' + x + '</span>').join('') + '<span></span>'.repeat(blank);
  for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
    const k = keyOf(y, m, d);
    cells += '<button class="' + [isWeekday(k) ? '' : 'weekend', data.trained[k] ? 'done' : '', hasContent(k) ? 'has' : '', k === todayKey() ? 'today' : ''].join(' ') +
      '" data-k="' + k + '">' + d + '</button>';
  }
  screenEl.innerHTML = backButton() + '<h1>' + t.months[m] + '</h1><label class="muted">' + t.topic + '</label><input id="topic" value="' + esc(topic(m)) + '">' +
    '<div class="card" style="margin-top:12px"><div class="cal">' + cells + '</div><p class="muted">' + t.monthHint(trainedIn(m), weekdaysIn(m)) + '</p></div>' +
    '<h2>' + t.monthNotes + '</h2><textarea id="note" placeholder="' + t.write + '">' + esc(data.notes[m] || '') + '</textarea><div id="noteLinks"></div>';
  showNoteLinks(data.notes[m] || '');
  $('topic').oninput = e => { data.topics[m] = e.target.value; save(); };
  $('note').oninput = e => { data.notes[m] = e.target.value; showNoteLinks(e.target.value); save(); };
  all('.cal button').forEach(b => b.onclick = () => go({ name:'day', month:m, key:b.dataset.k }));
}

function renderDay() {
  const t = T(), k = view.key, m = view.month, d = data.days[k] || { note:'', links:[], events:[] };
  const events = d.events.slice().sort((a, b) => a.time.localeCompare(b.time));
  screenEl.innerHTML = backButton() + '<h1>' + +k.slice(8) + ' · ' + t.months[m] + '</h1>' +
    (canTrain(k) ? '<button id="train" class="' + (data.trained[k] ? 'primary' : '') + '">' + (data.trained[k] ? t.trained : t.notTrained) + '</button>' : '') +
    '<h2>' + t.dayNote + '</h2><textarea id="note" placeholder="' + t.write + '">' + esc(d.note) + '</textarea><div id="noteLinks"></div>' +
    '<h2>' + t.links + '</h2>' + d.links.map((u, i) => '<div class="item"><a class="link" href="#" data-i="' + i + '">' + esc(u) + '</a><button class="icon" data-link="' + i + '" aria-label="' + t.remove + '">✕</button></div>').join('') +
    '<div class="row"><input id="url" type="url" placeholder="' + t.linkName + '"></div><div class="row"><button id="addLink">' + t.addLink + '</button></div>' +
    '<h2>' + t.events + '</h2>' + events.map(e => '<div class="item"><div><b>' + e.time + '</b> ' + esc(e.title) + (e.remind ? '<br><span class="muted">🔔 ' + t.before[e.before] + '</span>' : '') +
      '</div><button class="icon" data-event="' + e.id + '" aria-label="' + t.remove + '">✕</button></div>').join('') +
    '<div class="card" style="margin-top:10px"><input id="title" placeholder="' + t.eventName + '" maxlength="100"><label>' + t.time + '</label><input id="time" type="time">' +
    '<label class="check"><input id="remind" type="checkbox" checked>' + t.remind + '</label>' + chips('before', [0,10,60,1440].map(v => [v, t.before[v]]), 0) +
    '<div class="row"><button class="primary" id="addEvent">' + t.addEvent + '</button></div></div>';
  if ($('train')) $('train').onclick = () => { toggleTraining(k); refresh(); };
  showNoteLinks(d.note);
  $('note').oninput = e => { dayData(k).note = e.target.value; showNoteLinks(e.target.value); save(); };
  $('addLink').onclick = () => {
    let u = $('url').value.trim();
    if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u;
    if (!isUrl(u)) return Android.toast(t.badLink);
    dayData(k).links.push(u); save(); refresh();
  };
  all('a.link[data-i]').forEach(a => a.onclick = e => { e.preventDefault(); Android.open(d.links[+a.dataset.i]); });
  all('[data-link]').forEach(b => b.onclick = () => { if (confirm(t.confirmRemove)) { d.links.splice(+b.dataset.link, 1); save(); refresh(); } });
  all('[data-event]').forEach(b => b.onclick = () => {
    if (!confirm(t.confirmRemove)) return;
    d.events = d.events.filter(e => e.id !== +b.dataset.event); save(); Android.schedule(); refresh();
  });
  onChips('before', () => {});
  $('addEvent').onclick = () => {
    const title = $('title').value.trim(), time = $('time').value, remind = $('remind').checked, before = +screenEl.querySelector('[data-group="before"].selected').dataset.value;
    if (!title || !time) return Android.toast(t.needName);
    const [y, mo, day] = k.split('-').map(Number), [h, min] = time.split(':').map(Number);
    if (remind && new Date(y, mo - 1, day, h, min).getTime() - before * 60000 <= Date.now()) Android.toast(t.past);
    const used = Object.values(data.days).flatMap(x => x.events.map(e => e.id));
    dayData(k).events.push({ id:used.reduce((a, b) => Math.max(a, b), 0) + 1, title, time, remind, before });
    save(); Android.schedule();
    if (remind) Android.askNotifications();
    refresh();
  };
}

let picking = null;

function renderSettings() {
  const t = T(), s = data.settings;
  const group = (field, title, options) => '<label>' + title + '</label>' + chips(field, Object.entries(options), s[field]);
  const colors = (field, title) => {
    const custom = !COLORS.includes(s[field]);
    let html = '<label>' + title + '</label><div class="swatches">' + COLORS.map(c => '<button type="button" style="background:' + c + '" class="' +
      (s[field] === c ? 'selected' : '') + '" data-f="' + field + '" data-c="' + c + '" aria-label="' + c + '"></button>').join('') +
      '<button type="button" class="custom' + (custom ? ' selected' : '') + '" data-custom="' + field + '"' + (custom ? ' style="background:' + s[field] + '"' : '') +
      ' aria-label="' + t.custom + '">+</button></div>';
    if (picking === field) {
      const [h, sat, l] = hexToHsl(s[field]);
      const slider = (id, label, max, value) => '<label class="muted">' + label + '</label><input type="range" id="' + id + '" min="0" max="' + max + '" value="' + value + '">';
      html += '<div class="picker"><div id="preview" style="background:' + s[field] + '"></div>' + slider('h', t.hue, 359, h) + slider('s', t.saturation, 100, sat) +
        slider('l', t.lightness, 100, l) + '<label class="muted">HEX</label><input id="hex" maxlength="7" value="' + s[field] + '" autocapitalize="off">' +
        '<div class="row"><button type="button" class="primary" id="useColor">' + t.useColor + '</button></div></div>';
    }
    return html;
  };
  screenEl.innerHTML = backButton() + '<h1>' + t.settings + '</h1><div class="card">' + group('theme', t.theme, t.themes) + group('language', t.language, t.languages) +
    colors('accent', t.appColor) + colors('mark', t.markColor) + group('style', t.markStyle, t.styles) + colors('link', t.linkColor) +
    group('underline', t.underline, { true:t.yes, false:t.no }) + '<a class="link sample">https://noor.example</a></div>' +
    '<h2>' + t.reminders + '</h2><button id="test">' + t.test + '</button>' +
    '<h2>' + t.backup + '</h2><button class="primary" id="export">' + t.save + '</button><p class="muted">' + t.backupHint + '</p><button id="import">' + t.restore + '</button>';
  // apply first, so the screen changes even if saving fails
  const update = () => { applyTheme(); refresh(); save(); };
  ['theme','language','style'].forEach(f => onChips(f, v => { s[f] = v; update(); }));
  onChips('underline', v => { s.underline = v === 'true'; update(); });
  all('[data-c]').forEach(b => b.onclick = () => { s[b.dataset.f] = b.dataset.c; picking = null; update(); });
  all('[data-custom]').forEach(b => b.onclick = () => { picking = picking === b.dataset.custom ? null : b.dataset.custom; refresh(); });
  if (picking) {
    const fromSliders = () => { const c = hslToHex(+$('h').value, +$('s').value, +$('l').value); $('hex').value = c; $('preview').style.background = c; };
    ['h','s','l'].forEach(id => $(id).oninput = fromSliders);
    $('hex').oninput = () => { const v = '#' + $('hex').value.replace('#', ''); if (isHex(v)) $('preview').style.background = v; };
    $('useColor').onclick = () => {
      const v = '#' + $('hex').value.replace('#', '').trim();
      if (!isHex(v)) return Android.toast(t.badColor);
      s[picking] = v.toLowerCase(); picking = null; update();
    };
  }
  $('test').onclick = () => { Android.askNotifications(); Android.test(t.testTitle); Android.toast(t.testSent); };
  $('export').onclick = () => Android.exportFile('noor-backup-' + todayKey() + '.json');
  $('import').onclick = () => Android.importFile();
}

function renderPlan() {
  const t = T(), p = PLAN.text[lang()], list = (tag, items) => '<' + tag + '>' + items.map(i => '<li>' + esc(i) + '</li>').join('') + '</' + tag + '>';
  screenEl.innerHTML = backButton() + '<h1>' + t.myPlan + '</h1><div class="card"><h2 style="margin-top:0">' + t.goals + '</h2>' + list('ul', p.goals) +
    '<h2>' + t.routine + '</h2>' + list('ol', p.routine) + '<h2>' + t.extra + '</h2>' + esc(p.extra) + '</div>';
}

function fileDone(ok) { Android.toast(ok ? T().saved : T().fileError); }
function restore(json) {
  const restored = parse(json);
  if (!restored) return Android.toast(T().invalid);
  if (!confirm(T().replace)) return;
  data = restored; save(); Android.schedule(); applyTheme(); go({ name:'home' }); Android.toast(T().restored);
}

applyTheme();
render();
