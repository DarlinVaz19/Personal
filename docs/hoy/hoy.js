'use strict';

/* Hoy: el check-in del día en una sola pantalla.
   Sincroniza sueño y calendario de un toque, muestra lo que viene, lo que hay que pagar,
   tus hábitos y cómo te sientes, y tiene un campo para anotar cualquier cosa rápido.
   Lee y escribe directo en los datos de cada sección. */

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

const MOODS = [
  ['radiante', 'Radiante'], ['feliz', 'Feliz'], ['calma', 'En calma'], ['sueno', 'Con sueño'], ['triste', 'Triste'], ['estres', 'Estrés'],
];

function clock12(hm) {
  const [h, m] = hm.split(':').map(Number);
  const d = new Date(); d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
}
const hoursText = (min) => `${Math.floor(min / 60)} h ${pad(Math.round(min % 60))} min`;

// Parte del día: mañana (hasta las 12), tarde (hasta las 18) y noche.
function partOfDay() { const h = new Date().getHours(); return h < 12 ? 'manana' : h < 18 ? 'tarde' : 'noche'; }

const hoyState = () => (settings.data.hoy = settings.data.hoy || {});

/* ---------------- Lo que hay en el día ---------------- */

function nextOccurrence(ev, from) {
  if (!ev.yearly) return ev.date;
  const md = ev.date.slice(5);
  let d = `${from.slice(0, 4)}-${md}`;
  if (d < from) d = `${Number(from.slice(0, 4)) + 1}-${md}`;
  return d;
}

function dayItems(date) {
  const items = [];
  const ag = read('agenda.v1') || {};
  for (const e of (ag.events || []).filter((x) => x.date === date)) {
    items.push({ id: e.id, start: e.allDay ? null : e.start, end: e.end, title: e.title, place: e.location, icon: 'mod_agenda', href: '../agenda/' });
  }
  for (const it of (ag.items || []).filter((x) => x.date === date)) {
    items.push({ id: it.id, start: it.start, end: it.end, title: it.title, place: it.location, icon: 'tab_nuevo', todo: true, done: !!it.done });
  }
  for (const pl of read('arreglo.v1')?.plans || []) {
    if (pl.date !== date || !pl.start) continue;
    items.push({ id: `ar-${pl.id}`, start: pl.start, title: `Arréglate para ${pl.title}`, icon: 'mod_arreglo', href: '../arreglo/' });
    items.push({ id: `sa-${pl.id}`, start: pl.leave, title: 'Sal de casa', icon: 'carro', href: '../arreglo/' });
  }
  for (const ev of read('fechas.v1')?.events || []) {
    if (ev.brainId || nextOccurrence(ev, date) !== date) continue;
    items.push({ id: `cd-${ev.id}`, start: null, title: ev.name, icon: ev.kind === 'cumple' ? 'pastel' : ev.kind === 'aniversario' ? 'aniversario' : 'evento', href: '../fechas/' });
  }
  const timed = items.filter((x) => x.start).sort((a, b) => toMin(a.start) - toMin(b.start));
  const allDay = items.filter((x) => !x.start);
  return { timed, allDay, all: items };
}

// Lo que vence o hay que pagar pronto (Second brain, cumpleaños y cuidados de los gatos).
function dueSoon() {
  const today = todayISO();
  const out = [];
  for (const it of read('brain.v1')?.items || []) {
    if (!it.due) continue;
    const d = daysBetween(today, it.due);
    if (d > 7) continue;
    const verb = it.kind === 'pago' ? 'Pagar' : it.kind === 'renovacion' ? 'Renovar' : it.kind === 'mantenimiento' ? 'Mantenimiento' : 'Vence';
    out.push({ d, title: `${verb}: ${it.title}`, sub: it.kind === 'pago' && it.cost ? fmt(it.cost) : '', icon: { pago: 'mod_finanzas', renovacion: 'renovar', mantenimiento: 'herramienta', garantia: 'escudo', poliza: 'escudo' }[it.kind] || 'mod_brain', href: `../brain/?item=${encodeURIComponent(it.id)}` });
  }
  for (const ev of read('fechas.v1')?.events || []) {
    if (ev.brainId || !['cumple', 'aniversario'].includes(ev.kind)) continue;
    const d = daysBetween(today, nextOccurrence(ev, today));
    if (d >= 1 && d <= 7) out.push({ d, title: ev.name, sub: ev.gift ? `Regalo: ${ev.gift}` : '', icon: ev.kind === 'cumple' ? 'pastel' : 'aniversario', href: '../fechas/' });
  }
  const g = read('gatos.v1') || {};
  for (const h of g.health || []) {
    if (!h.next) continue;
    const d = daysBetween(today, h.next);
    if (d < -30 || d > 3) continue;
    const cat = (g.cats || []).find((c) => c.id === h.catId);
    if (cat) out.push({ d, title: `${cat.name}: ${h.title || 'cuidado'}`, sub: '', icon: 'vacuna', href: '../gatos/' });
  }
  return out.sort((a, b) => a.d - b.d);
}

function whenText(d) {
  if (d < 0) return `venció hace ${-d} día${d === -1 ? '' : 's'}`;
  if (d === 0) return 'hoy';
  if (d === 1) return 'mañana';
  return `en ${d} días`;
}

/* ---------------- Pasos del check-in ---------------- */

function syncedToday() {
  const today = todayISO();
  const st = hoyState();
  if (st.syncedAt && isoOf(new Date(st.syncedAt)) === today) return true;
  return !!read('sueno.v1')?.nights?.[today] && isoOf(new Date(read('agenda.v1')?.importedAt || 0)) === today;
}
function habitsInfo() {
  const h = read('habitos.v1');
  const habits = h?.habits || [];
  const done = new Set(h?.log?.[todayISO()] || []);
  return { habits, done, all: habits.length > 0 && habits.every((x) => done.has(x.id)) };
}
const todayEntry = () => read('diario.v1')?.entries?.[todayISO()] || null;

function steps() {
  const part = partOfDay();
  const hab = habitsInfo();
  const mood = !!todayEntry()?.mood;
  const list = part === 'noche'
    ? [['Hábitos del día', hab.all || !hab.habits.length], ['¿Cómo te sentiste?', mood], ['Lo mejor de hoy', !!todayEntry()?.best]]
    : [['Sincronizar', syncedToday()], ['¿Cómo te sientes?', mood], ['Hábitos', hab.all || !hab.habits.length]];
  return list;
}

/* ---------------- Vista ---------------- */

function ring(done, total) {
  const r = 26, c = 2 * Math.PI * r, p = total ? done / total : 0;
  return `<svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${r}" class="ring-bg"/><circle cx="32" cy="32" r="${r}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}"/></svg><span class="ring-n">${done}/${total}</span>`;
}

function renderHero() {
  const part = partOfDay();
  const name = (settings.data.myName || '').trim().split(' ')[0];
  const hi = part === 'manana' ? 'Buenos días' : part === 'tarde' ? 'Buenas tardes' : 'Buenas noches';
  const st = steps();
  const done = st.filter((x) => x[1]).length;
  const lead = done === st.length
    ? (part === 'noche' ? 'Día cerrado. A descansar ✦' : '¡Check-in completo! Ve por tu día ✦')
    : part === 'noche' ? 'Cierra tu día en un minuto' : 'Tu check-in de un minuto';
  return `
    <section class="hero hoy-hero" data-photo-card>
      <span class="shine"></span>
      <div class="hoy-ring">${ring(done, st.length)}</div>
      <div class="k">${hi}${name ? `, ${esc(name)}` : ''}</div>
      <div class="v hoy-lead">${lead}</div>
      <div class="steps-row">${st.map(([t, ok]) => `<span class="step ${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${t}</span>`).join('')}</div>
    </section>`;
}

function renderSync() {
  if (partOfDay() === 'noche') return '';
  const st = hoyState();
  const synced = syncedToday();
  const night = read('sueno.v1')?.nights?.[todayISO()];
  const sleepLine = night ? `
    <a class="sleep-line" href="../sueno/" data-nav>
      ${icon('mod_sueno')}
      <span><b>Dormiste ${hoursText(night.minutes)}</b><small>${clock12(night.bed)} → ${clock12(night.wake)}${night.napMinutes ? ` · siesta ${night.napMinutes} min` : ''}</small>${(() => { const D = computeSleepDebt(read('sueno.v1')); return D && D.debt >= 60 ? `<small class="debt-line lvl-${D.level}">Deuda de sueño: ${hoursText(D.debt)}${D.bedtime ? ` · hoy a dormir ${clock12(D.bedtime.bed)}` : ''}</small>` : ''; })()}</span>
      <span class="stars">${'★'.repeat(night.quality || 0)}${'☆'.repeat(5 - (night.quality || 0))}</span>
    </a>` : '';
  if (synced) {
    return `<section class="card hoy-card">
      ${sleepLine}
      <div class="synced"><span class="ok-dot">✓</span> Sincronizado${st.syncedAt && isoOf(new Date(st.syncedAt)) === todayISO() ? ` a las ${new Date(st.syncedAt).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })}` : ''} <button type="button" class="link" id="syncBtn">volver a pegar</button></div>
    </section>`;
  }
  return `<section class="card hoy-card sync-card">
    ${sleepLine}
    <div class="sync-head">${icon('reloj')}<div><b>Sincroniza tu reloj y tu calendario</b><small>Corre tu atajo y luego toca aquí. Lee lo que copió.</small></div></div>
    <button type="button" class="btn primary" id="syncBtn">Pegar de mis atajos</button>
    <button type="button" class="link small" id="syncHelp">¿Cómo lo hago en un toque?</button>
  </section>`;
}

function itemRow(e, i, now) {
  const past = e.start && toMin(e.end || e.start) < now;
  const cls = `${past ? 'past' : ''} ${e.isNext ? 'next' : ''} ${e.done ? 'done' : ''}`;
  const time = e.start ? `<span class="t">${clock12(e.start)}</span>` : '<span class="t">Todo el día</span>';
  const body = `${time}<span class="ti">${icon(e.icon)}</span><span class="what"><b>${esc(e.title)}</b>${e.place ? `<small>${esc(e.place)}</small>` : ''}${e.isNext ? '<small class="next-tag">Lo que sigue</small>' : ''}</span>`;
  if (e.todo) return `<button type="button" class="day-row ${cls}" data-todo="${esc(e.id)}" style="--i:${i}">${body}<span class="tick">${e.done ? '✓' : ''}</span></button>`;
  return `<a class="day-row ${cls}" href="${e.href}" data-nav style="--i:${i}">${body}</a>`;
}

function renderDay() {
  const part = partOfDay();
  const today = todayISO();
  const now = nowMin();
  const { timed, allDay } = dayItems(today);
  const next = timed.find((e) => !e.done && toMin(e.end || e.start) >= now);
  if (next) next.isNext = true;
  const list = [...allDay, ...timed];
  let html = `<h2>Tu día</h2>`;
  html += list.length
    ? `<div class="day-list">${list.map((e, i) => itemRow(e, i, now)).join('')}</div>`
    : `<p class="muted empty-line">Nada en tu agenda para hoy. ¿Anotas algo abajo?</p>`;
  if (part !== 'manana') {
    const t = dayItems(addDays(today, 1));
    const first = t.timed[0];
    html += `<div class="tomorrow">${icon('mod_agenda', 'mini')} <span><b>Mañana:</b> ${t.all.length ? `${t.all.length} cosa${t.all.length === 1 ? '' : 's'}${first ? ` · empiezas ${clock12(first.start)} con ${esc(first.title)}` : ''}` : 'día libre por ahora'}</span></div>`;
  }
  return html;
}

function renderDue() {
  const due = dueSoon();
  if (!due.length) return '';
  return `<h2>Pagar o renovar pronto</h2>
    <div class="due-list">${due.map((x, i) => `
      <a class="due-row ${x.d <= 0 ? 'late' : ''}" href="${x.href}" data-nav style="--i:${i}">
        <span class="ti">${icon(x.icon)}</span>
        <span class="what"><b>${esc(x.title)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span>
        <span class="badge ${x.d <= 0 ? 'late' : x.d <= 3 ? 'soon' : ''}">${whenText(x.d)}</span>
      </a>`).join('')}</div>`;
}

function renderHabits() {
  const { habits, done } = habitsInfo();
  if (!habits.length) return '';
  return `<h2>Hábitos</h2>
    <div class="habit-chips">${habits.map((h) => `
      <button type="button" class="hchip" data-habit="${esc(h.id)}" aria-pressed="${done.has(h.id)}">${icon(h.icon || 'otros')}<span>${esc(h.name)}</span></button>`).join('')}</div>`;
}

function renderMood() {
  const e = todayEntry();
  const part = partOfDay();
  return `<h2>${part === 'noche' ? '¿Cómo estuvo tu día?' : '¿Cómo te sientes?'}</h2>
    <div class="moods">${MOODS.map(([id, n]) => `
      <button type="button" class="mood" data-mood="${id}" aria-pressed="${e?.mood === id}">${icon(`mood_${id}`)}<small>${n}</small></button>`).join('')}</div>
    ${part === 'noche' || e?.best ? `<div class="field best"><label class="label" for="best">Lo mejor de hoy</label><input id="best" value="${esc(e?.best || '')}" placeholder="Una cosa, aunque sea pequeñita" autocomplete="off" enterkeyhint="done"></div>` : ''}
    <a class="link small more" href="../diario/" data-nav>Escribir más en Mi día ›</a>`;
}

function drinkFavs() {
  const d = drinksData();
  const count = {};
  for (const x of d.log) count[x.drinkId] = (count[x.drinkId] || 0) + 1;
  const used = Object.keys(count).sort((a, b) => count[b] - count[a]).map((id) => drinkById(id, d)).filter(Boolean);
  const base = ['americano', 'refresher', 'redbull', 'limonada'].map((id) => drinkById(id, d));
  return [...new Map([...used, ...base].map((x) => [x.id, x])).values()].slice(0, 4);
}

function renderDrinks() {
  const t = dayTotals(todayISO());
  const w = coffeeWindow();
  const now = nowMin();
  const wakeM = toMin(w.wake);
  const nowAdj = now < wakeM - 120 ? now + 1440 : now;
  const atBed = caffeineAt(nextBedtime(w.bed));
  const line = nowAdj > w.untilMin
    ? `Ya pasó tu hora del café (${clock12(w.until)}).${atBed ? ` A dormir llegarás con ≈ ${atBed} mg.` : ''}`
    : `Café entre <b>${clock12(w.from)}</b> y <b>${clock12(w.until)}</b>`;
  return `<h2>Bebidas</h2>
    <section class="card drinks-mini">
      <p class="dm-line">${icon('cafe', 'mini')}<span>${line}</span></p>
      ${recLine()}
      <p class="dm-today">Hoy: <b>${Math.round(t.sugar)} g</b> de azúcar${t.sugar > SUGAR_IDEAL ? ` <span class="${t.sugar > SUGAR_MAX ? 'bad' : 'meh'}">(${t.sugar > SUGAR_MAX ? 'pasaste el límite' : 'más de lo ideal'})</span>` : ''} · <b>${Math.round(t.caf)} mg</b> de cafeína</p>
      <div class="dm-chips">${drinkFavs().map((x) => `<button type="button" class="dm-chip" data-qdrink="${esc(x.id)}">${icon(x.icon)}<span>${esc(x.name.replace(/ \(.*\)$/, ''))}</span></button>`).join('')}</div>
      <a class="link small more" href="../bebidas/" data-nav>Ver más en Bebidas ›</a>
    </section>`;
}

function recLine() {
  const R = recommendDrinks();
  const o = R.picks[0];
  if (!o) return '';
  const lead = R.wantCaf ? 'Ahora te conviene' : 'Ahora mejor algo sin cafeína';
  return `<button type="button" class="dm-rec" data-qdrink="${esc(o.base.id)}" data-size="${esc(o.size || '')}">
    <span><small>${lead}</small><b>${esc(optName(o))}</b><em>${o.caf} mg · ${o.sugar} g azúcar</em></span><i>+</i></button>`;
}

function quickDrink(id, btn, size = null) {
  const base = drinkById(id);
  if (!base) return;
  const sz = base.sb ? (size || 'Grande') : null;
  const m = sizeMult(base, sz);
  addDrinkLog({ drinkId: base.id, name: base.name, size: sz, sugar: Math.round(base.sugar * m), caf: Math.round(base.caf * m), price: base.price ?? null });
  replay(btn, 'just');
  burstFrom(btn, { count: 8, spread: 50, size: [6, 10] });
  const t = dayTotals(todayISO());
  toast(`${base.name}${sz ? ` ${sz}` : ''} ✓ · hoy ${Math.round(t.sugar)} g azúcar · ${Math.round(t.caf)} mg`);
  const old = $('.drinks-mini');
  const tmp = document.createElement('div');
  tmp.innerHTML = renderDrinks();
  old.previousElementSibling?.remove();
  old.replaceWith(...tmp.children);
}

function renderQuick() {
  return `<h2>Anotar rápido</h2>
    <section class="card quick">
      <div class="quick-row">
        <input id="quick" placeholder="Ej. 320 sushi nu · refresher venti · dentista 5pm" autocomplete="off" enterkeyhint="done">
        <button type="button" class="btn primary" id="quickSave">Guardar</button>
      </div>
      <div class="chips quick-types" id="quickTypes"></div>
      <p class="muted small" id="quickPreview">Escribe un gasto (con monto), una bebida, algo que comprar, una idea o un pendiente.</p>
    </section>`;
}

// Los domingos: cómo te fue en la semana y qué viene.
function renderWeek() {
  if (new Date().getDay() !== 0 && !new URLSearchParams(location.search).has('semana')) return '';
  const today = todayISO();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const inWeek = (d) => d && d > addDays(today, -7) && d <= today;
  const movs = read('finanzas.v1')?.movements || [];
  const spent = movs.filter((m) => inWeek(m.date)).reduce((sum, m) => sum + ((m.type === 'gasto' || m.type === 'debo') ? m.amount : m.type === 'prestado' ? Math.max(0, m.amount - (m.owed ?? m.amount)) : 0), 0);
  const h = read('habitos.v1');
  const nh = h?.habits?.length || 0;
  const hDone = days.reduce((sum, d) => sum + (h?.log?.[d] || []).filter((id) => h.habits.some((x) => x.id === id)).length, 0);
  const nights = Object.entries(read('sueno.v1')?.nights || {}).filter(([k]) => inWeek(k)).map(([, n]) => n.minutes);
  const moods = days.map((d) => read('diario.v1')?.entries?.[d]?.mood).filter(Boolean);
  const top = Object.entries(moods.reduce((acc, m) => ({ ...acc, [m]: (acc[m] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0];
  const ag = read('agenda.v1') || {};
  const next = [...(ag.events || []), ...(ag.items || [])].filter((e) => e.date > today && e.date <= addDays(today, 7)).length;
  const due = dueSoon().filter((x) => x.d >= 1).length;
  const cell = (ic, v, k) => `<div class="wk">${icon(ic)}<b>${v}</b><small>${k}</small></div>`;
  return `<h2>Tu semana</h2>
    <section class="card week-card">
      <div class="wk-grid">
        ${cell('mod_finanzas', fmt(spent), 'gastaste')}
        ${cell('mod_habitos', nh ? `${Math.round((hDone / (nh * 7)) * 100)}%` : '—', 'de hábitos')}
        ${cell('mod_sueno', nights.length ? hoursText(nights.reduce((a, b) => a + b, 0) / nights.length).replace(' min', '') : '—', 'de sueño promedio')}
        ${cell(top ? `mood_${top[0]}` : 'mod_diario', top ? MOODS.find((m) => m[0] === top[0])[1] : '—', 'te sentiste más')}
      </div>
      <p class="wk-next">${icon('mod_agenda', 'mini')}<span>La próxima semana: <b>${next}</b> cosa${next === 1 ? '' : 's'} en tu agenda${due ? ` y <b>${due}</b> por pagar o renovar` : ''}.</span></p>
      <a class="link small" href="../resumen/" data-nav>Ver el resumen del mes ›</a>
    </section>`;
}

function renderReminders() {
  if (hoyState().remindersDone) return '';
  return `<section class="card remind">
    <div class="sync-head">${icon('reloj')}<div><b>Que la app te recuerde</b><small>Recordatorios en tu iPhone para tu check-in y tus pagos.</small></div></div>
    <button type="button" class="btn" id="remindBtn">Configurar recordatorios</button>
  </section>`;
}

function render() {
  const part = partOfDay();
  $('#subtitle').textContent = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  const blocks = part === 'noche'
    ? [renderHero(), renderHabits(), renderMood(), renderWeek(), renderDay(), renderDue(), renderDrinks(), renderQuick()]
    : [renderHero(), renderSync(), renderMood(), renderWeek(), renderDay(), renderDue(), renderHabits(), renderDrinks(), renderQuick()];
  blocks.push(renderReminders());
  blocks.push(`<button type="button" class="btn primary finish" id="finish">${part === 'noche' ? 'Cerrar mi día ✦' : 'Listo, a mi día ✦'}</button>
    <a class="link small all-sections" href="../" data-nav>Ver todas las secciones</a>`);
  $('#view').innerHTML = blocks.join('');
  applyPhoto();
  paintQuick();
}

// Vuelve a pintar solo el encabezado (para no perder lo que estás escribiendo).
function refreshHero() {
  const old = $('.hoy-hero');
  if (!old) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = renderHero();
  old.replaceWith(tmp.firstElementChild);
  applyPhoto();
}

/* ---------------- Acciones ---------------- */

async function syncFromClipboard() {
  let text = '';
  try { text = await navigator.clipboard.readText(); } catch (e) { manualPaste(); return; }
  if (!text.trim()) { toast('El portapapeles está vacío. Corre primero tu atajo.'); return; }
  doImport(text);
}

function doImport(text) {
  const res = importEverything(text);
  if (!res.nights && !res.events) {
    alert('No encontré datos de sueño ni de calendario en lo que copiaste. Corre tu atajo y vuelve a intentarlo.');
    return false;
  }
  hoyState().syncedAt = Date.now();
  settings.save();
  closeSheet();
  render();
  const bits = [];
  if (res.nights) bits.push(`${res.nights} noche${res.nights === 1 ? '' : 's'}`);
  if (res.events) bits.push(`${res.events} evento${res.events === 1 ? '' : 's'}`);
  celebrate('mod_hoy', '¡Sincronizado!', bits.join(' · '), true);
  return true;
}

function manualPaste() {
  const sheet = openSheet(`
    <h3>Pegar a mano</h3>
    <p class="muted small">El iPhone no me dejó leer el portapapeles. Mantén presionado el cuadro, elige <b>Pegar</b> y toca Importar.</p>
    <div class="field"><textarea id="pasteArea" placeholder="Mantén presionado aquí y elige Pegar"></textarea></div>
    <button type="button" class="btn primary" id="importArea">Importar</button>`);
  $('#importArea', sheet).addEventListener('click', () => doImport($('#pasteArea', sheet).value));
}

function syncHelp() {
  openSheet(`
    <h3>Sincroniza en un toque</h3>
    <p>Junta tus dos atajos (sueño y agenda) en uno solo. Se hace una vez:</p>
    <ol class="how-list">
      <li>En <b>Atajos</b> crea uno nuevo llamado <b>Sincronizar Mi cielo</b>.</li>
      <li>Agrega <b>Ejecutar atajo</b> → elige <b>Sueño a Mi cielo</b>.</li>
      <li>Agrega <b>Obtener portapapeles</b> y luego <b>Establecer variable</b> con el nombre <b>Sueño</b>.</li>
      <li>Agrega <b>Ejecutar atajo</b> → elige <b>Agenda a Mi cielo</b>.</li>
      <li>Agrega <b>Obtener portapapeles</b> y luego <b>Establecer variable</b> con el nombre <b>Agenda</b>.</li>
      <li>Agrega <b>Texto</b>: escribe la variable <b>Sueño</b>, un salto de línea (Enter) y la variable <b>Agenda</b>.</li>
      <li>Agrega <b>Copiar al portapapeles</b>.</li>
    </ol>
    <h3 class="sub-h">Para correrlo sin buscarlo</h3>
    <ul class="how-list">
      <li><b>Toque en la espalda del iPhone:</b> Configuración → Accesibilidad → Tocar → <b>Tocar atrás</b> → Doble toque → <b>Sincronizar Mi cielo</b>. Das dos golpecitos atrás del teléfono, abres Mi cielo y tocas <b>Pegar de mis atajos</b>.</li>
      <li><b>Widget:</b> mantén presionada tu pantalla de inicio → <b>+</b> → Atajos → elige Sincronizar Mi cielo.</li>
      <li><b>Automático cada mañana:</b> Atajos → <b>Automatización</b> → <b>+</b> → <b>Hora del día</b> (por ejemplo 8:00) → <b>Ejecutar inmediatamente</b> → acción <b>Ejecutar atajo: Sincronizar Mi cielo</b> y después <b>Mostrar notificación</b>: “Tu check-in de Mi cielo está listo ☁️”.</li>
    </ul>
    <p class="muted small">Si la automática corre con el teléfono bloqueado, iOS a veces no deja leer los datos de Salud. Si te llega vacío, usa el doble toque.</p>`);
}

function toggleHabit(id, btn) {
  const h = read('habitos.v1');
  if (!h) return;
  const today = todayISO();
  const set = new Set(h.log?.[today] || []);
  const was = set.has(id);
  if (was) set.delete(id); else set.add(id);
  h.log = h.log || {};
  h.log[today] = [...set];
  if (!h.log[today].length) delete h.log[today];
  write('habitos.v1', h);
  btn.setAttribute('aria-pressed', String(!was));
  if (!was) {
    replay(btn, 'just');
    burstFrom(btn, { count: 10, spread: 60, size: [7, 12] });
    if (habitsInfo().all) setTimeout(() => celebrate('mod_habitos', '¡Día completo!', 'Todos tus hábitos ✦', true), 250);
  }
  refreshHero();
}

function setDiary(fields) {
  const d = read('diario.v1') || { entries: {} };
  d.entries = d.entries || {};
  const today = todayISO();
  const e = { emotions: [], activities: [], gratitude: ['', '', ''], ...(d.entries[today] || {}), ...fields, updatedAt: Date.now() };
  d.entries[today] = e;
  write('diario.v1', d);
}

function toggleTodo(id, row) {
  const ag = read('agenda.v1');
  const it = ag?.items?.find((x) => x.id === id);
  if (!it) return;
  it.done = !it.done;
  write('agenda.v1', ag);
  row.classList.toggle('done', it.done);
  $('.tick', row).textContent = it.done ? '✓' : '';
  if (it.done) burstFrom(row, { count: 10, spread: 50, size: [6, 11] });
}

/* ---------------- Anotar rápido ---------------- */

const FIN_GUESS = [
  [/sushi|taco|comida|restaur|caf[eé]|starbucks|pizza|hamburg|burger|desayun|cena|almuerz|lunch|rappi|uber ?eats|didi ?food|helado|pan\b|antojo/, 'comida'],
  [/s[uú]per|walmart|soriana|costco|chedraui|heb\b|oxxo|bodega|sams/, 'super'],
  [/uber|didi|gasolina|taxi|estacionamiento|caseta|metro|cami[oó]n|peaje/, 'transporte'],
  [/luz|cfe|agua|internet|telmex|izzi|totalplay|tel[eé]fono|celular|gas\b/, 'servicios'],
  [/farmacia|doctor|m[eé]dic|dentista|consulta|an[aá]lisis|laboratorio/, 'salud'],
  [/cine|concierto|bar\b|antro|boletos|teatro|juego/, 'entretenimiento'],
  [/netflix|spotify|icloud|disney|hbo|max\b|prime|youtube|apple ?(music|tv|one)/, 'suscripciones'],
  [/ropa|zara|shein|liverpool|amazon|mercado ?libre|zapatos|tenis|blusa|vestido/, 'compras'],
  [/vuelo|hotel|airbnb|viaje|aeropuerto/, 'viajes'],
  [/croqueta|veterinari|arena|gat[oa]s?\b|michi/, 'mascotas'],
  [/renta|mueble|casa\b|limpieza/, 'casa'],
];
const CAT_NAMES = { comida: 'Comida', super: 'Súper', transporte: 'Transporte', casa: 'Casa', servicios: 'Servicios', salud: 'Salud', entretenimiento: 'Entretenimiento', compras: 'Compras', suscripciones: 'Suscripciones', viajes: 'Viajes', mascotas: 'Mascotas', otros: 'Otros' };
const SHOP_GUESS = [
  [/croqueta|arena para|gat[oa]s?\b|michi|whiskas/, 'gatos'], [/regalo|cumple/, 'regalos'],
  [/pastilla|medic|vitamina|paracetamol|ibuprofeno|curita|jarabe/, 'farmacia'],
  [/playera|blusa|pantal|vestido|zapato|tenis|calcet|jean|sudadera|chamarra|falda|ropa/, 'ropa'],
  [/shampoo|crema|maquillaje|labial|perfume|rimel|esmalte|serum|protector solar/, 'belleza'],
  [/foco|escoba|detergente|cloro|papel de ba|servilleta|trapo|bolsa de basura|suavizante|vela/, 'casa'],
];
const TYPES = { gasto: 'Gasto', bebida: 'Bebida', pendiente: 'Pendiente', compra: 'Compra', idea: 'Idea' };

// Palabras que suenan a bebida → bebida del catálogo (las tuyas primero).
const DRINK_WORDS = [
  [/refresher.*limonada|limonada.*refresher/, 'refresher-lim'], [/refresher/, 'refresher'], [/pink ?drink/, 'pink'],
  [/shaken.*(brown|avena|oat)|(brown|avena|oat).*shaken/, 'shaken-brown'], [/shaken/, 'shaken'], [/frap+e|frappuccino/, 'frappe'], [/chai/, 'chai'], [/matcha/, 'matcha'], [/latte/, 'latte'], [/americano/, 'americano'],
  [/red ?bull.*(sin azucar|zero|sugar ?free)/, 'redbull-0'], [/red ?bull/, 'redbull'], [/monster/, 'monster'],
  [/coca.*(zero|sin azucar|light)/, 'coca-0'], [/coca.*600/, 'coca-600'], [/coca|refresco/, 'coca-lata'],
  [/jugo de caja|jumex|del valle/, 'jugo-caja'], [/jugo/, 'jugo-naranja'], [/limonada/, 'limonada'],
  [/agua fresca|horchata|jamaica|tamarindo/, 'agua-fresca'], [/^espresso|\bespresso$|espresso \d/, 'espresso'], [/\bte (verde|negro|helado)|\btecito\b/, 'te'], [/\bcafe(cito)?\b/, 'cafe-casa'],
];
function findDrink(t) {
  const d = drinksData();
  const mine = (d.custom || []).find((x) => t.includes(norm(x.name)));
  if (mine) return mine;
  // Solo si la bebida va al inicio o trae precio ("café con Sofi 5pm" es un pendiente).
  const hit = DRINK_WORDS.find(([re]) => { const m = t.match(re); return m && (m.index <= 4 || /\d/.test(t)); });
  if (!hit || /\b\d{1,2}(:\d{2})?\s*(am|pm|hrs?)\b/.test(t)) return null;
  return drinkById(hit[1], d);
}
function drinkFrom(base, text, fin) {
  const t = norm(text);
  const size = base.sb ? (/\bventi\b/.test(t) ? 'Venti' : /\balto\b|\btall\b/.test(t) ? 'Alto' : 'Grande') : null;
  const k = sizeMult(base, size);
  const price = parseAmount((text.match(/\$?\s*(\d+(?:[.,]\d{1,2})?)(?!\s*(ml|am|pm|h))/i) || [])[1] || '');
  const { card } = findCard(text, fin?.cards || []);
  return { type: 'bebida', drinkId: base.id, name: base.name, icon: base.icon, size, sugar: Math.round(base.sugar * k), caf: Math.round(base.caf * k), price: Number.isFinite(price) && price >= 10 ? price : null, cardId: (card || fin?.cards?.find((c) => c.id === fin?.lastCardId) || fin?.cards?.[0])?.id || null };
}
const quickState = { forced: null };

const norm = (s) => s.toLocaleLowerCase('es-MX').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const cap = (s) => s.charAt(0).toLocaleUpperCase('es-MX') + s.slice(1);

// Busca la tarjeta por palabras: "nu", "banamex", "crédito", "efectivo"…
function findCard(text, cards) {
  const t = norm(text);
  const words = t.split(/[^a-z0-9]+/).filter(Boolean);
  const wantCredit = /credito|tdc|tarjeta de credito/.test(t), wantDebit = /debito|tdd/.test(t), cash = /efectivo|cash/.test(words.join(' '));
  if (cash) return { card: cards.find((c) => c.kind === 'efectivo' || /efectivo/.test(norm(c.name))), used: ['efectivo', 'cash'] };
  let best = null, bestScore = 0, used = [];
  for (const c of cards) {
    const parts = norm(c.name).split(/[^a-z0-9]+/).filter((w) => w.length >= 2 && !['debito', 'credito', 'de', 'tarjeta'].includes(w));
    const hit = parts.filter((p) => words.includes(p));
    if (!hit.length) continue;
    let score = hit.length * 2;
    if (wantCredit && c.kind === 'credito') score += 1;
    if (wantDebit && c.kind === 'debito') score += 1;
    if (!wantCredit && c.kind === 'debito') score += 0.5;
    if (score > bestScore) { best = c; bestScore = score; used = hit; }
  }
  if (best) used = [...used, 'credito', 'debito', 'tdc', 'tdd', 'con', 'en'];
  return { card: best, used };
}

function parseTime(text) {
  const m = norm(text).match(/(?:a las\s+)?\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.?m\.?|p\.?m\.?|hrs?|h)\b/);
  if (!m) return null;
  let h = +m[1];
  const ap = m[3].replace(/\./g, '');
  if (ap === 'pm' && h < 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  if (h > 23 || +(m[2] || 0) > 59) return null;
  return { time: `${pad(h)}:${pad(+(m[2] || 0))}`, raw: m[0] };
}

function parseQuick(raw) {
  const text = raw.trim();
  const t = norm(text);
  const fin = read('finanzas.v1');
  let m;
  // Idea
  if ((m = text.match(/^idea[:\s]+(.+)/i))) return { type: 'idea', text: cap(m[1].trim()) };
  // Compra
  if ((m = text.match(/^(comprar|compra|lista|falta|se acab[oó])[:\s]+(.+)/i))) {
    const name = cap(m[2].trim());
    return { type: 'compra', name, cat: (SHOP_GUESS.find(([re]) => re.test(norm(name))) || [])[1] || 'super' };
  }
  // Bebida ("refresher venti", "red bull", "frappe 89 nu")
  const drink = findDrink(t);
  if (drink) return drinkFrom(drink, text, fin);
  // Gasto: un monto al inicio o al final ("320 sushi nu", "sushi 320", "$320")
  m = text.match(/^\$?\s*(\d+(?:[.,]\d{1,2})?)\s+(.+)$/) || text.match(/^(.+?)\s+\$?\s*(\d+(?:[.,]\d{1,2})?)$/);
  const looksTime = /\b\d{1,2}(:\d{2})?\s*(am|pm|hrs?|h)\b/i.test(text);
  // Monto en medio ("uber 85 banamex"): solo si hay $ o se menciona una tarjeta o algo que suena a gasto.
  const mid = !m && text.match(/^(.*?)\s\$?\s*(\d+(?:[.,]\d{1,2})?)\s(.*)$/);
  if (mid && (/\$/.test(text) || findCard(text, fin?.cards || []).card || FIN_GUESS.some(([re]) => re.test(t)))) m = [null, `${mid[1]} ${mid[3]}`.trim(), mid[2], 'mid'];
  if (m && !looksTime) {
    const first = m[3] !== 'mid' && /^\$?\s*\d/.test(text);
    const amount = parseAmount(first ? m[1] : m[2]);
    let rest = (first ? m[2] : m[1]).trim();
    const cards = fin?.cards || [];
    const { card, used } = findCard(rest, cards);
    if (card) {
      const drop = new Set(used);
      rest = rest.split(/\s+/).filter((w) => !drop.has(norm(w).replace(/[^a-z0-9]/g, ''))).join(' ') || rest;
    }
    const cat = (FIN_GUESS.find(([re]) => re.test(norm(rest))) || [])[1] || 'otros';
    if (Number.isFinite(amount) && amount > 0) {
      return { type: 'gasto', amount, note: cap(rest), cardId: (card || cards.find((c) => c.id === fin?.lastCardId) || cards[0])?.id || null, cat };
    }
  }
  // Pendiente (con hora y "mañana" opcionales)
  let title = text.replace(/^(pendiente|recordar|recordatorio|hacer)[:\s]+/i, '');
  let date = todayISO();
  if (/\bmanana\b/.test(t)) { date = addDays(date, 1); title = title.replace(/\bma[nñ]ana\b/i, ''); }
  const tm = parseTime(title);
  if (tm) title = title.replace(new RegExp(tm.raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '').replace(/\ba las\b/i, '');
  return { type: 'pendiente', title: cap(title.replace(/\s{2,}/g, ' ').trim() || text), date, start: tm?.time || null };
}

// Convierte lo detectado al tipo que elijas a mano.
function asType(p, type, raw) {
  if (p.type === type) return p;
  const text = raw.trim();
  if (type === 'idea') return { type, text: cap(text) };
  if (type === 'compra') return { type, name: cap(text.replace(/^(comprar|compra)[:\s]+/i, '')), cat: 'super' };
  if (type === 'pendiente') return { type, title: cap(text), date: todayISO(), start: parseTime(text)?.time || null };
  const fin = read('finanzas.v1');
  if (type === 'bebida') return drinkFrom(findDrink(norm(text)) || { id: 'otra', name: cap(text.replace(/\$?\s*\d+(?:[.,]\d{1,2})?/, '').trim()) || 'Bebida', icon: 'mod_bebidas', sugar: 0, caf: 0 }, text, fin);
  const amount = parseAmount((text.match(/\d+(?:[.,]\d{1,2})?/) || [''])[0]);
  return { type, amount, note: cap(text.replace(/\$?\s*\d+(?:[.,]\d{1,2})?/, '').trim()), cardId: fin?.lastCardId || fin?.cards?.[0]?.id || null, cat: 'otros' };
}

function currentQuick() {
  const raw = $('#quick')?.value || '';
  if (!raw.trim()) return null;
  const p = parseQuick(raw);
  return quickState.forced ? asType(p, quickState.forced, raw) : p;
}

function describe(p) {
  if (!p) return 'Escribe un gasto (con monto), una bebida, algo que comprar, una idea o un pendiente.';
  if (p.type === 'gasto') {
    if (!Number.isFinite(p.amount) || p.amount <= 0) return 'Para un gasto escribe el monto, ej. "320 sushi".';
    const card = read('finanzas.v1')?.cards?.find((c) => c.id === p.cardId);
    return `Gasto de <b>${fmt(p.amount)}</b>${card ? ` con <b>${esc(card.name)}</b>` : ''} · ${CAT_NAMES[p.cat] || 'Otros'}${p.note ? ` · “${esc(p.note)}”` : ''}`;
  }
  if (p.type === 'compra') return `A tu lista de compras: <b>${esc(p.name)}</b>`;
  if (p.type === 'bebida') {
    const card = read('finanzas.v1')?.cards?.find((c) => c.id === p.cardId);
    return `Bebida: <b>${esc(p.name)}${p.size ? ` ${p.size}` : ''}</b> · ${p.sugar} g azúcar · ${p.caf} mg cafeína${p.price ? ` · gasto de <b>${fmt(p.price)}</b>${card ? ` con ${esc(card.name)}` : ''}` : ''}`;
  }
  if (p.type === 'idea') return `Post-it nuevo en tu vision board: <b>${esc(p.text)}</b>`;
  return `Pendiente ${p.date === todayISO() ? 'de hoy' : 'de mañana'}${p.start ? ` a las <b>${clock12(p.start)}</b>` : ''}: <b>${esc(p.title)}</b>`;
}

function paintQuick() {
  const box = $('#quickTypes');
  if (!box) return;
  const p = currentQuick();
  box.innerHTML = p ? Object.entries(TYPES).map(([k, n]) => `<button type="button" class="chip" data-qtype="${k}" aria-pressed="${p.type === k}">${n}</button>`).join('') : '';
  $('#quickPreview').innerHTML = describe(p);
}

function saveQuick() {
  const p = currentQuick();
  if (!p) { $('#quick').focus(); return; }
  const now = Date.now();
  if (p.type === 'gasto') {
    if (!Number.isFinite(p.amount) || p.amount <= 0) { toast('Escribe el monto del gasto'); return; }
    const fin = read('finanzas.v1');
    if (!fin) { toast('Abre Finanzas una vez para crear tus tarjetas'); return; }
    fin.movements.push({ id: uid(), createdAt: now, type: 'gasto', amount: p.amount, cardId: p.cardId, person: null, owed: null, category: p.cat, note: p.note, date: todayISO() });
    if (p.cardId) fin.lastCardId = p.cardId;
    write('finanzas.v1', fin);
    celebrate('gasto', 'Gasto anotado', `${fmt(p.amount)}${p.note ? ` · ${p.note}` : ''}`);
  } else if (p.type === 'bebida') {
    addDrinkLog({ drinkId: p.drinkId, name: p.name, size: p.size, sugar: p.sugar, caf: p.caf, price: p.price });
    if (p.price) {
      const fin = read('finanzas.v1');
      if (fin) {
        fin.movements.push({ id: uid(), createdAt: now, type: 'gasto', amount: p.price, cardId: p.cardId, person: null, owed: null, category: 'comida', note: `${p.name}${p.size ? ` ${p.size}` : ''}`, date: todayISO() });
        if (p.cardId) fin.lastCardId = p.cardId;
        write('finanzas.v1', fin);
      }
    }
    const t = dayTotals(todayISO());
    celebrate(p.icon || 'mod_bebidas', `${p.name} anotada`, `Hoy: ${Math.round(t.sugar)} g azúcar · ${Math.round(t.caf)} mg cafeína${p.price ? ` · ${fmt(p.price)} en Finanzas` : ''}`);
  } else if (p.type === 'compra') {
    const c = read('compras.v1') || { items: [], lastCat: 'super' };
    c.items.push({ id: uid(), name: p.name, qty: 1, cat: p.cat, price: null, forWho: '', store: '', note: '', done: false, createdAt: now });
    write('compras.v1', c);
    celebrate('mod_compras', 'A tu lista', p.name);
  } else if (p.type === 'idea') {
    const ideas = read('ideas.v1') || { notes: [] };
    ideas.notes.push({ id: uid(), text: p.text, color: 'lavanda', tag: null, photo: null, date: null, fav: false, done: false, createdAt: now });
    write('ideas.v1', ideas);
    celebrate('mod_ideas', 'Idea guardada', 'En tu vision board ✦');
  } else {
    const ag = read('agenda.v1') || { events: [], items: [], importedAt: null };
    ag.items = ag.items || [];
    ag.items.push({ id: uid(), createdAt: now, done: false, title: p.title, date: p.date, start: p.start, end: null, allDay: !p.start, location: '' });
    write('agenda.v1', ag);
    celebrate('tab_nuevo', 'Agregado a tu agenda', `${p.start ? `${clock12(p.start)} · ` : ''}${p.title}`);
  }
  $('#quick').value = '';
  quickState.forced = null;
  const y = window.scrollY;
  render();
  window.scrollTo(0, y);
}

/* ---------------- Recordatorios (.ics para el Calendario del iPhone) ---------------- */

const icsDate = (iso) => iso.replace(/-/g, '');
const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
function icsStamp() { const d = new Date(); return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`; }

function buildICS({ am, pm, pays }) {
  const url = new URL('../hoy/', location.href).href;
  const stamp = icsStamp();
  const start = addDays(todayISO(), 1);
  const ev = [];
  const daily = (id, time, title, desc) => ev.push([
    'BEGIN:VEVENT', `UID:micielo-${id}@micielo`, `DTSTAMP:${stamp}`,
    `DTSTART:${icsDate(start)}T${time.replace(':', '')}00`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY',
    `SUMMARY:${icsEsc(title)}`, `DESCRIPTION:${icsEsc(desc)}`, `URL:${url}`, 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT',
  ].join('\r\n'));
  if (am) daily('checkin-am', am, '☁️ Check-in en Mi cielo', 'Abre Mi cielo: sincroniza, hábitos y cómo te sientes. Un minuto.');
  if (pm) daily('checkin-pm', pm, '🌙 Cierra tu día en Mi cielo', 'Hábitos, cómo te sentiste y lo mejor de hoy.');
  if (pays) {
    for (const it of read('brain.v1')?.items || []) {
      if (!it.due || it.due < todayISO()) continue;
      const verb = it.kind === 'pago' ? 'Pagar' : it.kind === 'renovacion' ? 'Renovar' : it.kind === 'mantenimiento' ? 'Mantenimiento' : 'Vence';
      const lines = [
        'BEGIN:VEVENT', `UID:micielo-brain-${it.id}@micielo`, `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${icsDate(it.due)}`, `DTEND;VALUE=DATE:${icsDate(addDays(it.due, 1))}`,
        `SUMMARY:${icsEsc(`${verb}: ${it.title}${it.kind === 'pago' && it.cost ? ` (${fmt(it.cost)})` : ''}`)}`,
        `DESCRIPTION:${icsEsc('De tu Second brain en Mi cielo.')}`, 'TRANSP:TRANSPARENT',
      ];
      // Lo que se repite queda repitiéndose en tu calendario.
      if (it.repeat) lines.push(`RRULE:FREQ=MONTHLY;INTERVAL=${it.repeat}`);
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(`${verb}: ${it.title}`)}`, 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT');
      ev.push(lines.join('\r\n'));
    }
  }
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mi cielo//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Mi cielo', ...ev, 'END:VCALENDAR'].join('\r\n');
}

function remindersSheet() {
  const st = hoyState();
  const pays = (read('brain.v1')?.items || []).filter((x) => x.due && x.due >= todayISO()).length;
  const sheet = openSheet(`
    <h3>Recordatorios</h3>
    <p class="muted small">La app no puede mandarte notificaciones sola, pero tu <b>Calendario</b> sí. Te armo un archivo con tus recordatorios y lo agregas una vez.</p>
    <label class="check"><input type="checkbox" id="rAm" ${st.am !== null ? 'checked' : ''}> Check-in de la mañana</label>
    <div class="field"><input id="rAmT" type="time" value="${esc(st.am || '08:30')}"></div>
    <label class="check"><input type="checkbox" id="rPm" ${st.pm !== null ? 'checked' : ''}> Cerrar el día en la noche</label>
    <div class="field"><input id="rPmT" type="time" value="${esc(st.pm || '21:30')}"></div>
    <label class="check"><input type="checkbox" id="rPay" ${pays ? 'checked' : ''} ${pays ? '' : 'disabled'}> Pagos y renovaciones del Second brain ${pays ? `(${pays}, avisa un día antes)` : '(aún no tienes)'}</label>
    <button type="button" class="btn primary" id="rAdd">Agregar a mi Calendario</button>
    <button type="button" class="btn" id="rShare">Compartir el archivo</button>
    <p class="muted small">Al tocar <b>Agregar a mi Calendario</b>, el iPhone te muestra los eventos: toca <b>Agregar todo</b>. Si no aparece, usa <b>Compartir el archivo</b> → <b>Guardar en Archivos</b>, ábrelo desde Archivos y toca <b>Agregar todo</b>.</p>
    <p class="muted small">Tip: cuando te llegue el aviso, abre Mi cielo desde tu pantalla de inicio. Si agregas pagos nuevos, vuelve aquí y agrégalos otra vez.</p>
    <button type="button" class="link small" id="rDone">Ya los tengo, ocultar esta tarjeta</button>`);
  const make = () => {
    st.am = $('#rAm', sheet).checked ? $('#rAmT', sheet).value || '08:30' : null;
    st.pm = $('#rPm', sheet).checked ? $('#rPmT', sheet).value || '21:30' : null;
    settings.save();
    return buildICS({ am: st.am, pm: st.pm, pays: $('#rPay', sheet).checked });
  };
  sheet.addEventListener('click', async (e) => {
    if (e.target.closest('#rAdd')) {
      const ics = make();
      const a = document.createElement('a');
      a.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
      a.download = 'mi-cielo-recordatorios.ics';
      document.body.appendChild(a); a.click(); a.remove();
      st.remindersDone = true; settings.save();
      return;
    }
    if (e.target.closest('#rShare')) {
      const ics = make();
      const file = new File([ics], 'mi-cielo-recordatorios.ics', { type: 'text/calendar' });
      try {
        if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'Recordatorios de Mi cielo' }); st.remindersDone = true; settings.save(); }
        else toast('Tu teléfono no deja compartir archivos desde aquí');
      } catch (err) { /* cancelado */ }
      return;
    }
    if (e.target.closest('#rDone')) { st.remindersDone = true; settings.save(); closeSheet(); render(); }
  });
}

/* ---------------- Eventos ---------------- */

function bind() {
  document.addEventListener('click', (e) => {
    if (e.target.closest('.sheet')) return;
    if (e.target.closest('#syncBtn')) { syncFromClipboard(); return; }
    if (e.target.closest('#syncHelp')) { syncHelp(); return; }
    if (e.target.closest('#remindBtn')) { remindersSheet(); return; }
    const h = e.target.closest('[data-habit]'); if (h) { toggleHabit(h.dataset.habit, h); return; }
    const td = e.target.closest('[data-todo]'); if (td) { toggleTodo(td.dataset.todo, td); return; }
    const m = e.target.closest('[data-mood]');
    if (m) {
      const same = todayEntry()?.mood === m.dataset.mood;
      setDiary({ mood: same ? null : m.dataset.mood });
      $$('[data-mood]').forEach((b) => b.setAttribute('aria-pressed', String(!same && b === m)));
      if (!same) { replay(m, 'just'); burstFrom(m, { count: 8, spread: 50, size: [6, 11] }); }
      refreshHero();
      return;
    }
    const qd = e.target.closest('[data-qdrink]'); if (qd) { quickDrink(qd.dataset.qdrink, qd, qd.dataset.size || null); return; }
    const qt = e.target.closest('[data-qtype]'); if (qt) { quickState.forced = qt.dataset.qtype; paintQuick(); return; }
    if (e.target.closest('#quickSave')) { saveQuick(); return; }
    if (e.target.closest('#finish')) {
      const st = hoyState();
      st.finished = `${todayISO()}-${partOfDay()}`;
      settings.save();
      const done = steps().every((x) => x[1]);
      celebrate('mod_hoy', partOfDay() === 'noche' ? '¡Buenas noches!' : '¡A volar!', done ? 'Check-in completo ✦' : 'Nos vemos al rato ✦', true);
      setTimeout(() => navigate('../'), 1100);
    }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'quick') { quickState.forced = null; paintQuick(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'quick') { e.preventDefault(); saveQuick(); }
    if (e.target.id === 'best') { e.preventDefault(); e.target.blur(); }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'best') { setDiary({ best: e.target.value.trim() }); refreshHero(); toast('Guardado ✓'); }
  });
}

(function start() {
  const st = hoyState();
  st.visit = `${todayISO()}-${partOfDay()}`;
  settings.save();
  bind();
  render();
  initPage();
  if (new URLSearchParams(location.search).has('recordatorios')) setTimeout(remindersSheet, 400);
})();
