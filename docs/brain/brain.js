'use strict';

/* Second brain: índice de documentos importantes, separado en Personal y Trabajo
   (casa, autos, garantías, renovaciones, pagos recurrentes…), con fechas de vencimiento,
   cosas que se repiten y enlaces a sus carpetas y archivos en Google Drive.
   Los vencimientos aparecen en Countdown y en la Agenda; los pagos pueden registrarse en Finanzas. */

const store = createStore('brain.v1', () => ({ drive: { root: null, trabajo: null, areas: {} }, items: [], space: 'personal' }));

const SPACES = { personal: { name: 'Personal', icon: 'casa' }, trabajo: { name: 'Trabajo', icon: 'maletin' } };
const AREAS = [
  { id: 'pagos', space: 'personal', name: 'Pagos recurrentes', icon: 'mod_finanzas' },
  { id: 'casa', space: 'personal', name: 'Casa', icon: 'casa' },
  { id: 'autos', space: 'personal', name: 'Autos', icon: 'carro' },
  { id: 'mantenimientos', space: 'personal', name: 'Mantenimientos', icon: 'herramienta' },
  { id: 'garantias', space: 'personal', name: 'Garantías', icon: 'escudo' },
  { id: 'renovaciones', space: 'personal', name: 'Renovaciones', icon: 'renovar' },
  { id: 'seguros', space: 'personal', name: 'Seguros', icon: 'escudo' },
  { id: 'identificaciones', space: 'personal', name: 'Identificaciones', icon: 'credencial' },
  { id: 'salud', space: 'personal', name: 'Salud', icon: 'salud' },
  { id: 'gatos', space: 'personal', name: 'Gatos', icon: 'huella' },
  { id: 'facturas', space: 'personal', name: 'Facturas y recibos', icon: 'debo' },
  { id: 't_pagos', space: 'trabajo', name: 'Pagos y suscripciones', icon: 'mod_finanzas' },
  { id: 't_clientes', space: 'trabajo', name: 'Clientes y contratos', icon: 'maletin' },
  { id: 't_facturas', space: 'trabajo', name: 'Facturas', icon: 'debo' },
  { id: 't_impuestos', space: 'trabajo', name: 'Impuestos', icon: 'credencial' },
  { id: 't_renovaciones', space: 'trabajo', name: 'Licencias y renovaciones', icon: 'renovar' },
  { id: 't_equipo', space: 'trabajo', name: 'Equipo y garantías', icon: 'herramienta' },
  { id: 't_documentos', space: 'trabajo', name: 'Documentos', icon: 'mod_ideas' },
];
const KINDS = {
  pago: { name: 'Pago recurrente', due: 'Próximo pago' },
  documento: { name: 'Documento', due: 'Vence (opcional)' },
  garantia: { name: 'Garantía', due: 'La garantía vence' },
  mantenimiento: { name: 'Mantenimiento', due: 'Próximo mantenimiento' },
  renovacion: { name: 'Renovación', due: 'Renovar antes del' },
  poliza: { name: 'Póliza', due: 'La póliza vence' },
};
const REPEATS = [[0, 'No'], [1, 'Cada mes'], [2, 'Cada 2 meses'], [3, 'Cada 3 meses'], [6, 'Cada 6 meses'], [12, 'Cada año'], [24, 'Cada 2 años'], [36, 'Cada 3 años']];
const FIN_CATS = [['servicios', 'Servicios'], ['suscripciones', 'Suscripciones'], ['casa', 'Casa'], ['transporte', 'Transporte'], ['salud', 'Salud'], ['otros', 'Otros']];

// Sugerencias rápidas por área: [título, tipo, repetir cada N meses]
const TEMPLATES = {
  pagos: [['Renta', 'pago', 1], ['Luz', 'pago', 2], ['Agua', 'pago', 2], ['Internet', 'pago', 1], ['Celular', 'pago', 1], ['Gas', 'pago', 1], ['Gym', 'pago', 1], ['Netflix', 'pago', 1], ['Spotify', 'pago', 1], ['iCloud', 'pago', 1], ['Mantenimiento del edificio', 'pago', 1]],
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
  t_pagos: [['Software / suscripción', 'pago', 1], ['Dominio y hosting', 'pago', 12], ['Coworking / oficina', 'pago', 1], ['Contador', 'pago', 1], ['Teléfono del trabajo', 'pago', 1], ['Herramientas en la nube', 'pago', 1]],
  t_clientes: [['Contrato con cliente', 'documento', 12], ['Propuesta / cotización', 'documento', 0], ['Acuerdo de confidencialidad', 'documento', 0]],
  t_facturas: [['Factura emitida', 'documento', 0], ['Factura recibida', 'documento', 0], ['Comprobante de pago', 'documento', 0]],
  t_impuestos: [['Declaración mensual', 'renovacion', 1], ['Declaración anual', 'renovacion', 12], ['e.firma', 'renovacion', 48], ['Constancia de situación fiscal', 'documento', 0]],
  t_renovaciones: [['Licencia de software', 'renovacion', 12], ['Certificación', 'renovacion', 24], ['Membresía profesional', 'renovacion', 12]],
  t_equipo: [['Laptop del trabajo', 'garantia', 0], ['Celular del trabajo', 'garantia', 0], ['Monitor / accesorios', 'garantia', 0]],
  t_documentos: [['Contrato laboral', 'documento', 0], ['Credencial del trabajo', 'documento', 0], ['Recibos de nómina', 'documento', 0], ['CV actualizado', 'documento', 0]],
};

// Migración: versiones anteriores no tenían espacio ni carpeta de trabajo.
store.data.space = store.data.space || 'personal';
store.data.drive = { root: null, trabajo: null, areas: {}, ...store.data.drive };

const ui = { area: null, q: '' };
const areaOf = (id) => AREAS.find((a) => a.id === id) || AREAS[1];
const spaceOf = (it) => areaOf(it.area).space;
const folderUrl = (id) => (id ? `https://drive.google.com/drive/folders/${id}` : null);
const inSpace = (sp) => store.data.items.filter((x) => spaceOf(x) === sp);

function addMonths(iso, n) {
  const d = dateOf(iso);
  const day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return isoOf(d);
}

const everyText = (n) => (n === 1 ? 'cada mes' : n >= 12 && n % 12 === 0 ? `cada ${n / 12 === 1 ? 'año' : `${n / 12} años`}` : `cada ${n} meses`);

// Cuánto suman al mes los pagos recurrentes (un pago anual cuenta como 1/12).
const monthlyTotal = (items) => items.filter((x) => x.kind === 'pago' && x.cost && x.repeat).reduce((s, x) => s + x.cost / x.repeat, 0);

function dueBadge(due) {
  if (!due) return '';
  const d = daysBetween(todayISO(), due);
  if (d < 0) return `<span class="badge late">venció hace ${-d} día${d === -1 ? '' : 's'}</span>`;
  if (d === 0) return '<span class="badge late">¡hoy!</span>';
  if (d <= 30) return `<span class="badge soon">en ${d} día${d === 1 ? '' : 's'}</span>`;
  return `<span class="badge">${esc(shortDate(due))}</span>`;
}

function financeData() {
  try {
    const f = JSON.parse(localStorage.getItem('finanzas.v1'));
    return f && Array.isArray(f.cards) && Array.isArray(f.movements) ? f : null;
  } catch (e) { return null; }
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
    const verb = { pago: 'Pagar', garantia: 'Vence garantía', mantenimiento: 'Mantenimiento', renovacion: 'Renovar', poliza: 'Vence póliza', documento: 'Vence' }[it.kind] || 'Vence';
    const name = `${verb}: ${it.title}${it.kind === 'pago' && it.cost ? ` (${fmt(it.cost)})` : ''}${spaceOf(it) === 'trabajo' ? ' · trabajo' : ''}`;
    const ev = { ...(i >= 0 ? f.events[i] : { id: uid(), createdAt: Date.now() }), brainId: it.id, kind: 'brain', name, yearly: false, knowYear: true, date: it.due };
    if (i >= 0) f.events[i] = ev; else f.events.push(ev);
  }
  localStorage.setItem('fechas.v1', JSON.stringify(f));
}

/* ---------------- Vistas ---------------- */

function itemCard(it, i) {
  const a = areaOf(it.area);
  const card = it.kind === 'pago' && it.cardId ? financeData()?.cards.find((c) => c.id === it.cardId)?.name : '';
  const sub = it.kind === 'pago'
    ? [it.cost ? fmt(it.cost) : '', card, ui.area ? '' : a.name]
    : [KINDS[it.kind]?.name, ui.area ? '' : a.name, it.provider, it.cost ? fmt(it.cost) : ''];
  return `
    <button type="button" class="b-item" data-item="${esc(it.id)}" style="--i:${i}">
      <span class="bubble">${icon(a.icon)}</span>
      <span class="main">
        <span class="t">${esc(it.title)}</span>
        <span class="s">${esc(sub.filter(Boolean).join(' · '))}</span>
        ${it.repeat ? `<span class="s rep">${icon('renovar', 'mini')} ${everyText(it.repeat)}</span>` : ''}
      </span>
      <span class="b-right">${dueBadge(it.due)}${it.driveUrl ? `<span class="drive-dot" title="Tiene archivo en Drive">${icon('mod_ideas', 'mini')}</span>` : ''}</span>
    </button>`;
}

function renderHome() {
  const sp = store.data.space;
  $('#title').textContent = 'Second brain';
  const items = inSpace(sp);
  const areas = AREAS.filter((a) => a.space === sp);
  const soon = items.filter((x) => x.due && daysBetween(todayISO(), x.due) <= 60).sort((a, b) => a.due.localeCompare(b.due));
  const q = ui.q.trim().toLocaleLowerCase('es-MX');
  const found = q ? store.data.items.filter((x) => `${x.title} ${x.provider || ''} ${x.notes || ''} ${x.number || ''}`.toLocaleLowerCase('es-MX').includes(q)) : [];
  const counts = Object.fromEntries(areas.map((a) => [a.id, items.filter((x) => x.area === a.id).length]));
  const root = folderUrl(sp === 'trabajo' ? store.data.drive.trabajo : store.data.drive.root);
  const monthly = monthlyTotal(items);
  $('#view').innerHTML = `
    <div class="segmented spaces">${Object.entries(SPACES).map(([k, v]) =>
      `<button type="button" data-space="${k}" aria-pressed="${sp === k}">${icon(v.icon)}${v.name}</button>`).join('')}</div>
    <section class="hero brain-hero" data-photo-card>
      <span class="shine"></span>
      <span class="moon">${icon(sp === 'trabajo' ? 'maletin' : 'mod_brain')}</span>
      <div class="k">${sp === 'trabajo' ? 'Tu cerebro de trabajo' : 'Tu segundo cerebro'}</div>
      <div class="v">${items.length} ficha${items.length === 1 ? '' : 's'}</div>
      <div class="meta">
        <span>${soon.length ? `${soon.length} por vencer o pagar` : 'Nada por vencer pronto ✦'}</span>
        ${monthly ? `<span>Pagos fijos: ${fmt(monthly)} al mes</span>` : ''}
      </div>
      <div class="hero-actions">
        ${root ? `<a class="btn small" href="${root}" target="_blank" rel="noopener">${icon('mod_ideas', 'mini')} Abrir en Drive</a>` : ''}
        <button type="button" class="btn small" id="connect">${store.data.drive.root ? 'Carpetas de Drive' : 'Conectar con Drive'}</button>
      </div>
    </section>
    <div class="field search"><input id="q" type="search" placeholder="Buscar: póliza, renta, factura…" value="${esc(ui.q)}" autocomplete="off"></div>
    ${q ? `<h2>Resultados</h2>${found.length ? `<div class="b-list">${found.map(itemCard).join('')}</div>` : '<p class="muted">Nada con ese nombre.</p>'}` : ''}
    ${!q && soon.length ? `<h2>Por vencer o pagar</h2><div class="b-list">${soon.map(itemCard).join('')}</div>` : ''}
    ${!q ? `<h2>Áreas</h2>
    <div class="areas">${areas.map((a, i) => `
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
  const monthly = monthlyTotal(items);
  $('#view').innerHTML = `
    <button type="button" class="link back" data-back>‹ ${SPACES[a.space].name}</button>
    <div class="area-head">
      <span class="area-ic big">${icon(a.icon)}</span>
      <div><b>${esc(a.name)}</b><small>${items.length} ficha${items.length === 1 ? '' : 's'}</small></div>
      ${folder ? `<a class="btn small" href="${folder}" target="_blank" rel="noopener">${icon('mod_ideas', 'mini')} Carpeta en Drive</a>` : ''}
    </div>
    ${monthly ? `<div class="pay-sum"><span>Pagos fijos</span><b>${fmt(monthly)}</b><small>al mes · ${fmt(monthly * 12)} al año</small></div>` : ''}
    ${tpls.length ? `<h2>Agregar rápido</h2><div class="chips tpl">${tpls.map(([t, k, r]) => `<button type="button" class="chip" data-tpl="${esc(t)}" data-kind="${k}" data-rep="${r}">+ ${esc(t)}</button>`).join('')}</div>` : ''}
    <h2>Fichas</h2>
    ${items.length ? `<div class="b-list">${items.map(itemCard).join('')}</div>` : `<div class="empty">${icon(a.icon)}<b>Aún no hay fichas</b>Usa “Agregar rápido” o toca +.</div>`}`;
}

function render() { if (ui.area) renderArea(); else renderHome(); }

/* ---------------- Ficha ---------------- */

function itemSheet(id, preset = {}) {
  const it = id ? store.data.items.find((x) => x.id === id) : null;
  const fin = financeData();
  const area0 = it?.area || preset.area || ui.area || AREAS.find((a) => a.space === store.data.space).id;
  const st = {
    area: area0, space: areaOf(area0).space,
    kind: it?.kind || preset.kind || (area0.endsWith('pagos') ? 'pago' : 'documento'),
    repeat: it?.repeat ?? preset.repeat ?? 0,
    cardId: it?.cardId ?? fin?.lastCardId ?? fin?.cards?.[0]?.id ?? null,
    toFin: it ? !!it.toFin : areaOf(area0).space === 'personal',
    finCat: it?.finCat || 'servicios',
  };
  const sheet = openSheet(`
    <h3>${it ? 'Editar ficha' : 'Nueva ficha'}</h3>
    <div class="field"><label class="label" for="bTitle">Nombre</label><input id="bTitle" value="${esc(it?.title || preset.title || '')}" placeholder="Ej. Seguro del auto, Renta" autocomplete="off"></div>
    <div class="field"><div class="label">¿Personal o trabajo?</div><div class="chips" id="bSpace"></div></div>
    <div class="field"><div class="label">Área</div><div class="chips" id="bAreas"></div></div>
    <div class="field"><div class="label">Tipo</div><div class="chips" id="bKinds"></div></div>
    <div class="two">
      <div class="field"><label class="label" for="bDate" id="bDateLabel"></label><input id="bDate" type="date" value="${esc(it?.date || '')}"></div>
      <div class="field"><label class="label" for="bDue" id="bDueLabel"></label><input id="bDue" type="date" value="${esc(it?.due || '')}"></div>
    </div>
    <div class="field"><div class="label">Se repite</div><div class="chips" id="bRep"></div></div>
    <div class="two">
      <div class="field"><label class="label" for="bCost" id="bCostLabel"></label><input id="bCost" inputmode="decimal" value="${it?.cost ?? ''}" placeholder="$0.00"></div>
      <div class="field"><label class="label" for="bProv">Proveedor o lugar</label><input id="bProv" value="${esc(it?.provider || '')}" placeholder="Ej. GNP, CFE, Telmex" autocomplete="off"></div>
    </div>
    <div id="payBox">
      ${fin ? `<div class="field"><div class="label">Se paga con</div><div class="chips" id="bCard"></div></div>
      <label class="check"><input type="checkbox" id="bToFin" ${st.toFin ? 'checked' : ''}> Al marcarlo pagado, registrarlo en Finanzas</label>
      <div class="field" id="finCatWrap"><div class="label">Categoría en Finanzas</div><div class="chips" id="bFinCat"></div></div>` : ''}
    </div>
    <div class="two">
      <div class="field"><label class="label" for="bPhone">Teléfono (opcional)</label><input id="bPhone" type="tel" value="${esc(it?.phone || '')}" autocomplete="off"></div>
      <div class="field"><label class="label" for="bNum">Póliza, contrato o folio</label><input id="bNum" value="${esc(it?.number || '')}" autocomplete="off"></div>
    </div>
    <div class="field"><label class="label" for="bDrive">Enlace del archivo en Drive (opcional)</label><input id="bDrive" type="url" value="${esc(it?.driveUrl || '')}" placeholder="En Drive: ⋯ → Copiar vínculo, y pégalo aquí" autocomplete="off"></div>
    <div class="field"><label class="label" for="bNotes">Notas</label><textarea id="bNotes" placeholder="Qué cubre, a quién llamar, referencia de pago…">${esc(it?.notes || '')}</textarea></div>
    <button type="button" class="btn primary" id="bSave">${it ? 'Guardar cambios' : 'Guardar ficha'}</button>
    ${it?.repeat && it?.due ? `<button type="button" class="btn" id="bDone">${icon(it.kind === 'pago' ? 'check' : 'renovar', 'mini')} ${it.kind === 'pago' ? 'Ya lo pagué' : 'Ya lo hice / renové'}: siguiente ${esc(shortDate(addMonths(it.due, it.repeat)))}</button>` : ''}
    ${it?.driveUrl ? `<a class="btn" href="${esc(it.driveUrl)}" target="_blank" rel="noopener">Abrir archivo en Drive</a>` : ''}
    ${!it?.driveUrl && store.data.drive.areas[st.area] ? `<a class="btn" href="${folderUrl(store.data.drive.areas[st.area])}" target="_blank" rel="noopener">Abrir la carpeta para subir el archivo</a>` : ''}
    ${it?.phone ? `<a class="btn" href="tel:${esc(it.phone.replace(/[^\d+]/g, ''))}">Llamar a ${esc(it.provider || 'proveedor')}</a>` : ''}
    ${it?.history?.length ? `<h3 class="hist-title">Historial</h3><div class="hist">${it.history.slice().reverse().map((h) => `<div><span>${esc(shortDate(h.date))}${h.fin ? ' · en Finanzas' : ''}</span><span>${h.cost ? fmt(h.cost) : ''}</span></div>`).join('')}</div>` : ''}
    ${it ? '<button type="button" class="btn danger" id="bDel">Eliminar ficha</button>' : ''}`);

  const paint = () => {
    const pago = st.kind === 'pago';
    $('#bSpace', sheet).innerHTML = Object.entries(SPACES).map(([k, v]) => `<button type="button" class="chip" data-sp="${k}" aria-pressed="${st.space === k}">${icon(v.icon)}${v.name}</button>`).join('');
    $('#bAreas', sheet).innerHTML = AREAS.filter((a) => a.space === st.space).map((a) => `<button type="button" class="chip" data-a="${a.id}" aria-pressed="${st.area === a.id}">${icon(a.icon)}${esc(a.name)}</button>`).join('');
    $('#bKinds', sheet).innerHTML = Object.entries(KINDS).map(([k, v]) => `<button type="button" class="chip" data-k="${k}" aria-pressed="${st.kind === k}">${v.name}</button>`).join('');
    $('#bRep', sheet).innerHTML = REPEATS.map(([n, l]) => `<button type="button" class="chip" data-r="${n}" aria-pressed="${Number(st.repeat) === n}">${l}</button>`).join('');
    $('#bDueLabel', sheet).textContent = KINDS[st.kind].due;
    $('#bDateLabel', sheet).textContent = pago ? 'Último pago (opcional)' : 'Fecha (emisión o la última vez)';
    $('#bCostLabel', sheet).textContent = pago ? 'Monto' : 'Costo (opcional)';
    $('#payBox', sheet).hidden = !pago;
    if (fin && pago) {
      $('#bCard', sheet).innerHTML = fin.cards.map((c) => `<button type="button" class="chip" data-card="${esc(c.id)}" aria-pressed="${st.cardId === c.id}"><span class="dot" style="background:${esc(c.color || '#999')}"></span>${esc(c.name)}</button>`).join('');
      $('#bFinCat', sheet).innerHTML = FIN_CATS.map(([k, l]) => `<button type="button" class="chip" data-fc="${k}" aria-pressed="${st.finCat === k}">${l}</button>`).join('');
      $('#finCatWrap', sheet).hidden = !st.toFin;
    }
  };
  paint();
  if (!it) setTimeout(() => $('#bTitle', sheet)?.focus(), 300);

  sheet.addEventListener('change', (e) => { if (e.target.id === 'bToFin') { st.toFin = e.target.checked; paint(); } });
  sheet.addEventListener('click', (e) => {
    const sp = e.target.closest('[data-sp]');
    if (sp) { st.space = sp.dataset.sp; if (areaOf(st.area).space !== st.space) st.area = AREAS.find((a) => a.space === st.space).id; paint(); return; }
    const a = e.target.closest('[data-a]'); if (a) { st.area = a.dataset.a; paint(); return; }
    const k = e.target.closest('[data-k]'); if (k) { st.kind = k.dataset.k; if (st.kind === 'pago' && !st.repeat) st.repeat = 1; paint(); return; }
    const c = e.target.closest('[data-card]'); if (c) { st.cardId = c.dataset.card; paint(); return; }
    const fc = e.target.closest('[data-fc]'); if (fc) { st.finCat = fc.dataset.fc; paint(); return; }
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
      const pago = st.kind === 'pago';
      const data = {
        title, area: st.area, kind: st.kind, repeat: Number(st.repeat) || 0,
        date: $('#bDate', sheet).value || null, due: $('#bDue', sheet).value || null,
        cost: Number.isFinite(cost) ? cost : null, provider: $('#bProv', sheet).value.trim(), phone: $('#bPhone', sheet).value.trim(),
        number: $('#bNum', sheet).value.trim(), driveUrl: $('#bDrive', sheet).value.trim(), notes: $('#bNotes', sheet).value.trim(),
        cardId: pago ? st.cardId : null, toFin: pago && !!fin && st.toFin, finCat: pago ? st.finCat : null,
      };
      let item = it;
      if (it) Object.assign(it, data, { updatedAt: Date.now() });
      else { item = { id: uid(), createdAt: Date.now(), history: [], ...data }; store.data.items.push(item); }
      store.data.space = st.space;
      if (!store.save()) return;
      syncCountdown(item);
      closeSheet(); render();
      celebrate(areaOf(item.area).icon, it ? 'Ficha actualizada' : '¡Ficha guardada!', item.due ? `En Countdown: ${shortDate(item.due)}` : areaOf(item.area).name);
      return;
    }
    if (e.target.closest('#bDone')) {
      it.history = it.history || [];
      const cost = parseAmount($('#bCost', sheet).value);
      const amount = Number.isFinite(cost) ? cost : it.cost;
      let toFin = false;
      if (it.kind === 'pago' && it.toFin && amount > 0) {
        const f = financeData();
        if (f) {
          f.movements.push({ id: uid(), createdAt: Date.now(), type: 'gasto', amount, cardId: it.cardId || null, person: null, owed: null, category: it.finCat || 'servicios', note: `${it.title}${spaceOf(it) === 'trabajo' ? ' (trabajo)' : ''}`, date: todayISO(), brainId: it.id });
          if (it.cardId) f.lastCardId = it.cardId;
          localStorage.setItem('finanzas.v1', JSON.stringify(f));
          toFin = true;
        }
      }
      it.history.push({ date: todayISO(), cost: amount ?? null, fin: toFin });
      it.date = todayISO();
      it.due = addMonths(it.due, it.repeat);
      store.save(); syncCountdown(it); closeSheet(); render();
      celebrate(it.kind === 'pago' ? 'mod_finanzas' : 'renovar', it.kind === 'pago' ? '¡Pagado!' : '¡Listo!', `${toFin ? 'Registrado en Finanzas · ' : ''}Siguiente: ${shortDate(it.due)}`, true);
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
    return { root: cfg.root || null, trabajo: cfg.trabajo || null, areas: cfg.areas || {} };
  }
  const id = text.match(/folders\/([\w-]{10,})/);
  if (id) return { ...store.data.drive, root: id[1] };
  return null;
}

function connectSheet() {
  const d = store.data.drive;
  const sheet = openSheet(`
    <h3>Carpetas de Google Drive</h3>
    <p class="muted small">Pega aquí el código de configuración que te pasé (empieza con <code>MICIELO-DRIVE:</code>) o el enlace de tu carpeta principal. Se guarda solo en este teléfono.</p>
    <div class="field"><textarea id="cfg" placeholder="MICIELO-DRIVE:{…}"></textarea></div>
    <button type="button" class="btn primary" id="cfgSave">Conectar</button>
    ${d.root ? `<h3 class="hist-title">Conectadas</h3><div class="hist">${[['Principal', d.root], ['Trabajo', d.trabajo], ...AREAS.map((a) => [`${a.space === 'trabajo' ? 'Trabajo · ' : ''}${a.name}`, d.areas[a.id]])].map(([n, id]) => `<div><span>${esc(n)}</span><span>${id ? '✓' : '—'}</span></div>`).join('')}</div>` : ''}`);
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
    const s = e.target.closest('[data-space]');
    if (s) { store.data.space = s.dataset.space; store.save(); renderHome(); replay($(`[data-space="${s.dataset.space}"]`), 'just'); return; }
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
  const params = new URLSearchParams(location.search);
  const area = params.get('area');
  if (area && AREAS.some((a) => a.id === area)) { ui.area = area; store.data.space = areaOf(area).space; }
  // Desde Hoy: abre directo la ficha (por ejemplo, para marcar un pago como hecho).
  const item = store.data.items.find((x) => x.id === params.get('item'));
  if (item) { ui.area = item.area; store.data.space = areaOf(item.area).space; }
  bind();
  render();
  initPage();
  if (item) setTimeout(() => itemSheet(item.id), 350);
})();
