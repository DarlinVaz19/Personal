'use strict';

/* Arreglarme: calcula hacia atrás desde la hora del evento a qué hora empezar a
   arreglarte y a qué hora salir, según el lugar, la vestimenta, lo que necesitas
   hacer y el trayecto. Los planes guardados aparecen en la Agenda. */

const DEFAULT_TIMES = {
  ducha: 15, cabello: 35, peinar: 10, peinado: 30, maqLigero: 10, maqCompleto: 30,
  planchar: 10, desayunar: 15, gatos: 5, bolsa: 5,
  vDeportivo: 10, vCasual: 15, vTrabajo: 20, vArreglado: 30, vFormal: 45,
};

const store = createStore('arreglo.v1', () => ({ plans: [], times: { ...DEFAULT_TIMES }, last: null }));
store.data.times = { ...DEFAULT_TIMES, ...(store.data.times || {}) };
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } };

const PLACES = [
  { id: 'trabajo', name: 'Trabajo', icon: 'trabajo', dress: 'trabajo', early: 5 },
  { id: 'medico', name: 'Consulta médica', icon: 'salud', dress: 'casual', early: 10 },
  { id: 'evento', name: 'Cena o evento', icon: 'comida', dress: 'arreglado', early: 0 },
  { id: 'gala', name: 'Boda o gala', icon: 'evento', dress: 'formal', early: 15 },
  { id: 'gym', name: 'Gym', icon: 'ejercicio', dress: 'deportivo', early: 5 },
  { id: 'clase', name: 'Clase o escuela', icon: 'estudiar', dress: 'casual', early: 5 },
  { id: 'cita', name: 'Cita', icon: 'aniversario', dress: 'arreglado', early: 0 },
  { id: 'otro', name: 'Otro', icon: 'otros', dress: 'casual', early: 5 },
];
const DRESS = [
  { id: 'deportivo', name: 'Deportiva', key: 'vDeportivo' },
  { id: 'casual', name: 'Casual', key: 'vCasual' },
  { id: 'trabajo', name: 'De trabajo', key: 'vTrabajo' },
  { id: 'arreglado', name: 'Arreglada', key: 'vArreglado' },
  { id: 'formal', name: 'Formal / gala', key: 'vFormal' },
];
// Orden en que se hacen los pasos.
const EXTRAS = [
  { id: 'desayunar', name: 'Desayunar o comer', icon: 'comida', key: 'desayunar' },
  { id: 'gatos', name: 'Comida de los gatos', icon: 'huella', key: 'gatos' },
  { id: 'ducha', name: 'Ducha', icon: 'ducha', key: 'ducha' },
  { id: 'cabello', name: 'Lavar y secar cabello', icon: 'secadora', key: 'cabello', excl: ['peinar'] },
  { id: 'peinar', name: 'Solo peinar', icon: 'secadora', key: 'peinar', excl: ['cabello'] },
  { id: 'peinado', name: 'Peinado elaborado', icon: 'secadora', key: 'peinado' },
  { id: 'maqLigero', name: 'Maquillaje ligero', icon: 'labial', key: 'maqLigero', excl: ['maqCompleto'] },
  { id: 'maqCompleto', name: 'Maquillaje completo', icon: 'labial', key: 'maqCompleto', excl: ['maqLigero'] },
  { id: 'planchar', name: 'Planchar ropa', icon: 'plancha', key: 'planchar' },
];
const SUGGEST = {
  trabajo: ['ducha', 'peinar', 'maqLigero'], medico: ['ducha', 'peinar'], evento: ['ducha', 'cabello', 'maqCompleto'],
  gala: ['ducha', 'cabello', 'peinado', 'maqCompleto', 'planchar'], gym: ['gatos'], clase: ['peinar'], cita: ['ducha', 'cabello', 'maqCompleto'], otro: ['peinar'],
};
const MODES = [
  { id: 'auto', name: 'Auto', icon: 'carro', kmh: 28, extra: 5, note: '+5 min para estacionar' },
  { id: 'uber', name: 'Uber / Didi', icon: 'carro', kmh: 28, extra: 8, note: '+8 min de espera' },
  { id: 'transporte', name: 'Transporte', icon: 'super', kmh: 16, extra: 10, note: '+10 min de espera y caminata' },
  { id: 'caminar', name: 'Caminando', icon: 'caminar', kmh: 4.5, extra: 0, note: '' },
];

const st = {
  title: '', date: todayISO(), time: '', place: '', placeType: 'otro', dress: 'casual', extras: new Set(['peinar']),
  mode: 'auto', km: '', min: '', early: 5, eventId: null,
};

const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const at = (date, min) => { const d = dateOf(date); d.setMinutes(min); return d; };
const clock = (d) => d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
const dur = (m) => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`; };
const round5 = (m) => Math.ceil(m / 5) * 5;

function guessPlace(title) {
  const t = (title || '').toLowerCase();
  if (/boda|gala|graduaci|xv|quince/.test(t)) return 'gala';
  if (/dra?\.?\s|doctor|consult|usg|rx|cl[ií]nica|dentista|m[eé]dic|an[aá]lisis/.test(t)) return 'medico';
  if (/cena|comida|galard|fiesta|evento|cumple|brunch|desayuno con/.test(t)) return 'evento';
  if (/gym|yoga|pilates|correr|entren/.test(t)) return 'gym';
  if (/clase|curso|escuela|examen|ingl[eé]s/.test(t)) return 'clase';
  if (/cita|date/.test(t)) return 'cita';
  if (/junta|reuni[oó]n|oficina|trabajo|expo|zoom/.test(t)) return 'trabajo';
  return 'otro';
}

function setPlaceType(id, { suggest = true } = {}) {
  st.placeType = id;
  const p = PLACES.find((x) => x.id === id);
  st.dress = p.dress;
  st.early = p.early;
  if (suggest) st.extras = new Set(SUGGEST[id] || []);
}

/* ---------------- Cálculo ---------------- */

function travelMinutes(startOfTravelMin) {
  if (st.min !== '' && Number.isFinite(Number(st.min))) return { min: Math.max(0, Math.round(Number(st.min))), how: 'los minutos que escribiste' };
  const km = parseAmount(st.km);
  if (!Number.isFinite(km) || km <= 0) return null;
  const mode = MODES.find((m) => m.id === st.mode);
  let m = (km / mode.kmh) * 60;
  // Hora pico entre semana (7:00–9:30 y 17:30–20:30): un poco más lento.
  const dow = dateOf(st.date).getDay();
  const t = startOfTravelMin;
  const rush = dow >= 1 && dow <= 5 && ((t >= 420 && t <= 570) || (t >= 1050 && t <= 1230)) && st.mode !== 'caminar';
  if (rush) m *= 1.35;
  return { min: round5(m + mode.extra), how: `${km} km en ${mode.name.toLowerCase()}${rush ? ', con hora pico' : ''}${mode.note ? `, ${mode.note}` : ''}` };
}

function computePlan() {
  if (!st.time) return null;
  const T = store.data.times;
  const eventMin = toMin(st.time);
  const arriveMin = eventMin - st.early;
  // Estimación del trayecto (se recalcula con la hora aproximada de salida).
  let tr = travelMinutes(arriveMin - 30);
  if (tr) tr = travelMinutes(arriveMin - tr.min) || tr;
  const travel = tr ? tr.min : 0;
  const leaveMin = arriveMin - travel;
  // Pasos antes de salir, en orden.
  const steps = [];
  for (const x of EXTRAS) if (st.extras.has(x.id)) steps.push({ name: x.name, icon: x.icon, min: T[x.key] });
  const dress = DRESS.find((d) => d.id === st.dress);
  steps.push({ name: `Vestirte (${dress.name.toLowerCase()})`, icon: 'ropa', min: T[dress.key] });
  steps.push({ name: 'Bolsa, llaves y últimos detalles', icon: 'bolsa', min: T.bolsa });
  const total = steps.reduce((a, s) => a + s.min, 0);
  let cursor = leaveMin - total;
  const startMin = cursor;
  for (const s of steps) { s.from = cursor; cursor += s.min; }
  return { steps, startMin, leaveMin, arriveMin, eventMin, travel, tr, total };
}

/* ---------------- Vistas ---------------- */

function renderHero() {
  const p = computePlan();
  const hero = $('#hero');
  if (!p) {
    hero.innerHTML = `<span class="moon">${icon('mod_arreglo')}</span><div class="k">¿A qué hora me arreglo?</div>
      <div class="v">Elige tu evento</div><div class="meta"><span>Toca uno de tu agenda o escribe la hora</span></div>`;
    return;
  }
  const start = at(st.date, p.startMin), leave = at(st.date, p.leaveMin);
  const diff = Math.round((start - new Date()) / 60000);
  const isToday = st.date === todayISO();
  const when = !isToday ? dateOf(st.date).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'short' })
    : diff > 0 ? `en ${dur(diff)}` : diff > -p.total ? '¡ya es hora!' : 'ya pasó';
  hero.innerHTML = `
    <span class="shine"></span>
    <span class="moon">${icon('mod_arreglo')}</span>
    <div class="k">Empieza a arreglarte</div>
    <div class="v">${esc(clock(start))}</div>
    <div class="meta"><span class="pill-when ${diff <= 0 && isToday ? 'now' : ''}">${esc(when)}</span><span>Sal a las ${esc(clock(leave))}</span></div>
    <div class="meta"><span>${esc(st.title || 'Tu evento')} · ${esc(clock(at(st.date, p.eventMin)))}</span></div>`;
}

function renderPlan() {
  const p = computePlan();
  if (!p) { $('#plan').innerHTML = '<p class="muted">Pon la hora del evento para ver tu itinerario.</p>'; $('#savePlan').hidden = true; return; }
  $('#savePlan').hidden = false;
  const row = (min, ic, text, sub, cls = '') => `
    <div class="pl-row ${cls}"><span class="pl-time">${esc(clock(at(st.date, min)))}</span><span class="pl-dot"></span>
      <span class="pl-body">${icon(ic, 'mini')}<b>${esc(text)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></div>`;
  $('#plan').innerHTML = `
    ${p.steps.map((s) => row(s.from, s.icon, s.name, `${s.min} min`)).join('')}
    ${row(p.leaveMin, 'carro', 'Sal de casa', p.tr ? `${p.travel} min de trayecto · ${p.tr.how}` : 'Agrega distancia o minutos para calcular el trayecto', 'leave')}
    ${st.early ? row(p.arriveMin, 'pin', 'Llegas', `${st.early} min antes`) : ''}
    ${row(p.eventMin, 'otros', st.title || 'Tu evento', st.place || '', 'event')}
    <p class="pl-total">Arreglarte: <b>${dur(p.total)}</b> · Trayecto: <b>${p.travel ? dur(p.travel) : '—'}</b></p>`;
}

function renderUpcoming() {
  const ag = read('agenda.v1') || {};
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const list = [...(ag.events || []), ...(ag.items || [])]
    .filter((e) => e.start && !e.allDay && (e.date > todayISO() || (e.date === todayISO() && toMin(e.start) > nowMin)) && e.date <= addDays(todayISO(), 6))
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).slice(0, 6);
  $('#upcoming').innerHTML = list.length ? list.map((e) => {
    const d = e.date === todayISO() ? 'Hoy' : e.date === addDays(todayISO(), 1) ? 'Mañana' : dateOf(e.date).toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', '');
    const t = (e.title || '').length > 26 ? e.title.slice(0, 24) + '…' : e.title;
    return `<button type="button" class="chip ev-chip" data-pick="${esc(e.id)}" aria-pressed="${st.eventId === e.id}">${esc(d)} ${esc(e.start)} · ${esc(softCase(t))}</button>`;
  }).join('') : '<span class="muted small">Tus próximos eventos de la Agenda aparecerán aquí.</span>';
}

function softCase(t) {
  const s = String(t || '');
  return s.length > 3 && s === s.toLocaleUpperCase('es-MX') ? s.toLocaleLowerCase('es-MX').replace(/^./, (c) => c.toLocaleUpperCase('es-MX')) : s;
}

function renderChoices() {
  const T = store.data.times;
  $('#places').innerHTML = PLACES.map((p) => `<button type="button" class="chip" data-place="${p.id}" aria-pressed="${st.placeType === p.id}">${icon(p.icon)}${p.name}</button>`).join('');
  $('#dress').innerHTML = DRESS.map((d) => `<button type="button" class="chip" data-dress="${d.id}" aria-pressed="${st.dress === d.id}">${icon('ropa')}${d.name}<small>${T[d.key]} min</small></button>`).join('');
  $('#extras').innerHTML = EXTRAS.map((x) => `<button type="button" class="extra" data-extra="${x.id}" aria-pressed="${st.extras.has(x.id)}">${icon(x.icon)}<span>${x.name}</span><small>${T[x.key]} min</small></button>`).join('');
  $('#modes').innerHTML = MODES.map((m) => `<button type="button" class="chip" data-mode="${m.id}" aria-pressed="${st.mode === m.id}">${icon(m.icon)}${m.name}</button>`).join('');
  $('#early').innerHTML = [0, 5, 10, 15, 20].map((n) => `<button type="button" class="chip" data-early="${n}" aria-pressed="${st.early === n}">${n ? `${n} min` : 'Justo a tiempo'}</button>`).join('');
  const p = computePlan();
  $('#travelHint').textContent = p?.tr ? `Trayecto estimado: ${p.travel} min (${p.tr.how}).` : 'Escribe los km o, mejor, los minutos que te marque Mapas con el tráfico de ese momento.';
  const mb = $('#mapsBtn');
  mb.hidden = !st.place;
  if (st.place) mb.href = `https://maps.apple.com/?daddr=${encodeURIComponent(st.place)}&dirflg=${st.mode === 'transporte' ? 'r' : st.mode === 'caminar' ? 'w' : 'd'}`;
}

function syncInputs() {
  $('#fTitle').value = st.title; $('#fDate').value = st.date; $('#fTime').value = st.time; $('#fPlace').value = st.place;
  $('#fKm').value = st.km; $('#fMin').value = st.min;
}

function render() { renderHero(); renderUpcoming(); renderChoices(); renderPlan(); }

/* ---------------- Guardar ---------------- */

function remember() {
  store.data.last = { placeType: st.placeType, dress: st.dress, extras: [...st.extras], mode: st.mode, early: st.early };
  store.save();
}

function savePlan() {
  const p = computePlan();
  if (!p) return;
  const plan = {
    id: st.eventId ? `p-${st.eventId}` : uid(), eventId: st.eventId, title: st.title || 'Tu evento', date: st.date,
    start: `${pad(Math.floor(((p.startMin % 1440) + 1440) % 1440 / 60))}:${pad(((p.startMin % 60) + 60) % 60)}`,
    leave: `${pad(Math.floor(((p.leaveMin % 1440) + 1440) % 1440 / 60))}:${pad(((p.leaveMin % 60) + 60) % 60)}`,
    eventTime: st.time, place: st.place, travel: p.travel, createdAt: Date.now(),
  };
  store.data.plans = store.data.plans.filter((x) => x.id !== plan.id && x.date >= addDays(todayISO(), -7));
  store.data.plans.push(plan);
  remember();
  celebrate('mod_arreglo', 'Guardado en tu agenda', `Arréglate a las ${clock(at(st.date, p.startMin))} · Sal a las ${clock(at(st.date, p.leaveMin))}`, true);
}

function timesSheet() {
  const T = store.data.times;
  const rows = [
    ...EXTRAS.map((x) => [x.key, x.name]),
    ...DRESS.map((d) => [d.key, `Vestirte: ${d.name.toLowerCase()}`]),
    ['bolsa', 'Bolsa, llaves y detalles'],
  ];
  const sheet = openSheet(`
    <h3>Mis tiempos</h3>
    <p class="muted small">¿Cuántos minutos te toma cada cosa? Ajústalos y el cálculo se vuelve a tu medida.</p>
    <div class="times">${rows.map(([k, n]) => `<label class="time-row"><span>${esc(n)}</span><input type="number" inputmode="numeric" min="0" max="240" data-k="${k}" value="${T[k]}"><em>min</em></label>`).join('')}</div>
    <button type="button" class="btn primary" id="saveTimes">Guardar</button>
    <button type="button" class="btn" id="resetTimes">Volver a los tiempos sugeridos</button>`);
  sheet.addEventListener('click', (e) => {
    if (e.target.closest('#saveTimes')) {
      for (const inp of $$('[data-k]', sheet)) { const v = parseInt(inp.value, 10); if (Number.isFinite(v) && v >= 0) T[inp.dataset.k] = Math.min(240, v); }
      store.save(); closeSheet(); render(); toast('Tiempos guardados');
    }
    if (e.target.closest('#resetTimes')) { store.data.times = { ...DEFAULT_TIMES }; store.save(); closeSheet(); render(); toast('Tiempos sugeridos'); }
  });
}

/* ---------------- Eventos ---------------- */

function pickEvent(id) {
  const ag = read('agenda.v1') || {};
  const e = [...(ag.events || []), ...(ag.items || [])].find((x) => x.id === id);
  if (!e) return;
  st.eventId = e.id; st.title = softCase(e.title); st.date = e.date; st.time = e.start || ''; st.place = e.location || '';
  setPlaceType(guessPlace(e.title));
  syncInputs(); render();
  replay($('#hero'), 'bump');
}

function bind() {
  document.addEventListener('click', (e) => {
    const pk = e.target.closest('[data-pick]'); if (pk) { pickEvent(pk.dataset.pick); return; }
    const pl = e.target.closest('[data-place]'); if (pl) { setPlaceType(pl.dataset.place); remember(); render(); replay($(`[data-place="${pl.dataset.place}"]`), 'just'); return; }
    const dr = e.target.closest('[data-dress]'); if (dr) { st.dress = dr.dataset.dress; remember(); render(); return; }
    const ex = e.target.closest('[data-extra]');
    if (ex) {
      const id = ex.dataset.extra;
      if (st.extras.has(id)) st.extras.delete(id);
      else { st.extras.add(id); for (const o of EXTRAS.find((x) => x.id === id).excl || []) st.extras.delete(o); }
      remember(); render(); replay($(`[data-extra="${id}"]`), 'just'); return;
    }
    const md = e.target.closest('[data-mode]'); if (md) { st.mode = md.dataset.mode; remember(); render(); return; }
    const ea = e.target.closest('[data-early]'); if (ea) { st.early = Number(ea.dataset.early); remember(); render(); return; }
    if (e.target.closest('#savePlan')) { savePlan(); return; }
    if (e.target.closest('#myTimes')) timesSheet();
  });
  const inputs = { fTitle: 'title', fDate: 'date', fTime: 'time', fPlace: 'place', fKm: 'km', fMin: 'min' };
  for (const [id, k] of Object.entries(inputs)) {
    $(`#${id}`).addEventListener('input', (e) => {
      st[k] = e.target.value;
      if (k === 'title' && !st.eventId) { const g = guessPlace(st.title); if (g !== 'otro' && g !== st.placeType) setPlaceType(g); }
      if (k === 'km' && e.target.value) { st.min = ''; $('#fMin').value = ''; }
      renderHero(); renderChoices(); renderPlan();
    });
  }
  setInterval(renderHero, 30000);
}

// Arranque: recuerda tus últimas elecciones y abre el evento que venga de la Agenda (?ev=...).
(function start() {
  const last = store.data.last;
  if (last) { st.placeType = last.placeType; st.dress = last.dress; st.extras = new Set(last.extras); st.mode = last.mode; st.early = last.early; }
  const ev = new URLSearchParams(location.search).get('ev');
  bind();
  syncInputs();
  render();
  if (ev) pickEvent(ev);
  else {
    // Si no viene un evento, propone el siguiente de hoy.
    const first = $('[data-pick]');
    if (first) pickEvent(first.dataset.pick);
  }
  initPage();
})();
