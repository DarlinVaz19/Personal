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
