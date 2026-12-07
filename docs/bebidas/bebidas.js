'use strict';

/* Bebidas: azúcar y cafeína del día, a qué hora te conviene el café según tu sueño,
   y cómo vas en la semana. Los datos viven en "bebidas.v1" (ver shared/drinks.js). */

const fmtClock = (t) => { const d = new Date(); d.setHours(...t.split(':').map(Number), 0, 0); return d.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }); };
const nowHM = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

const TIPS = [
  'Un Red Bull de 250 ml trae unos 27 g de azúcar: más que lo ideal para todo un día (25 g).',
  'La cafeína tarda unas 5 horas en bajar a la mitad. Un café de las 4 p. m. sigue “a la mitad” a las 9 p. m.',
  'Tomar café 6 horas antes de dormir todavía puede recortar casi una hora de sueño.',
  'Las versiones sin azúcar de refrescos y energéticas siguen teniendo la misma cafeína.',
  'En Starbucks puedes pedir menos “pumps” de jarabe: cada uno trae unos 5 g de azúcar.',
  'Los jugos, aunque sean naturales, tienen azúcar libre. Comer la fruta entera llena más y sube menos el azúcar.',
  'Un vaso de agua antes de tu bebida favorita ayuda a que no sea por sed.',
  'Si te da bajón a media tarde, prueba caminar 10 minutos o tomar agua fría antes que un energético.',
];

const ui = { tipIdx: Math.floor(Date.now() / 86400000) % TIPS.length, day: todayISO() };
const shortDay = (iso) => dateOf(iso).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(/ de /g, ' ');
const dayName = (iso) => { const t = iso === todayISO() ? 'hoy' : iso === addDays(todayISO(), -1) ? 'ayer' : shortDay(iso); return t[0].toUpperCase() + t.slice(1); };
// "hoy", "ayer" o "el sáb 5 dic"
const onDay = (iso) => (iso === todayISO() ? 'hoy' : iso === addDays(todayISO(), -1) ? 'ayer' : `el ${shortDay(iso)}`);

/* ---------------- Vistas ---------------- */

function bar(v, max, cls = '') {
  return `<div class="track ${cls}"><div class="fill" style="width:${Math.min(100, Math.round(v / max * 100))}%"></div></div>`;
}

function renderHero() {
  const t = dayTotals(todayISO());
  const inBody = caffeineAt(new Date());
  const sugarCls = t.sugar > SUGAR_MAX ? 'over' : t.sugar > SUGAR_IDEAL ? 'warn' : '';
  return `
    <section class="hero drinks-hero" data-photo-card>
      <span class="shine"></span>
      <span class="moon">${icon('mod_bebidas')}</span>
      <div class="k">Hoy llevas</div>
      <div class="dh-grid">
        <div><b>${Math.round(t.sugar)} g</b><small>de azúcar${t.sugar ? ` · ${tsp(t.sugar)} cdita${tsp(t.sugar) === 1 ? '' : 's'}` : ''}</small>${bar(t.sugar, SUGAR_MAX, sugarCls)}<small class="lim">Ideal: menos de ${SUGAR_IDEAL} g</small></div>
        <div><b>${Math.round(t.caf)} mg</b><small>de cafeína</small>${bar(t.caf, CAFFEINE_MAX, t.caf > CAFFEINE_MAX ? 'over' : '')}<small class="lim">Límite: ${CAFFEINE_MAX} mg</small></div>
      </div>
      <div class="meta"><span>En tu cuerpo ahora: ≈ ${inBody} mg de cafeína</span></div>
    </section>`;
}


// ¿Qué tomo ahora? Bebida y tamaño según tu sueño, la cafeína que ya traes y tu azúcar del día.
function renderAdvice() {
  const R = recommendDrinks();
  const B = R.B;
  const cafTxt = B.max >= 10
    ? `Ahora te caben hasta <b>${B.max} mg</b> de cafeína`
    : 'Ahora mejor <b>nada de cafeína</b>';
  const why = B.byDay < B.byBed ? ' (para no pasar de 400 mg al día)' : ` para llegar a dormir (${fmtClock(B.w.bed)}) con menos de ${BED_OK_MG} mg`;
  const sugarTxt = B.sugarIdealLeft > 0
    ? ` y <b>${Math.round(B.sugarIdealLeft)} g</b> de azúcar para seguir en tu ideal.`
    : B.sugarMaxLeft > 0 ? `. Ya llegaste a tu azúcar ideal: si es dulce, que sea poquita (te quedan ${Math.round(B.sugarMaxLeft)} g para el límite).`
    : '. Ya pasaste el límite de azúcar de hoy: mejor algo sin azúcar.';
  let note = '';
  if (B.phase === 'early') note = 'Acabas de despertar: si puedes, espera como 1 h para la primera cafeína.';
  else if (B.phase === 'late') note = `Ya pasó tu hora límite del café (${fmtClock(B.w.until)}). ${B.max >= 30 ? `Si de plano la necesitas, que sea poquita (máximo ${B.max} mg).` : ''}`;
  else if (B.max < 40) note = `Ya llevas ${Math.round(B.t.caf)} mg hoy y a tu hora de dormir todavía te quedarían ≈ ${B.atBed} mg. Otra dosis te quitaría sueño profundo; si estás cansada, mejor agua, algo de comer o una siesta de 20 min.`;
  else if (R.short) note = 'Dormiste poco: una dosis normal te ayuda, pero no le subas al tamaño; eso no paga la deuda de sueño.';
  const row = (o, i) => `
    <button type="button" class="rec ${i === 0 ? 'top' : ''}" data-rec="${esc(o.base.id)}" data-size="${esc(o.size || '')}" style="--i:${i}">
      ${icon(o.base.icon)}
      <span class="rec-t"><small>${esc(o.tag)}</small><b>${esc(optName(o))}</b>
        <em>${o.caf} mg · ${o.sugar} g azúcar${o.caf ? ` · ≈ ${o.bedMg} mg al dormir` : ''}</em></span>
      <span class="rec-go">+</span>
    </button>`;
  let favHtml = '';
  if (R.fav) {
    const f = R.fav;
    const sizes = f.base.sb
      ? `<div class="sz">${f.sizes.map((o) => `<button type="button" class="sz-chip ${o.fits ? 'ok' : 'no'}" data-rec="${esc(f.base.id)}" data-size="${esc(o.size)}">${o.fits ? '✓' : '✕'} ${esc(o.size)}<small>${o.caf} mg</small></button>`).join('')}</div>`
      : '';
    const txt = f.best
      ? (f.base.sb ? `Tu ${esc(f.base.name)} hoy te queda hasta <b>${esc(f.best.size)}</b>.` : `Tu ${esc(f.base.name)} sí te queda ahora.`)
      : `Tu ${esc(f.base.name)} hoy no: te dejaría ≈ ${f.sizes[0].bedMg} mg al dormir.`;
    favHtml = `<div class="fav-fit"><p>${icon(f.base.icon, 'mini')}<span>${txt}${f.best && f.best.sugarTot > SUGAR_IDEAL && f.best.sugar > 0 ? ' Ojo con el azúcar.' : ''}</span></p>${sizes}</div>`;
  }
  return `<h2>¿Qué tomo ahora?</h2>
    <section class="card advice-card">
      <p class="adv-main">${cafTxt}${B.max >= 10 ? why : ''}${sugarTxt}</p>
      ${note ? `<p class="cw-msg">${esc(note)}</p>` : ''}
      <div class="recs">${R.picks.map(row).join('')}</div>
      ${favHtml}
      <details class="cw-how"><summary>¿Cómo lo elijo?</summary>
        <p>Calculo cuánta cafeína te quedaría a tu hora de dormir con cada bebida y tamaño (se va la mitad cada ~5 h) y no te recomiendo nada que te deje más de ${BED_OK_MG} mg o te pase de 400 mg al día. Luego busco una dosis normal (más si dormiste poco), con poca azúcar según lo que ya llevas, y le doy prioridad a lo que sueles tomar. Toca una para registrarla.</p>
      </details>
    </section>`;
}

function renderCoffee() {
  const w = coffeeWindow();
  const now = nowHM();
  const wakeM = toMinutes(w.wake);
  const fromM = toMinutes(w.from);
  const span = w.bedMin - wakeM;
  const pct = (m) => Math.max(0, Math.min(100, ((m < wakeM - 120 ? m + 1440 : m) - wakeM) / span * 100));
  const atBed = caffeineAt(nextBedtime(w.bed));
  const msgs = [];
  if (w.lastNight && w.lastNight.minutes < 360) msgs.push(`Anoche dormiste ${Math.floor(w.lastNight.minutes / 60)} h ${pad(w.lastNight.minutes % 60)} min. Es normal que se te antoje más: la cafeína ayuda, pero tómala temprano para no repetir la noche corta.`);
  else if (w.debt && w.debt.debt >= 180) msgs.push('Traes deuda de sueño. El café te despierta, pero no la paga: respeta tu hora límite y duerme un rato más hoy.');
  const nowAdj = now < wakeM - 120 ? now + 1440 : now;
  if (nowAdj > w.untilMin) msgs.push('Ya pasó tu hora límite de hoy. Si se te antoja algo, mejor descafeinado, té de hierbas o agua mineral con limón.');
  else if (nowAdj < fromM) msgs.push(`Muchas personas se sienten mejor si esperan como 1 h después de despertar para el primer café.`);
  return `<h2>Tu café de hoy</h2>
    <section class="card coffee-card">
      <p class="cw-main">${icon('cafe', 'mini')}<span>Cafeína entre <b>${fmtClock(w.from)}</b> y <b>${fmtClock(w.until)}</b></span></p>
      <div class="cw-line" aria-hidden="true">
        <span class="cw-win" style="left:${pct(fromM)}%;right:${100 - pct(w.untilMin % 1440)}%"></span>
        <span class="cw-now" style="left:${pct(now)}%"></span>
      </div>
      <div class="cw-labels"><span>Despiertas ${fmtClock(w.wake)}</span><span>Duermes ${fmtClock(w.bed)}</span></div>
      <p class="cw-bed ${atBed > 50 ? 'warn' : ''}">A tu hora de dormir te quedarían <b>≈ ${atBed} mg</b> de cafeína${atBed > 50 ? ': puede costarte dormir profundo.' : atBed > 0 ? '. ¡Bien!' : '.'}</p>
      ${msgs.map((m) => `<p class="cw-msg">${esc(m)}</p>`).join('')}
      <details class="cw-how"><summary>¿De dónde sale?</summary>
        <p>${w.fromData ? 'Uso tus horas de despertar y dormir de los últimos días en Sueño' : 'Aún no tengo tus horas de Sueño, así que supongo 7:00 a.m. y 11:00 p.m.'}${w.debt?.bedtime ? ' (y la hora sugerida para pagar tu deuda de sueño)' : ''}. La hora límite es 8 h antes de dormir, porque la cafeína tarda unas 5 h en bajar a la mitad. Es una guía general: hay personas más sensibles que otras.</p>
      </details>
    </section>`;
}

function favorites() {
  const d = drinksData();
  const count = {};
  for (const x of d.log) count[x.drinkId] = (count[x.drinkId] || 0) + 1;
  const used = Object.keys(count).sort((a, b) => count[b] - count[a]).map((id) => drinkById(id, d)).filter(Boolean);
  const base = ['refresher', 'americano', 'redbull', 'limonada', 'jugo-naranja', 'coca-lata'].map((id) => drinkById(id, d));
  return [...new Map([...used, ...base].map((x) => [x.id, x])).values()].slice(0, 6);
}

function renderQuick() {
  return `<h2>Agregar</h2>
    <div class="fav-grid">${favorites().map((x, i) => `
      <button type="button" class="fav" data-drink="${esc(x.id)}" style="--i:${i}">
        ${icon(x.icon)}<b>${esc(x.name)}</b><small>${x.sugar} g · ${x.caf} mg</small>
      </button>`).join('')}</div>
    <button type="button" class="btn" id="allDrinks">Ver todas las bebidas</button>`;
}

function renderToday() {
  const day = ui.day;
  const t = dayTotals(day);
  const isToday = day === todayISO();
  const nav = `<div class="day-nav">
      <button type="button" class="dn-btn" data-day="-1" aria-label="Día anterior">‹</button>
      <label class="dn-label"><b>${esc(dayName(day))}</b><input type="date" id="dayPick" value="${day}" max="${todayISO()}" aria-label="Elegir día"></label>
      <button type="button" class="dn-btn" data-day="1" aria-label="Día siguiente" ${isToday ? 'disabled' : ''}>›</button>
    </div>
    ${t.items.length ? `<p class="dn-tot">${Math.round(t.sugar)} g de azúcar · ${Math.round(t.caf)} mg de cafeína</p>` : ''}`;
  const list = t.items.length
    ? `<div class="dlist">${t.items.slice().sort((a, b) => b.at.localeCompare(a.at)).map((x, i) => `
      <button type="button" class="drow" data-log="${esc(x.id)}" style="--i:${i}">
        <span class="t">${fmtClock(x.at.slice(11, 16))}</span>
        <span class="ti">${icon(drinkById(x.drinkId)?.icon || 'mod_bebidas')}</span>
        <span class="what"><b>${esc(x.name)}${x.size ? ` · ${esc(x.size)}` : ''}</b><small>${Math.round(x.sugar)} g azúcar · ${Math.round(x.caf)} mg cafeína${x.price ? ` · ${fmt(x.price)}` : ''}</small></span>
      </button>`).join('')}</div>`
    : `<p class="muted">${isToday ? 'Aún no registras bebidas hoy.' : 'No registraste bebidas ese día.'}</p>`;
  return `<h2 id="dayList">${isToday ? 'Lo de hoy' : 'Lo que tomaste'}</h2>${nav}${list}
    <button type="button" class="btn" id="addToDay">+ Agregar ${isToday ? 'otra bebida' : `bebida de ${esc(onDay(day).replace(/^el /, ''))}`}</button>
    ${isToday ? '<p class="muted small">¿Se te olvidó anotar algo? Toca ‹ para ir a otro día, o toca una barra de la semana.</p>' : ''}`;
}

function renderWeek() {
  const d = drinksData();
  const days = Array.from({ length: 7 }, (_, i) => addDays(todayISO(), i - 6));
  const tot = days.map((x) => ({ d: x, ...dayTotals(x, d) }));
  const max = Math.max(SUGAR_MAX, ...tot.map((x) => x.sugar));
  const bars = tot.map((x) => `
    <button type="button" class="wb ${x.sugar > SUGAR_MAX ? 'over' : x.sugar > SUGAR_IDEAL ? 'warn' : ''} ${x.d === ui.day ? 'sel' : ''}" data-goday="${x.d}" aria-label="Ver ${esc(dayName(x.d))}">
      <span class="wb-col"><i style="height:${Math.round(x.sugar / max * 100)}%"></i></span>
      <b>${Math.round(x.sugar)}</b>
      <small>${dateOf(x.d).toLocaleDateString('es-MX', { weekday: 'narrow' }).toUpperCase()}</small>
    </button>`).join('');
  // Racha de días sin bebidas azucaradas (más de 5 g), contando desde ayer si hoy aún no hay.
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const day = addDays(todayISO(), -i);
    const s = dayTotals(day, d).sugar;
    if (i === 0 && s <= 5) { streak++; continue; }
    if (s > 5) break;
    streak++;
  }
  const hasAny = d.log.length > 0;
  const avg = tot.reduce((a, x) => a + x.sugar, 0) / 7;
  const spent = tot.reduce((a, x) => a + x.items.reduce((b, y) => b + (y.price || 0), 0), 0);
  const cnt = {};
  for (const x of tot.flatMap((t) => t.items)) cnt[x.name] = (cnt[x.name] || 0) + 1;
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
  return `<h2>Tu semana</h2>
    <section class="card week-sugar">
      <div class="wb-head"><span>Azúcar en bebidas (g)</span><span class="wb-ideal">línea: ${SUGAR_IDEAL} g</span></div>
      <div class="wb-grid" style="--ideal:${SUGAR_IDEAL / max * 100}%">${bars}</div>
      <div class="totals wk-stats">
        <div class="stat"><small>Promedio al día</small><b>${Math.round(avg)} g</b></div>
        <div class="stat"><small>Días sin azúcar en bebidas</small><b>${hasAny ? streak : 0}</b></div>
        ${top ? `<div class="stat"><small>La que más tomaste</small><b class="sm">${esc(top[0])} ×${top[1]}</b></div>` : ''}
        ${spent ? `<div class="stat"><small>Gastaste en bebidas</small><b>${fmt(spent)}</b></div>` : ''}
      </div>
    </section>`;
}

function renderTip() {
  return `<h2>¿Sabías que…?</h2>
    <section class="card fact-card"><p id="tipText">${esc(TIPS[ui.tipIdx])}</p><button type="button" class="link" id="nextTip">Otro dato ✦</button></section>
    <p class="muted small disclaimer">Valores aproximados de etiquetas y tablas públicas; tu bebida puede variar. Puedes ajustarlos al registrar o crear las tuyas en “Mis bebidas”.</p>`;
}

// Vuelve a pintar y deja a la vista la lista del día elegido.
function renderDay(scroll = false) {
  render();
  if (scroll) $('#dayList')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function render() {
  $('#view').innerHTML = [renderHero(), renderAdvice(), renderCoffee(), renderQuick(), renderToday(), renderWeek(), renderTip()].join('');
  applyPhoto();
}

/* ---------------- Registrar ---------------- */

function financeData() {
  try { const f = JSON.parse(localStorage.getItem('finanzas.v1')); return f && Array.isArray(f.cards) ? f : null; } catch (e) { return null; }
}

function drinkSheet(drinkId, logId = null, size = null, date = null) {
  const d = drinksData();
  const log = logId ? d.log.find((x) => x.id === logId) : null;
  const base = drinkById(log?.drinkId || drinkId, d) || { id: 'otra', name: log?.name || 'Bebida', icon: 'mod_bebidas', sugar: log?.sugar || 0, caf: log?.caf || 0 };
  const fin = financeData();
  const st = { date: log ? log.at.slice(0, 10) : (date || todayISO()), size: log?.size || (base.sb ? (size || 'Grande') : null), cardId: fin?.lastCardId || fin?.cards?.[0]?.id || null, toFin: false };
  const mult = () => sizeMult(base, st.size);
  const sheet = openSheet(`
    <div class="ds-head">${icon(base.icon)}<div><h3>${esc(base.name)}</h3><small class="muted">${esc(base.group || '')}</small></div></div>
    ${base.sb ? '<div class="field"><div class="label">Tamaño</div><div class="chips" id="dSize"></div></div>' : ''}
    <div class="two">
      <div class="field"><label class="label" for="dSugar">Azúcar (g)</label><input id="dSugar" inputmode="decimal" value="${log ? log.sugar : Math.round(base.sugar * mult())}"></div>
      <div class="field"><label class="label" for="dCaf">Cafeína (mg)</label><input id="dCaf" inputmode="decimal" value="${log ? log.caf : Math.round(base.caf * mult())}"></div>
    </div>
    <div class="two">
      <div class="field"><label class="label" for="dDate">Día</label><input id="dDate" type="date" value="${st.date}" max="${todayISO()}"></div>
      <div class="field"><label class="label" for="dTime">Hora</label><input id="dTime" type="time" value="${esc(log ? log.at.slice(11, 16) : st.date === todayISO() ? localStamp().slice(11, 16) : '12:00')}"></div>
    </div>
    <div class="field"><label class="label" for="dPrice">Precio (opcional)</label><input id="dPrice" inputmode="decimal" value="${log?.price ?? base.price ?? ''}" placeholder="$0.00"></div>
    ${!log && fin ? `<label class="check"><input type="checkbox" id="dFin"> Anotar el gasto en Finanzas</label><div class="chips" id="dCards" hidden></div>` : ''}
    <div class="ds-preview" id="dPreview"></div>
    <button type="button" class="btn primary" id="dSave">${log ? 'Guardar cambios' : 'Registrar'}</button>
    ${!log && !base.mine && base.id !== 'otra' ? '<button type="button" class="link small" id="dMine">Guardar como “mi bebida” con estos valores</button>' : ''}
    ${log ? '<button type="button" class="btn danger" id="dDel">Eliminar</button>' : ''}`);

  const preview = () => {
    const sugar = parseAmount($('#dSugar', sheet).value) || 0;
    const caf = parseAmount($('#dCaf', sheet).value) || 0;
    const w = coffeeWindow();
    const day = $('#dDate', sheet).value || todayISO();
    const isToday = day === todayISO();
    const at = `${day}T${$('#dTime', sheet).value || '12:00'}`;
    const rest = log ? { ...d, log: d.log.filter((x) => x.id !== log.id) } : d;
    const atBed = caffeineAt(nextBedtime(w.bed), rest, { at, caf });
    const daySugar = dayTotals(at.slice(0, 10), rest).sugar + sugar;
    const late = caf && toMinutes(at.slice(11, 16)) > w.untilMin % 1440 && toMinutes(at.slice(11, 16)) > toMinutes(w.from);
    const lines = [];
    if (sugar) lines.push(`<span class="${daySugar > SUGAR_MAX ? 'bad' : daySugar > SUGAR_IDEAL ? 'meh' : ''}">Con esta ${isToday ? 'llevarías' : 'serían'} <b>${Math.round(daySugar)} g</b> de azúcar ${esc(onDay(day))} (${tsp(daySugar)} cditas).</span>`);
    if (day > todayISO()) lines.unshift('<span class="bad">Ese día todavía no llega.</span>');
    if (caf && isToday) lines.push(`<span class="${atBed > 50 ? 'bad' : ''}">A tu hora de dormir (${fmtClock(w.bed)}) te quedarían <b>≈ ${atBed} mg</b> de cafeína.${late ? ' Ya pasó tu hora límite.' : ''}</span>`);
    if (!sugar && !caf) lines.push('<span>Sin azúcar ni cafeína. ¡Bien! ✦</span>');
    $('#dPreview', sheet).innerHTML = lines.join('');
  };
  const paint = () => {
    if (base.sb) $('#dSize', sheet).innerHTML = SB.map(([n]) => `<button type="button" class="chip" data-size="${n}" aria-pressed="${st.size === n}">${n}</button>`).join('');
    if ($('#dCards', sheet) && fin) {
      $('#dCards', sheet).hidden = !st.toFin;
      $('#dCards', sheet).innerHTML = fin.cards.map((c) => `<button type="button" class="chip" data-card="${esc(c.id)}" aria-pressed="${st.cardId === c.id}"><span class="dot" style="background:${esc(c.color || '#999')}"></span>${esc(c.name)}</button>`).join('');
    }
    preview();
  };
  paint();
  sheet.addEventListener('input', preview);
  sheet.addEventListener('change', (e) => { if (e.target.id === 'dFin') { st.toFin = e.target.checked; paint(); } });
  sheet.addEventListener('click', (e) => {
    const sz = e.target.closest('[data-size]');
    if (sz) {
      st.size = sz.dataset.size;
      $('#dSugar', sheet).value = Math.round(base.sugar * mult());
      $('#dCaf', sheet).value = Math.round(base.caf * mult());
      paint(); return;
    }
    const c = e.target.closest('[data-card]'); if (c) { st.cardId = c.dataset.card; paint(); return; }
    if (e.target.closest('#dMine')) {
      const dd = drinksData();
      const sugar = parseAmount($('#dSugar', sheet).value) || 0, caf = parseAmount($('#dCaf', sheet).value) || 0;
      const price = parseAmount($('#dPrice', sheet).value);
      const name = prompt('¿Cómo se llama tu bebida?', `${base.name}${st.size ? ` ${st.size}` : ''}`);
      if (!name) return;
      dd.custom = dd.custom || [];
      dd.custom.push({ id: `mi-${uid()}`, name: name.trim(), icon: base.icon, sugar, caf, price: Number.isFinite(price) ? price : null });
      saveDrinks(dd);
      toast('Guardada en Mis bebidas ✦');
      return;
    }
    if (e.target.closest('#dSave')) {
      const sugar = parseAmount($('#dSugar', sheet).value) || 0;
      const caf = parseAmount($('#dCaf', sheet).value) || 0;
      const price = parseAmount($('#dPrice', sheet).value);
      const time = $('#dTime', sheet).value || localStamp().slice(11, 16);
      let day = $('#dDate', sheet).value || todayISO();
      if (day > todayISO()) { toast('Ese día todavía no llega'); return; }
      if (log) {
        const dd = drinksData();
        const x = dd.log.find((y) => y.id === log.id);
        Object.assign(x, { sugar, caf, size: st.size, at: `${day}T${time}`, price: Number.isFinite(price) ? price : null });
        ui.day = day; saveDrinks(dd); closeSheet(); render(); toast('Guardado ✓');
        return;
      }
      const entry = addDrinkLog({ drinkId: base.id, name: base.name, size: st.size, sugar, caf, price: Number.isFinite(price) ? price : null, at: `${day}T${time}` });
      if (!entry) return;
      if (st.toFin && Number.isFinite(price) && price > 0) {
        const f = financeData();
        f.movements.push({ id: uid(), createdAt: Date.now(), type: 'gasto', amount: price, cardId: st.cardId, person: null, owed: null, category: 'comida', note: `${base.name}${st.size ? ` ${st.size}` : ''}`, date: day });
        if (st.cardId) f.lastCardId = st.cardId;
        localStorage.setItem('finanzas.v1', JSON.stringify(f));
      }
      ui.day = day;
      closeSheet(); render();
      if (day !== todayISO()) { toast(`Registrada ${onDay(day)} ✓ · ese día: ${Math.round(dayTotals(day).sugar)} g azúcar`); return; }
      const t = dayTotals(todayISO());
      celebrate(base.icon, sugar ? `${Math.round(sugar)} g de azúcar` : '¡Registrada!', t.sugar > SUGAR_MAX ? `Hoy llevas ${Math.round(t.sugar)} g: pasaste el límite` : t.sugar > SUGAR_IDEAL ? `Hoy llevas ${Math.round(t.sugar)} g de azúcar` : caf ? `${Math.round(caf)} mg de cafeína` : 'Anotada ✦');
      return;
    }
    if (e.target.closest('#dDel') && confirm('¿Eliminar esta bebida?')) {
      const dd = drinksData();
      dd.log = dd.log.filter((x) => x.id !== log.id);
      saveDrinks(dd); closeSheet(); render();
    }
  });
}

function catalogSheet(date = null) {
  const d = drinksData();
  const groups = {};
  for (const x of allDrinks(d)) (groups[x.group] = groups[x.group] || []).push(x);
  const sheet = openSheet(`
    <h3>Todas las bebidas</h3>
    <div class="field"><input id="dq" type="search" placeholder="Buscar: refresher, coca, jugo…" autocomplete="off"></div>
    <div id="catList">${Object.entries(groups).map(([g, list]) => `
      <div class="cat-group"><div class="label">${esc(g)}</div>
      ${list.map((x) => `<button type="button" class="cat-row" data-pick="${esc(x.id)}" data-name="${esc(x.name.toLowerCase())}">${icon(x.icon)}<span>${esc(x.name)}</span><small>${x.sugar} g · ${x.caf} mg</small>${x.mine ? `<span class="rm" data-rm="${esc(x.id)}" aria-label="Quitar">×</span>` : ''}</button>`).join('')}</div>`).join('')}</div>
    <button type="button" class="btn" id="newDrink">+ Crear mi bebida</button>`);
  sheet.addEventListener('input', (e) => {
    if (e.target.id !== 'dq') return;
    const q = e.target.value.trim().toLowerCase();
    $$('.cat-row', sheet).forEach((r) => { r.hidden = q && !r.dataset.name.includes(q); });
    $$('.cat-group', sheet).forEach((g) => { g.hidden = !$$('.cat-row', g).some((r) => !r.hidden); });
  });
  sheet.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      e.stopPropagation();
      if (!confirm('¿Quitar esta bebida de tu lista? (Lo que ya registraste se queda.)')) return;
      const dd = drinksData(); dd.custom = dd.custom.filter((x) => x.id !== rm.dataset.rm); saveDrinks(dd);
      closeSheet(); setTimeout(() => catalogSheet(date), 250); return;
    }
    const pk = e.target.closest('[data-pick]');
    if (pk) { closeSheet(); setTimeout(() => drinkSheet(pk.dataset.pick, null, null, date), 250); return; }
    if (e.target.closest('#newDrink')) { closeSheet(); setTimeout(() => newDrinkSheet(date), 250); }
  });
}

function newDrinkSheet(date = null) {
  const st = { icon: 'mod_bebidas' };
  const sheet = openSheet(`
    <h3>Mi bebida</h3>
    <div class="field"><label class="label" for="nName">Nombre</label><input id="nName" placeholder="Ej. Refresher de mango venti sin jarabe" autocomplete="off"></div>
    <div class="field"><div class="label">Ícono</div><div class="chips" id="nIcons"></div></div>
    <div class="two">
      <div class="field"><label class="label" for="nSugar">Azúcar (g)</label><input id="nSugar" inputmode="decimal" placeholder="0"></div>
      <div class="field"><label class="label" for="nCaf">Cafeína (mg)</label><input id="nCaf" inputmode="decimal" placeholder="0"></div>
    </div>
    <div class="field"><label class="label" for="nPrice">Precio de siempre (opcional)</label><input id="nPrice" inputmode="decimal" placeholder="$0.00"></div>
    <p class="muted small">Tip: en la app de Starbucks o en la etiqueta viene el azúcar y la cafeína de tu bebida exacta.</p>
    <button type="button" class="btn primary" id="nSave">Guardar</button>`);
  const paint = () => { $('#nIcons', sheet).innerHTML = ['mod_bebidas', 'cafe', 'lata', 'vaso'].map((i) => `<button type="button" class="chip ic-chip" data-ic="${i}" aria-pressed="${st.icon === i}">${icon(i)}</button>`).join(''); };
  paint();
  sheet.addEventListener('click', (e) => {
    const ic = e.target.closest('[data-ic]'); if (ic) { st.icon = ic.dataset.ic; paint(); return; }
    if (e.target.closest('#nSave')) {
      const name = $('#nName', sheet).value.trim();
      if (!name) { toast('Escribe un nombre'); return; }
      const price = parseAmount($('#nPrice', sheet).value);
      const dd = drinksData();
      dd.custom = dd.custom || [];
      const x = { id: `mi-${uid()}`, name, icon: st.icon, sugar: parseAmount($('#nSugar', sheet).value) || 0, caf: parseAmount($('#nCaf', sheet).value) || 0, price: Number.isFinite(price) ? price : null };
      dd.custom.push(x); saveDrinks(dd); closeSheet(); render();
      setTimeout(() => drinkSheet(x.id, null, null, date), 250);
    }
  });
}

/* ---------------- Eventos ---------------- */

function bind() {
  $('#add').addEventListener('click', () => catalogSheet());
  document.addEventListener('change', (e) => {
    if (e.target.id !== 'dayPick' || !e.target.value) return;
    ui.day = e.target.value > todayISO() ? todayISO() : e.target.value;
    renderDay();
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('.sheet')) return;
    const r = e.target.closest('[data-rec]'); if (r) { drinkSheet(r.dataset.rec, null, r.dataset.size || null); return; }
    const f = e.target.closest('[data-drink]'); if (f) { drinkSheet(f.dataset.drink); return; }
    const l = e.target.closest('[data-log]'); if (l) { const x = drinksData().log.find((y) => y.id === l.dataset.log); if (x) drinkSheet(x.drinkId, x.id); return; }
    if (e.target.closest('#allDrinks')) { catalogSheet(); return; }
    if (e.target.closest('#addToDay')) { catalogSheet(ui.day); return; }
    const dn = e.target.closest('[data-day]');
    if (dn && !dn.disabled) { const n = addDays(ui.day, Number(dn.dataset.day)); if (n <= todayISO()) { ui.day = n; renderDay(); } return; }
    const g = e.target.closest('[data-goday]');
    if (g) { ui.day = g.dataset.goday; renderDay(true); return; }
    if (e.target.closest('#nextTip')) { ui.tipIdx = (ui.tipIdx + 1) % TIPS.length; $('#tipText').textContent = TIPS[ui.tipIdx]; replay($('#tipText'), 'enter'); }
  });
}

bind();
render();
initPage();
if (new URLSearchParams(location.search).get('add')) setTimeout(() => drinkSheet(new URLSearchParams(location.search).get('add')), 300);
