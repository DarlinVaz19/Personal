'use strict';

/* Lectores de lo que copian los atajos de iPhone, compartidos por Sueño, Agenda y Hoy.
   - Sueño (Apple Watch): líneas "inicio;fin;fase".
   - Calendario: líneas "inicio | fin | título | ubicación | todo el día".
   Un mismo texto puede traer las dos cosas (atajo "Mi cielo"): cada lector toma solo sus líneas. */

const syncHHMM = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;

function parseWhen(s) {
  s = (s || '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})[ ,]+(\d{1,2}):(\d{2})/);
  if (m) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return new Date(y, +m[2] - 1, +m[1], +m[4], +m[5]); }
  // Formato en español de iOS: "22 nov 2026, 11:40 p.m." o "22 de noviembre de 2026, 23:40"
  const MES = { ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5, jul: 6, ago: 7, sep: 8, set: 8, oct: 9, nov: 10, dic: 11 };
  m = s.toLocaleLowerCase('es-MX').match(/(\d{1,2})(?: de)? ([a-zé]{3})[a-zé]*\.?(?: de)? (\d{4}),?(?: a las)? (\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?/);
  if (m && MES[m[2]] !== undefined) {
    let h = +m[4];
    if (m[6] === 'p' && h < 12) h += 12;
    if (m[6] === 'a' && h === 12) h = 0;
    return new Date(+m[3], MES[m[2]], +m[1], h, +m[5]);
  }
  const d = new Date(s);
  return isNaN(d) ? null : d;
}

function stageOf(v) {
  v = (v || '').toLocaleLowerCase('es-MX');
  if (/profund|deep/.test(v)) return 'deep';
  if (/\brem\b/.test(v)) return 'rem';
  if (/n[uú]cleo|core|ligero|light/.test(v)) return 'core';
  if (/despiert|awake/.test(v)) return 'awake';
  if (/cama|inbed|in bed/.test(v)) return 'inbed';
  if (/dorm|asleep|sue[nñ]o|sleep/.test(v)) return 'asleep';
  return null;
}

// Suma minutos de intervalos sin contar doble lo que se encima.
function unionMinutes(iv) {
  const s = iv.slice().sort((a, b) => a[0] - b[0]);
  let total = 0, cs = null, ce = null;
  for (const [a, b] of s) {
    if (cs === null || a > ce) { if (cs !== null) total += ce - cs; cs = a; ce = b; }
    else ce = Math.max(ce, b);
  }
  if (cs !== null) total += ce - cs;
  return total / 60000;
}

function parseWatch(text) {
  const samples = [];
  for (const line of text.split(/\r?\n/)) {
    const parts = line.split(/[;\t]/);
    if (parts.length < 3 || line.includes('|')) continue; // las líneas con | son del calendario
    const a = parseWhen(parts[0]), b = parseWhen(parts[1]), st = stageOf(parts.slice(2).join(' '));
    if (!a || !b || !st || b <= a) continue;
    samples.push({ a: a.getTime(), b: b.getTime(), st });
  }
  samples.sort((x, y) => x.a - y.a);

  // Bloques de sueño: muestras separadas por menos de 2 h pertenecen al mismo bloque.
  const GAP = 2 * 3600000;
  const blocks = [];
  for (const s of samples) {
    const cur = blocks[blocks.length - 1];
    if (cur && s.a - cur.end <= GAP) { cur.list.push(s); cur.end = Math.max(cur.end, s.b); }
    else blocks.push({ list: [s], end: s.b });
  }

  const ASLEEP = ['asleep', 'core', 'deep', 'rem'];
  const sessions = [];
  for (const blk of blocks) {
    const sleep = blk.list.filter((s) => ASLEEP.includes(s.st));
    if (!sleep.length) continue;
    const iv = (id) => blk.list.filter((s) => s.st === id).map((s) => [s.a, s.b]);
    const staged = sleep.some((s) => s.st !== 'asleep');
    const stages = {};
    for (const id of ['deep', 'core', 'rem', 'awake']) {
      const v = iv(id);
      if (v.length) stages[id] = Math.round(unionMinutes(v));
    }
    // Si hay partes sin fase ("Dormido"), cuentan como núcleo para que la barra cuadre.
    if (staged) {
      const plain = iv('asleep');
      if (plain.length) stages.core = (stages.core || 0) + Math.round(unionMinutes(plain));
    }
    const start = new Date(Math.min(...sleep.map((s) => s.a)));
    const end = new Date(Math.max(...sleep.map((s) => s.b)));
    sessions.push({
      key: isoOf(end),
      bed: `${pad(start.getHours())}:${pad(start.getMinutes())}`,
      wake: `${pad(end.getHours())}:${pad(end.getMinutes())}`,
      minutes: Math.round(unionMinutes(sleep.map((s) => [s.a, s.b]))),
      stages: staged ? stages : (stages.awake ? { awake: stages.awake } : null),
    });
  }

  // Por día: el bloque más largo es la noche; los demás son siestas.
  const nights = {};
  for (const s of sessions) {
    const n = nights[s.key];
    if (!n) { nights[s.key] = { ...s, naps: [], source: 'watch' }; continue; }
    if (s.minutes > n.minutes) {
      nights[s.key] = { ...s, naps: [...n.naps, { bed: n.bed, wake: n.wake, minutes: n.minutes }], source: 'watch' };
    } else n.naps.push({ bed: s.bed, wake: s.wake, minutes: s.minutes });
  }
  for (const n of Object.values(nights)) {
    delete n.key;
    n.napMinutes = n.naps.reduce((a, x) => a + x.minutes, 0);
    if (!n.naps.length) { delete n.naps; delete n.napMinutes; }
  }
  return { nights, samples: samples.length };
}

function parseCalendar(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    const parts = line.split('|').map((x) => x.trim());
    if (parts.length < 3) continue;
    const a = parseWhen(parts[0]), b = parseWhen(parts[1]);
    if (!a || !b) continue;
    const title = parts[2] || 'Evento';
    const location = (parts[3] || '').replace(/\s+/g, ' ').trim();
    const allDayFlag = /^(s[ií]|yes|true|1|verdadero)$/i.test(parts[4] || '');
    const allDay = allDayFlag || (a.getHours() === 0 && a.getMinutes() === 0 && (b - a) % 86400000 === 0 && b - a >= 86400000);
    // Un evento de varios días aparece en cada día.
    const lastDay = allDay ? new Date(b.getTime() - 1) : b;
    for (let d = new Date(a.getFullYear(), a.getMonth(), a.getDate()); d <= lastDay; d.setDate(d.getDate() + 1)) {
      const iso = isoOf(d);
      const sameStart = iso === isoOf(a), sameEnd = iso === isoOf(b);
      out.push({
        id: uid(), date: iso, title, location, source: 'cal',
        allDay: allDay || (!sameStart && !sameEnd),
        start: allDay ? null : (sameStart ? syncHHMM(a.getHours() * 60 + a.getMinutes()) : '00:00'),
        end: allDay ? null : (sameEnd ? syncHHMM(b.getHours() * 60 + b.getMinutes()) : '23:59'),
        // En eventos de varios días: dónde va este día del evento.
        span: sameStart && sameEnd ? null : sameStart ? 'inicia' : sameEnd ? 'termina' : 'continúa',
      });
      if (out.length > 600) break;
    }
  }
  return out;
}


/* ---------------- Guardar lo importado ---------------- */

// Calidad aproximada (1–5) cuando no estamos en la página de Sueño; Sueño la recalcula con su puntaje completo.
function roughQuality(n, goal = 480) {
  const r = Math.min(1, n.minutes / goal);
  let score = r;
  if (n.stages && n.minutes) {
    const restor = ((n.stages.deep || 0) + (n.stages.rem || 0)) / n.minutes;
    const awakePct = (n.stages.awake || 0) / (n.minutes + (n.stages.awake || 0));
    score = 0.5 * r + 0.35 * Math.min(1, restor / 0.4) + 0.15 * (1 - Math.min(1, awakePct / 0.15));
  }
  return Math.max(1, Math.min(n.stages && (n.stages.deep || n.stages.rem) ? 5 : 4, 1 + Math.round(score * 4)));
}

// Mezcla noches nuevas en los datos de Sueño (no toca las que tú calificaste ni tus notas).
function mergeNights(data, nights, quality) {
  const keys = Object.keys(nights);
  for (const k of keys) {
    const prev = data.nights[k];
    const n = nights[k];
    if (prev?.qualitySet) { n.quality = prev.quality; n.qualitySet = true; }
    else if (quality) { n.quality = quality(n, k); n.qualitySet = false; }
    else { n.quality = roughQuality(n, data.goal); n.qualitySet = false; n.qualityRough = true; }
    n.note = prev?.note || '';
    data.nights[k] = n;
  }
  return keys;
}

// Reemplaza los eventos de calendario de los días importados y limpia los de hace más de 30 días.
function mergeCalendar(data, evs) {
  const days = [...new Set(evs.map((e) => e.date))].sort();
  const from = days[0] < todayISO() ? days[0] : todayISO();
  const to = days[days.length - 1];
  data.events = data.events.filter((e) => !(e.source === 'cal' && e.date >= from && e.date <= to));
  data.events.push(...evs);
  const old = addDays(todayISO(), -30);
  data.events = data.events.filter((e) => e.date >= old);
  data.importedAt = Date.now();
  return days;
}

// Importa todo lo que traiga el texto directo al almacenamiento (para Hoy y otras páginas).

/* ---------------- Salud (Apple Watch / iPhone) ---------------- */
// Líneas "salud;tipo;fecha;valor" que arma el atajo con "Buscar muestras de salud".
const HEALTH_TYPES = [
  ['pasos', /pasos|steps/], ['kcal', /kcal|diet|calor|consumid/], ['energia', /energ|activa|active/], ['ejercicio', /ejercicio|exercise/],
  ['proteina', /prote/], ['peso', /peso|weight|masa corporal|body ?mass/],
];
function healthNum(v) {
  let t = String(v).replace(/[^\d.,-]/g, '');
  if (/,\d{1,2}$/.test(t) && !/\.\d{3},/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); // 62,5
  else t = t.replace(/,/g, '');
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); // 8.432 pasos
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : null;
}
function parseHealth(text) {
  const days = {};
  for (const line of String(text).split(/\r?\n/)) {
    const parts = line.split(';').map((x) => x.trim());
    if (parts.length < 4 || !/^salud$/i.test(parts[0])) continue;
    const label = parts[1].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const type = HEALTH_TYPES.find(([, re]) => re.test(label))?.[0];
    const when = parseWhen(parts[2]);
    const val = healthNum(parts.slice(3).join(';'));
    if (!type || !when || val === null) continue;
    const d = isoOf(when);
    const day = (days[d] = days[d] || {});
    if (type === 'peso') day.peso = val; // el último del día
    else day[type] = (day[type] || 0) + val;
  }
  return days;
}
function mergeHealth(text) {
  const days = parseHealth(text);
  const keys = Object.keys(days);
  if (!keys.length) return 0;
  let g;
  try { g = JSON.parse(localStorage.getItem('gym.v1')); } catch (e) { g = null; }
  g = g || {};
  g.health = g.health || {}; g.body = g.body || {};
  for (const d of keys) {
    const { peso, ...rest } = days[d];
    if (Object.keys(rest).length) g.health[d] = { ...(g.health[d] || {}), ...rest };
    if (peso) g.body[d] = { ...(g.body[d] || {}), weight: Math.round(peso * 10) / 10, from: 'salud' };
  }
  g.healthAt = Date.now();
  localStorage.setItem('gym.v1', JSON.stringify(g));
  return keys.length;
}

function importEverything(text) {
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const res = { nights: 0, events: 0, lastNight: null, todayEvents: 0, healthDays: 0 };
  res.healthDays = mergeHealth(text);
  const { nights } = parseWatch(text);
  if (Object.keys(nights).length) {
    const su = get('sueno.v1', { nights: {}, goal: 480 });
    su.nights = su.nights || {};
    const keys = mergeNights(su, nights);
    localStorage.setItem('sueno.v1', JSON.stringify(su));
    res.nights = keys.length;
    res.lastNight = keys.sort().pop();
  }
  const evs = parseCalendar(text);
  if (evs.length) {
    const ag = get('agenda.v1', { events: [], items: [], importedAt: null });
    ag.events = ag.events || []; ag.items = ag.items || [];
    mergeCalendar(ag, evs);
    localStorage.setItem('agenda.v1', JSON.stringify(ag));
    res.events = evs.length;
    res.todayEvents = evs.filter((e) => e.date === todayISO()).length;
  }
  return res;
}

/* ---------------- Deuda de sueño ---------------- */

// Lo que te faltó dormir contra tu meta en los últimos 14 días (siestas incluidas).
// Las últimas 7 noches cuentan completas y las 7 anteriores a la mitad: lo reciente pesa más.
// Dormir de más abona, hasta 1 h por noche. Las noches sin datos no cuentan.
function computeSleepDebt(data, today = todayISO()) {
  const goal = data?.goal || 480;
  const nights = data?.nights || {};
  const days = [];
  let debt = 0, counted = 0;
  for (let i = 13; i >= 0; i--) {
    const d = addDays(today, -i);
    const n = nights[d];
    if (!n || !n.minutes) { days.push({ d, diff: null }); continue; }
    const diff = goal - (n.minutes + (n.napMinutes || 0));
    debt += (i < 7 ? 1 : 0.5) * Math.max(-60, diff);
    counted++;
    days.push({ d, diff });
  }
  if (counted < 3) return null;
  debt = Math.max(0, Math.round(debt));
  const level = debt < 60 ? 'ok' : debt < 180 ? 'low' : debt < 360 ? 'mid' : 'high';
  const name = { ok: 'Al corriente', low: 'Baja', mid: 'Moderada', high: 'Alta' }[level];
  // Plan para pagarla: un rato extra cada noche (sin pasarse de 1 h).
  const extra = debt >= 300 ? 60 : debt >= 150 ? 45 : debt >= 60 ? 30 : 0;
  const payNights = extra ? Math.ceil(debt / extra) : 0;
  // Hora sugerida para acostarte: tu hora habitual de despertar − meta − extra − 15 min para dormirte.
  const wakes = days.slice(-7).map((x) => nights[x.d]?.wake).filter(Boolean).map((t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; });
  let bedtime = null;
  if (wakes.length) {
    const wake = Math.round(wakes.reduce((a, b) => a + b, 0) / wakes.length / 5) * 5;
    const bed = ((wake - goal - extra - 15) % 1440 + 1440) % 1440;
    bedtime = { bed: syncHHMM(bed), wake: syncHHMM(wake) };
  }
  return { debt, level, name, extra, payNights, bedtime, days, counted, goal };
}
