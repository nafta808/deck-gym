// Deck Gym — app
{
const DG = window.DG;
const $app = document.getElementById('app');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'deckgym.v1';
const ACCENTS = [['Corallo', '#E2412B'], ['Fucsia', '#D62F5A'], ['Arancio', '#E8721A'], ['Viola', '#7A4DE0'], ['Blu', '#2F6FE0'], ['Verde', '#2E9E5B']];
const DEF_SGARRI = ['Pranzo da Burger King', 'Un giorno di riposo extra', 'Dormita fino all’una', 'Spesa libera senza lista', 'Dolce a scelta', 'Serata film senza sensi di colpa'];
const store = (() => {
  let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  d = d || {};
  d.settings = Object.assign({ accent: '#E2412B', rest: 90, rientro: true, sgarri: DEF_SGARRI.slice() }, d.settings || {});
  d.history = d.history || [];
  if (d.settings.injury === undefined) d.settings.injury = d.history.length > 0; d.last = d.last || {}; d.paused = d.paused || {}; d.sgarriLog = d.sgarriLog || [];
  return d;
})();
function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { toastMsg('Memoria piena: foto non salvata'); store.photo = null; try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (x) {} } }
function setAccent() { document.documentElement.style.setProperty('--acc', store.settings.accent); }
setAccent();

// ---------- tempo e settimana ----------
const now = () => Date.now();
function weekStart(ts) { const d = new Date(ts); const day = (d.getDay() + 6) % 7; d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - day); return d.getTime(); }
function weekNo() { if (!store.history.length) return 1; return Math.floor((weekStart(now()) - weekStart(store.history[0].date)) / 6048e5) + 1; }
const rientro = () => store.settings.rientro && weekNo() <= 4;
function goal(z) { const g = DG.ZN[z][2]; return Math.max(1, Math.round(g * (rientro() ? .7 : 1))); }
function weekDone() {
  const ws = weekStart(now()), o = {}; DG.ZONES.forEach((z) => o[z] = 0);
  for (const h of store.history) if (h.date >= ws) for (const z in h.zones) o[z] += h.zones[z];
  if (S.session) for (const z in S.session.zones) o[z] += S.session.zones[z];
  return o;
}
const fmt = (sec) => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
const dateIt = (ts) => new Date(ts).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });

// ---------- scala colore del corpo: rosa chiaro -> rosso -> viola ----------
const HEAT = [[0, [250, 205, 213]], [.28, [244, 133, 128]], [.52, [226, 65, 43]], [.78, [172, 24, 66]], [1, [92, 28, 112]]];
function heat(t) { for (let i = 0; i < HEAT.length - 1; i++) { const a = HEAT[i], b = HEAT[i + 1]; if (t <= b[0]) { const k = (t - a[0]) / (b[0] - a[0]); return a[1].map((v, j) => v + (b[1][j] - v) * k); } } return HEAT[HEAT.length - 1][1]; }
const levelOf = (acc) => Math.min(1, Math.pow(acc / 5.5, .8));

// ---------- immagini del corpo ----------
const IMG = {};
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
const imgsReady = Promise.all(['front', 'back'].map(async (v) => {
  const [base, ids] = await Promise.all([loadImg(v + '.png'), loadImg(v + '_ids.png')]);
  const c = document.createElement('canvas'); c.width = ids.width; c.height = ids.height;
  const x = c.getContext('2d'); x.drawImage(ids, 0, 0);
  const idd = x.getImageData(0, 0, c.width, c.height).data;
  const b = document.createElement('canvas'); b.width = base.width; b.height = base.height;
  const bx = b.getContext('2d'); bx.drawImage(base, 0, 0);
  IMG[v] = { base, ids: idd, w: c.width, h: c.height, bdata: bx.getImageData(0, 0, b.width, b.height) };
})).catch(() => { IMG.err = true; });
const compCache = new Map();
function composite(view, levels) {
  const key = view + JSON.stringify(levels);
  if (compCache.has(key)) return compCache.get(key);
  const I = IMG[view]; const out = document.createElement('canvas'); out.width = I.w; out.height = I.h;
  const ox = out.getContext('2d');
  const od = new ImageData(new Uint8ClampedArray(I.bdata.data), I.w, I.h); const d = od.data, ids = I.ids;
  const col = {}, al = {};
  DG.ZONES.forEach((z, i) => { const l = levels[z] || 0; if (l > .01) { col[i + 1] = heat(l); al[i + 1] = .38 + .55 * l; } });
  if (Object.keys(col).length) {
    for (let p = 0; p < d.length; p += 4) {
      const id = Math.round(ids[p] / 12); if (!id || !col[id]) continue;
      const c = col[id], a = al[id], lum = Math.min(1, (d[p] + d[p + 1] + d[p + 2]) / 3 / 235);
      d[p] = d[p] * (1 - a) + c[0] * lum * a; d[p + 1] = d[p + 1] * (1 - a) + c[1] * lum * a; d[p + 2] = d[p + 2] * (1 - a) + c[2] * lum * a;
    }
  }
  ox.putImageData(od, 0, 0);
  if (compCache.size > 24) compCache.delete(compCache.keys().next().value);
  compCache.set(key, out); return out;
}
function bodyHTML(id, h, w) {
  return `<div class="body3d" id="${id}" style="height:${h}px;${w ? 'width:' + w + 'px;flex:none' : ''}"><div class="flip"><div class="face"><canvas data-v="front" width="720" height="1560" style="height:${h}px"></canvas></div><div class="face" style="transform:rotateY(180deg)"><canvas data-v="back" width="720" height="1560" style="height:${h}px"></canvas></div></div></div>`;
}
function recoveryLevels() {
  const t = now(), acc = {};
  for (const h of store.history) { const age = (t - h.date - (h.dur || 0) * 1000) / 864e5; if (age > 10) continue; const k = Math.exp(-Math.max(0, age) / 2.2); for (const z in h.zones) acc[z] = (acc[z] || 0) + h.zones[z] * k; }
  const o = {}; for (const z in acc) { const l = levelOf(acc[z]) * .85; if (l > .03) o[z] = +l.toFixed(2); } return o;
}
function sessionLevels() { const o = {}; if (S.session) for (const z in S.session.zones) o[z] = levelOf(S.session.zones[z]); else return recoveryLevels(); return o; }
function paintBody(el, levels, sel, extra) {
  if (!el) return;
  imgsReady.then(() => {
    if (IMG.err) return;
    el.querySelectorAll('canvas').forEach((cv) => {
      const src = composite(cv.dataset.v, levels); const x = cv.getContext('2d');
      x.clearRect(0, 0, cv.width, cv.height); x.drawImage(src, 0, 0);
      if (sel) outlineZone(x, cv.dataset.v, sel);
      (extra || []).forEach((z) => z !== sel && outlineZone(x, cv.dataset.v, z, [226, 65, 43]));
    });
  });
}
function outlineZone(x, view, z, col) {
  const I = IMG[view], idx = DG.ZONES.indexOf(z) + 1; if (!idx) return;
  const im = x.getImageData(0, 0, I.w, I.h), d = im.data, ids = I.ids, w = I.w;
  for (let p = 4 * w; p < d.length - 4 * w; p += 4) {
    if (Math.round(ids[p] / 12) !== idx) continue;
    const e = Math.round(ids[p - 4] / 12) !== idx || Math.round(ids[p + 4] / 12) !== idx || Math.round(ids[p - 4 * w] / 12) !== idx || Math.round(ids[p + 4 * w] / 12) !== idx;
    if (e) { const c = col || [22, 24, 29]; d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255; }
  }
  x.putImageData(im, 0, 0);
}
function bindBody(el, onPick) {
  if (!el) return;
  const flip = el.querySelector('.flip');
  let deg = S.bodyDeg || 0, x0 = null, start = 0, moved = false;
  const set = (anim) => { flip.style.transition = anim ? 'transform .6s cubic-bezier(.2,.85,.25,1.1)' : 'none'; flip.style.transform = `rotateY(${deg}deg)`; };
  set(false);
  el.addEventListener('pointerdown', (e) => { x0 = e.clientX; start = deg; moved = false; });
  el.addEventListener('pointermove', (e) => {
    if (x0 === null) return; const dx = e.clientX - x0;
    if (Math.abs(dx) > 6 && !moved) { moved = true; try { el.setPointerCapture(e.pointerId); } catch (x) {} }
    if (moved) { deg = start + dx * .9; set(false); }
  });
  const end = (e) => {
    if (x0 === null) return;
    if (moved) { const d = deg - start; deg = Math.abs(d) > 40 ? start + Math.sign(d) * 180 : start; S.bodyDeg = deg; set(true); }
    else if (onPick) onPick(pickZone(el, e));
    x0 = null;
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', () => { x0 = null; set(true); });
  el.flipTo = (back) => { const isB = Math.round(deg / 180) % 2 !== 0; if (isB !== back) { deg += 180; S.bodyDeg = deg; set(true); } };
}
function pickZone(el, e) {
  const back = Math.round((S.bodyDeg || 0) / 180) % 2 !== 0;
  const cv = el.querySelector(`canvas[data-v="${back ? 'back' : 'front'}"]`); if (!cv || !IMG.front) return null;
  const r = cv.getBoundingClientRect(); const I = IMG[back ? 'back' : 'front'];
  const px = Math.floor((e.clientX - r.left) / r.width * I.w), py = Math.floor((e.clientY - r.top) / r.height * I.h);
  for (let rr = 0; rr <= 10; rr += 2) for (const [dx, dy] of [[0, 0], [rr, 0], [-rr, 0], [0, rr], [0, -rr]]) {
    const x = px + dx, y = py + dy; if (x < 0 || y < 0 || x >= I.w || y >= I.h) continue;
    const id = Math.round(I.ids[(y * I.w + x) * 4] / 12); if (id) return DG.ZONES[id - 1];
  }
  return null;
}

// ---------- costruzione del mazzo ----------
const PACKS = [
  ['full', 'Full Body', 'Gambe, spinta, tirata, anca e core in ogni mazzo'], ['sorpresa', 'Sorpresa', 'Un po’ di tutto, sempre bilanciato'],
  ['deboli', 'Punti deboli', 'Insiste sulle zone indietro'], ['alta', 'Parte alta', '70% sopra · 30% gambe e core'], ['bassa', 'Parte bassa', '70% sotto · 30% busto']
];
const CARDS_BY_ENERGY = { 1: 5, 2: 5, 3: 6, 4: 7, 5: 8 };
function hasEq(e) { const q = store.settings.equip || {}; return (e.need || []).every((k) => q[k] !== undefined ? q[k] : (DG.EQUIP.find((x) => x[0] === k) || [0, 0, 0])[2]); }
const injured = () => !!store.settings.injury;
function available() {
  const t = now(); let L = DG.EX.filter((e) => !(store.paused[e.id] > t) && e.area !== 'cardio' && hasEq(e));
  if (injured()) L = L.filter((e) => e.area !== 'bassa' && DG.SIT[e.id]).map((e) => typeof DG.SIT[e.id] === 'string' ? Object.assign({}, e, { n: DG.SIT[e.id], tip: 'da seduto con la schiena appoggiata, piedi a terra senza spingere. ' + e.tip }) : e);
  return L;
}
function primary(e) { let b = null, m = -1; for (const z in e.z) if (e.z[z] > m) { m = e.z[z]; b = z; } return b; }
// Regole fisse del mazzo (allenamento sano ed equilibrato):
// R1 prima i multiarticolari, poi l'isolamento, il core per ultimo
// R2 massimo 2 carte con lo stesso muscolo principale (3 se l'hai scelto tu)
// R3 mai due carte di fila sullo stesso muscolo principale
// R4 spinta e tirata in equilibrio (differenza massima 1)
// R5 se ci sono quadricipiti, c'è anche la catena posteriore (anca o femorali)
// R6 al massimo un esercizio che carica la colonna (stacco, rematore, iperestensioni)
// R7 un muscolo ancora in recupero (allenato forte nelle ultime ~48 ore) non è principale, salvo tua scelta
// R8 un solo isolamento per distretto piccolo; un solo esercizio di core
const PUSHP = ['hpush', 'vpush', 'fly', 'ext', 'delt'], PULLP = ['hpull', 'vpull', 'rear', 'flex', 'trap'];
const LOWQ = ['knee', 'lunge', 'quad'], LOWP = ['hinge', 'glute', 'ham'];
const SMALL = ['flex', 'ext', 'delt', 'rear', 'trap', 'quad', 'ham', 'calf', 'fly', 'glute', 'abd', 'add'];
const TEMPL = {
  full: ['knee|lunge', 'hpull|vpull', 'hpush|vpush', 'hinge|glute', 'core', 'X', 'X', 'X'],
  alta: ['hpush|vpush', 'hpull|vpull', 'BAL', 'LOW', 'core', 'delt|rear|fly', 'flex|ext', 'LOW'],
  bassa: ['knee', 'hinge|glute', 'LOW', 'BAL', 'core', 'LOW', 'BAL', 'calf'],
  soloalto: ['hpush', 'hpull|vpull', 'vpush', 'BAL', 'delt|rear|fly', 'flex|ext', 'core', 'BAL'],
  deboli: ['X', 'X', 'X', 'X', 'X', 'X', 'X', 'X'], sorpresa: ['X', 'X', 'X', 'X', 'X', 'X', 'X', 'X']
};
function canAdd(deck, e, ctx) {
  if (deck.some((d) => d.id === e.id)) return false;
  const p = primary(e);
  if (deck.filter((d) => primary(d) === p).length >= (ctx.focus.includes(p) ? 3 : 2)) return false;
  if (e.spine && deck.some((d) => d.spine || d.pt === 'back')) return false;
  if (e.pt === 'back' && deck.some((d) => d.spine || d.pt === 'back')) return false;
  if (SMALL.includes(e.pt) && deck.some((d) => d.pt === e.pt)) return false;
  if (e.pt === 'core' && deck.some((d) => d.pt === 'core')) return false;
  if (!ctx.focus.includes(primary(e)) && deck.filter((d) => d.pt === e.pt).length >= (['hpush', 'hpull'].includes(e.pt) ? 2 : 1)) return false;
  if (!ctx.focus.includes(p) && (ctx.rec[p] || 0) >= .55) return false;
  return true;
}
function buildDeck(pack, energy, focus) {
  focus = focus || [];
  const n = CARDS_BY_ENERGY[energy];
  const wd = weekDone(), rec = recoveryLevels(), def = {};
  DG.ZONES.forEach((z) => def[z] = Math.max(0, goal(z) - wd[z]) / goal(z));
  const ctx = { focus, rec };
  const rnd = pack === 'sorpresa' ? [.35, 1.9] : [.7, .6];
  const score = (e) => {
    let s = 0; for (const z in e.z) s += e.z[z] * (pack === 'deboli' ? Math.pow(def[z] + .05, 2) * 3 : .3 + def[z]) * (1 - .6 * (rec[z] || 0));
    if (focus.includes(primary(e))) s *= 4; else if (focus.some((z) => e.z[z])) s *= 1.6;
    if (e.type === 'c') s *= 1.25;
    return s * (rnd[0] + Math.random() * rnd[1]);
  };
  const deck = [];
  const pick = (pats, forceZone) => {
    let c = available().filter((e) => canAdd(deck, e, ctx));
    if (forceZone) c = c.filter((e) => primary(e) === forceZone);
    else if (pats !== 'X') c = c.filter((e) => pats.split('|').includes(e.pt));
    if (!c.length) return null;
    const sc = c.map(score); let r = Math.random() * sc.reduce((a, b) => a + b, 0);
    for (let i = 0; i < c.length; i++) { r -= sc[i]; if (r <= 0) return c[i]; } return c[0];
  };
  const pushes = () => deck.filter((d) => PUSHP.includes(d.pt)).length, pulls = () => deck.filter((d) => PULLP.includes(d.pt)).length;
  let slots;
  if (pack === 'scelti' && focus.length) { const k = Math.max(2, Math.round(n * .7)); slots = Array.from({ length: n }, (_, i) => i < k ? 'F:' + focus[i % focus.length] : 'X'); }
  else slots = (injured() ? TEMPL.soloalto : TEMPL[pack]).slice(0, n);
  if (injured()) focus = focus.filter((z) => !['quadricipiti', 'femorali', 'glutei', 'adduttori', 'polpacci', 'tibiali'].includes(z));
  for (const sl of slots) {
    let e;
    if (sl.startsWith('F:')) e = pick('X', sl.slice(2)) || pick('X');
    else if (sl === 'BAL') e = pick(pushes() > pulls() ? 'hpull|vpull|rear' : pulls() > pushes() ? 'hpush|vpush' : 'vpull|vpush|hpull|hpush');
    else if (sl === 'LOW') { const q = deck.filter((d) => LOWQ.includes(d.pt)).length, h = deck.filter((d) => LOWP.includes(d.pt)).length; e = pick(q > h ? 'hinge|glute|ham' : h > q ? 'knee|lunge|quad' : (Math.random() < .5 ? 'knee|lunge' : 'hinge|glute')); }
    else e = pick(sl) || pick('X');
    if (e) deck.push(e);
  }
  // R4 e R5: correzioni di equilibrio
  const swapIn = (badTest, pats) => { for (let i = deck.length - 1; i >= 0; i--) if (badTest(deck[i])) { const keep = deck.splice(i, 1)[0]; const e = pick(pats); if (e) { deck.splice(i, 0, e); return true; } deck.splice(i, 0, keep); } return false; };
  for (let g = 0; g < 3 && Math.abs(pushes() - pulls()) > 1; g++) { if (pushes() > pulls()) swapIn((d) => PUSHP.includes(d.pt), 'hpull|vpull|rear|flex'); else swapIn((d) => PULLP.includes(d.pt), 'hpush|vpush|ext|delt'); }
  const CP = ['hpush', 'vpush'], CL = ['hpull', 'vpull'];
  if (deck.some((d) => CP.includes(d.pt)) && !deck.some((d) => CL.includes(d.pt))) swapIn((d) => d.type === 'i' && d.pt !== 'core', 'hpull|vpull') || swapIn((d) => PUSHP.includes(d.pt) && d.type === 'i', 'hpull|vpull');
  if (deck.some((d) => CL.includes(d.pt)) && !deck.some((d) => CP.includes(d.pt))) swapIn((d) => d.type === 'i' && d.pt !== 'core', 'hpush|vpush') || swapIn((d) => PULLP.includes(d.pt) && d.type === 'i', 'hpush|vpush');
  for (let g = 0; g < 2 && Math.abs(pushes() - pulls()) > 1; g++) { if (pushes() > pulls()) swapIn((d) => PUSHP.includes(d.pt) && d.type === 'i', 'rear|flex|hpull|vpull'); else swapIn((d) => PULLP.includes(d.pt) && d.type === 'i', 'ext|delt|hpush|vpush'); }
  if (deck.some((d) => LOWQ.includes(d.pt)) && !deck.some((d) => LOWP.includes(d.pt)) && deck.filter((d) => d.area === 'bassa').length >= 2) swapIn((d) => LOWQ.includes(d.pt) && d.type === 'i', 'hinge|glute|ham') || swapIn((d) => LOWQ.includes(d.pt), 'hinge|glute|ham');
  // R1 ordine, R3 niente doppioni di fila
  const rank = (e) => (e.pt === 'core' || e.pt === 'back') ? 3 : e.type === 'c' ? 0 : 1;
  deck.sort((a, b) => rank(a) - rank(b));
  for (let tries = 0; tries < 30; tries++) {
    const pool = deck.slice(); const ord = []; let ok = true;
    while (pool.length) {
      const mr = Math.min(...pool.map(rank)); const same = pool.filter((d) => rank(d) === mr);
      const prev = ord.length ? primary(ord[ord.length - 1]) : null;
      const opts = same.filter((d) => primary(d) !== prev); const ch = (opts.length ? opts : same)[Math.floor(Math.random() * (opts.length || same.length))];
      if (!opts.length && prev) ok = false; ord.push(ch); pool.splice(pool.indexOf(ch), 1);
    }
    deck.splice(0, deck.length, ...ord); if (ok) break;
  }
  const up = deck.filter((d) => d.area === 'alta').length, lo = deck.filter((d) => d.area === 'bassa').length;
  const wu = up >= lo * 2 ? DG.WUP.alta : lo >= up * 2 ? DG.WUP.bassa : DG.WUP.full;
  const walk = Object.assign({}, DG.WALK, { km: store.settings.walkKm || .5 }), run = Object.assign({}, DG.RUN, { km: store.settings.runKm || .5 });
  if (injured()) return [DG.WUP.alta, ...deck.map(withSets), DG.COOL_UP];
  return [walk, run, wu, ...deck.map(withSets), DG.COOL];
}
const PRE_N = 3; 
function withSets(e) { const c = Object.assign({}, e); if (rientro() && c.type !== 't') c.sets = c.type === 'c' ? 3 : 2; return c; }
function suggest(e) {
  const l = store.last[e.id]; if (!l) return { kg: e.kg, up: false };
  const top = e.r ? e.r[1] : 0; const up = e.step > 0 && l.reps.length && l.reps.every((r) => r >= top);
  return { kg: up ? +(l.kg + e.step).toFixed(1) : l.kg, up };
}
function replacement(cur, deck) {
  const p = primary(cur); const others = deck.filter((d) => d !== cur); const ctx = { focus: [p], rec: {} };
  const c = available().filter((e) => e.id !== cur.id && e.pt === cur.pt && canAdd(others, e, ctx));
  const c2 = c.length ? c : available().filter((e) => e.id !== cur.id && primary(e) === p && canAdd(others, e, ctx));
  return c2.length ? withSets(c2[Math.floor(Math.random() * c2.length)]) : null;
}

// ---------- stato ----------
const S = { view: 'home', pack: 'full', energy: 3, sel: null, bodyDeg: 0, session: null, sheet: null, toast: null };
try { const sv = JSON.parse(sessionStorage.getItem('deckgym.live')); if (sv && now() - sv.start < 4 * 3600e3) S.session = sv; } catch (e) {}
function persistLive() { try { if (S.session) sessionStorage.setItem('deckgym.live', JSON.stringify(S.session)); else sessionStorage.removeItem('deckgym.live'); } catch (e) {} }
function go(v) { S.view = v; S.sheet = null; render(); }

// ---------- audio ----------
let AC = null;
function audioOn() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} }
function beep(f, d, v) { if (!AC) return; try { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(0, AC.currentTime); g.gain.linearRampToValueAtTime(v || .25, AC.currentTime + .01); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + d); o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime + d + .02); } catch (e) {} }
function buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }

// ---------- icone ----------
const IC = {
  gear: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
  body: (c) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="5" r="2.5"/><path d="M5 9h14M12 9v6M12 15l-4 6M12 15l4 6"/></svg>`,
  deck: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="11" height="15" rx="2"/><path d="M9 21h10a2 2 0 0 0 2-2V7"/></svg>',
  path: (c) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h6a4 4 0 0 0 0-8h-4a4 4 0 0 1 0-8h6"/></svg>`,
  gift: (c) => `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1s4 1 6 1c2 0 6 2 6-1s-4-3-6 1"/></svg>`,
  pip: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-3px"><rect x="2" y="4" width="20" height="16" rx="2"/><rect x="12" y="11" width="8" height="7" rx="1" fill="currentColor"/></svg>',
  check: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
};
const tabs = (on) => `<nav class="tabs"><button class="tab ${on === 'home' ? 'on' : ''}" data-act="go" data-v="home">${IC.body(on === 'home' ? '#16181D' : '#8A8E96')}Corpo</button><button class="tabgo" data-act="${S.session ? 'resume' : 'go'}" data-v="setup" aria-label="${S.session ? 'Riprendi allenamento' : 'Allena'}">${IC.deck}</button><button class="tab ${on === 'path' ? 'on' : ''}" data-act="go" data-v="path">${IC.path(on === 'path' ? '#16181D' : '#8A8E96')}Percorso</button></nav>`;

// ---------- viste ----------
const PRE = ['Oggi il mazzo decide. Tu ti presenti.', 'Una carta alla volta.', 'Il corpo si costruisce nei giorni normali.', 'Entra, mescola, gioca.', 'Non serve motivazione, serve iniziare.', 'Piccoli set, grandi settimane.', 'Il bianco aspetta di accendersi.'];
const POST = ['Fatto. Ora mangia e dormi bene.', 'Muscoli accesi, testa leggera.', 'Un mazzo in più nel percorso.', 'Il recupero è parte dell’allenamento.', 'Oggi hai votato per la persona che vuoi diventare.', 'Bel lavoro. Domani si vede.'];
function trainedToday() { const h = store.history[store.history.length - 1]; return h && new Date(h.date).toDateString() === new Date().toDateString(); }
function phrase() { const post = trainedToday(); const L = post ? POST : PRE; const d = new Date(); const seed = d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate() + store.history.length; return L[seed % L.length]; }
const ratioColor = (r) => r <= 0 ? '#DAD7D0' : 'rgb(' + heat(Math.min(1, .15 + r * .7)).map(Math.round).join(',') + ')';
function vHome() {
  const wd = weekDone(); const sess = !!S.session; const F = S.focus || [];
  const z = S.sel;
  const today = z && S.session ? Math.round((S.session.zones[z] || 0) * 10) / 10 : 0;
  const rec = recoveryLevels();
  const chip = z ? `<div style="position:absolute;left:50%;bottom:10px;transform:translateX(-50%);background:rgba(255,255,255,.96);border-radius:16px;padding:8px 14px;box-shadow:0 6px 20px rgba(0,0,0,.08);text-align:center;white-space:nowrap;animation:vin .25s both"><b class="dis" style="font-size:15px">${DG.ZN[z][0]}</b> <span class="small mut">${sess ? 'oggi ' + today + ' · ' : ''}sett. ${Math.round(wd[z])}/${goal(z)}${rec[z] >= .55 ? ' · in recupero' : ''}</span></div>` : '';
  const h = Math.max(360, Math.min(680, window.innerHeight - 215));
  const legend = DG.ZONES.map((k) => { const on = F.includes(k); return `<button data-act="focus" data-z="${k}" style="${on ? 'background:var(--ink);color:#fff' : ''}"><i style="background:${ratioColor(wd[k] / goal(k))}"></i>${DG.ZN[k][0]} <span style="opacity:.6">${Math.round(wd[k])}/${goal(k)}</span></button>`; }).join('');
  const drawer = S.legend ? `<div class="drawer"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b class="small">Settimana · tocca per scegliere cosa allenare</b><button data-act="legend" aria-label="Chiudi legenda" style="width:40px;height:40px">${IC.x}</button></div><div class="legend">${legend}</div>${F.length ? `<button class="big" data-act="focusgo" style="margin-top:10px;min-height:56px;font-size:16px">Mazzo su ${F.length === 1 ? DG.ZN[F[0]][0] : F.length + ' zone'}</button>` : ''}</div>` : '';
  return `<div class="view">
    <div class="top" style="padding-bottom:0;align-items:flex-start"><div><div class="small mut">Settimana ${weekNo()}${rientro() ? ' · rientro' : ''}${sess ? ' · sessione in corso' : ''}</div><h1 class="quote">${esc(sess ? 'Il corpo si accende carta dopo carta.' : phrase())}</h1></div><button class="icon" data-act="settings" aria-label="Impostazioni">${IC.gear}</button></div>
    <div style="position:relative;flex:1;min-height:0">${bodyHTML('bodyHome', h)}${chip}</div>
    <div style="display:flex;gap:8px;padding:0 16px 8px">${sess ? '<button class="ghost" data-act="resume" style="flex:1;background:var(--ink);color:#fff">Riprendi il mazzo</button>' : ''}<button class="ghost" data-act="legend" style="flex:1">Legenda e scelta muscoli${F.length ? ' · ' + F.length : ''}</button></div>
    ${drawer}${tabs('home')}</div>`;
}
function vSetup() {
  const F = S.focus || [];
  const list = F.length ? [['scelti', 'Muscoli scelti', F.map((z) => DG.ZN[z][0]).join(', ')], ...PACKS] : PACKS;
  const INJ = injured();
  const packs = (INJ ? [['full', 'Solo parte alta', 'Da seduto o sdraiato, niente gambe'], ['deboli', 'Punti deboli · alta', 'Zone della parte alta più indietro'], ['sorpresa', 'Sorpresa · alta', 'Un po’ di tutto, solo busto e braccia']] : list).map(([id, n, d], i) => `<button class="pack ${S.pack === id ? 'on' : ''}" data-act="pack" data-p="${id}" style="${i === 0 ? 'grid-column:1/-1' : ''}"><b>${n}</b><span>${d}</span></button>`).join('');
  const en = [1, 2, 3, 4, 5].map((k) => `<button data-act="energy" data-e="${k}" aria-label="Energia ${k}" style="height:${16 + k * 8}px;background:${k <= S.energy ? 'var(--acc)' : 'var(--soft)'}"></button>`).join('');
  const lab = ['', 'molto scarico', 'scarico', 'normale', 'carico', 'molto carico'][S.energy];
  const n = CARDS_BY_ENERGY[S.energy];
  if (S.pack === 'scelti' && !F.length) S.pack = 'full';
  return `<div class="view">
    <div class="top"><button class="icon" data-act="go" data-v="home" aria-label="Indietro">${IC.back}</button><h1 class="h1" style="flex:1">Scegli il mazzo</h1></div>
    <div class="scroll">${INJ ? '<div style="margin:0 18px 10px;background:#FFF1EE;border-radius:16px;padding:10px 14px;font-size:13px;color:#8A2A1C"><b>Gamba a riposo:</b> solo parte alta, da seduto o sdraiato, senza camminata e corsa. Si toglie in Impostazioni.</div>' : ''}<div class="packs">${packs}</div>
    <div style="padding:16px 18px 8px;font-size:13px;font-weight:700;color:var(--mut)">Energia di oggi</div>
    <div class="energy">${en}</div>
    <div style="display:flex;justify-content:space-between;padding:6px 18px;font-size:12px" class="mut"><span>scarico</span><b style="color:var(--ink)">${lab}</b><span>carico</span></div>
    <div style="margin:10px 18px;background:var(--card);border-radius:18px;padding:14px 16px;box-shadow:0 1px 0 var(--line)"><b class="dis" style="font-size:20px">${n} carte</b> <span class="mut small">${INJ ? '+ riscaldamento braccia · ≈ ' + (n * 7 + 8) : '+ camminata, corsa e riscaldamento · ≈ ' + (n * 7 + 18)} min</span></div></div>
    <div style="padding:10px 18px calc(18px + env(safe-area-inset-bottom))"><button class="big" data-act="start">Mescola e inizia</button></div></div>`;
}
function vShuffle() {
  const backs = [0, 1, 2, 3, 4].map((i) => `<div style="animation:${i % 2 ? 'shL' : 'shR'} .85s cubic-bezier(.5,0,.3,1) ${i * .07}s 2 both"><div style="width:72%;height:80%;border-radius:16px;border:2px solid var(--acc);display:flex;align-items:center;justify-content:center"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="var(--acc)" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 9v6M18 9v6M3 11v2M21 11v2M6 12h12"/></svg></div></div>`).join('');
  return `<div class="view" style="align-items:center;justify-content:center;gap:28px"><div class="shuf" style="position:relative;width:170px;height:236px">${backs}</div><div class="dis" style="font-size:20px">Mescolo il mazzo</div></div>`;
}
function curCard() { const s = S.session; return s.deck[s.i]; }
function vCard() {
  const s = S.session, c = curCard();
  const main = s.deck.length - 2; const ci = s.i;
  const PN = s.pre || PRE_N; const prog = s.deck.slice(PN, -1).map((_, k) => { const idx = k + PN; const w = idx < ci ? 100 : idx === ci ? Math.round(s.si / c.sets * 100) : 0; return `<div style="flex:1;height:6px;border-radius:99px;background:var(--line);overflow:hidden"><div style="height:100%;width:${ci === s.deck.length - 1 ? 100 : w}%;background:var(--acc);border-radius:99px;transition:width .5s"></div></div>`; }).join('');
  const lift = !['t', 'd', 'w'].includes(c.type);
  const sg = lift ? (s.input[c.id] || suggest(c)) : null; const bw = lift && !c.step;
  const dots = Array.from({ length: c.sets }, (_, k) => `<span class="${k < s.si ? 'done' : k === s.si ? 'cur' : ''}"></span>`).join('');
  const lvl = store.last[c.id] ? (store.last[c.id].n >= 8 ? ['Oro', '#D4A62A'] : store.last[c.id].n >= 4 ? ['Argento', '#9AA3AE'] : ['Bronzo', '#B87333']) : ['Nuova', '#5E9A00'];
  const isWarm = c.area === 'pre' || c.id === 'cool';
  const muscles = Object.keys(c.z).sort((a, b) => c.z[b] - c.z[a]).slice(0, 3).map((z) => DG.ZN[z][0]).join(' · ');
  let block;
  if (c.type === 'd') {
    const km = (s.km && s.km[c.id]) || c.km; const run = s.timerStart ? Math.floor((now() - s.timerStart) / 1000) : 0;
    block = `<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:10px"><div><span class="dis" style="font-size:48px;line-height:1">${String(km).replace('.', ',')}</span> <span class="dis" style="font-size:20px">km</span><div class="small mut">${esc(c.speed)}</div></div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px"><div style="display:flex;gap:6px"><button class="ghost" data-act="km" data-d="-1" aria-label="Meno 100 metri" style="min-height:44px;width:52px;padding:0">−0,1</button><button class="ghost" data-act="km" data-d="1" aria-label="Più 100 metri" style="min-height:44px;width:52px;padding:0">+0,1</button></div><div class="small mut">tempo <b id="cardTimer" style="color:var(--ink)">${fmt(run)}</b></div></div></div>`;
  } else if (c.type === 't' || c.type === 'w') {
    const val = c.secs ? (c.secs >= 120 ? Math.round(c.secs / 60) + '′' : c.secs + '″') : c.mins + '′';
    const run = s.timerStart ? Math.floor((now() - s.timerStart) / 1000) : 0;
    block = `<div style="display:flex;align-items:flex-end;justify-content:space-between"><div><span class="dis" style="font-size:46px;line-height:1">${val}</span> <span class="small mut">${c.secs ? 'per serie' : esc(c.speed || '')}</span></div><div style="text-align:right"><div class="dots">${c.sets > 1 ? dots : ''}</div><div class="small mut" style="margin-top:6px">tempo <b id="cardTimer" style="color:var(--ink)">${fmt(run)}</b></div></div></div>`;
  } else {
    block = `<div style="display:flex;align-items:center;justify-content:space-between"><div style="display:flex;align-items:baseline;gap:6px"><span class="dis" style="font-size:48px;line-height:1;letter-spacing:-1px">${Math.min(s.si + 1, c.sets)}</span><span class="dis" style="font-size:20px;color:#A3A6AD">/ ${c.sets}</span><span class="small mut">serie · ${c.r[0]}–${c.r[1]} rip</span></div><div class="dots">${dots}</div></div>
    <div class="inrow">${bw ? '<div class="inbox" style="font-size:13px;font-weight:700;color:var(--mut);min-height:46px">Corpo libero</div>' : `<label class="inbox"><input inputmode="decimal" aria-label="Peso in kg" id="inKg" value="${String(sg.kg).replace('.', ',')}"><em>kg${sg.up ? ' ↑' : ''}</em><button data-act="kg" data-d="-1" aria-label="Meno peso">−</button><button data-act="kg" data-d="1" aria-label="Più peso">+</button></label>`}
    <label class="inbox" style="flex:.78"><input inputmode="numeric" aria-label="Ripetizioni" id="inReps" value="${sg.reps || c.r[1]}"><em>rip</em><button data-act="rep" data-d="-1" aria-label="Meno ripetizioni">−</button><button data-act="rep" data-d="1" aria-label="Più ripetizioni">+</button></label></div>`;
  }
  return `<div class="view">
    <div class="top" style="padding-bottom:4px"><button class="icon" data-act="quit" aria-label="Chiudi mazzo">${IC.x}</button><div style="flex:1;display:flex;gap:4px">${prog}</div><button class="icon" data-act="bodysheet" aria-label="Muscoli di oggi">${IC.body('#16181D')}</button><b class="dis" id="elapsed" style="font-size:14px;color:var(--mut);min-width:40px;text-align:right">${fmt((now() - s.start) / 1000)}</b></div>
    <div class="deckwrap"><div class="under"></div>
      <div class="card ${s.dealt !== s.i ? 'deal' : ''}" id="card">
        <div class="animbox"><svg data-anim="${c.pose}" data-accent="${store.settings.accent}" viewBox="0 0 200 150" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Animazione: ${esc(c.n)}"></svg>
          <span class="chip lv" style="background:rgba(255,255,255,.9)"><i style="width:8px;height:8px;border-radius:50%;background:${lvl[1]};display:inline-block"></i>${isWarm ? (c.area === 'pre' ? 'Riscaldamento ' + (s.i + 1) + '/' + (s.pre || PRE_N) : 'Fine') : lvl[0]}</span><span class="skiphint" id="skiphint">← SALTA</span></div>
        <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:10px"><div><div class="dis" style="font-size:24px;line-height:1.05;letter-spacing:-.4px">${esc(c.n)}</div><div class="small mut" style="margin-top:3px">${muscles ? esc(muscles) + ' · ' : ''}${esc(c.eq)}</div></div>
          <button data-act="info" aria-label="Come si fa" style="flex:none;width:44px;height:44px;border-radius:14px;background:${S.info ? 'var(--ink)' : 'var(--bg)'};color:${S.info ? '#fff' : 'var(--ink)'};font-family:Nunito;font-weight:900;font-size:18px">?</button></div>
        ${S.info ? `<div style="background:var(--bg);border-radius:16px;padding:10px 12px;font-size:13px;line-height:1.45"><div><b>Corretta esecuzione:</b> ${esc(c.tip)}</div><div style="margin-top:4px"><b>Senti:</b> ${esc(c.feel)}</div></div>` : ''}
        ${block}
      </div></div>
    <div style="padding:14px 16px calc(16px + env(safe-area-inset-bottom))"><button class="big" data-act="done" style="min-height:78px;font-size:22px">${c.sets === 1 ? 'Fatto' : 'Serie ' + Math.min(s.si + 1, c.sets) + ' fatta'}</button></div>
    ${s.phase === 'rest' ? vRest() : ''}${s.phase === 'bonus' ? vBonus() : ''}</div>`;
}
function vRest() {
  const s = S.session, c = curCard();
  const next = s.si < c.sets ? `Poi: serie ${s.si + 1} di ${c.sets}` : 'Poi: nuova carta';
  return `<div class="rest" id="rest"><div class="water" id="water" style="height:0%"><svg class="wave" viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 8 Q25 0 50 8 T100 8 T150 8 T200 8 T250 8 T300 8 T350 8 T400 8 V16 H0 Z" fill="#7CC4FF"/></svg></div>
    <div style="position:relative;font-size:13px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#8FB7E0">Recupero</div>
    <div class="t" id="restT">${fmt(s.restLeft)}</div>
    <div class="row"><button data-act="rest" data-d="-15">−15s</button><button data-act="rest" data-d="30">+30s</button></div>
    <div style="position:relative" class="dis">${next}</div><div style="flex:1"></div>
    <div class="row"><button data-act="pip" style="min-height:56px">${IC.pip} Mini finestra</button><button data-act="shrink" style="min-height:56px">Riduci</button></div>
    <div class="row"><button data-act="skiprest" style="background:#fff;color:#0B1826;min-height:60px;text-transform:uppercase">Salta recupero</button></div></div>`;
}
function vBonus() {
  return `<div class="sheet-bg"><div class="sheet" style="text-align:center"><div class="dis" style="font-size:28px;margin:6px 0">Mazzo finito</div><div class="mut small" style="margin-bottom:16px">Ancora energia?</div>
  <div style="display:flex;flex-direction:column;gap:10px"><button class="ghost" data-act="bonus" style="min-height:58px">+ Carta bonus</button><button class="big" data-act="tocool">Defaticamento</button></div></div></div>`;
}
function vFine() {
  const h = S.finished; if (!h) return vHome();
  const sets = h.cards.reduce((a, c) => a + c.sets.length, 0);
  const vol = h.cards.reduce((a, c) => a + c.sets.reduce((b, x) => b + (x.kg || 0) * (x.reps || 0), 0), 0);
  const rows = h.cards.filter((c) => c.sets.length).map((c) => { const e = DG.EX.find((x) => x.id === c.id) || Object.values(DG.WUP).find((x) => x.id === c.id) || DG.COOL; const best = c.sets.reduce((m, x) => Math.max(m, x.kg || 0), 0); const nm = c.id === 'walk' ? 'Camminata' : c.id === 'run' ? 'Corsa' : e.n; const km = c.sets[0] && c.sets[0].km; return `<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)"><span style="flex:1;font-weight:600;font-size:14px">${esc(nm)}</span><span class="small mut">${km ? String(km).replace('.', ',') + ' km' : (best ? String(best).replace('.', ',') + ' kg · ' : '') + (c.sets[0].reps ? c.sets.length + '×' + c.sets[0].reps : '✓')}</span>${c.pr ? '<span class="chip" style="background:#FFF3D6;color:#8A6200">PR</span>' : ''}</div>`; }).join('');
  const sg = h.sgarro ? `<div class="reveal" style="margin:0 18px 12px;background:linear-gradient(135deg,#7A4DE0,#C2389A);color:#fff;border-radius:22px;padding:16px;display:flex;gap:12px;align-items:center">${IC.gift('#fff')}<div><div class="small" style="opacity:.85">Sgarro sbloccato</div><div class="dis" style="font-size:20px">${esc(h.sgarro)}</div></div></div>` : '';
  return `<div class="view"><div class="top"><div><div class="small" style="color:var(--acc);font-weight:700">Mazzo completato</div><h1 class="h1">${h.cards.filter((c) => c.sets.length && DG.EX.some((x) => x.id === c.id)).length} carte · ${Math.max(1, Math.round(h.dur / 60))} min</h1></div></div>
    <div class="scroll">${sg}
    <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 18px 12px">${[[sets, 'set'], [(vol / 1000).toFixed(1).replace('.', ',') + ' t', 'sollevate'], [h.cards.filter((c) => c.pr).length, 'record']].map(([a, b]) => `<div style="background:var(--card);border-radius:16px;padding:12px;text-align:center;box-shadow:0 1px 0 var(--line)"><div class="dis" style="font-size:22px">${a}</div><div class="small mut">${b}</div></div>`).join('')}</div>
    <div style="display:flex;gap:10px;align-items:center;margin:0 18px 12px">${bodyHTML('bodyFine', 250, 116)}<div style="flex:1;background:var(--card);border-radius:18px;padding:4px 14px;box-shadow:0 1px 0 var(--line)">${rows}</div></div></div>
    <div style="padding:10px 18px calc(18px + env(safe-area-inset-bottom))"><button class="big" data-act="go" data-v="path">Continua</button></div></div>`;
}
function vPath() {
  const done = store.history; const total = Math.max(done.length + 12, 20);
  const W = Math.min(window.innerWidth, 520), cx = W / 2, row = 96, xs = [0, .2, .3, .18, -.05, -.24, -.3, -.16, .06, .25];
  const pts = Array.from({ length: total + 1 }, (_, i) => [cx + xs[i % xs.length] * W * .9, 70 + i * row]);
  const nodes = []; let line1 = '', line2 = '';
  for (let i = 0; i <= total; i++) {
    const [x, y] = pts[i]; const n = i; const isStart = i === 0; const isDone = !isStart && i <= done.length; const isCur = i === done.length + 1; const isSg = !isStart && i % 5 === 0;
    const size = isCur ? 76 : isSg ? 66 : isStart ? 56 : 54;
    let bg, inner = '', bd = 'none', lab = '', sh = 'none';
    const log = store.sgarriLog.find((g) => g.n === i);
    if (isStart) { bg = 'var(--ink)'; inner = '<span style="color:#fff;font-size:13px">Via</span>'; lab = 'Inizio'; }
    else if (isSg) { const got = isDone; bg = got ? 'linear-gradient(135deg,#7A4DE0,#C2389A)' : '#F3ECFF'; bd = got ? 'none' : '3px dashed #B79CF2'; inner = IC.gift(got ? '#fff' : '#9B7BE6'); sh = got ? '0 6px 0 #4E2F9E' : 'none'; lab = got && log ? '<b style="color:#7A4DE0">' + esc(log.text) + '</b>' : `<b style="color:#7A4DE0">Sgarro</b><br><span class="mut">dopo ${i} allenamenti</span>`; }
    else if (isDone) { const h = done[i - 1]; bg = 'var(--acc)'; inner = IC.check; sh = '0 6px 0 var(--accd)'; lab = `<b>${esc((PACKS.find((p) => p[0] === h.pack) || ['', 'Mazzo'])[1])}</b><br><span class="mut">${dateIt(h.date)} · ${Math.round(h.dur / 60)}′</span>`; }
    else if (isCur) { bg = 'var(--card)'; bd = '4px solid var(--acc)'; inner = `<span style="color:var(--acc);font-size:22px">${i}</span>`; lab = '<b>Prossimo</b><br><span class="mut">tocca per iniziare</span>'; }
    else { bg = 'transparent'; bd = '3px solid #D6D3CC'; inner = `<span style="color:#B4B7BE;font-size:14px">${i}</span>`; }
    const left = x < cx + 4; const act = isCur ? 'data-act="go" data-v="setup"' : isDone && !isSg ? `data-act="hist" data-i="${i - 1}"` : '';
    nodes.push(`<div class="node" ${act} style="left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;background:${bg};border:${bd};box-shadow:${sh};${act ? 'cursor:pointer' : ''}" ${isCur ? 'id="curNode"' : ''}>${isCur ? '<div class="ring"></div>' : ''}${inner}<div class="nlab" style="${left ? 'left' : 'right'}:calc(100% + 12px);text-align:${left ? 'left' : 'right'}">${lab}</div></div>`);
    if (i > 0) { const seg = `M${pts[i - 1][0]} ${pts[i - 1][1]} L${x} ${y} `; if (i <= done.length + 1) line1 += seg; else line2 += seg; }
  }
  const H = 70 + total * row + 80;
  const ph = photoNow(); const fade = (store.settings.fade ?? 55) / 100;
  const photo = ph ? `<div style="position:absolute;inset:0;background:url(${ph}) center/cover no-repeat"></div><div style="position:absolute;inset:0;background:var(--bg);opacity:${fade.toFixed(2)}"></div>` : '';
  const pick = '';
  return `<div class="view"><div class="top"><div><div class="small mut">${done.length} allenamenti · prossimo sgarro tra ${5 - (done.length % 5)}</div><h1 class="h1">Il tuo percorso</h1></div><button class="icon" data-act="settings" aria-label="Impostazioni">${IC.gear}</button></div>
    <div style="position:relative;flex:1;min-height:0;overflow:hidden">${photo}${pick}<div class="scroll" id="pathScroll" style="position:absolute;inset:0;-webkit-mask-image:linear-gradient(#000,#000);mask-image:linear-gradient(#000,#000)"><div class="path" style="height:${H}px"><svg width="${W}" height="${H}" style="position:absolute;left:0;top:0" aria-hidden="true"><path d="${line1}" fill="none" stroke="var(--acc)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="${line2}" fill="none" stroke="#D6D3CC" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 13"/></svg>${nodes.join('')}</div></div></div>
    ${tabs('path')}</div>`;
}
function photoNow() { return store.photo && store.photoWeek === weekStart(now()) ? store.photo : null; }
function vSettings() {
  const st = store.settings;
  const sw = ACCENTS.map(([n, c]) => `<button class="swatch ${st.accent === c ? 'on' : ''}" data-act="accent" data-c="${c}" aria-label="${n}" style="background:${c}"></button>`).join('');
  const rests = [60, 90, 120, 150].map((r) => `<button class="ghost" data-act="restdef" data-r="${r}" style="flex:1;padding:0;${st.rest === r ? 'background:var(--ink);color:#fff' : ''}">${fmt(r)}</button>`).join('');
  const sg = st.sgarri.map((t, i) => `<div style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)"><span style="flex:1;font-size:14px">${esc(t)}</span><button data-act="delsg" data-i="${i}" aria-label="Rimuovi" style="width:40px;height:40px;border-radius:12px;background:var(--bg)">${IC.x}</button></div>`).join('');
  return `<div class="sheet-bg" data-act="closesheet"><div class="sheet" data-stop="1"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h2 class="h1" style="font-size:22px">Impostazioni</h2><button class="icon" data-act="closesheet" aria-label="Chiudi">${IC.x}</button></div>
  <div class="field"><b>Colore</b><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">${sw}</div></div>
  <div class="field"><b>Recupero</b><div style="display:flex;gap:8px;margin-top:10px">${rests}</div></div>
  <div class="field"><label style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span><b>Gamba infortunata</b><br><span class="small mut">solo parte alta, da seduto o sdraiato, niente camminata e corsa</span></span><input type="checkbox" data-act="injury" ${st.injury ? 'checked' : ''} style="width:26px;height:26px;accent-color:var(--acc)"></label></div>
  <div class="field"><b>Attrezzatura della palestra</b><div class="small mut" style="margin-bottom:8px">il mazzo usa solo quello che è acceso</div><div style="display:flex;flex-wrap:wrap;gap:6px">${DG.EQUIP.map(([k, n, def]) => { const on = (st.equip || {})[k] !== undefined ? st.equip[k] : !!def; return `<button data-act="equip" data-k="${k}" class="chip" style="min-height:36px;${on ? 'background:var(--ink);color:#fff' : 'background:var(--card);color:var(--mut)'}">${esc(n)}</button>`; }).join('')}</div></div>
  <div class="field"><label style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span><b>Modalità rientro</b><br><span class="small mut">prime 4 settimane: meno serie e obiettivi più bassi</span></span><input type="checkbox" data-act="rientro" ${st.rientro ? 'checked' : ''} style="width:26px;height:26px;accent-color:var(--acc)"></label></div>
  <div class="field"><b>Sgarri</b><div class="small mut">uno a sorpresa ogni 5 allenamenti</div><div style="margin-top:6px">${sg}</div><form data-form="sg" style="display:flex;gap:8px;margin-top:10px"><input name="t" maxlength="60" placeholder="Nuovo sgarro" style="flex:1;min-height:46px;border-radius:12px;border:1px solid var(--line);padding:0 12px;font-size:16px;background:var(--bg)"><button class="ghost" style="background:var(--ink);color:#fff">Aggiungi</button></form></div>
  <div class="field"><b>Foto della settimana</b><div class="small mut" style="margin-bottom:10px">sfondo del percorso, vale fino a domenica</div><div style="display:flex;gap:8px"><label class="ghost" style="display:flex;align-items:center;cursor:pointer">Scegli foto<input type="file" accept="image/*" data-act="photo" style="display:none"></label>${photoNow() ? '<button class="ghost" data-act="nophoto">Rimuovi</button>' : ''}</div>
  <label style="display:block;margin-top:12px"><span class="small"><b>Sfumatura</b> <span class="mut" id="fadeV">${st.fade ?? 55}%</span></span><input type="range" min="0" max="90" step="5" value="${st.fade ?? 55}" data-act="fade" style="width:100%;accent-color:var(--acc);height:32px"></label></div>
  <div class="field"><b>Mettila sulla Home</b><div class="small" style="margin-top:6px;line-height:1.5"><b>iPhone (Safari):</b> apri il link → tasto Condividi → “Aggiungi alla schermata Home”.<br><b>Android (Chrome):</b> menu ⋮ → “Aggiungi a schermata Home”.</div></div>
  <div class="field"><b>Dati</b><div class="small mut" style="margin-bottom:10px">restano solo su questo telefono, in questo browser</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="ghost" data-act="copydata">Copia backup</button><button class="ghost" data-act="importshow">Importa</button><button class="ghost" data-act="reset" style="color:#B3261E">Azzera tutto</button></div></div>
  ${S.importOpen ? '<form data-form="imp" class="field"><b>Incolla il backup</b><textarea name="j" rows="4" style="width:100%;margin-top:8px;border-radius:12px;border:1px solid var(--line);padding:10px;font-size:14px;background:var(--bg)"></textarea><button class="big" style="margin-top:8px;min-height:52px;font-size:16px">Importa dati</button></form>' : ''}
  <div class="small mut" style="padding:4px 4px 0">Modello anatomico: BodyParts3D, © 2008 Life Science Integrated Database Center, licenza CC BY-SA 2.1 Japan.</div></div></div>`;
}
function vBodySheet() {
  return `<div class="sheet-bg" data-act="closesheet"><div class="sheet" data-stop="1" style="text-align:center"><div class="dis" style="font-size:20px;margin-bottom:6px">Muscoli di oggi</div>${bodyHTML('bodySheet', Math.min(460, window.innerHeight * .6))}<div class="small mut">scorri per girare</div></div></div>`;
}
function vConfirm(text, yes, act) { return `<div class="sheet-bg" data-act="closesheet"><div class="sheet" data-stop="1"><div class="dis" style="font-size:22px;margin-bottom:14px">${text}</div><div style="display:flex;gap:10px"><button class="ghost" data-act="closesheet" style="flex:1">Annulla</button><button class="big" data-act="${act}" style="flex:1;min-height:52px;font-size:16px">${yes}</button></div></div></div>`; }
function vHist(i) {
  const h = store.history[i]; if (!h) return '';
  const rows = h.cards.filter((c) => c.sets.length && DG.EX.some((x) => x.id === c.id)).map((c) => { const e = DG.EX.find((x) => x.id === c.id); return `<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line);font-size:14px"><span>${esc(e ? e.n : c.id)}</span><span class="mut">${c.sets.map((x) => x.kg ? String(x.kg).replace('.', ',') + '×' + x.reps : '✓').join(' ')}</span></div>`; }).join('');
  return `<div class="sheet-bg" data-act="closesheet"><div class="sheet" data-stop="1"><div class="dis" style="font-size:22px">${esc((PACKS.find((p) => p[0] === h.pack) || ['', 'Mazzo'])[1])}</div><div class="small mut" style="margin-bottom:10px">${dateIt(h.date)} · ${Math.round(h.dur / 60)} min</div>${rows}</div></div>`;
}

// ---------- render ----------
function render() {
  let html = '';
  if (S.view === 'home') html = vHome();
  else if (S.view === 'setup') html = vSetup();
  else if (S.view === 'shuffle') html = vShuffle();
  else if (S.view === 'card') html = vCard();
  else if (S.view === 'fine') html = vFine();
  else if (S.view === 'path') html = vPath();
  if (S.sheet === 'settings') html += vSettings();
  else if (S.sheet === 'body') html += vBodySheet();
  else if (S.sheet === 'quit') html += vConfirm('Chiudere il mazzo adesso?', 'Chiudi e salva', 'finish');
  else if (S.sheet === 'reset') html += vConfirm('Cancellare tutti i dati?', 'Cancella', 'doreset');
  else if (S.sheet && S.sheet.startsWith('hist')) html += vHist(+S.sheet.slice(4));
  html += miniHTML();
  if (S.toast) html += S.toast;
  $app.innerHTML = html;
  DG.mountAnims($app);
  const bh = document.getElementById('bodyHome');
  if (bh) { bindBody(bh, (z) => { S.sel = z; render(); }); paintBody(bh, sessionLevels(), S.sel, S.focus); }
  const bf = document.getElementById('bodyFine'); if (bf) { bindBody(bf); paintBody(bf, S.lastLevels || {}); }
  const fv = document.querySelector('[data-act="fade"]'); if (fv) fv.addEventListener('input', () => { const o = document.getElementById('fadeV'); if (o) o.textContent = fv.value + '%'; });
  const bs = document.getElementById('bodySheet'); if (bs) { bindBody(bs); paintBody(bs, sessionLevels()); }
  if (S.view === 'card') { bindCard(); if (S.session) S.session.dealt = S.session.i; }
  if (S.view === 'path') { const sc = document.getElementById('pathScroll'), cn = document.getElementById('curNode'); if (sc && cn) sc.scrollTop = Math.max(0, cn.offsetTop - sc.clientHeight * .4); }
  if (S.view === 'card' && S.session && S.session.phase === 'rest') tickRest();
}

// ---------- sessione ----------
function startSession() {
  audioOn();
  const deck = buildDeck(S.pack, S.energy, S.pack === 'scelti' ? S.focus : []);
  S.session = { pre: injured() ? 1 : PRE_N, pack: S.pack, energy: S.energy, start: now(), deck, i: 0, si: 0, phase: 'work', logs: {}, zones: {}, input: {}, restLeft: 0, restTotal: 0, timerStart: now(), dealt: -1 };
  S.info = false; S.sel = null; S.bodyDeg = 0;
  persistLive(); go('shuffle');
  setTimeout(() => { if (S.view === 'shuffle') go('card'); }, 1850);
}
function readInputs() {
  const s = S.session, c = curCard(); if (['t', 'd', 'w'].includes(c.type)) return c.type === 'd' ? { km: (s.km && s.km[c.id]) || c.km } : null;
  const kg = c.step ? (parseFloat((document.getElementById('inKg') || {}).value?.replace(',', '.')) || 0) : 0;
  const reps = parseInt((document.getElementById('inReps') || {}).value) || 0;
  s.input[c.id] = { kg, reps, up: false }; return { kg, reps };
}
function doneSet() {
  audioOn(); buzz(30);
  const s = S.session, c = curCard();
  const v = readInputs() || {};
  (s.logs[c.id] = s.logs[c.id] || []).push(v);
  for (const z in c.z) s.zones[z] = (s.zones[z] || 0) + c.z[z];
  s.si++;
  const lastCard = s.i === s.deck.length - 1;
  if (s.si >= c.sets && lastCard) return finish();
  if (['t', 'd', 'w'].includes(c.type) && s.si >= c.sets) { nextCard(); return; }
  s.phase = 'rest'; s.restTotal = s.restLeft = store.settings.rest; s.lastTick = now(); s.lastBeep = Math.ceil(s.restLeft); preparePip();
  persistLive(); render();
try { if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
}
function nextCard() {
  const s = S.session; s.si = 0; s.phase = 'work'; S.info = false; s.timerStart = now();
  if (s.i + 1 === s.deck.length - 1 && !s.bonusAsked) { s.bonusAsked = true; s.i++; s.phase = 'bonus'; persistLive(); render(); return; }
  s.i++; persistLive(); render();
try { if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
}
function tickRest() {
  const s = S.session; if (!s || s.phase !== 'rest') return;
  const t = now(), dt = (t - (s.lastTick || t)) / 1000; s.lastTick = t; s.restLeft = Math.max(0, s.restLeft - dt);
  const left = Math.ceil(s.restLeft);
  if (left < s.lastBeep) { s.lastBeep = left; if (left > 0 && left % 10 === 0) beep(880, .12, .22); if (left <= 3 && left > 0) beep(990, .08, .18); }
  const w = document.getElementById('water'), tt = document.getElementById('restT');
  const pct = (100 * (1 - s.restLeft / s.restTotal)).toFixed(1) + '%'; if (w) w.style.height = pct; const mw = document.getElementById('miniWater'); if (mw) mw.style.height = pct;
  if (tt) tt.textContent = fmt(left);
  if (s.restLeft <= 0) { beep(1046, .25, .3); buzz([60, 40, 60]); if (S.mini || S.view !== 'card') { S.mini = false; S.view = 'card'; } const c = curCard(); if (s.si >= c.sets) nextCard(); else { s.phase = 'work'; persistLive(); render(); } }
}
// mini finestra: il recupero continua come acqua che sale, sopra le altre app (Picture-in-Picture)
const PIP = { v: null, cv: null, iv: 0 };
function drawPip() {
  const s = S.session, cv = PIP.cv; if (!cv) return;
  const x = cv.getContext('2d'), W = cv.width, H = cv.height;
  const k = s && s.phase === 'rest' ? 1 - s.restLeft / s.restTotal : 1;
  x.fillStyle = '#0B1826'; x.fillRect(0, 0, W, H);
  const y = H * (1 - k), t = performance.now() / 600;
  const g = x.createLinearGradient(0, y, 0, H); g.addColorStop(0, '#7CC4FF'); g.addColorStop(.25, '#3E8FD9'); g.addColorStop(.65, '#1E5A98'); g.addColorStop(1, '#0E2F55');
  x.fillStyle = g; x.beginPath(); x.moveTo(0, H);
  for (let i = 0; i <= W; i += 8) x.lineTo(i, y + Math.sin(i / 26 + t) * 5);
  x.lineTo(W, H); x.closePath(); x.fill();
  if (!s || s.phase !== 'rest') { x.fillStyle = store.settings.accent; x.globalAlpha = .5 + .5 * Math.sin(t * 3); x.fillRect(0, 0, W, 10); x.globalAlpha = 1; }
}
function preparePip() {
  try {
    if (!PIP.cv) {
      PIP.cv = document.createElement('canvas'); PIP.cv.width = 320; PIP.cv.height = 180;
      PIP.v = document.createElement('video'); PIP.v.muted = true; PIP.v.playsInline = true; PIP.v.setAttribute('playsinline', ''); PIP.v.setAttribute('muted', '');
      PIP.v.style.cssText = 'position:fixed;left:0;bottom:0;width:4px;height:4px;opacity:.01;pointer-events:none';
      document.body.appendChild(PIP.v);
      drawPip(); PIP.v.srcObject = PIP.cv.captureStream ? PIP.cv.captureStream(20) : null;
      PIP.v.addEventListener('leavepictureinpicture', () => { PIP.on = false; });
    }
    if (!PIP.iv) PIP.iv = setInterval(() => { drawPip(); if (PIP.on) tickRest(); }, 60);
    const pr = PIP.v.play(); if (pr && pr.catch) pr.catch(() => {});
  } catch (e) {}
}
function startPip() {
  const fallback = () => { S.mini = true; go('home'); toastMsg('Mini finestra nell’app. Fuori dall’app funziona nell’app installata su Android'); };
  try {
    preparePip(); const v = PIP.v;
    if (v && v.srcObject && document.pictureInPictureEnabled && v.requestPictureInPicture) {
      const p = v.requestPictureInPicture(); PIP.on = true;
      const tm = setTimeout(() => { if (!document.pictureInPictureElement) { PIP.on = false; fallback(); } }, 1500);
      p.then(() => clearTimeout(tm), () => { clearTimeout(tm); PIP.on = false; fallback(); });
      return;
    }
    if (v && v.webkitSupportsPresentationMode && v.webkitSupportsPresentationMode('picture-in-picture')) { v.webkitSetPresentationMode('picture-in-picture'); PIP.on = true; return; }
  } catch (e) {}
  fallback();
}
function miniHTML() {
  const s = S.session; if (!s || s.phase !== 'rest' || !S.mini || S.view === 'card') return '';
  return `<button data-act="mini" aria-label="Torna al recupero" style="position:absolute;right:14px;bottom:calc(96px + env(safe-area-inset-bottom));z-index:35;width:112px;height:150px;border-radius:22px;overflow:hidden;background:#0B1826;box-shadow:0 14px 34px rgba(0,0,0,.3);animation:vin .3s both"><div id="miniWater" style="position:absolute;left:0;right:0;bottom:0;height:0%;background:linear-gradient(180deg,#7CC4FF,#3E8FD9 25%,#1E5A98 65%,#0E2F55)"></div></button>`;
}
function finish() {
  const s = S.session; if (!s) return;
  const cards = s.deck.map((c) => {
    const sets = s.logs[c.id] || [];
    let pr = false;
    if (!['t', 'd', 'w'].includes(c.type) && sets.length) {
      const best = Math.max(...sets.map((x) => x.kg || 0)); const prev = store.last[c.id];
      pr = !!prev && best > (prev.best || 0);
      store.last[c.id] = { kg: sets[sets.length - 1].kg, reps: sets.map((x) => x.reps), best: Math.max(best, prev ? prev.best || 0 : 0), n: (prev ? prev.n : 0) + 1, date: now() };
    }
    return { id: c.id, sets, pr };
  });
  if (s.km) { if (s.km.walk) store.settings.walkKm = s.km.walk; if (s.km.run) store.settings.runKm = s.km.run; }
  S.focus = []; S.legend = false;
  const h = { date: s.start, pack: s.pack, energy: s.energy, dur: Math.round((now() - s.start) / 1000), cards, zones: s.zones };
  store.history.push(h);
  const n = store.history.length;
  if (n % 5 === 0 && store.settings.sgarri.length) { const t = store.settings.sgarri[Math.floor(Math.random() * store.settings.sgarri.length)]; store.sgarriLog.push({ n, text: t, date: now() }); h.sgarro = t; }
  save();
  const lv = {}; for (const z in s.zones) lv[z] = levelOf(s.zones[z]);
  S.lastLevels = lv; S.finished = h; S.session = null; persistLive(); go('fine');
}
function bindCard() {
  const card = document.getElementById('card'), hint = document.getElementById('skiphint'); if (!card) return;
  let x0 = null, dx = 0, drag = false;
  card.addEventListener('pointerdown', (e) => { if (e.target.closest('button,input,label')) return; x0 = e.clientX; dx = 0; drag = false; card.style.transition = 'none'; });
  card.addEventListener('pointermove', (e) => {
    if (x0 === null) return; dx = Math.min(30, e.clientX - x0);
    if (dx < -8 && !drag) { drag = true; try { card.setPointerCapture(e.pointerId); } catch (x) {} }
    if (drag) { card.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)`; if (hint) hint.style.opacity = Math.min(1, -dx / 110); }
  });
  const up = () => {
    if (x0 === null) return; x0 = null;
    if (drag && dx < -110) { card.style.transition = 'transform .28s cubic-bezier(.5,0,.9,.6)'; card.style.transform = 'translateX(-130%) rotate(-14deg)'; setTimeout(skipCard, 260); }
    else { card.style.transition = 'transform .45s cubic-bezier(.2,.9,.3,1.25)'; card.style.transform = ''; if (hint) hint.style.opacity = 0; }
  };
  card.addEventListener('pointerup', up); card.addEventListener('pointercancel', up);
}
function skipCard() {
  const s = S.session, c = curCard(); buzz(20);
  const isEdge = c.area === 'pre' || c.id === 'cool';
  const rep = isEdge ? null : replacement(c, s.deck);
  S.skipped = c.id;
  if (rep) { s.deck[s.i] = rep; s.si = 0; s.timerStart = now(); S.info = false; s.dealt = -1; }
  else if (s.i === s.deck.length - 1) return finish();
  else { nextCard(); }
  if (!isEdge) toastSkip(); persistLive(); render();
try { if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
}
function toastSkip() {
  clearTimeout(S.toastT);
  S.toast = `<div class="toast"><div class="small" style="font-weight:600;margin-bottom:8px">Carta saltata · perché?</div><div style="display:flex;gap:6px"><button data-act="why" data-w="busy" style="flex:1;min-height:42px;border-radius:12px;background:#2A2D34;color:#fff;font-size:13px;font-weight:600">Occupata</button><button data-act="why" data-w="no" style="flex:1;min-height:42px;border-radius:12px;background:#2A2D34;color:#fff;font-size:13px;font-weight:600">Non va</button><button data-act="why" data-w="pain" style="flex:1;min-height:42px;border-radius:12px;background:#4A1F18;color:#FFB4A3;font-size:13px;font-weight:600">Fastidio</button></div></div>`;
  S.toastT = setTimeout(() => { S.toast = null; render(); }, 5000);
}
function toastMsg(t) { clearTimeout(S.toastT); S.toast = `<div class="toast" style="text-align:center;font-weight:600">${esc(t)}</div>`; S.toastT = setTimeout(() => { S.toast = null; render(); }, 2200); }

// ---------- eventi ----------
$app.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  if (t.dataset.act === 'closesheet' && e.target.closest('[data-stop]') && !e.target.closest('button[data-act="closesheet"]')) return;
  const a = t.dataset.act, s = S.session;
  if (a === 'go') { if (t.dataset.v === 'setup' && s) { go('card'); return; } go(t.dataset.v); }
  else if (a === 'resume') go('card');
  else if (a === 'settings') { S.sheet = 'settings'; render(); }
  else if (a === 'closesheet') { S.sheet = null; render(); }
  else if (a === 'selz') { S.sel = t.dataset.z; const bh = document.getElementById('bodyHome'); render(); const nb = document.getElementById('bodyHome'); if (nb && nb.flipTo) nb.flipTo(DG.BACKZ.includes(S.sel) && !['trapezio', 'polpacci'].includes(S.sel)); }
  else if (a === 'pack') { S.pack = t.dataset.p; render(); }
  else if (a === 'equip') { const k = t.dataset.k, q = store.settings.equip = store.settings.equip || {}; const def = (DG.EQUIP.find((x) => x[0] === k) || [0, 0, 0])[2]; q[k] = !(q[k] !== undefined ? q[k] : !!def); save(); render(); }
  else if (a === 'legend') { S.legend = !S.legend; render(); }
  else if (a === 'focus') { const z = t.dataset.z; S.focus = S.focus || []; S.focus = S.focus.includes(z) ? S.focus.filter((x) => x !== z) : [...S.focus, z]; S.sel = z; render(); }
  else if (a === 'focusgo') { S.pack = 'scelti'; S.legend = false; go('setup'); }
  else if (a === 'km') { const c = curCard(); s.km = s.km || {}; const v = Math.max(.1, Math.round((((s.km[c.id]) || c.km) + (+t.dataset.d) * .1) * 10) / 10); s.km[c.id] = v; persistLive(); render(); }
  else if (a === 'importshow') { S.importOpen = !S.importOpen; render(); }
  else if (a === 'mini') { S.mini = false; go('card'); }
  else if (a === 'energy') { S.energy = +t.dataset.e; render(); }
  else if (a === 'start') startSession();
  else if (a === 'done') doneSet();
  else if (a === 'info') { readInputs(); S.info = !S.info; render(); }
  else if (a === 'kg' || a === 'rep') {
    const id = a === 'kg' ? 'inKg' : 'inReps', el = document.getElementById(id), c = curCard();
    let v = parseFloat(el.value.replace(',', '.')) || 0; v = Math.max(0, v + (+t.dataset.d) * (a === 'kg' ? (c.step || 1) : 1));
    el.value = String(+v.toFixed(1)).replace('.', ','); readInputs();
  }
  else if (a === 'rest') { s.restLeft = Math.max(1, s.restLeft + (+t.dataset.d)); if (+t.dataset.d > 0) s.restTotal += +t.dataset.d; s.lastBeep = Math.ceil(s.restLeft); tickRest(); }
  else if (a === 'skiprest') { s.restLeft = 0; tickRest(); }
  else if (a === 'pip') startPip();
  else if (a === 'shrink') { S.mini = true; go('home'); }
  else if (a === 'bonus') { const extra = buildDeck('deboli', 1).slice(1, 2)[0]; if (extra) s.deck.splice(s.deck.length - 1, 0, extra); s.phase = 'work'; s.dealt = -1; s.timerStart = now(); persistLive(); render(); }
  else if (a === 'tocool') { s.phase = 'work'; s.timerStart = now(); persistLive(); render(); }
  else if (a === 'quit') { S.sheet = 'quit'; render(); }
  else if (a === 'finish') { S.sheet = null; finish(); }
  else if (a === 'bodysheet') { readInputs(); S.sheet = 'body'; render(); }
  else if (a === 'why') { if (t.dataset.w === 'pain' && S.skipped) { store.paused[S.skipped] = now() + 14 * 864e5; save(); } clearTimeout(S.toastT); S.toast = null; render(); }
  else if (a === 'hist') { S.sheet = 'hist' + t.dataset.i; render(); }
  else if (a === 'accent') { store.settings.accent = t.dataset.c; setAccent(); save(); render(); }
  else if (a === 'restdef') { store.settings.rest = +t.dataset.r; save(); render(); }
  else if (a === 'delsg') { store.settings.sgarri.splice(+t.dataset.i, 1); save(); render(); }
  else if (a === 'nophoto') { store.photo = null; save(); render(); }
  else if (a === 'copydata') { try { navigator.clipboard.writeText(JSON.stringify(store)).then(() => toastMsg('Backup copiato'), () => toastMsg('Copia non riuscita')); } catch (x) { toastMsg('Copia non riuscita'); } }
  else if (a === 'reset') { S.sheet = 'reset'; render(); }
  else if (a === 'doreset') { try { localStorage.removeItem(KEY); } catch (x) {} location.reload(); }
});
$app.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.act === 'rientro') { store.settings.rientro = t.checked; save(); }
  else if (t.dataset.act === 'injury') { store.settings.injury = t.checked; save(); render(); }
  else if (t.dataset.act === 'photo' && t.files && t.files[0]) {
    const fr = new FileReader(); fr.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); store.photo = c.toDataURL('image/jpeg', .85); store.photoWeek = weekStart(now()); save(); toastMsg('Foto salvata'); render(); }; im.src = fr.result; }; fr.readAsDataURL(t.files[0]);
  }
  else if (t.id === 'inKg' || t.id === 'inReps') readInputs();
  else if (t.dataset.act === 'fade') { store.settings.fade = +t.value; save(); render(); }
});
$app.addEventListener('submit', (e) => {
  e.preventDefault(); const f = e.target;
  if (f.dataset.form === 'imp') { try { const d = JSON.parse(f.j.value); if (!d || !Array.isArray(d.history)) throw 0; localStorage.setItem(KEY, JSON.stringify(d)); location.reload(); } catch (x) { toastMsg('Backup non valido'); } return; }
  if (f.dataset.form === 'sg') { const v = f.t.value.trim(); if (v) { store.settings.sgarri.push(v); save(); render(); } }
});
setInterval(() => {
  const s = S.session; if (!s) return; if (s.phase === 'rest' && S.view !== 'card') { tickRest(); return; } if (S.view !== 'card') return;
  const el = document.getElementById('elapsed'); if (el) el.textContent = fmt((now() - s.start) / 1000);
  const ct = document.getElementById('cardTimer'); if (ct && s.timerStart) ct.textContent = fmt((now() - s.timerStart) / 1000);
  if (s.phase === 'rest') tickRest();
}, 250);
let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (S.view !== 'card') render(); }, 200); });
render();
try { if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
}
