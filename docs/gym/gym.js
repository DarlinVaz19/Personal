'use strict';

/* Gym: rutinas, series con lo de la vez pasada ya escrito, progreso por ejercicio,
   metas, peso, comida (calorías y proteína) y datos del Apple Watch vía atajo. */

const EX = (id, name, group, kind = 'peso') => ({ id, name, group, kind });
const DEFAULT_EXERCISES = [
  EX('prensa', 'Prensa de piernas', 'Pierna'), EX('ext-pierna', 'Extensión de pierna', 'Pierna'),
  EX('curl-fem', 'Curl femoral sentado', 'Pierna'), EX('aductores', 'Aductores (máquina)', 'Pierna'), EX('gemelos', 'Gemelos sentado', 'Pierna'),
  EX('hip-thrust', 'Hip thrust (máquina)', 'Glúteo'), EX('abductores', 'Abductores (máquina)', 'Glúteo'), EX('patada', 'Patada de glúteo (máquina o polea)', 'Glúteo'),
  EX('puente', 'Puente de glúteo', 'Glúteo'), { ...EX('bulgara', 'Sentadilla búlgara (por pierna)', 'Glúteo'), tip: 'Mancuernas a los lados (nada de barra en la espalda), apóyate en algo si hace falta y baja despacio. Anota el peso de cada mancuerna y las repeticiones por pierna.' },
  EX('press-pecho', 'Press de pecho (máquina)', 'Tren superior'), EX('jalon', 'Jalón al pecho', 'Tren superior'),
  EX('remo', 'Remo sentado (con apoyo)', 'Tren superior'), EX('press-hombro', 'Press de hombro sentado (máquina)', 'Tren superior'),
  EX('laterales', 'Elevaciones laterales', 'Tren superior'), EX('biceps', 'Curl de bíceps', 'Tren superior'),
  EX('triceps', 'Extensión de tríceps en polea', 'Tren superior'),
  EX('deadbug', 'Dead bug (bicho muerto)', 'Core'), EX('pallof', 'Press Pallof', 'Core'), EX('plancha', 'Plancha (segundos)', 'Core', 'tiempo'),
  EX('eliptica', 'Elíptica', 'Cardio', 'cardio'), EX('bici', 'Bici estática', 'Cardio', 'cardio'), EX('caminadora', 'Caminadora (caminar)', 'Cardio', 'cardio'),
  // Fuera del plan por la espalda: se quedan solo por si ya los usabas.
  { ...EX('sentadilla', 'Sentadilla libre con barra', 'Pierna'), avoid: true }, { ...EX('rumano', 'Peso muerto', 'Glúteo'), avoid: true },
];

/* Plan "Equipo Sudor": A, B, C en rotación; desde el lunes 14, lunes, miércoles y viernes. Nivel Base. */
const BASE = { sets: 2, lo: 10, hi: 15, rir: 3 };
const PLAN = {
  name: 'Equipo Sudor', level: 'Base', total: 26, v2: true, firstDays: ['2026-12-10', '2026-12-11'], from: '2026-12-14', weekdays: [1, 3, 5],
  rot: ['p-a', 'p-b', 'p-c'],
};
const PLAN_ROUTINES = [
  { id: 'p-a', name: 'Día A · Pierna', ex: ['prensa', 'ext-pierna', 'curl-fem', 'abductores', 'aductores', 'gemelos'] },
  { id: 'p-b', name: 'Día B · Torso', ex: ['press-pecho', 'jalon', 'remo', 'press-hombro', 'biceps', 'triceps'] },
  { id: 'p-c', name: 'Día C · Glúteo y core', ex: ['hip-thrust', 'bulgara', 'patada', 'abductores', 'puente', 'deadbug', 'pallof', 'plancha'], cfg: { bulgara: { sets: 2, lo: 8, hi: 12, rir: 3 }, plancha: { sets: 2, lo: 20, hi: 40, rir: 3 } } },
];
const WARMUP = ['5 min de bici estática o elíptica suave (que puedas hablar)', '8 gato-camello a cuatro patas, despacio', '10 puentes de glúteo sin peso', '5 por lado de perro-pájaro, lento', '10 círculos de cadera y de hombros', '1 serie de aproximación en el primer ejercicio: mitad de peso, 10 repeticiones'];
const COOLDOWN = ['30 s rodillas al pecho, balanceo suave', '30 s por lado: glúteo en "figura 4"', '30 s por lado: isquios con toalla o banda', '30 s por lado: cuádriceps', '45 s postura del niño respirando hondo'];
const BACK_RULES = [
  ['Respaldo siempre', 'Si la máquina tiene respaldo o cojín, la espalda no se despega. Si se despega, sobra peso.'],
  ['Respira', 'Exhala al hacer la fuerza; no aguantes la respiración con peso.'],
  ['Cero carga sobre la columna', 'Nada de barra en la espalda ni levantar peso del suelo doblando la espalda: dobla las rodillas.'],
  ['Sin impacto', 'Nada de saltos ni carrera. El cardio, en bici estática o elíptica.'],
  ['Escucha el dolor', 'Ardor muscular, sí. Dolor punzante, que baja por la pierna u hormigueo: para ese ejercicio. Si dura días, ve con un fisioterapeuta.'],
  ['Fuera del plan', 'Peso muerto, sentadilla libre con barra, buenos días, remo con barra inclinado, press de hombro de pie, hiperextensiones con peso y abdominales jalando el cuello.'],
];
const DEFAULT_ROUTINES = [
  { id: 'r-pierna', name: 'Pierna y glúteo', ex: ['sentadilla', 'prensa', 'hip-thrust', 'rumano', 'abductores', 'caminadora'] },
  { id: 'r-superior', name: 'Tren superior', ex: ['press-pecho', 'jalon', 'remo', 'press-hombro', 'laterales', 'biceps', 'triceps'] },
  { id: 'r-full', name: 'Cuerpo completo', ex: ['sentadilla', 'press-pecho', 'jalon', 'hip-thrust', 'remo', 'plancha'] },
];

const store = createStore('gym.v1', () => ({
  exercises: DEFAULT_EXERCISES, routines: DEFAULT_ROUTINES, sessions: [], body: {}, health: {}, food: {},
  goals: { days: 3, weight: null, kcal: null, protein: null },
}));
const G = store.data;
G.exercises = G.exercises || DEFAULT_EXERCISES; G.routines = G.routines || DEFAULT_ROUTINES;
G.sessions = G.sessions || []; G.body = G.body || {}; G.health = G.health || {}; G.food = G.food || {};
G.goals = { days: 3, weight: null, kcal: null, protein: null, ...(G.goals || {}) };
// Agrega ejercicios nuevos y el plan del equipo sin perder lo que ya tenías.
for (const x of DEFAULT_EXERCISES) {
  const have = G.exercises.find((y) => y.id === x.id);
  if (!have) G.exercises.push(x); else if (x.avoid) Object.assign(have, { name: x.name, avoid: true });
}
// v2: sentadilla búlgara en el Día C.
if (G.plan && !G.plan.v2) {
  const c = G.routines.find((r) => r.id === 'p-c');
  if (c && !c.ex.includes('bulgara')) { c.ex.splice(Math.min(1, c.ex.length), 0, 'bulgara'); c.cfg = { ...(c.cfg || {}), bulgara: { sets: 2, lo: 8, hi: 12, rir: 3 } }; }
  G.plan.v2 = true; store.save();
}
if (!G.plan) {
  G.plan = PLAN;
  const used = new Set(G.sessions.map((x) => x.routineId));
  const keep = G.routines.filter((r) => !['r-pierna', 'r-superior', 'r-full'].includes(r.id) || used.has(r.id));
  G.routines = [...PLAN_ROUTINES, ...keep];
  store.save();
}

const ui = { prog: null };
const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.').replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : null; };
const kg = (n) => `${Math.round(n * 10) / 10} kg`;
const exById = (id) => G.exercises.find((x) => x.id === id);
const dayLbl = (iso) => (iso === todayISO() ? 'hoy' : iso === addDays(todayISO(), -1) ? 'ayer' : dateOf(iso).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(/ de /g, ' '));
const e1rm = (s) => (s.w || 0) * (1 + (s.r || 0) / 30); // fuerza estimada de una serie

// Semana de lunes a domingo.
function weekStart(iso = todayISO()) { const d = dateOf(iso); return addDays(iso, -((d.getDay() + 6) % 7)); }
const sessionsIn = (from, to) => G.sessions.filter((s) => s.date >= from && s.date <= to);
function weekDays(iso = todayISO()) { const a = weekStart(iso); return new Set(sessionsIn(a, addDays(a, 6)).map((s) => s.date)).size; }

function lastSets(exId, beforeDate = '9999') {
  const s = G.sessions.filter((x) => x.date < beforeDate && x.sets?.[exId]?.length).sort((a, b) => b.date.localeCompare(a.date))[0];
  return s ? { date: s.date, sets: s.sets[exId] } : null;
}
function bestOf(exId, beforeDate = '9999') {
  let best = null;
  for (const s of G.sessions) if (s.date < beforeDate) for (const st of s.sets?.[exId] || []) if (!best || e1rm(st) > e1rm(best)) best = st;
  return best;
}
// Series, rango de repeticiones y repeticiones "de sobra" de cada ejercicio en una rutina.
function target(routine, exId) {
  const ex = exById(exId);
  const base = ex?.kind === 'tiempo' ? { sets: 2, lo: 20, hi: 40, rir: 3 } : BASE;
  return { ...base, ...(routine?.cfg?.[exId] || {}) };
}
// Doble progresión: primero repeticiones; cuando todas las series llegan arriba del rango, sube un escalón de peso y vuelve abajo.
function suggestion(ex, last, t = BASE) {
  if (!last || ex.kind !== 'peso') return null;
  const sets = last.sets.filter((s) => s.w);
  if (!sets.length) return null;
  const top = Math.max(...sets.map((s) => s.w));
  const atTop = sets.filter((s) => s.w === top);
  const step = 2.5;
  if (atTop.length >= t.sets && atTop.every((s) => s.r >= t.hi)) return { w: top + step, r: t.lo, txt: `Llegaste a ${t.hi} en todas: sube un pin (≈ ${kg(top + step)}) y vuelve a ${t.lo}` };
  if (atTop.some((s) => s.r < t.lo)) return { w: top, txt: `No llegaste a ${t.lo}: quédate en este peso (o bájalo un pin)` };
  return { w: top, txt: `Mismo peso y busca una repetición más (hasta ${t.hi})` };
}
const setsTxt = (ex, sets) => (ex.kind === 'cardio' ? `${sets.reduce((a, s) => a + (s.m || 0), 0)} min`
  : ex.kind === 'tiempo' ? sets.map((s) => `${s.r}s`).join(' · ')
  : `${sets.map((s) => `${s.w ? `${s.w}×` : ''}${s.r}`).join(' · ')}${sets.some((s) => s.w) ? ' (kg×reps)' : ''}`);

/* ---------------- Plan ---------------- */

function planDates() {
  const p = G.plan; if (!p) return [];
  const out = [...p.firstDays];
  for (let d = p.from; out.length < p.total; d = addDays(d, 1)) if (p.weekdays.includes(dateOf(d).getDay())) out.push(d);
  return out;
}
function planState() {
  const p = G.plan; if (!p) return null;
  const today = todayISO();
  const dates = planDates();
  const done = G.sessions.filter((s) => p.rot.includes(s.routineId));
  const n = done.length;
  const isPlanDay = (d) => p.firstDays.includes(d) || (d >= p.from && p.weekdays.includes(dateOf(d).getDay()));
  const trainedToday = done.some((s) => s.date === today);
  let next = today;
  if (trainedToday || !isPlanDay(today)) { next = addDays(today, 1); while (!isPlanDay(next)) next = addDays(next, 1); }
  const due = dates.filter((d) => d < today);
  const doneDates = new Set(done.map((s) => s.date));
  const missed = due.filter((d) => !doneDates.has(d));
  const behind = Math.max(0, due.length - done.filter((s) => s.date < today).length);
  const week = Math.min(9, Math.floor(daysBetween(weekStart(p.firstDays[0]), today) / 7) + 1);
  return { n, total: p.total, routine: G.routines.find((r) => r.id === p.rot[n % p.rot.length]), next, behind, lastMissed: missed[missed.length - 1] || null, week, finished: n >= p.total };
}

function renderNext() {
  const P = planState();
  if (!P) return '';
  if (P.finished) return `<div class="card pad next-card"><b>¡Terminaste las ${P.total} sesiones del plan ${esc(G.plan.name)}!</b><p class="muted small">Pídele a tu amigo la siguiente fase o sigue repitiendo las rutinas con la doble progresión.</p></div>`;
  const r = P.routine;
  return `<div class="card next-card">
      <small>Próxima sesión · ${P.n + 1} de ${P.total} · semana ${P.week} de 9</small>
      <b>${esc(r?.name || '')}</b>
      <span>${P.next === todayISO() ? 'Hoy' : esc(dayLbl(P.next)[0].toUpperCase() + dayLbl(P.next).slice(1))} · ${esc(G.plan.name)} · nivel ${esc(G.plan.level)}</span>
      <button type="button" class="btn primary" data-start="${esc(r?.id || '')}">Empezar ${esc((r?.name || '').split(' · ')[0])}</button>
      ${P.behind && P.lastMissed ? `<p class="late">¿Ya entrenaste ${esc(dayLbl(P.lastMissed))}? <button type="button" class="link small" data-late="${esc(r?.id || '')}" data-date="${P.lastMissed}">Regístralo con esa fecha</button></p>` : ''}
    </div>`;
}

function renderRules() {
  return `<h2>Cuida tu espalda</h2>
    <div class="card pad rules-card">
      <details><summary>Las 6 reglas del plan</summary><ol>${BACK_RULES.map(([t, d]) => `<li><b>${esc(t)}.</b> ${esc(d)}</li>`).join('')}</ol></details>
      <details><summary>¿Qué es "te sobran 3"?</summary><p>Al terminar la serie, con buena técnica, podrías haber hecho unas 3 repeticiones más. Si te sobran más, sube el peso; si no llegas, bájalo.</p></details>
      <details><summary>Tu nivel: Base</summary><p>Primero aprende cada movimiento; sube repeticiones antes que peso. Comer suficiente, con algo de proteína en cada comida, y dormir bien cuentan tanto como el gimnasio.</p></details>
      <details><summary>Turnos con tu equipo</summary><p>Una persona hace su serie y las otras dos descansan (sale solo entre 90 s y 2 min). Orden: Darlin, Alison, Luis. Cada quien cambia el pin a su peso.</p></details>
      <p class="muted small">Plan orientativo; no sustituye la valoración de un profesional. Si una máquina no existe en tu gym, usa la versión sentada o apoyada más parecida.</p>
    </div>`;
}

/* ---------------- Vista ---------------- */

function ring(done, total) {
  const r = 26, c = 2 * Math.PI * r, p = total ? Math.min(1, done / total) : 0;
  return `<svg class="g-ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${r}" class="ring-bg"/><circle cx="32" cy="32" r="${r}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}"/></svg>`;
}

function renderHero() {
  const goal = G.goals.days || 3;
  const done = weekDays();
  let streak = 0; // semanas seguidas cumpliendo la meta (sin contar la actual si aún no termina)
  for (let i = 1; i < 52; i++) { if (weekDays(addDays(todayISO(), -7 * i)) >= goal) streak++; else break; }
  if (done >= goal) streak++;
  const last = G.sessions.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  const h = G.health[todayISO()];
  const lead = done >= goal ? '¡Meta de la semana cumplida!' : done ? `Vas ${done} de ${goal} esta semana` : `Meta: ${goal} días esta semana`;
  return `<section class="hero gym-hero" data-photo-card>
      <span class="shine"></span><span class="moon">${icon('ejercicio')}</span>
      <div class="k">Esta semana</div>
      <div class="gh-main"><div class="gh-ring">${ring(done, goal)}<span>${done}/${goal}</span></div>
        <div><b>${esc(lead)}</b><small>${last ? `Último: ${esc(last.name)} · ${esc(dayLbl(last.date))}` : 'Toca una rutina para empezar'}</small>
        ${streak ? `<small>${streak} semana${streak === 1 ? '' : 's'} seguida${streak === 1 ? '' : 's'} ✦</small>` : ''}</div></div>
      ${h ? `<div class="meta"><span>Hoy: ${[h.pasos ? `${Math.round(h.pasos).toLocaleString('es-MX')} pasos` : '', h.energia ? `${Math.round(h.energia)} kcal activas` : '', h.ejercicio ? `${Math.round(h.ejercicio)} min de ejercicio` : ''].filter(Boolean).join(' · ')}</span></div>` : ''}
    </section>`;
}

function renderTrain() {
  return `<h2>Entrenar</h2>
    ${renderNext()}
    <div class="routines">${G.routines.map((r, i) => {
      const last = G.sessions.filter((s) => s.routineId === r.id).sort((a, b) => b.date.localeCompare(a.date))[0];
      return `<button type="button" class="routine" data-start="${esc(r.id)}" style="--i:${i}">
        <b>${esc(r.name)}</b><small>${r.ex.length} ejercicios${last ? ` · ${esc(dayLbl(last.date))}` : ''}</small><span class="go">Empezar ›</span></button>`;
    }).join('')}
      <button type="button" class="routine free" data-start="" style="--i:${G.routines.length}"><b>Entreno libre</b><small>Eliges los ejercicios</small><span class="go">Empezar ›</span></button>
    </div>
    <button type="button" class="link small" id="editRoutines">Editar rutinas y ejercicios</button>`;
}

function renderHistory() {
  const list = G.sessions.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 6);
  if (!list.length) return '';
  return `<h2>Tus entrenos</h2><div class="hist">${list.map((s, i) => {
    const n = Object.keys(s.sets || {}).length;
    const vol = Object.values(s.sets || {}).flat().reduce((a, x) => a + (x.w || 0) * (x.r || 0), 0);
    return `<button type="button" class="hrow" data-session="${esc(s.id)}" style="--i:${i}"><span class="hd">${esc(dayLbl(s.date))}</span>
      <span class="what"><b>${esc(s.name)}</b><small>${n} ejercicio${n === 1 ? '' : 's'}${vol ? ` · ${Math.round(vol).toLocaleString('es-MX')} kg levantados` : ''}${s.prs ? ` · ${s.prs} récord${s.prs === 1 ? '' : 's'} ✦` : ''}</small></span></button>`;
  }).join('')}</div>`;
}

function renderProgress() {
  const withData = G.exercises.filter((x) => x.kind === 'peso' && G.sessions.some((s) => s.sets?.[x.id]?.some((y) => y.w)));
  if (!withData.length) return `<h2>Progreso</h2><div class="card pad"><p class="muted small">Cuando registres tus primeros entrenos, aquí verás cómo suben tus pesos por ejercicio y tus récords.</p></div>`;
  if (!ui.prog || !withData.some((x) => x.id === ui.prog)) ui.prog = withData[0].id;
  const ex = exById(ui.prog);
  const pts = G.sessions.filter((s) => s.sets?.[ex.id]?.some((y) => y.w)).sort((a, b) => a.date.localeCompare(b.date)).slice(-10)
    .map((s) => { const top = s.sets[ex.id].reduce((a, y) => (e1rm(y) > e1rm(a) ? y : a)); return { d: s.date, w: top.w, r: top.r }; });
  const max = Math.max(...pts.map((p) => p.w)), min = Math.min(...pts.map((p) => p.w));
  const diff = pts[pts.length - 1].w - pts[0].w;
  const best = bestOf(ex.id);
  const sug = suggestion(ex, lastSets(ex.id), target(G.routines.find((r) => r.ex.includes(ex.id)), ex.id));
  return `<h2>Progreso</h2>
    <div class="chips prog-chips">${withData.map((x) => `<button type="button" class="chip" data-prog="${esc(x.id)}" aria-pressed="${x.id === ex.id}">${esc(x.name)}</button>`).join('')}</div>
    <div class="card pad prog-card">
      <div class="pg-top"><div><small>Récord</small><b>${kg(best.w)} × ${best.r}</b></div>
        <div><small>Desde que empezaste</small><b class="${diff > 0 ? 'up' : ''}">${diff > 0 ? '+' : ''}${kg(diff)}</b></div></div>
      <div class="pg-bars">${pts.map((p) => `<div class="pg"><span class="pg-col"><i style="height:${max === min ? 70 : 25 + (p.w - min) / (max - min) * 75}%"></i></span><b>${p.w}</b><small>${esc(dayLbl(p.d))}</small></div>`).join('')}</div>
      ${sug ? `<p class="pg-sug">${icon('trofeo', 'mini')}<span>Próxima vez: ${esc(sug.txt)}.</span></p>` : ''}
    </div>`;
}

function weightTrend() {
  const ks = Object.keys(G.body).filter((d) => G.body[d].weight).sort();
  return ks.map((d) => ({ d, w: G.body[d].weight }));
}

function renderBody() {
  const pts = weightTrend().slice(-12);
  const last = pts[pts.length - 1];
  const goal = G.goals.weight;
  let line = 'Anota tu peso de vez en cuando (mejor en la mañana) o tráelo de tu báscula con el atajo.';
  if (last) {
    const first = weightTrend().find((p) => p.d >= addDays(todayISO(), -30)) || pts[0];
    const ch = Math.round((last.w - first.w) * 10) / 10;
    line = `${ch ? `${ch > 0 ? '+' : ''}${ch} kg en el último mes` : 'Estable este mes'}${goal ? ` · te faltan ${kg(Math.abs(Math.round((goal - last.w) * 10) / 10))} para tu meta de ${kg(goal)}` : ''}.`;
  }
  const max = pts.length ? Math.max(...pts.map((p) => p.w), goal || 0) : 0, min = pts.length ? Math.min(...pts.map((p) => p.w), goal || 999) : 0;
  return `<h2>Peso</h2>
    <div class="card pad body-card">
      <div class="pg-top"><div><small>Último</small><b>${last ? kg(last.w) : '—'}</b>${last ? `<small>${esc(dayLbl(last.d))}</small>` : ''}</div>
        <button type="button" class="btn small" id="addWeight">+ Anotar peso</button></div>
      ${pts.length > 1 ? `<div class="wline">${pts.map((p) => `<i style="bottom:${max === min ? 50 : (p.w - min) / (max - min) * 85 + 5}%;left:${pts.length === 1 ? 50 : pts.indexOf(p) / (pts.length - 1) * 100}%" title="${p.w} kg"></i>`).join('')}
        ${goal && max !== min ? `<span class="wgoal" style="bottom:${(goal - min) / (max - min) * 85 + 5}%">meta</span>` : ''}</div>` : ''}
      <p class="muted small">${esc(line)}</p>
    </div>`;
}

function foodDay(d = todayISO()) {
  const f = G.food[d] || { items: [] };
  const h = G.health[d] || {};
  const kcal = f.items.reduce((a, x) => a + (x.kcal || 0), 0) || 0;
  const prot = f.items.reduce((a, x) => a + (x.protein || 0), 0) || 0;
  // Si usas una app de comida que guarda en Salud, tomamos lo mayor (para no contar doble).
  return { items: f.items, kcal: Math.max(kcal, h.kcal || 0), protein: Math.max(prot, h.proteina || 0), fromHealth: (h.kcal || 0) > kcal };
}
function bar(v, max) { return `<div class="g-track"><div class="g-fill ${v > max * 1.1 ? 'over' : ''}" style="width:${max ? Math.min(100, v / max * 100) : 0}%"></div></div>`; }

function renderFood() {
  const f = foodDay();
  const g = G.goals;
  return `<h2>Comida</h2>
    <div class="card pad food-card">
      <div class="fd-grid">
        <div><small>Calorías</small><b>${Math.round(f.kcal)}</b>${g.kcal ? `${bar(f.kcal, g.kcal)}<small class="lim">Meta: ${g.kcal}</small>` : '<small class="lim">Sin meta</small>'}</div>
        <div><small>Proteína</small><b>${Math.round(f.protein)} g</b>${g.protein ? `${bar(f.protein, g.protein)}<small class="lim">Meta: ${g.protein} g</small>` : '<small class="lim">Sin meta</small>'}</div>
      </div>
      ${f.items.length ? `<div class="fd-list">${f.items.map((x) => `<button type="button" class="fd-row" data-food="${esc(x.id)}"><span>${esc(x.name || 'Comida')}</span><small>${x.kcal ? `${x.kcal} kcal` : ''}${x.kcal && x.protein ? ' · ' : ''}${x.protein ? `${x.protein} g prot` : ''}</small></button>`).join('')}</div>` : ''}
      ${f.fromHealth ? '<p class="muted small">Las calorías vienen de la app Salud.</p>' : ''}
      <div class="fd-quick">${quickFoods().map((q) => `<button type="button" class="chip" data-qfood="${esc(q.name)}">${esc(q.name)}</button>`).join('')}</div>
      <button type="button" class="btn" id="addFood">+ Anotar comida</button>
    </div>`;
}
// Tus comidas más repetidas, para anotarlas de un toque.
function quickFoods() {
  const c = {};
  for (const d of Object.values(G.food)) for (const x of d.items || []) if (x.name) c[x.name] = { ...x, n: (c[x.name]?.n || 0) + 1 };
  return Object.values(c).sort((a, b) => b.n - a.n).slice(0, 6);
}

function renderGoals() {
  const g = G.goals;
  const w = weightTrend().pop()?.w;
  return `<h2>Metas</h2>
    <div class="card pad goals-card">
      <div class="label">Días de gym por semana</div>
      <div class="chips" id="goalDays">${[2, 3, 4, 5, 6].map((n) => `<button type="button" class="chip" data-gdays="${n}" aria-pressed="${g.days === n}">${n}</button>`).join('')}</div>
      <div class="three">
        <div class="field"><label class="label" for="gWeight">Peso meta (kg)</label><input id="gWeight" inputmode="decimal" value="${g.weight ?? ''}" placeholder="—"></div>
        <div class="field"><label class="label" for="gKcal">Calorías/día</label><input id="gKcal" inputmode="numeric" value="${g.kcal ?? ''}" placeholder="—"></div>
        <div class="field"><label class="label" for="gProt">Proteína (g)</label><input id="gProt" inputmode="numeric" value="${g.protein ?? ''}" placeholder="—"></div>
      </div>
      ${w && !g.protein ? `<button type="button" class="link small" id="protSuggest">Sugerencia: ${Math.round(w * 1.6)} g de proteína (1.6 g por kg, común para ganar músculo)</button>` : ''}
      <p class="muted small">Las calorías dependen de si quieres bajar grasa, mantenerte o ganar músculo. Si tienes nutrióloga, usa lo que te indique.</p>
    </div>`;
}

function renderConnect() {
  const at = G.healthAt ? new Date(G.healthAt) : null;
  return `<h2>Apple Watch y Salud</h2>
    <div class="card pad conn-card">
      <p>${at ? `Última vez: ${esc(dayLbl(isoOf(at)))}, ${at.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })}.` : 'Trae pasos, calorías activas, minutos de ejercicio, peso y comida de la app Salud.'}</p>
      <button type="button" class="btn primary" id="pasteHealth">Pegar de mis atajos</button>
      <button type="button" class="link small" id="healthHelp">¿Cómo lo agrego a mi atajo?</button>
    </div>`;
}

function render() {
  $('#view').innerHTML = [renderHero(), renderTrain(), renderProgress(), renderHistory(), renderFood(), renderBody(), renderGoals(), renderRules(), renderConnect()].join('');
  applyPhoto();
}

/* ---------------- Entreno ---------------- */

function freshSets(ex, t) {
  if (ex.kind === 'cardio') return [{ m: 20, done: false }];
  return Array.from({ length: t.sets }, () => ({ w: null, r: t.lo, done: false }));
}
const checklist = (title, list, id) => `<details class="chk"><summary>${title}</summary>${list.map((x, i) => `<label><input type="checkbox" data-chk="${id}-${i}"> ${esc(x)}</label>`).join('')}</details>`;

function sessionSheet(routineId, sessionId = null, onDate = null) {
  const old = sessionId ? G.sessions.find((s) => s.id === sessionId) : null;
  const routine = G.routines.find((r) => r.id === (old?.routineId ?? routineId));
  const date = old?.date || onDate || todayISO();
  const st = { date, ex: old ? Object.keys(old.sets) : (routine?.ex.slice() || []), sets: {} };
  for (const id of st.ex) {
    const ex = exById(id); if (!ex) continue;
    if (old) { st.sets[id] = old.sets[id].map((s) => ({ ...s })); continue; }
    const last = lastSets(id, date);
    const t = target(routine, id);
    const sug = suggestion(ex, last, t);
    st.sets[id] = last ? last.sets.map((s) => {
      const isTop = s.w && sug && s.w === Math.max(...last.sets.map((y) => y.w || 0));
      return { ...s, w: isTop ? sug.w : s.w, r: isTop && sug.r ? sug.r : s.r, done: false };
    }) : freshSets(ex, t);
  }
  const sheet = openSheet(`
    <div class="ss-head"><h3>${esc(old?.name || routine?.name || 'Entreno libre')}</h3>
      <input type="date" id="sDate" value="${date}" max="${todayISO()}" aria-label="Día"></div>
    <p class="muted small">Ya puse lo de la vez pasada (con la sugerencia para progresar). Cambia lo que haya sido distinto y marca ✓ cada serie que hagas: solo se guardan las marcadas.</p>
    ${old ? '' : checklist('Calentamiento · 10 min', WARMUP, 'w')}
    <div id="sEx"></div>
    ${old ? '' : checklist('Vuelta a la calma · 5 min', COOLDOWN, 'c')}
    <details class="add-ex"><summary>+ Agregar ejercicio</summary><div class="chips" id="sAdd"></div></details>
    <button type="button" class="btn primary" id="sSave">${old ? 'Guardar cambios' : 'Terminar entreno'}</button>
    ${old ? '<button type="button" class="btn danger" id="sDel">Eliminar entreno</button>' : ''}`);
  const paint = () => {
    $('#sEx', sheet).innerHTML = st.ex.map((id) => {
      const ex = exById(id); if (!ex) return '';
      const last = old ? null : lastSets(id, st.date);
      const t = target(routine, id);
      const sug = old ? null : suggestion(ex, last, t);
      const rows = st.sets[id].map((s, i) => ex.kind === 'cardio'
        ? `<div class="set" data-ex="${id}" data-i="${i}"><span class="n">${i + 1}</span><input data-f="m" inputmode="numeric" value="${s.m ?? ''}" placeholder="min"><span class="u">min</span><button type="button" class="tick ${s.done ? 'on' : ''}" data-tick>✓</button></div>`
        : `<div class="set" data-ex="${id}" data-i="${i}"><span class="n">${i + 1}</span>${ex.kind === 'peso' ? `<input data-f="w" inputmode="decimal" value="${s.w ?? ''}" placeholder="kg"><span class="u">kg ×</span>` : ''}<input data-f="r" inputmode="numeric" value="${s.r ?? ''}" placeholder="${ex.kind === 'tiempo' ? 's' : 'reps'}"><span class="u">${ex.kind === 'tiempo' ? 's' : 'reps'}</span><button type="button" class="tick ${s.done ? 'on' : ''}" data-tick>✓</button></div>`).join('');
      return `<div class="ex-card"><div class="ex-top"><b>${esc(ex.name)}</b><button type="button" class="x" data-rmex="${id}" aria-label="Quitar">×</button></div>
        ${ex.kind !== 'cardio' ? `<small class="goal">Meta: ${t.sets} series × ${t.lo}–${t.hi}${ex.kind === 'tiempo' ? ' s' : ''} · te sobran ${t.rir}</small>` : ''}
        ${ex.avoid ? '<small class="warn">Fuera de tu plan: cuida la espalda.</small>' : ''}
        ${ex.tip ? `<small class="muted">${esc(ex.tip)}</small>` : ''}
        ${last ? `<small class="muted">La vez pasada (${esc(dayLbl(last.date))}): ${esc(setsTxt(ex, last.sets))}</small>` : `<small class="muted">Primera vez: técnica primero. Elige un peso con el que hagas ${t.lo} y te sobren unas ${t.rir}.</small>`}
        ${sug ? `<small class="sug">✦ ${esc(sug.txt)}</small>` : ''}
        ${rows}<div class="ex-btns"><button type="button" class="link small" data-addset="${id}">+ serie</button>${st.sets[id].length > 1 ? `<button type="button" class="link small" data-rmset="${id}">− serie</button>` : ''}</div></div>`;
    }).join('') || '<p class="muted">Agrega ejercicios abajo.</p>';
    const groups = {};
    for (const x of G.exercises) if (!st.ex.includes(x.id) && !x.avoid) (groups[x.group] = groups[x.group] || []).push(x);
    $('#sAdd', sheet).innerHTML = Object.entries(groups).map(([g, l]) => `<div class="label">${esc(g)}</div>${l.map((x) => `<button type="button" class="chip" data-addex="${x.id}">${esc(x.name)}</button>`).join('')}`).join('');
  };
  paint();
  sheet.addEventListener('input', (e) => {
    const row = e.target.closest('.set'); if (!row) { if (e.target.id === 'sDate') st.date = e.target.value || todayISO(); return; }
    st.sets[row.dataset.ex][+row.dataset.i][e.target.dataset.f] = num(e.target.value);
  });
  sheet.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tick]');
    if (t) { const row = t.closest('.set'); const s = st.sets[row.dataset.ex][+row.dataset.i]; s.done = !s.done; t.classList.toggle('on', s.done); if (s.done) replay(t, 'just'); return; }
    const as = e.target.closest('[data-addset]'); if (as) { const l = st.sets[as.dataset.addset]; l.push({ ...(l[l.length - 1] || {}), done: false }); paint(); return; }
    const rs = e.target.closest('[data-rmset]'); if (rs) { st.sets[rs.dataset.rmset].pop(); paint(); return; }
    const rx = e.target.closest('[data-rmex]'); if (rx) { st.ex = st.ex.filter((x) => x !== rx.dataset.rmex); delete st.sets[rx.dataset.rmex]; paint(); return; }
    const ax = e.target.closest('[data-addex]');
    if (ax) {
      const ex = exById(ax.dataset.addex); const last = lastSets(ex.id, st.date);
      st.ex.push(ex.id);
      st.sets[ex.id] = last ? last.sets.map((s) => ({ ...s, done: false })) : freshSets(ex, target(routine, ex.id));
      paint(); return;
    }
    if (e.target.closest('#sDel') && confirm('¿Eliminar este entreno?')) {
      G.sessions = G.sessions.filter((s) => s.id !== old.id); store.save(); closeSheet(); render(); return;
    }
    if (e.target.closest('#sSave')) saveSession(st, routine, old);
  });
}

function saveSession(st, routine, old) {
  const day = $('#sDate')?.value || st.date;
  if (day > todayISO()) { toast('Ese día todavía no llega'); return; }
  const sets = {};
  // Si marcaste series con ✓, guardo solo esas; si no marcaste ninguna, guardo todas las que tengan datos.
  const marked = st.ex.some((id) => st.sets[id]?.some((s) => s.done));
  for (const id of st.ex) {
    const ex = exById(id);
    const keep = st.sets[id].filter((s) => (!marked || s.done) && (ex.kind === 'cardio' ? s.m : s.r))
      .map((s) => (ex.kind === 'cardio' ? { m: s.m } : ex.kind === 'peso' ? { w: s.w || null, r: s.r } : { r: s.r }));
    if (keep.length) sets[id] = keep;
  }
  if (!Object.keys(sets).length) { toast('Anota al menos una serie'); return; }
  const prs = [];
  for (const [id, list] of Object.entries(sets)) {
    const ex = exById(id); if (ex.kind !== 'peso') continue;
    const prev = bestOf(id, day);
    const top = list.reduce((a, s) => (e1rm(s) > e1rm(a) ? s : a));
    if (prev && top.w && e1rm(top) > e1rm(prev) + 0.01) prs.push(`${ex.name}: ${top.w} kg × ${top.r}`);
  }
  if (old) Object.assign(old, { date: day, sets, prs: prs.length || old.prs || 0 });
  else G.sessions.push({ id: uid(), date: day, routineId: routine?.id || null, name: routine?.name || 'Entreno libre', sets, prs: prs.length });
  store.save(); closeSheet(); render();
  if (old) { toast('Guardado ✓'); return; }
  const done = weekDays(day), goal = G.goals.days;
  if (prs.length) celebrate('trofeo', prs.length === 1 ? '¡Nuevo récord!' : `¡${prs.length} récords nuevos!`, prs.slice(0, 2).join(' · '), true);
  else celebrate('ejercicio', '¡Entreno registrado!', done >= goal ? `Cumpliste tu meta: ${done} de ${goal} esta semana` : `Llevas ${done} de ${goal} esta semana`, done === goal);
}

/* ---------------- Rutinas ---------------- */

function routinesSheet() {
  const sheet = openSheet(`<h3>Rutinas</h3>
    <div id="rList"></div>
    <button type="button" class="btn" id="rNew">+ Nueva rutina</button>
    <button type="button" class="btn" id="exNew">+ Nuevo ejercicio</button>`);
  const paint = () => {
    $('#rList', sheet).innerHTML = G.routines.map((r) => `<button type="button" class="cat-row" data-redit="${esc(r.id)}"><span><b>${esc(r.name)}</b><small>${r.ex.map((id) => exById(id)?.name).filter(Boolean).join(', ')}</small></span><em>Editar</em></button>`).join('');
  };
  paint();
  sheet.addEventListener('click', (e) => {
    const r = e.target.closest('[data-redit]'); if (r) { closeSheet(); setTimeout(() => routineSheet(r.dataset.redit), 250); return; }
    if (e.target.closest('#rNew')) { closeSheet(); setTimeout(() => routineSheet(null), 250); return; }
    if (e.target.closest('#exNew')) { closeSheet(); setTimeout(exerciseSheet, 250); }
  });
}

function routineSheet(id) {
  const r = id ? G.routines.find((x) => x.id === id) : null;
  const st = { ex: r ? r.ex.slice() : [] };
  const sheet = openSheet(`<h3>${r ? 'Editar rutina' : 'Nueva rutina'}</h3>
    <div class="field"><label class="label" for="rName">Nombre</label><input id="rName" value="${esc(r?.name || '')}" placeholder="Ej. Glúteo lunes" autocomplete="off"></div>
    <div class="label">Ejercicios (en orden)</div><div id="rEx"></div>
    <button type="button" class="btn primary" id="rSave">Guardar</button>
    ${r ? '<button type="button" class="btn danger" id="rDel">Eliminar rutina</button>' : ''}`);
  const paint = () => {
    const groups = {};
    for (const x of G.exercises) if (!x.avoid || st.ex.includes(x.id)) (groups[x.group] = groups[x.group] || []).push(x);
    $('#rEx', sheet).innerHTML = Object.entries(groups).map(([g, l]) => `<div class="label sub">${esc(g)}</div><div class="chips">${l.map((x) => {
      const pos = st.ex.indexOf(x.id);
      return `<button type="button" class="chip" data-tog="${x.id}" aria-pressed="${pos >= 0}">${pos >= 0 ? `${pos + 1}. ` : ''}${esc(x.name)}</button>`;
    }).join('')}</div>`).join('');
  };
  paint();
  sheet.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tog]');
    if (t) { const i = st.ex.indexOf(t.dataset.tog); if (i >= 0) st.ex.splice(i, 1); else st.ex.push(t.dataset.tog); paint(); return; }
    if (e.target.closest('#rDel') && confirm('¿Eliminar esta rutina? Tus entrenos se quedan.')) {
      G.routines = G.routines.filter((x) => x.id !== r.id); store.save(); closeSheet(); render(); return;
    }
    if (e.target.closest('#rSave')) {
      const name = $('#rName', sheet).value.trim();
      if (!name || !st.ex.length) { toast('Ponle nombre y al menos un ejercicio'); return; }
      if (r) Object.assign(r, { name, ex: st.ex }); else G.routines.push({ id: `r-${uid()}`, name, ex: st.ex });
      store.save(); closeSheet(); render(); toast('Rutina guardada ✓');
    }
  });
}

function exerciseSheet() {
  const st = { kind: 'peso', group: 'Pierna' };
  const groups = ['Pierna', 'Glúteo', 'Tren superior', 'Core', 'Cardio'];
  const sheet = openSheet(`<h3>Nuevo ejercicio</h3>
    <div class="field"><label class="label" for="eName">Nombre</label><input id="eName" placeholder="Ej. Sentadilla búlgara" autocomplete="off"></div>
    <div class="label">Grupo</div><div class="chips" id="eGroup"></div>
    <div class="label">Se mide en</div><div class="chips" id="eKind"></div>
    <button type="button" class="btn primary" id="eSave">Guardar</button>`);
  const paint = () => {
    $('#eGroup', sheet).innerHTML = groups.map((g) => `<button type="button" class="chip" data-g="${g}" aria-pressed="${st.group === g}">${g}</button>`).join('');
    $('#eKind', sheet).innerHTML = [['peso', 'Peso y repeticiones'], ['tiempo', 'Segundos'], ['cardio', 'Minutos']].map(([k, n]) => `<button type="button" class="chip" data-k="${k}" aria-pressed="${st.kind === k}">${n}</button>`).join('');
  };
  paint();
  sheet.addEventListener('click', (e) => {
    const g = e.target.closest('[data-g]'); if (g) { st.group = g.dataset.g; if (st.group === 'Cardio') st.kind = 'cardio'; paint(); return; }
    const k = e.target.closest('[data-k]'); if (k) { st.kind = k.dataset.k; paint(); return; }
    if (e.target.closest('#eSave')) {
      const name = $('#eName', sheet).value.trim(); if (!name) { toast('Escribe un nombre'); return; }
      G.exercises.push({ id: `e-${uid()}`, name, group: st.group, kind: st.kind });
      store.save(); closeSheet(); toast('Ejercicio agregado ✓'); render();
    }
  });
}

/* ---------------- Peso, comida y metas ---------------- */

function weightSheet() {
  const last = weightTrend().pop();
  const sheet = openSheet(`<h3>Tu peso</h3>
    <div class="two"><div class="field"><label class="label" for="wVal">Kg</label><input id="wVal" inputmode="decimal" value="${last ? last.w : ''}" placeholder="0.0"></div>
    <div class="field"><label class="label" for="wDate">Día</label><input id="wDate" type="date" value="${todayISO()}" max="${todayISO()}"></div></div>
    <p class="muted small">Tip: pésate a la misma hora (en la mañana) y fíjate en la tendencia, no en un solo día.</p>
    <button type="button" class="btn primary" id="wSave">Guardar</button>`);
  sheet.addEventListener('click', (e) => {
    if (!e.target.closest('#wSave')) return;
    const w = num($('#wVal', sheet).value); const d = $('#wDate', sheet).value || todayISO();
    if (!w || w < 25 || w > 300) { toast('Revisa el peso'); return; }
    G.body[d] = { ...(G.body[d] || {}), weight: Math.round(w * 10) / 10 };
    store.save(); closeSheet(); render(); toast('Peso guardado ✓');
  });
}

function foodSheet(id = null, preset = null) {
  const d = todayISO();
  const x = id ? (G.food[d]?.items || []).find((y) => y.id === id) : preset;
  const sheet = openSheet(`<h3>${id ? 'Editar comida' : 'Anotar comida'}</h3>
    <div class="field"><label class="label" for="fName">¿Qué comiste?</label><input id="fName" value="${esc(x?.name || '')}" placeholder="Ej. Pollo con arroz, licuado de proteína" autocomplete="off"></div>
    <div class="two"><div class="field"><label class="label" for="fKcal">Calorías (opcional)</label><input id="fKcal" inputmode="numeric" value="${x?.kcal ?? ''}" placeholder="kcal"></div>
    <div class="field"><label class="label" for="fProt">Proteína (g, opcional)</label><input id="fProt" inputmode="numeric" value="${x?.protein ?? ''}" placeholder="g"></div></div>
    <p class="muted small">Con aproximado basta. Lo que repitas se queda como botón para anotarlo de un toque.</p>
    <button type="button" class="btn primary" id="fSave">Guardar</button>
    ${id ? '<button type="button" class="btn danger" id="fDel">Eliminar</button>' : ''}`);
  sheet.addEventListener('click', (e) => {
    const day = (G.food[d] = G.food[d] || { items: [] });
    if (e.target.closest('#fDel')) { day.items = day.items.filter((y) => y.id !== id); store.save(); closeSheet(); render(); return; }
    if (!e.target.closest('#fSave')) return;
    const item = { name: $('#fName', sheet).value.trim(), kcal: num($('#fKcal', sheet).value), protein: num($('#fProt', sheet).value) };
    if (!item.name && !item.kcal && !item.protein) { toast('Escribe algo'); return; }
    if (id) Object.assign(day.items.find((y) => y.id === id), item); else day.items.push({ id: uid(), at: Date.now(), ...item });
    store.save(); closeSheet(); render(); toast('Anotado ✓');
  });
}

function healthHelp() {
  openSheet(`<h3>Traer datos de Salud</h3>
    <p>Agrégalo al mismo atajo que ya usas para tu sueño y agenda. Para cada dato que quieras (pasos, energía activa, minutos de ejercicio, peso, energía consumida, proteína):</p>
    <ol class="steps-list">
      <li>Agrega la acción <b>Buscar muestras de salud</b>. Filtro: <b>Tipo</b> es <i>Pasos</i> (o el dato que quieras) y <b>Fecha de inicio</b> está en los <b>últimos 7 días</b>. Si aparece <b>Agrupar por</b>, elige <b>Día</b>.</li>
      <li>Agrega <b>Repetir con cada elemento</b> y adentro un <b>Texto</b> así:<br><code>salud;pasos;</code>[Fecha de inicio]<code>;</code>[Valor]<br>(cambia <i>pasos</i> por <i>energia</i>, <i>ejercicio</i>, <i>peso</i>, <i>kcal</i> o <i>proteina</i>).</li>
      <li>Ese resultado agrégalo al texto que tu atajo ya copia al final.</li>
    </ol>
    <p class="muted small">Los nombres de las acciones pueden cambiar un poco según tu iOS. Después de correr el atajo, abre Mi cielo y toca <b>Pegar de mis atajos</b> (aquí o en Hoy).</p>
    <p class="muted small">Las series del gym (peso y repeticiones) no las guarda el Apple Watch, por eso se anotan aquí, ya con lo de la vez pasada escrito.</p>`);
}

async function pasteHealth() {
  let text = '';
  try { text = await navigator.clipboard.readText(); } catch (e) { toast('No pude leer lo copiado. Permite pegar e inténtalo otra vez.'); return; }
  const r = importEverything(text);
  Object.assign(G, JSON.parse(localStorage.getItem('gym.v1')));
  render();
  const bits = [r.healthDays && `${r.healthDays} día${r.healthDays === 1 ? '' : 's'} de Salud`, r.nights && `${r.nights} noche${r.nights === 1 ? '' : 's'}`, r.events && `${r.events} evento${r.events === 1 ? '' : 's'}`].filter(Boolean);
  toast(bits.length ? `Listo: ${bits.join(' · ')} ✓` : 'No encontré datos de Salud en lo copiado');
}

/* ---------------- Eventos ---------------- */

function saveGoal(el) {
  const map = { gWeight: 'weight', gKcal: 'kcal', gProt: 'protein' };
  if (!map[el.id]) return;
  G.goals[map[el.id]] = num(el.value);
  store.save();
}

function bind() {
  $('#add').addEventListener('click', () => {
    const next = G.routines[0];
    // Sugiere la rutina que hace más tiempo no haces.
    const pick = G.routines.slice().sort((a, b) => {
      const la = G.sessions.filter((s) => s.routineId === a.id).map((s) => s.date).sort().pop() || '';
      const lb = G.sessions.filter((s) => s.routineId === b.id).map((s) => s.date).sort().pop() || '';
      return la.localeCompare(lb);
    })[0] || next;
    sessionSheet(planState()?.routine?.id || pick?.id || null);
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('.sheet')) return;
    const s = e.target.closest('[data-start]'); if (s) { sessionSheet(s.dataset.start || null); return; }
    const lt = e.target.closest('[data-late]'); if (lt) { sessionSheet(lt.dataset.late, null, lt.dataset.date); return; }
    const h = e.target.closest('[data-session]'); if (h) { sessionSheet(null, h.dataset.session); return; }
    const p = e.target.closest('[data-prog]'); if (p) { ui.prog = p.dataset.prog; render(); return; }
    const gd = e.target.closest('[data-gdays]'); if (gd) { G.goals.days = +gd.dataset.gdays; store.save(); render(); return; }
    const f = e.target.closest('[data-food]'); if (f) { foodSheet(f.dataset.food); return; }
    const q = e.target.closest('[data-qfood]');
    if (q) {
      const base = quickFoods().find((x) => x.name === q.dataset.qfood); if (!base) return;
      const d = (G.food[todayISO()] = G.food[todayISO()] || { items: [] });
      d.items.push({ id: uid(), at: Date.now(), name: base.name, kcal: base.kcal, protein: base.protein });
      store.save(); render(); toast(`${base.name} ✓`); return;
    }
    if (e.target.closest('#addFood')) { foodSheet(); return; }
    if (e.target.closest('#addWeight')) { weightSheet(); return; }
    if (e.target.closest('#editRoutines')) { routinesSheet(); return; }
    if (e.target.closest('#pasteHealth')) { pasteHealth(); return; }
    if (e.target.closest('#healthHelp')) { healthHelp(); return; }
    if (e.target.closest('#protSuggest')) { G.goals.protein = Math.round(weightTrend().pop().w * 1.6); store.save(); render(); }
  });
  document.addEventListener('change', (e) => { if (!e.target.closest('.sheet')) { saveGoal(e.target); render(); } });
}

bind();
render();
initPage();
if (new URLSearchParams(location.search).get('entrenar')) setTimeout(() => $('#add').click(), 300);
