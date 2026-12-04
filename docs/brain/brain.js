'use strict';

/* Second brain: índice de documentos importantes (casa, autos, garantías, renovaciones…)
   con fechas de vencimiento, mantenimientos que se repiten y enlaces a sus carpetas y
   archivos en Google Drive. Los vencimientos aparecen en Countdown y en la Agenda. */

const store = createStore('brain.v1', () => ({ drive: { root: null, areas: {} }, items: [] }));

const AREAS = [
  { id: 'casa', name: 'Casa', icon: 'casa' },
  { id: 'autos', name: 'Autos', icon: 'carro' },
  { id: 'mantenimientos', name: 'Mantenimientos', icon: 'herramienta' },
  { id: 'garantias', name: 'Garantías', icon: 'escudo' },
  { id: 'renovaciones', name: 'Renovaciones', icon: 'renovar' },
  { id: 'seguros', name: 'Seguros', icon: 'escudo' },
  { id: 'identificaciones', name: 'Identificaciones', icon: 'credencial' },
  { id: 'salud', name: 'Salud', icon: 'salud' },
  { id: 'gatos', name: 'Gatos', icon: 'huella' },
  { id: 'facturas', name: 'Facturas y recibos', icon: 'debo' },
];
const KINDS = {
  documento: { name: 'Documento', due: 'Vence (opcional)' },
  garantia: { name: 'Garantía', due: 'La garantía vence' },
  mantenimiento: { name: 'Mantenimiento', due: 'Próximo mantenimiento' },
  renovacion: { name: 'Renovación', due: 'Renovar antes del' },
  poliza: { name: 'Póliza', due: 'La póliza vence' },
};
// Sugerencias rápidas por área: [título, tipo, repetir cada N meses]
const TEMPLATES = {
  casa: [['Predial', 'renovacion', 12], ['Contrato de renta', 'documento', 12], ['Mantenimiento del boiler', 'mantenimiento', 12], ['Fumigación', 'mantenimiento', 6], ['Escrituras', 'documento', 0]],
  autos: [['Verificación', 'renovacion', 6], ['Seguro del auto', 'poliza', 12], ['Tenencia / refrendo', 'renovacion', 12], ['Servicio del auto', 'mantenimiento', 6], ['Tarjeta de circulación', 'documento', 0], ['Licencia de conducir', 'renovacion', 36]],
  mantenimientos: [['Limpieza del aire acondicionado', 'mantenimiento', 12], ['Cambio de filtro de agua', 'mantenimiento', 6], ['Revisión de gas', 'mantenimiento', 12], ['Limpieza de tinaco', 'mantenimiento', 12]],
  garantias: [['Garantía del celular', 'garantia', 0], ['Garantía de electrodoméstico', 'garantia', 0], ['Garantía de la laptop', 'garantia', 0]],
  renovaciones: [['Pasaporte', 'renovacion', 72], ['INE', 'renovacion', 120], ['Membresía del gym', 'renovacion', 12], ['Suscripción anual', 'renovacion', 12]],
  seguros: [['Seguro de gastos médicos', 'poliza', 12], ['Seguro de vida', 'poliza', 12], ['Seguro de la casa', 'poliza', 12]],
  identificaciones: [['INE', 'documento', 0], ['Pasaporte', 'documento', 0], ['CURP', 'documento', 0], ['Acta de nacimiento', 'documento', 0], ['Constancia de situación fiscal', 'documento', 0]],
  salud: [['Estudios médicos', 'documento', 0], ['Recetas', 'documento', 0], ['Cartilla de vacunación', 'documento', 0], ['Chequeo anual', 'mantenimiento', 12]],
  gatos: [['Cartilla de vacunación', 'documento', 0], ['Microchip', 'documento', 0], ['Seguro de mascota', 'poliza', 12]],
  facturas: [['Factura', 'documento', 0], ['Recibo de luz', 'documento', 0], ['Recibo de agua', 'documento', 0]],
};

const ui = { area: null, q: '' };
const areaOf = (id) => AREAS.find((a) => a.id === id) || AREAS[0];
const folderUrl = (id) => (id ? `https://drive.google.com/drive/folders/${id}` : null);

function addMonths(iso, n) {
  const d = dateOf(iso);
  const day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return isoOf(d);
}

function dueBadge(due) {
  if (!due) return '';
  const d = daysBetween(todayISO(), due);
  if (d < 0) return `<span class="badge late">venció hace ${-d} día${d === -1 ? '' : 's'}</span>`;
  if (d === 0) return '<span class="badge late">¡hoy!</span>';
  if (d <= 30) return `<span class="badge soon">en ${d} día${d === 1 ? '' : 's'}</span>`;
  return `<span class="badge">${esc(shortDate(due))}</span>`;
}

/* ---------------- Countdown ---------------- */

// Cada ficha con fecha aparece en Countdown (y de ahí en Agenda e Inicio).
function syncCountdown(it, removed = false) {
  let f;
  try { f = JSON.parse(localStorage.getItem('fechas.v1')) || { events: [] }; } catch (e) { f = { events: [] }; }
  f.events = f.events || [];
  const i = f.events.findIndex((e) => e.brainId === it.id);
  if (removed || !it.due) { if (i >= 0) f.events.splice(i, 1); else return; }
  else {
    const verb = { garantia: 'Vence garantía', mantenimiento: 'Mantenimiento', renovacion: 'Renovar', poliza: 'Vence póliza', documento: 'Vence' }[it.kind] || 'Vence';
    const ev = { ...(i >= 0 ? f.events[i] : { id: uid(), createdAt: Date.now() }), brainId: it.id, kind: 'brain', name: `${verb}: ${it.title}`, yearly: false, knowYear: true, date: it.due };
    if (i >= 0) f.events[i] = ev; else f.events.push(ev);
  }
  localStorage.setItem('fechas.v1', JSON.stringify(f));
}

/* ---------------- Vistas ---------------- */

function itemCard(it, i) {
  const a = areaOf(it.area);
  return `
    <button type="button" class="b-item" data-item="${esc(it.id)}" style="--i:${i}">
      <span class="bubble">${icon(a.icon)}</span>
      <span class="main">
        <span class="t">${esc(it.title)}</span>
        <span class="s">${esc([KINDS[it.kind]?.name, ui.area ? '' : a.name, it.provider, it.cost ? fmt(it.cost) : ''].filter(Boolean).join(' · '))}</span>
        ${it.repeat ? `<span class="s rep">${icon('renovar', 'mini')} cada ${it.repeat >= 12 && it.repeat % 12 === 0 ? `${it.repeat / 12} año${it.repeat === 12 ? '' : 's'}` : `${it.repeat} meses`}</span>` : ''}
      </span>
      <span class="b-right">${dueBadge(it.due)}${it.driveUrl ? `<span class="drive-dot" title="Tiene archivo en Drive">${icon('mod_ideas', 'mini')}</span>` : ''}</span>
    </button>`;
}

function renderHome() {
  $('#title').textContent = 'Second brain';
  const items = store.data.items;
  const soon = items.filter((x) => x.due && daysBetween(todayISO(), x.due) <= 60).sort((a, b) => a.due.localeCompare(b.due));
  const q = ui.q.trim().toLocaleLowerCase('es-MX');
  const found = q ? items.filter((x) => `${x.title} ${x.provider || ''} ${x.notes || ''}`.toLocaleLowerCase('es-MX').includes(q)) : [];
  const counts = Object.fromEntries(AREAS.map((a) => [a.id, items.filter((x) => x.area === a.id).length]));
  const root = folderUrl(store.data.drive.root);
  $('#view').innerHTML = `
    <section class="hero brain-hero" data-photo-card>
      <span class="shine"></span>
      <span class="moon">${icon('mod_brain')}</span>
      <div class="k">Tu segundo cerebro</div>
      <div class="v">${items.length} ficha${items.length === 1 ? '' : 's'}</div>
      <div class="meta"><span>${soon.length ? `${soon.length} por vencer o renovar` : 'Nada por vencer pronto ✦'}</span></div>
      <div class="hero-actions">
        ${root ? `<a class="btn small" href="${root}" target="_blank" rel="noopener">${icon('mod_ideas', 'mini')} Abrir en Drive</a>` : ''}
        <button type="button" class="btn small" id="connect">${root ? 'Carpetas de Drive' : 'Conectar con Drive'}</button>
      </div>
    </section>
    <div class="field search"><input id="q" type="search" placeholder="Buscar: póliza, verificación, garantía…" value="${esc(ui.q)}" autocomplete="off"></div>
    ${q ? `<h2>Resultados</h2>${found.length ? `<div class="b-list">${found.map(itemCard).join('')}</div>` : '<p class="muted">Nada con ese nombre.</p>'}` : ''}
    ${!q && soon.length ? `<h2>Por vencer o renovar</h2><div class="b-list">${soon.map(itemCard).join('')}</div>` : ''}
    ${!q ? `<h2>Áreas</h2>
    <div class="areas">${AREAS.map((a, i) => `
      <button type="button" class="area" data-area="${a.id}" style="--i:${i}">
        <span class="area-ic">${icon(a.icon)}</span>
        <b>${esc(a.name)}</b>
        <small>${counts[a.id] ? `${counts[a.id]} ficha${counts[a.id] === 1 ? '' : 's'}` : 'Vacía'}</small>
      </button>`).join('')}</div>` : ''}`;
}

function renderArea() {
  const a = areaOf(ui.area);
  $('#title').textContent = a.name;
  const items = store.data.items.filter((x) => x.area === a.id)
    .sort((x, y) => (x.due ? 0 : 1) - (y.due ? 0 : 1) || (x.due || '').localeCompare(y.due || '') || x.title.localeCompare(y.title));
  const used = new Set(items.map((x) => x.title.toLowerCase()));
  const tpls = (TEMPLATES[a.id] || []).filter(([t]) => !used.has(t.toLowerCase()));
  const folder = folderUrl(store.data.drive.areas[a.id]);
  $('#view').innerHTML = `
    <button type="button" class="link back" data-back>‹ Todas las áreas</button>
    <div class="area-head">
      <span class="area-ic big">${icon(a.icon)}</span>
      <div><b>${esc(a.name)}</b><small>${items.length} ficha${items.length === 1 ? '' : 's'}</small></div>
      ${folder ? `<a class="btn small" href="${folder}" target="_blank" rel="noopener">${icon('mod_ideas', 'mini')} Carpeta en Drive</a>` : ''}
    </div>
    ${tpls.length ? `<h2>Agregar rápido</h2><div class="chips tpl">${tpls.map(([t, k, r]) => `<button type="button" class="chip" data-tpl="${esc(t)}" data-kind="${k}" data-rep="${r}">+ ${esc(t)}</button>`).join('')}</div>` : ''}
    <h2>Fichas</h2>
    ${items.length ? `<div class="b-list">${items.map(itemCard).join('')}</div>` : `<div class="empty">${icon(a.icon)}<b>Aún no hay fichas</b>Usa “Agregar rápido” o toca +.</div>`}`;
}

function render() { if (ui.area) renderArea(); else renderHome(); }

/* ---------------- Ficha ---------------- */

function itemSheet(id, preset = {}) {
  const it = id ? store.data.items.find((x) => x.id === id) : null;
  const st = { area: it?.area || preset.area || ui.area || 'casa', kind: it?.kind || preset.kind || 'documento', repeat: it?.repeat ?? preset.repeat ?? 0 };
  const sheet = openSheet(`
    <h3>${it ? 'Editar ficha' : 'Nueva ficha'}</h3>
    <div class="field"><label class="label" for="bTitle">Nombre</label><input id="bTitle" value="${esc(it?.title || preset.title || '')}" placeholder="Ej. Seguro del auto" autocomplete="off"></div>
    <div class="field"><div class="label">Área</div><div class="chips" id="bAreas"></div></div>
    <div class="field"><div class="label">Tipo</div><div class="chips" id="bKinds"></div></div>
    <div class="two">
      <div class="field"><label class="label" for="bDate">Fecha (emisión o la última vez)</label><input id="bDate" type="date" value="${esc(it?.date || '')}"></div>
      <div class="field"><label class="label" for="bDue" id="bDueLabel"></label><input id="bDue" type="date" value="${esc(it?.due || '')}"></div>
    </div>
    <div class="field"><div class="label">Se repite</div><div class="chips" id="bRep"></div></div>
    <div class="two">
      <div class="field"><label class="label" for="bCost">Costo (opcional)</label><input id="bCost" inputmode="decimal" value="${it?.cost ?? ''}" placeholder="$0.00"></div>
      <div class="field"><label class="label" for="bProv">Proveedor o lugar</label><input id="bProv" value="${esc(it?.provider || '')}" placeholder="Ej. GNP, Liverpool" autocomplete="off"></div>
    </div>
    <div class="two">
      <div class="field"><label class="label" for="bPhone">Teléfono (opcional)</label><input id="bPhone" type="tel" value="${esc(it?.phone || '')}" autocomplete="off"></div>
      <div class="field"><label class="label" for="bNum">Póliza, serie o folio</label><input id="bNum" value="${esc(it?.number || '')}" autocomplete="off"></div>
    </div>
    <div class="field"><label class="label" for="bDrive">Enlace del archivo en Drive (opcional)</label><input id="bDrive" type="url" value="${esc(it?.driveUrl || '')}" placeholder="En Drive: ⋯ → Copiar vínculo, y pégalo aquí" autocomplete="off"></div>
    <div class="field"><label class="label" for="bNotes">Notas</label><textarea id="bNotes" placeholder="Qué cubre, a quién llamar, detalles…">${esc(it?.notes || '')}</textarea></div>
    <button type="button" class="btn primary" id="bSave">${it ? 'Guardar cambios' : 'Guardar ficha'}</button>
    ${it?.repeat && it?.due ? `<button type="button" class="btn" id="bDone">${icon('renovar', 'mini')} Ya lo hice / renové: siguiente ${esc(shortDate(addMonths(it.due, it.repeat)))}</button>` : ''}
    ${it?.driveUrl ? `<a class="btn" href="${esc(it.driveUrl)}" target="_blank" rel="noopener">Abrir archivo en Drive</a>` : ''}
    ${!it?.driveUrl && store.data.drive.areas[st.area] ? `<a class="btn" href="${folderUrl(store.data.drive.areas[st.area])}" target="_blank" rel="noopener">Abrir la carpeta para subir el archivo</a>` : ''}
    ${it?.phone ? `<a class="btn" href="tel:${esc(it.phone.replace(/[^\d+]/g, ''))}">Llamar a ${esc(it.provider || 'proveedor')}</a>` : ''}
    ${it?.history?.length ? `<h3 class="hist-title">Historial</h3><div class="hist">${it.history.slice().reverse().map((h) => `<div><span>${esc(shortDate(h.date))}</span><span>${h.cost ? fmt(h.cost) : ''}</span></div>`).join('')}</div>` : ''}
    ${it ? '<button type="button" class="btn danger" id="bDel">Eliminar ficha</button>' : ''}`);

  const paint = () => {
    $('#bAreas', sheet).innerHTML = AREAS.map((a) => `<button type="button" class="chip" data-a="${a.id}" aria-pressed="${st.area === a.id}">${icon(a.icon)}${esc(a.name)}</button>`).join('');
    $('#bKinds', sheet).innerHTML = Object.entries(KINDS).map(([k, v]) => `<button type="button" class="chip" data-k="${k}" aria-pressed="${st.kind === k}">${v.name}</button>`).join('');
    $('#bRep', sheet).innerHTML = [[0, 'No'], [6, 'Cada 6 meses'], [12, 'Cada año'], [24, 'Cada 2 años'], [36, 'Cada 3 años']].map(([n, l]) =>
      `<button type="button" class="chip" data-r="${n}" aria-pressed="${Number(st.repeat) === n}">${l}</button>`).join('');
    $('#bDueLabel', sheet).textContent = KINDS[st.kind].due;
  };
  paint();
  if (!it) setTimeout(() => $('#bTitle', sheet)?.focus(), 300);

  sheet.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]'); if (a) { st.area = a.dataset.a; paint(); return; }
    const k = e.target.closest('[data-k]'); if (k) { st.kind = k.dataset.k; paint(); return; }
    const r = e.target.closest('[data-r]');
    if (r) {
      st.repeat = Number(r.dataset.r); paint();
      // Si hay fecha de último y no de próximo, la calcula.
      if (st.repeat && $('#bDate', sheet).value && !$('#bDue', sheet).value) $('#bDue', sheet).value = addMonths($('#bDate', sheet).value, st.repeat);
      return;
    }
    if (e.target.closest('#bSave')) {
      const title = $('#bTitle', sheet).value.trim();
      if (!title) { toast('Escribe un nombre'); return; }
      const cost = parseAmount($('#bCost', sheet).value);
      const data = {
        title, area: st.area, kind: st.kind, repeat: Number(st.repeat) || 0,
        date: $('#bDate', sheet).value || null, due: $('#bDue', sheet).value || null,
        cost: Number.isFinite(cost) ? cost : null, provider: $('#bProv', sheet).value.trim(), phone: $('#bPhone', sheet).value.trim(),
        number: $('#bNum', sheet).value.trim(), driveUrl: $('#bDrive', sheet).value.trim(), notes: $('#bNotes', sheet).value.trim(),
      };
      let item = it;
      if (it) Object.assign(it, data, { updatedAt: Date.now() });
      else { item = { id: uid(), createdAt: Date.now(), history: [], ...data }; store.data.items.push(item); }
      if (!store.save()) return;
      syncCountdown(item);
      closeSheet(); render();
      celebrate(areaOf(item.area).icon, it ? 'Ficha actualizada' : '¡Ficha guardada!', item.due ? `En Countdown: ${shortDate(item.due)}` : areaOf(item.area).name);
      return;
    }
    if (e.target.closest('#bDone')) {
      it.history = it.history || [];
      const cost = parseAmount($('#bCost', sheet).value);
      it.history.push({ date: todayISO(), cost: Number.isFinite(cost) ? cost : null });
      it.date = todayISO();
      it.due = addMonths(it.due, it.repeat);
      store.save(); syncCountdown(it); closeSheet(); render();
      celebrate('renovar', '¡Listo!', `Siguiente: ${shortDate(it.due)}`, true);
      return;
    }
    if (e.target.closest('#bDel') && confirm(`¿Eliminar "${it.title}"? (El archivo en Drive no se borra.)`)) {
      store.data.items = store.data.items.filter((x) => x.id !== it.id);
      store.save(); syncCountdown(it, true); closeSheet(); render();
    }
  });
}

/* ---------------- Conectar con Drive ---------------- */

// Acepta el código de configuración (MICIELO-DRIVE:{…}) o el enlace de la carpeta principal.
function parseDriveConfig(text) {
  text = (text || '').trim();
  const m = text.match(/MICIELO-DRIVE:\s*(\{[\s\S]*\})/);
  if (m) {
    const cfg = JSON.parse(m[1]);
    return { root: cfg.root || null, areas: cfg.areas || {} };
  }
  const id = text.match(/folders\/([\w-]{10,})/);
  if (id) return { root: id[1], areas: store.data.drive.areas || {} };
  return null;
}

function connectSheet() {
  const d = store.data.drive;
  const sheet = openSheet(`
    <h3>Carpetas de Google Drive</h3>
    <p class="muted small">Pega aquí el código de configuración que te pasé (empieza con <code>MICIELO-DRIVE:</code>) o el enlace de tu carpeta principal. Se guarda solo en este teléfono.</p>
    <div class="field"><textarea id="cfg" placeholder="MICIELO-DRIVE:{…}"></textarea></div>
    <button type="button" class="btn primary" id="cfgSave">Conectar</button>
    ${d.root ? `<h3 class="hist-title">Conectadas</h3><div class="hist">${[['Principal', d.root], ...AREAS.map((a) => [a.name, d.areas[a.id]])].map(([n, id]) => `<div><span>${esc(n)}</span><span>${id ? '✓' : '—'}</span></div>`).join('')}</div>` : ''}`);
  $('#cfgSave', sheet).addEventListener('click', () => {
    try {
      const cfg = parseDriveConfig($('#cfg', sheet).value);
      if (!cfg) { toast('No reconocí ese código o enlace'); return; }
      store.data.drive = cfg; store.save(); closeSheet(); render();
      const n = Object.keys(cfg.areas).length;
      celebrate('mod_brain', 'Drive conectado', n ? `${n} carpetas listas` : 'Carpeta principal lista', true);
    } catch (err) { toast('El código no está completo'); }
  });
}

/* ---------------- Eventos ---------------- */

function bind() {
  $('#add').addEventListener('click', () => itemSheet(null));
  document.addEventListener('click', (e) => {
    if (e.target.closest('.sheet')) return;
    const a = e.target.closest('[data-area]'); if (a) { ui.area = a.dataset.area; render(); window.scrollTo(0, 0); return; }
    if (e.target.closest('[data-back]')) { ui.area = null; render(); return; }
    const it = e.target.closest('[data-item]'); if (it) { itemSheet(it.dataset.item); return; }
    const t = e.target.closest('[data-tpl]'); if (t) { itemSheet(null, { title: t.dataset.tpl, kind: t.dataset.kind, repeat: Number(t.dataset.rep), area: ui.area }); return; }
    if (e.target.closest('#connect')) connectSheet();
  });
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'q') return;
    ui.q = e.target.value;
    const pos = e.target.selectionStart;
    renderHome();
    const q = $('#q'); q.focus(); q.setSelectionRange(pos, pos);
  });
}

// Si se abre con ?area=…, entra directo al área.
(function start() {
  const area = new URLSearchParams(location.search).get('area');
  if (area && AREAS.some((a) => a.id === area)) ui.area = area;
  bind();
  render();
  initPage();
})();
