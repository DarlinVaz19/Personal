'use strict';

/* Agenda del día: eventos del calendario del iPhone (incluye Google Calendar si está
   agregado en el iPhone), importados con un atajo, más lo de Mi cielo de ese día
   (Countdown, cuidados de los gatos) y pendientes propios. Muestra el tiempo libre. */

const store = createStore('agenda.v1', () => ({ events: [], items: [], importedAt: null }));
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } };

const ui = { date: todayISO(), view: 'dia', week: null };

const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const hhmm = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;
const durTxt = (min) => {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
};
function mapsUrl(place) { return `https://maps.apple.com/?q=${encodeURIComponent(place)}`; }

/* ---------------- Importar del calendario ---------------- */

function parseWhen(s) {
  s = (s || '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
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
        start: allDay ? null : (sameStart ? hhmm(a.getHours() * 60 + a.getMinutes()) : '00:00'),
        end: allDay ? null : (sameEnd ? hhmm(b.getHours() * 60 + b.getMinutes()) : '23:59'),
        // En eventos de varios días: dónde va este día del evento.
        span: sameStart && sameEnd ? null : sameStart ? 'inicia' : sameEnd ? 'termina' : 'continúa',
      });
      if (out.length > 600) break;
    }
  }
  return out;
}

function importText(text) {
  const evs = parseCalendar(text);
  if (!evs.length) {
    alert('No encontré eventos en lo que pegaste. Revisa que el atajo copie líneas como:\n2026-12-03T10:30:00-06:00 | 2026-12-03T11:30:00-06:00 | Dentista | Av. Reforma 123 | No');
    return false;
  }
  // Reemplaza los eventos de calendario de los días importados (y de hoy en adelante dentro del rango).
  const days = new Set(evs.map((e) => e.date));
  const minD = [...days].sort()[0], maxD = [...days].sort().pop();
  const from = minD < todayISO() ? minD : todayISO();
  store.data.events = store.data.events.filter((e) => !(e.source === 'cal' && e.date >= from && e.date <= maxD));
  store.data.events.push(...evs);
  // Limpia eventos de calendario de hace más de 30 días.
  const old = addDays(todayISO(), -30);
  store.data.events = store.data.events.filter((e) => e.date >= old);
  store.data.importedAt = Date.now();
  store.save();
  closeSheet();
  render(true);
  const today = evs.filter((e) => e.date === todayISO()).length;
  celebrate('mod_agenda', `¡${evs.length} evento${evs.length === 1 ? '' : 's'} importado${evs.length === 1 ? '' : 's'}!`, today ? `Hoy tienes ${today}` : `${days.size} día${days.size === 1 ? '' : 's'} con eventos`, true);
  return true;
}

const SHORTCUT_HELP = `
  <p>Primero, revisa que tu Google Calendar esté en el iPhone: <b>Configuración → Apps → Calendario → Cuentas</b> → tu cuenta de Google con <b>Calendarios</b> activado.</p>
  <p>Luego, una sola vez en <b>Atajos</b>:</p>
  <ol>
    <li>Crea un atajo nuevo llamado <b>Agenda a Mi cielo</b>.</li>
    <li>Agrega <b>Buscar eventos del calendario</b> (<i>Find Calendar Events</i>). Filtro: <b>Fecha de inicio · está en los próximos · 7 días</b>. Ordenar por <b>Fecha de inicio</b>, lo más antiguo primero.</li>
    <li>Agrega <b>Repetir con cada</b> sobre los eventos.</li>
    <li>Dentro, agrega <b>Texto</b> con estas variables de <b>Elemento de repetición</b>, separadas por <code>|</code> (barra vertical):<br>
      <code>Fecha de inicio | Fecha de finalización | Título | Ubicación | Todo el día</code><br>
      En las dos fechas elige formato <b>ISO 8601</b> con hora, como en el atajo de sueño.</li>
    <li>Después de <b>Terminar repetición</b>, agrega <b>Combinar texto</b> con <b>Resultados de repetición</b> y <b>Líneas nuevas</b>.</li>
    <li>Agrega <b>Copiar al portapapeles</b>.</li>
  </ol>
  <p class="muted small">Si te avisa que no se permite compartir tantos datos, activa en Configuración → Apps → Atajos → Avanzado “Permitir compartir grandes cantidades de datos”.</p>`;

function importSheet() {
  const sheet = openSheet(`
    <h3>Importar tu calendario</h3>
    <ol class="steps">
      <li>Abre <b>Atajos</b> y ejecuta <b>“Agenda a Mi cielo”</b>. Copia tus eventos de los próximos 7 días.</li>
      <li>Regresa y toca <b>Pegar del portapapeles</b>.</li>
    </ol>
    <button type="button" class="btn primary" id="pasteClip">Pegar del portapapeles</button>
    <details class="manual-paste">
      <summary>¿No funciona? Pégalo a mano</summary>
      <div class="field"><textarea id="pasteArea" placeholder="Mantén presionado aquí y elige Pegar"></textarea></div>
      <button type="button" class="btn" id="importArea">Importar lo pegado</button>
    </details>
    <details class="manual-paste">
      <summary>¿Cómo creo el atajo?</summary>
      <div class="how">${SHORTCUT_HELP}</div>
    </details>`);
  sheet.addEventListener('click', async (e) => {
    if (e.target.closest('#pasteClip')) {
      try {
        const text = await navigator.clipboard.readText();
        if (!text.trim()) { toast('El portapapeles está vacío'); return; }
        importText(text);
      } catch (err) {
        toast('No pude leer el portapapeles; pégalo a mano abajo');
        $('.manual-paste', sheet).open = true;
      }
      return;
    }
    if (e.target.closest('#importArea')) importText($('#pasteArea', sheet).value);
  });
}

/* ---------------- Lo del día ---------------- */

function nextOccurrence(ev, from) {
  if (!ev.yearly) return ev.date;
  const md = ev.date.slice(5);
  let d = `${from.slice(0, 4)}-${md}`;
  if (d < from) d = `${Number(from.slice(0, 4)) + 1}-${md}`;
  return d;
}

function dayItems(date) {
  const items = [];
  for (const e of store.data.events.filter((x) => x.date === date)) {
    items.push({ ...e, kind: e.source === 'cal' ? 'cal' : 'mine', icon: e.source === 'cal' ? 'mod_agenda' : 'tab_nuevo' });
  }
  for (const it of store.data.items.filter((x) => x.date === date)) {
    items.push({ ...it, kind: 'mine', icon: it.done ? 'check' : 'tab_nuevo' });
  }
  // Planes de "Arreglarme": a qué hora arreglarte y salir.
  for (const pl of read('arreglo.v1')?.plans || []) {
    if (pl.date !== date) continue;
    items.push({ id: `ar-${pl.id}`, kind: 'link', href: '../arreglo/', start: pl.start, end: pl.leave, title: `Arréglate para ${pl.title}`, sub: 'Arreglarme', icon: 'mod_arreglo' });
    items.push({ id: `sa-${pl.id}`, kind: 'link', href: '../arreglo/', start: pl.leave, end: null, title: `Sal de casa${pl.travel ? ` (${pl.travel} min de camino)` : ''}`, sub: 'Arreglarme', icon: 'carro' });
  }
  // Countdown
  for (const ev of read('fechas.v1')?.events || []) {
    if (nextOccurrence(ev, date) !== date) continue;
    const ic = ev.kind === 'cumple' ? 'pastel' : ev.kind === 'aniversario' ? 'aniversario' : ev.kind === 'gato' ? 'huella' : ev.kind === 'tablero' ? 'mod_ideas' : ev.kind === 'brain' ? 'mod_brain' : 'evento';
    items.push({ id: `cd-${ev.id}`, kind: 'link', href: ev.brainId ? '../brain/' : '../fechas/', allDay: true, title: ev.name, sub: ev.brainId ? 'Second brain' : 'Countdown', icon: ic });
  }
  // Cuidados de los gatos
  const g = read('gatos.v1') || {};
  for (const h of g.health || []) {
    if (h.next !== date) continue;
    const cat = (g.cats || []).find((c) => c.id === h.catId);
    if (cat) items.push({ id: `gt-${h.id}`, kind: 'link', href: '../gatos/', allDay: true, title: `${cat.name}: ${h.title || 'cuidado'}`, sub: 'Gatos', icon: 'vacuna' });
  }
  const timed = items.filter((x) => !x.allDay && x.start).sort((a, b) => toMin(a.start) - toMin(b.start));
  const allDay = items.filter((x) => x.allDay || !x.start);
  return { timed, allDay };
}

// Huecos libres de 45 min o más entre las 8:00 y las 22:00.
function freeGaps(timed, date) {
  const gaps = [];
  const nowMin = date === todayISO() ? new Date().getHours() * 60 + new Date().getMinutes() : 0;
  let cursor = Math.max(8 * 60, nowMin);
  for (const e of timed) {
    const s = toMin(e.start), en = e.end ? toMin(e.end) : s + 30;
    if (s - cursor >= 45 && s <= 22 * 60) gaps.push({ from: cursor, to: s });
    cursor = Math.max(cursor, en);
  }
  if (22 * 60 - cursor >= 45 && timed.length) gaps.push({ from: cursor, to: 22 * 60 });
  return gaps;
}

/* ---------------- Vistas ---------------- */

function renderDays() {
  const today = todayISO();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  $('#days').innerHTML = days.map((d) => {
    const { timed, allDay } = dayItems(d);
    const n = timed.length + allDay.length;
    const dt = dateOf(d);
    return `<button type="button" class="day-pill ${d === ui.date ? 'sel' : ''}" data-day="${d}">
      <small>${d === today ? 'Hoy' : dt.toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', '')}</small>
      <b>${dt.getDate()}</b>
      <span class="dots">${'<i></i>'.repeat(Math.min(n, 3))}</span>
    </button>`;
  }).join('');
}

function renderHero(animate) {
  const { timed, allDay } = dayItems(ui.date);
  const isToday = ui.date === todayISO();
  const gaps = freeGaps(timed, ui.date);
  const free = gaps.reduce((a, g) => a + (g.to - g.from), 0);
  const n = timed.length + allDay.length;
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const next = isToday ? timed.find((e) => toMin(e.end || e.start) >= nowMin) : timed[0];
  const label = isToday ? 'Hoy' : dateOf(ui.date).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#hero').innerHTML = `
    <span class="shine"></span>
    <span class="moon">${icon('mod_agenda')}</span>
    <div class="k">${esc(label.charAt(0).toUpperCase() + label.slice(1))}</div>
    <div class="v">${n ? `${n} cosa${n === 1 ? '' : 's'} en tu día` : 'Día despejado ✦'}</div>
    <div class="meta">
      ${next ? `<span>${isToday && toMin(next.start) <= nowMin ? 'Ahora' : isToday && timed[0] !== next ? 'Siguiente' : 'Primero'}: ${esc(next.start)} · ${esc(next.title)}</span>` : ''}
      ${timed.length ? `<span>${durTxt(free)} libres</span>` : ''}
    </div>`;
  if (animate) replay($('#hero'), 'bump');
}

function rowHTML(e, i) {
  let time = e.allDay || !e.start ? '<span class="t-all">Todo el día</span>' : `<b>${esc(e.start)}</b>${e.end ? `<small>${esc(e.end)}</small>` : ''}`;
  if (e.span === 'inicia') time = `<b>${esc(e.start)}</b><small>sigue →</small>`;
  if (e.span === 'termina') time = `<small>hasta</small><b>${esc(e.end)}</b>`;
  const tag = (e.kind === 'cal' ? 'Calendario' : e.kind === 'mine' ? 'Pendiente' : e.sub) + (e.span ? ` · ${e.span}` : '');
  return `
    <button type="button" class="ev ${e.kind} ${e.done ? 'done' : ''} ${e.now ? 'now' : ''}" data-ev="${esc(e.id)}" style="--i:${i}">
      <span class="ev-time">${time}</span>
      <span class="ev-dot"></span>
      <span class="ev-body">
        <span class="ev-title">${icon(e.icon, 'mini')}${esc(e.title)}</span>
        ${e.location ? `<span class="ev-loc">${icon('pin', 'mini')}${esc(e.location)}</span>` : ''}
        <span class="ev-tag">${esc(tag || '')}</span>
      </span>
    </button>`;
}

function renderTimeline() {
  const { timed, allDay } = dayItems(ui.date);
  const isToday = ui.date === todayISO();
  if (!timed.length && !allDay.length) {
    $('#timeline').innerHTML = `<div class="empty">${icon('mod_agenda')}<b>Nada agendado</b>Importa tu calendario o agrega un pendiente.</div>`;
    return;
  }
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const gaps = freeGaps(timed, ui.date);
  const rows = [];
  for (const e of timed) rows.push({ at: toMin(e.start), html: null, e: { ...e, now: isToday && toMin(e.start) <= nowMin && toMin(e.end || e.start) >= nowMin } });
  for (const g of gaps) rows.push({ at: g.from + 0.5, gap: g });
  if (isToday) rows.push({ at: nowMin + 0.1, nowLine: true });
  rows.sort((a, b) => a.at - b.at);
  let i = 0;
  $('#timeline').innerHTML = `
    ${allDay.length ? `<div class="allday">${allDay.map((e) => rowHTML(e, i++)).join('')}</div>` : ''}
    ${rows.map((r) => {
      if (r.nowLine) return `<div class="now-line"><span>Ahora · ${hhmm(nowMin)}</span></div>`;
      if (r.gap) return `<div class="gap" style="--i:${i++}">✦ Tiempo libre · ${durTxt(r.gap.to - r.gap.from)} <small>${hhmm(r.gap.from)}–${hhmm(r.gap.to)}</small></div>`;
      return rowHTML(r.e, i++);
    }).join('')}`;
}

function renderSync() {
  const t = store.data.importedAt;
  $('#syncInfo').textContent = t
    ? `Calendario importado ${new Date(t).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'short' })} a las ${new Date(t).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}.`
    : 'Aún no has importado tu calendario.';
}


/* ---------------- Vista Semana (bullet journal) ---------------- */

const DOODLES = [
  [/cumple|birthday|🎉|🎂/i, 'pastel'],
  [/pago|renta|caasim|banco|tarjeta|n[oó]mina|quincena/i, 'mod_finanzas'],
  [/cena|comida|desayuno|caf[eé]|brunch|restaurante/i, 'comida'],
  [/gym|correr|yoga|pilates|entren/i, 'ejercicio'],
  [/vuelo|viaje|aeropuerto|vacaciones/i, 'avion'],
  [/dra?\.?\s|doctor|consult|usg|rx|cl[ií]nica|dentista|m[eé]dic/i, 'salud'],
  [/clase|curso|ingl[eé]s|estudi|examen/i, 'estudiar'],
  [/junta|reuni[oó]n|zoom|trabajo|expo|oficina/i, 'trabajo'],
  [/gat|veterinari/i, 'huella'],
  [/super|compras|mandado/i, 'super'],
];
function doodleFor(items) {
  for (const it of items) for (const [re, ic] of DOODLES) if (re.test(it.title || '')) return ic;
  return null;
}

function mondayOf(iso) {
  const d = dateOf(iso);
  const dow = (d.getDay() + 6) % 7;
  return addDays(iso, -dow);
}

function softCase(t) {
  const s = String(t || '').trim();
  return s.length > 3 && s === s.toLocaleUpperCase('es-MX') ? s.toLocaleLowerCase('es-MX').replace(/^./, (c) => c.toLocaleUpperCase('es-MX')) : s;
}

function miniMonth(anyIso) {
  const ym = monthOf(anyIso);
  const [y, m] = ym.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const n = new Date(y, m, 0).getDate();
  const off = (first.getDay() + 6) % 7;
  const today = todayISO();
  const wk0 = ui.week, wk6 = addDays(ui.week, 6);
  let cells = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<i class="mh">${d}</i>`).join('');
  for (let i = 0; i < off; i++) cells += '<i></i>';
  for (let d = 1; d <= n; d++) {
    const iso = `${ym}-${pad(d)}`;
    const { timed, allDay } = dayItems(iso);
    const busy = timed.length + allDay.length > 0;
    cells += `<i class="${busy ? 'busy' : ''} ${iso === today ? 'today' : ''} ${iso >= wk0 && iso <= wk6 ? 'wk' : ''}">${d}</i>`;
  }
  return `<div class="mini-cal">${cells}</div>`;
}

function renderWeek() {
  const start = ui.week;
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const monthName = dateOf(days[3]).toLocaleDateString('es-MX', { month: 'long' });
  const range = `${dateOf(days[0]).getDate()} – ${dateOf(days[6]).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }).replace('.', '')}`;
  const today = todayISO();
  const blocks = days.map((d, i) => {
    const { timed, allDay } = dayItems(d);
    const all = [...allDay, ...timed];
    const doodle = doodleFor(all);
    const dt = dateOf(d);
    const lines = all.length ? all.map((e) => {
      const done = e.done ? 'done' : '';
      let bullet = '•';
      if (e.kind === 'mine') bullet = e.done ? '✕' : '☐';
      else if (e.kind === 'link') bullet = '★';
      else if (e.allDay || !e.start) bullet = '○';
      const time = e.allDay || !e.start ? '' : `<span class="bj-time">${esc(e.span === 'termina' ? `hasta ${e.end}` : e.start)}</span>`;
      return `<li class="${done} ${e.kind}" ${e.kind === 'mine' ? `data-toggle-item="${esc(e.id)}"` : `data-ev="${esc(e.id)}"`}>
        <span class="bj-bullet">${bullet}</span>${time}<span class="bj-text">${esc(softCase(e.title))}</span></li>`;
    }).join('') : '<li class="empty-day"><span class="bj-bullet">–</span><span class="bj-text">día libre ✧</span></li>';
    return `
      <section class="bj-day ${d === today ? 'is-today' : ''}" style="--i:${i}">
        <header>
          <h4><span>${esc(dt.toLocaleDateString('es-MX', { weekday: 'long' }))}</span></h4>
          <small>${esc(dt.toLocaleDateString('es-MX', { day: 'numeric', month: 'long' }))}</small>
          ${doodle ? `<span class="bj-doodle">${icon(doodle)}</span>` : ''}
        </header>
        <ul>${lines}</ul>
        <button type="button" class="bj-add" data-add-day="${d}">+ agregar</button>
      </section>`;
  }).join('');
  const nEv = days.reduce((a, d) => { const x = dayItems(d); return a + x.timed.length + x.allDay.length; }, 0);
  $('#week').innerHTML = `
    <div class="bj-page">
      <span class="bj-tape t1"></span><span class="bj-tape t2"></span>
      <div class="bj-cover">
        <div>
          <div class="bj-month">${esc(monthName)}</div>
          <div class="bj-range">semana del ${esc(range)}</div>
          <div class="bj-count">${nEv} cosa${nEv === 1 ? '' : 's'} esta semana</div>
        </div>
        ${miniMonth(days[3])}
      </div>
      <div class="bj-nav">
        <button type="button" data-week="-7" aria-label="Semana anterior">‹ anterior</button>
        <button type="button" data-week="0">esta semana</button>
        <button type="button" data-week="7" aria-label="Semana siguiente">siguiente ›</button>
      </div>
      <div class="bj-days">${blocks}</div>
      <div class="bj-key"><span>• evento</span><span>○ todo el día</span><span>☐ pendiente</span><span>★ countdown</span></div>
    </div>`;
}

function render(animate = false) {
  const week = ui.view === 'semana';
  $('#dayView').hidden = week;
  $('#week').hidden = !week;
  for (const b of $$('#viewToggle [data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === ui.view));
  if (week) renderWeek(); else { renderDays(); renderHero(animate); renderTimeline(); }
  renderSync();
}

/* ---------------- Detalle y pendientes ---------------- */

function findAny(id) {
  return store.data.events.find((x) => x.id === id) || store.data.items.find((x) => x.id === id);
}

function detailSheet(id) {
  const e = findAny(id);
  if (!e) return;
  if (e.source !== 'cal') { itemSheet(e.id); return; }
  const sheet = openSheet(`
    <h3>${esc(e.title)}</h3>
    <p class="detail-when">${icon('mod_agenda', 'mini')} ${esc(dateOf(e.date).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }))} · ${e.allDay ? 'Todo el día' : `${esc(e.start)}${e.end ? `–${esc(e.end)}` : ''}`}</p>
    ${e.location ? `<p class="detail-loc">${icon('pin', 'mini')} ${esc(e.location)}</p>
      <a class="btn primary" href="${mapsUrl(e.location)}" target="_blank" rel="noopener">Cómo llegar (Mapas)</a>
      <a class="btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.location)}" target="_blank" rel="noopener">Abrir en Google Maps</a>` : ''}
    ${e.start && !e.allDay ? `<a class="btn" href="../arreglo/?ev=${encodeURIComponent(e.id)}" data-nav>${icon('mod_arreglo', 'mini')} ¿A qué hora me arreglo?</a>` : ''}
    <p class="muted small">Viene de tu calendario. Para cambiarlo, edítalo en Google Calendar y vuelve a importar.</p>`);
  return sheet;
}

function itemSheet(id) {
  const it = id ? store.data.items.find((x) => x.id === id) : null;
  const sheet = openSheet(`
    <h3>${it ? 'Editar pendiente' : 'Nuevo pendiente'}</h3>
    <div class="field"><label class="label" for="iTitle">¿Qué tienes que hacer?</label><input id="iTitle" value="${esc(it?.title || '')}" placeholder="Ej. Recoger paquete, llamar a mamá" autocomplete="off"></div>
    <div class="field"><label class="label" for="iDate">Día</label><input id="iDate" type="date" value="${esc(it?.date || ui.date)}"></div>
    <div class="two">
      <div class="field"><label class="label" for="iStart">Hora (opcional)</label><input id="iStart" type="time" value="${esc(it?.start || '')}"></div>
      <div class="field"><label class="label" for="iEnd">Termina (opcional)</label><input id="iEnd" type="time" value="${esc(it?.end || '')}"></div>
    </div>
    <div class="field"><label class="label" for="iLoc">Lugar o dirección (opcional)</label><input id="iLoc" value="${esc(it?.location || '')}" placeholder="Ej. Plaza Galerías" autocomplete="off"></div>
    <button type="button" class="btn primary" id="saveI">${it ? 'Guardar cambios' : 'Agregar a mi agenda'}</button>
    ${it ? `<button type="button" class="btn" id="doneI">${it.done ? 'Marcar como pendiente' : '✓ Marcar como hecho'}</button>
      ${it.location ? `<a class="btn" href="${mapsUrl(it.location)}" target="_blank" rel="noopener">Cómo llegar (Mapas)</a>` : ''}
      ${it.start ? `<a class="btn" href="../arreglo/?ev=${encodeURIComponent(it.id)}" data-nav>${icon('mod_arreglo', 'mini')} ¿A qué hora me arreglo?</a>` : ''}
      <button type="button" class="btn danger" id="delI">Eliminar</button>` : ''}`);
  if (!it) setTimeout(() => $('#iTitle', sheet)?.focus(), 300);
  sheet.addEventListener('click', (e) => {
    if (e.target.closest('#saveI')) {
      const title = $('#iTitle', sheet).value.trim();
      if (!title) { toast('Escribe qué tienes que hacer'); return; }
      const start = $('#iStart', sheet).value || null;
      const data = { title, date: $('#iDate', sheet).value || ui.date, start, end: start ? ($('#iEnd', sheet).value || null) : null, allDay: !start, location: $('#iLoc', sheet).value.trim() };
      if (it) Object.assign(it, data); else store.data.items.push({ id: uid(), createdAt: Date.now(), done: false, ...data });
      store.save(); closeSheet();
      ui.date = data.date; render(true);
      if (!it) celebrate('tab_nuevo', 'Agregado a tu agenda', start ? `${start} · ${title}` : title);
      return;
    }
    if (e.target.closest('#doneI')) {
      it.done = !it.done; store.save(); closeSheet(); render();
      if (it.done) burst(window.innerWidth / 2, window.innerHeight / 2, { count: 16, spread: 120 });
      return;
    }
    if (e.target.closest('#delI') && confirm('¿Eliminar este pendiente?')) {
      store.data.items = store.data.items.filter((x) => x.id !== it.id);
      store.save(); closeSheet(); render();
    }
  });
}

function bind() {
  ui.week = mondayOf(todayISO());
  try { if (localStorage.getItem('agenda.vista') === 'semana') ui.view = 'semana'; } catch (e) { /* sin almacenamiento */ }
  $('#viewToggle').addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]');
    if (!b) return;
    ui.view = b.dataset.view;
    try { localStorage.setItem('agenda.vista', ui.view); } catch (err) { /* sin almacenamiento */ }
    render(true);
    replay(b, 'just');
  });
  $('#week').addEventListener('click', (e) => {
    const w = e.target.closest('[data-week]');
    if (w) { const n = Number(w.dataset.week); ui.week = n ? addDays(ui.week, n) : mondayOf(todayISO()); renderWeek(); return; }
    const add = e.target.closest('[data-add-day]');
    if (add) { ui.date = add.dataset.addDay; itemSheet(null); return; }
    const t = e.target.closest('[data-toggle-item]');
    if (t) {
      const it = store.data.items.find((x) => x.id === t.dataset.toggleItem);
      if (it) { it.done = !it.done; store.save(); renderWeek(); if (it.done) burstFrom($(`[data-toggle-item="${CSS.escape(it.id)}"]`), { count: 10, spread: 50, size: [6, 11] }); }
      return;
    }
    const ev = e.target.closest('[data-ev]');
    if (ev) {
      const id = ev.dataset.ev;
      if (id.startsWith('cd-')) { location.href = '../fechas/'; return; }
      if (id.startsWith('gt-')) { location.href = '../gatos/'; return; }
    if (id.startsWith('ar-') || id.startsWith('sa-')) { location.href = '../arreglo/'; return; }
      detailSheet(id);
    }
  });
  $('#importCal').addEventListener('click', importSheet);
  $('#addItem').addEventListener('click', () => itemSheet(null));
  $('#days').addEventListener('click', (e) => {
    const d = e.target.closest('[data-day]');
    if (d) { ui.date = d.dataset.day; render(true); }
  });
  $('#timeline').addEventListener('click', (e) => {
    const ev = e.target.closest('[data-ev]');
    if (!ev) return;
    const id = ev.dataset.ev;
    if (id.startsWith('cd-')) { location.href = '../fechas/'; return; }
    if (id.startsWith('gt-')) { location.href = '../gatos/'; return; }
    if (id.startsWith('ar-') || id.startsWith('sa-')) { location.href = '../arreglo/'; return; }
    detailSheet(id);
  });
  // Actualiza la línea de "Ahora" cada minuto.
  setInterval(() => { if (ui.date === todayISO()) { renderHero(); renderTimeline(); } }, 60000);
}

// Limpia pendientes hechos de hace más de 30 días.
(function tidy() {
  const old = addDays(todayISO(), -30);
  const before = store.data.items.length;
  store.data.items = store.data.items.filter((x) => !(x.done && x.date < old));
  if (store.data.items.length !== before) store.save();
})();

bind();
render();
initPage();
