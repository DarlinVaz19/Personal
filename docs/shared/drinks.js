'use strict';

/* Bebidas: catálogo, registro y cálculos de azúcar y cafeína. Lo usan Bebidas y Hoy.
   Los valores son aproximados (etiquetas y tablas públicas); cada quien puede ajustarlos
   o crear sus propias bebidas. Necesita core.js y sync.js (para la deuda de sueño). */

const DRINK_KEY = 'bebidas.v1';
const SUGAR_IDEAL = 25;   // g al día: recomendación más estricta (OMS, ~5% de las calorías)
const SUGAR_MAX = 50;     // g al día: límite general (OMS, 10% de las calorías)
const CAFFEINE_MAX = 400; // mg al día: límite general para adultos sanos
const HALF_LIFE_H = 5;    // vida media típica de la cafeína (varía de 2 a 10 h según la persona)
const SB = [['Alto', 0.75], ['Grande', 1], ['Venti', 1.33]];
// Las bebidas de espresso agitado van por shots: Alto 2, Grande 3, Venti 4.
const SHOTS = { Alto: 2 / 3, Grande: 1, Venti: 4 / 3 };
function sizeMult(base, size) {
  if (!base?.sb) return 1;
  const sz = size || 'Grande';
  return base.shots ? (SHOTS[sz] || 1) : ((SB.find((x) => x[0] === sz) || SB[1])[1]);
}

// sugar en g, caf en mg (tamaño base). sb: tiene tamaños de Starbucks.
const DRINKS = [
  { id: 'refresher', name: 'Refresher', group: 'Starbucks', icon: 'mod_bebidas', sugar: 20, caf: 45, sb: true },
  { id: 'refresher-lim', name: 'Refresher con limonada', group: 'Starbucks', icon: 'mod_bebidas', sugar: 27, caf: 45, sb: true },
  { id: 'pink', name: 'Pink Drink', group: 'Starbucks', icon: 'mod_bebidas', sugar: 24, caf: 45, sb: true },
  { id: 'frappe', name: 'Frappuccino', group: 'Starbucks', icon: 'mod_bebidas', sugar: 54, caf: 95, sb: true },
  { id: 'latte', name: 'Latte', group: 'Starbucks', icon: 'cafe', sugar: 17, caf: 150, sb: true },
  { id: 'latte-sabor', name: 'Latte con jarabe', group: 'Starbucks', icon: 'cafe', sugar: 35, caf: 150, sb: true },
  { id: 'chai', name: 'Chai latte', group: 'Starbucks', icon: 'cafe', sugar: 42, caf: 95, sb: true },
  { id: 'matcha', name: 'Matcha latte', group: 'Starbucks', icon: 'cafe', sugar: 32, caf: 80, sb: true },
  { id: 'americano', name: 'Americano', group: 'Café', icon: 'cafe', sugar: 0, caf: 225, sb: true },
  { id: 'cafe-casa', name: 'Café de casa (taza)', group: 'Café', icon: 'cafe', sugar: 0, caf: 95 },
  { id: 'cafe-azucar', name: 'Café con azúcar (taza)', group: 'Café', icon: 'cafe', sugar: 8, caf: 95 },
  { id: 'espresso', name: 'Espresso', group: 'Café', icon: 'cafe', sugar: 0, caf: 75 },
  { id: 'shaken-brown', name: 'Shaken espresso (brown sugar, avena)', group: 'Starbucks', icon: 'cafe', sugar: 13, caf: 255, sb: true, shots: true },
  { id: 'shaken', name: 'Shaken espresso', group: 'Starbucks', icon: 'cafe', sugar: 14, caf: 255, sb: true, shots: true },
  { id: 'cold-brew', name: 'Cold brew', group: 'Café', icon: 'cafe', sugar: 0, caf: 205, sb: true },
  { id: 'descafe', name: 'Café descafeinado', group: 'Café', icon: 'cafe', sugar: 0, caf: 10, sb: true },
  { id: 'redbull', name: 'Red Bull (250 ml)', group: 'Energéticas y refrescos', icon: 'lata', sugar: 27, caf: 80 },
  { id: 'redbull-0', name: 'Red Bull sin azúcar', group: 'Energéticas y refrescos', icon: 'lata', sugar: 0, caf: 80 },
  { id: 'monster', name: 'Monster (473 ml)', group: 'Energéticas y refrescos', icon: 'lata', sugar: 54, caf: 160 },
  { id: 'coca-lata', name: 'Coca-Cola (lata)', group: 'Energéticas y refrescos', icon: 'lata', sugar: 39, caf: 34 },
  { id: 'coca-600', name: 'Coca-Cola (600 ml)', group: 'Energéticas y refrescos', icon: 'lata', sugar: 64, caf: 57 },
  { id: 'coca-0', name: 'Coca-Cola sin azúcar', group: 'Energéticas y refrescos', icon: 'lata', sugar: 0, caf: 34 },
  { id: 'jugo-naranja', name: 'Jugo de naranja (vaso)', group: 'Jugos y aguas', icon: 'vaso', sugar: 21, caf: 0 },
  { id: 'jugo-caja', name: 'Jugo de caja (300 ml)', group: 'Jugos y aguas', icon: 'vaso', sugar: 30, caf: 0 },
  { id: 'limonada', name: 'Limonada (vaso)', group: 'Jugos y aguas', icon: 'vaso', sugar: 30, caf: 0 },
  { id: 'agua-fresca', name: 'Agua fresca (vaso)', group: 'Jugos y aguas', icon: 'vaso', sugar: 35, caf: 0 },
  { id: 'te', name: 'Té (taza, sin azúcar)', group: 'Jugos y aguas', icon: 'cafe', sugar: 0, caf: 40 },
  { id: 'te-hierbas', name: 'Té de hierbas', group: 'Jugos y aguas', icon: 'cafe', sugar: 0, caf: 0 },
  { id: 'agua-mineral', name: 'Agua mineral con limón', group: 'Jugos y aguas', icon: 'vaso', sugar: 0, caf: 0 },
];

function drinksData() {
  let d;
  try { d = JSON.parse(localStorage.getItem(DRINK_KEY)); } catch (e) { d = null; }
  d = d || {};
  return { log: [], custom: [], ...d };
}
function saveDrinks(d) {
  try { localStorage.setItem(DRINK_KEY, JSON.stringify(d)); return true; } catch (e) { toast('No hay espacio para guardar'); return false; }
}
const allDrinks = (d = drinksData()) => [...(d.custom || []).map((x) => ({ ...x, group: 'Mis bebidas', mine: true })), ...DRINKS];
const drinkById = (id, d) => allDrinks(d).find((x) => x.id === id);

// Fecha y hora locales "AAAA-MM-DDTHH:MM".
function localStamp(dt = new Date()) { return `${isoOf(dt)}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`; }
const stampDate = (st) => new Date(+st.slice(0, 4), +st.slice(5, 7) - 1, +st.slice(8, 10), +st.slice(11, 13), +st.slice(14, 16));

function addDrinkLog(entry) {
  const d = drinksData();
  const it = { id: uid(), at: localStamp(), ...entry };
  d.log.push(it);
  // Guarda solo los últimos 400 días.
  const old = addDays(todayISO(), -400);
  d.log = d.log.filter((x) => x.at.slice(0, 10) >= old);
  return saveDrinks(d) ? it : null;
}

function dayTotals(date, d = drinksData()) {
  const items = d.log.filter((x) => x.at.slice(0, 10) === date);
  return { items, sugar: items.reduce((a, x) => a + (x.sugar || 0), 0), caf: items.reduce((a, x) => a + (x.caf || 0), 0) };
}

// Cafeína que sigue en tu cuerpo a cierta hora (decae a la mitad cada ~5 h).
function caffeineAt(when, d = drinksData(), extra = null) {
  const t = when.getTime();
  const list = extra ? [...d.log, extra] : d.log;
  let mg = 0;
  for (const x of list) {
    if (!x.caf) continue;
    const dt = (t - stampDate(x.at).getTime()) / 3600000;
    if (dt < 0 || dt > 48) continue;
    mg += x.caf * Math.pow(0.5, dt / HALF_LIFE_H);
  }
  return Math.round(mg);
}

const toMinutes = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fromMinutes = (m) => `${pad(Math.floor(((m % 1440) + 1440) % 1440 / 60))}:${pad(((m % 60) + 60) % 60)}`;

// Tu horario según tu sueño: a qué hora despiertas y a qué hora conviene dormir.
function sleepSchedule() {
  let su;
  try { su = JSON.parse(localStorage.getItem('sueno.v1')); } catch (e) { su = null; }
  const nights = su?.nights || {};
  const recent = Array.from({ length: 7 }, (_, i) => nights[addDays(todayISO(), -i)]).filter((n) => n?.wake && n?.bed);
  const avg = (arr) => Math.round(arr.reduce((a, b) => a + b, 0) / arr.length / 5) * 5;
  const today = nights[todayISO()];
  const debt = typeof computeSleepDebt === 'function' ? computeSleepDebt(su) : null;
  let wake = today?.wake || (recent.length ? fromMinutes(avg(recent.map((n) => toMinutes(n.wake)))) : '07:00');
  let bed = debt?.bedtime?.bed || (recent.length ? fromMinutes(avg(recent.map((n) => { const m = toMinutes(n.bed); return m < 720 ? m + 1440 : m; }))) : '23:00');
  return { wake, bed, fromData: recent.length > 0, lastNight: today || null, debt };
}

// Ventana para café: desde ~1 h después de despertar hasta 8 h antes de dormir.
function coffeeWindow() {
  const s = sleepSchedule();
  const wakeM = toMinutes(s.wake);
  let bedM = toMinutes(s.bed); if (bedM < wakeM) bedM += 1440;
  const from = wakeM + 60;
  const until = Math.max(from + 60, bedM - 8 * 60);
  return { ...s, from: fromMinutes(from), until: fromMinutes(until), untilMin: until, bedMin: bedM };
}

// Fecha/hora de tu próxima hora de dormir (hoy en la noche).
function nextBedtime(bed) {
  const [h, m] = bed.split(':').map(Number);
  const now = new Date();
  const d = new Date(); d.setHours(h, m, 0, 0);
  // Si duermes después de medianoche y aún es de día, es la madrugada de mañana.
  if (h < 12 && now.getHours() >= 12) d.setDate(d.getDate() + 1);
  return d;
}

const tsp = (g) => Math.round(g / 4 * 2) / 2; // cucharaditas de azúcar (4 g c/u)

/* ---------- ¿Qué tomo ahora? ---------- */
const BED_OK_MG = 50; // cafeína que todavía se considera aceptable al acostarte

// Cuánta cafeína y azúcar te caben ahora sin afectar tu sueño ni pasarte del día.
function caffeineBudget(now = new Date(), d = drinksData()) {
  const w = coffeeWindow();
  const bed = nextBedtime(w.bed);
  const hours = Math.max(0, (bed - now) / 3600000);
  const atBed = caffeineAt(bed, d);
  const keep = Math.pow(0.5, hours / HALF_LIFE_H); // qué fracción seguirá al dormir
  const t = dayTotals(todayISO(), d);
  const byBed = Math.max(0, (BED_OK_MG - atBed) / keep);
  const byDay = Math.max(0, CAFFEINE_MAX - t.caf);
  const nowM = now.getHours() * 60 + now.getMinutes();
  const wakeM = toMinutes(w.wake);
  const adj = nowM < wakeM - 120 ? nowM + 1440 : nowM;
  const phase = adj < toMinutes(w.from) ? 'early' : adj > w.untilMin ? 'late' : 'ok';
  return { w, bed, hours, atBed, keep, t, phase, byBed, byDay, max: Math.floor(Math.min(byBed, byDay) / 5) * 5,
    sugarIdealLeft: Math.max(0, SUGAR_IDEAL - t.sugar), sugarMaxLeft: Math.max(0, SUGAR_MAX - t.sugar) };
}

// Cada bebida en cada tamaño.
function drinkOptions(d = drinksData()) {
  return allDrinks(d).flatMap((x) => (x.sb
    ? SB.map(([size]) => { const m = sizeMult(x, size); return { base: x, size, sugar: Math.round(x.sugar * m), caf: Math.round(x.caf * m) }; })
    : [{ base: x, size: null, sugar: x.sugar, caf: x.caf }]));
}
const optName = (o) => `${o.base.name}${o.size ? ` ${o.size}` : ''}`;

function drinkCounts(d = drinksData()) {
  const from = addDays(todayISO(), -60);
  const c = {};
  for (const x of d.log) if (x.at.slice(0, 10) >= from) c[x.drinkId] = (c[x.drinkId] || 0) + 1;
  return c;
}

// Recomendaciones: la mejor opción, tu favorita en el tamaño que te cabe y alternativas.
function recommendDrinks(now = new Date()) {
  const d = drinksData();
  const B = caffeineBudget(now, d);
  const counts = drinkCounts(d);
  const short = B.w.lastNight && B.w.lastNight.minutes < 390;
  const wantCaf = B.phase === 'ok' && B.max >= 40;
  const target = wantCaf ? Math.min(B.max, short ? 160 : 120) : 0;
  const stamp = localStamp(now);
  const evalOpt = (o) => {
    const sugarTot = B.t.sugar + o.sugar;
    const bedMg = o.caf ? Math.round(B.atBed + o.caf * B.keep) : B.atBed;
    let score = 0;
    if (o.caf > B.max + 5) score -= 1000;
    score -= wantCaf ? Math.abs(o.caf - target) / 3 : o.caf * 2;
    if (wantCaf && o.caf < 30) score -= 50;
    if (sugarTot > SUGAR_IDEAL) score -= (sugarTot - Math.max(SUGAR_IDEAL, B.t.sugar)) * 1.5;
    if (sugarTot > SUGAR_MAX) score -= (sugarTot - Math.max(SUGAR_MAX, B.t.sugar)) * 3;
    score += Math.min(20, (counts[o.base.id] || 0) * 4);
    if (o.base.sb && o.size === 'Grande') score += 1; // desempate: el tamaño más común
    return { ...o, bedMg, sugarTot, fits: o.caf <= B.max + 5, score, stamp };
  };
  const all = drinkOptions(d).map(evalOpt).sort((a, b) => b.score - a.score);
  const best = all[0];
  const picks = [{ ...best, tag: wantCaf ? 'Mejor opción ahora' : 'Mejor ahora: sin cafeína' }];
  const used = new Set([best.base.id]);
  const add = (o, tag) => { if (o && !used.has(o.base.id)) { used.add(o.base.id); picks.push({ ...o, tag }); } };
  // Si se te antoja algo dulce o frío: lo dulce que mejor te queda.
  add(all.find((o) => o.fits && o.sugar > 0 && o.base.group !== 'Café'), 'Si se te antoja algo dulce');
  if (wantCaf) add(all.find((o) => o.fits && o.sugar === 0 && o.caf >= 40), 'Sin azúcar');
  else add(all.find((o) => o.caf === 0 && o.sugar === 0), 'Sin cafeína ni azúcar');
  // Tu favorita: en qué tamaños sí te queda hoy.
  const favId = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).find((id) => drinkById(id, d)?.caf > 0);
  let fav = null;
  if (favId) {
    const base = drinkById(favId, d);
    const sizes = all.filter((o) => o.base.id === favId).sort((a, b) => a.caf - b.caf);
    const ok = sizes.filter((o) => o.fits);
    fav = { base, sizes, best: ok[ok.length - 1] || null };
  }
  return { B, picks: picks.slice(0, 3), fav, wantCaf, short };
}
