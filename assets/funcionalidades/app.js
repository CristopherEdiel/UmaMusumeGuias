'use strict';

// Base de la API (cambiar si el backend vive en otro dominio con CORS habilitado)
const API_BASE = '';

async function api(path, payload, allowError = false) {
  const opt = payload === undefined
    ? {}
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) };
  const res = await fetch(API_BASE + path, { ...opt, credentials: 'same-origin', cache: 'no-store' });
  let d;
  try {
    d = await res.json();
  } catch {
    throw Error('El servidor no devolvió datos válidos');
  }
  if (!res.ok && !allowError) {
    throw Error(d.error || d.status?.error || 'HTTP ' + res.status);
  }
  return d;
}

(async () => {
  const sharedAtOpen = location.hash.startsWith('#plan=') || /^\/herencias\/?$/.test(location.pathname);
  const B = await api('/api/bootstrap');

  /* UmaArc: lógica original, HTML + CSS + JS sin dependencias.
     Datos de navegación servidos por el catálogo privado.
     El catálogo se actualiza automáticamente todos los días.
     El manifiesto resuelve los archivos versionados. No se reutilizan datos de otras variantes. */
  const $ = id => document.getElementById(id);
  const ESC = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
  const esc = ESC;
  const APT = ['Césped', 'Dirt', 'Sprint', 'Mile', 'Medium', 'Long', 'Runner', 'Leader', 'Betweener', 'Chaser'];
  const APTSHORT = ['Turf', 'Dirt', 'Sprint', 'Mile', 'Med.', 'Long', 'Run.', 'Lead.', 'Betw.', 'Chas.'];
  const RANK = ['G', 'F', 'E', 'D', 'C', 'B', 'A', 'S'];
  const BLUE = ['Speed', 'Stamina', 'Power', 'Guts', 'Wit'];
  const VERS = {
    original: 'Original', halloween: 'Halloween', summer: 'Summer', wedding: 'Wedding',
    christmas: 'Christmas', new_year: 'New Year', valentine: 'Valentine', ballroom: 'Baile',
    fall_festival: 'Festival de otoño', anime_collab: 'Colaboración anime', cheerleader: 'Cheerleader',
    summer_trip: 'Viaje de verano', autumn: 'Otoño', fantasy: 'Fantasía', camping: 'Camping',
    steampunk: 'Steampunk', sports_fest: 'Festival deportivo', larc: "L'Arc", warfare: 'Bélica',
    mecha: 'Mecha', parade: 'Desfile', island: 'Isla', onsen: 'Onsen', tracen_ken: 'Tracen Ken',
    five_point_five_anni: '5,5.º aniversario', shuntaisai: 'Festival Shuntai-sai',
    full_armor: 'Full Armor', commander: 'Comandante', grand_live: 'Grand Live',
    blaze: 'Blaze', uaf: 'UAF', alt: 'Alternativa', gff: 'GFF', twinkle: 'Twinkle',
    fairytale: 'Cuento de hadas', beyond_dreams: 'Beyond Dreams'
  };
  const variant = c => VERS[c.variant] || c.variant.replaceAll('_', ' ');
  const STORAGE = { draft: 'turflab-jp-plan-v1', saved: 'turflab-jp-saved-v1', db: 'turflab-jp-database-v1' };
  const blank = () => ({ id: null, red: null, redStars: 0, blue: null, blueStars: 0, greenStars: 0, races: [], white: [], note: '' });
  const newPlan = () => ({ schema: 1, extended: false, notes: '', slots: Array.from({ length: 15 }, blank) });
  const clone = x => JSON.parse(JSON.stringify(x));
  const storeGet = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const storeSet = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; } };
  const range = (n, start = 0) => Array.from({ length: n }, (_, i) => i + start);
  const children = i => [2 * i + 1, 2 * i + 2].filter(x => x < 15);
  const grandchildren = i => children(i).flatMap(children);
  const lineage = i => [...children(i), ...grandchildren(i)];
  function slotName(i) { if (i === 0) return 'Uma principal'; if (i <= 2) return 'Padre ' + i; if (i <= 6) return 'Abuelo ' + (i - 2); return 'Bisabuelo ' + (i - 6); }
  const sideName = i => i === 0 ? 'Principal' : i <= 2 ? 'P' + i : i <= 6 ? 'A' + (i - 2) : 'B' + (i - 6);
  const stars = n => '★'.repeat(n || 0) + '☆'.repeat(3 - (n || 0));

  const embeddedPortraits = {};
  const remoteImgUrl = c => 'https://gametora.com/images/umamusume/characters/thumb/chara_stand_' + c.ch + '_' + c.id + '.png';
  const cachedPortraits = new Map();
  const imgUrl = c => embeddedPortraits[c.id] || (cachedPortraits.get(c.id)?.ch === c.ch ? cachedPortraits.get(c.id).src : remoteImgUrl(c));
  const cardUrl = c => 'https://gametora.com/ja/umamusume/characters/' + encodeURIComponent(c.slug);
  const avatar = c => '<img class="portrait" loading="lazy" decoding="async" src="' + imgUrl(c) + '" alt="' + esc(c.name + ' · ' + c.title) + '">';

  let db = B.legacy, byId, raceIds;
  function indexDB() { byId = new Map(db.cards.map(c => [c.id, c])); raceIds = new Set(db.races.map(r => r.id)); }
  indexDB();

  function sanitizePlan(x) {
    if (!x || x.schema !== 1 || !Array.isArray(x.slots) || ![7, 15].includes(x.slots.length)) throw Error('Plan inválido.');
    const p = newPlan(); p.extended = Boolean(x.extended); p.notes = String(x.notes || '').slice(0, 4000);
    p.slots = x.slots.map(s => {
      const r = blank(); if (!s || !s.id) return r;
      if (!byId.has(Number(s.id))) throw Error('La variante ' + s.id + ' no está en esta base. Esperá el próximo control automático del catálogo.');
      r.id = Number(s.id); r.red = Number.isInteger(s.red) && s.red >= 0 && s.red < 10 ? s.red : null; r.redStars = r.red !== null ? Math.max(0, Math.min(3, Math.trunc(Number(s.redStars) || 0))) : 0;
      r.blue = Number.isInteger(s.blue) && s.blue >= 0 && s.blue < 5 ? s.blue : null; r.blueStars = r.blue !== null ? Math.max(0, Math.min(3, Math.trunc(Number(s.blueStars) || 0))) : 0;
      r.greenStars = Math.max(0, Math.min(3, Math.trunc(Number(s.greenStars) || 0)));
      r.races = [...new Set((Array.isArray(s.races) ? s.races : []).map(Number).filter(n => raceIds.has(n)))];
      r.white = (Array.isArray(s.white) ? s.white : []).filter(w => db.skills[w.id] && [1, 2, 3].includes(w.stars)).filter((w, i, a) => a.findIndex(q => q.id === w.id) === i).map(w => ({ id: Number(w.id), stars: w.stars })).slice(0, 100);
      r.note = String(s.note || '').slice(0, 500); return r;
    });
    while (p.slots.length < 15) p.slots.push(blank()); return p;
  }

  let plan = newPlan(), startupError = '';
  try { const d = storeGet(STORAGE.draft, null); if (d) plan = sanitizePlan(d); } catch (e) { startupError = e.message; }
  const toToken = p => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(p)))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  function fromToken(t) { t = t.replace(/^.*#plan=/, '').trim().replaceAll('-', '+').replaceAll('_', '/'); return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t), c => c.charCodeAt(0)))); }
  try { if (location.hash.startsWith('#plan=')) { plan = sanitizePlan(fromToken(location.hash.slice(6))); try { history.replaceState(null, '', location.pathname + location.search); } catch { } } } catch (e) { startupError = 'No se pudo abrir el plan compartido: ' + e.message; }

  let undoStack = [], selecting = null, filterPage = 0, filtersDirty = false, compareIds = [], factorSlot = null, factorDraft = null, dragged = null, toastTimer = null;
  function toast(t) { $('toast').textContent = t; $('toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3400); }
  function persist() { const ok = storeSet(STORAGE.draft, plan); if (!ok) $('dateStatus').textContent = 'Sin almacenamiento local · exportá JSON'; return ok; }
  function edit(fn, message) { undoStack.push(clone(plan)); if (undoStack.length > 35) undoStack.shift(); fn(); persist(); render(); if (message) toast(message); }
  function card(i, slots = plan.slots) { return byId.get(slots[i]?.id); }

  const emptyAffinity = () => ({ total: null, base: 0, race: 0, links: 0, terms: [], errors: [] });
  let affKey = '', affData = null, affPending = null, candidateKey = '', candidateData = {}, candidatePending = null;
  const candidateTreeKey = () => JSON.stringify(plan.slots.map(s => [s.id, s.races]));
  const treeKey = () => JSON.stringify(plan.slots.map(s => [s.id, s.races, s.red, s.redStars, s.blue, s.blueStars]));
  const factorsReady = () => affKey === treeKey() && !!affData?.factors;
  function affinity(slots = plan.slots, root = 0) { return affKey === treeKey() ? affData?.roots[root] || emptyAffinity() : emptyAffinity(); }
  function relation(a, b) { return affKey === treeKey() ? affData?.matrix[a + ':' + b] ?? '—' : '—'; }
  function chooseAffinity(i, c) { return candidateKey === candidateTreeKey() + '|' + i ? candidateData[c.id] || emptyAffinity() : emptyAffinity(); }

  function refreshAffinity() {
    const key = treeKey(); if (affKey === key && affData) return Promise.resolve(true); if (affPending?.key === key) return affPending.promise;
    const promise = api('/api/affinity', { slots: plan.slots }).then(a => { if (key === treeKey()) { affKey = key; affData = a; render(); } return true; }).catch(() => { if (key === treeKey()) $('affText').textContent = 'Afinidad temporalmente no disponible'; return false; }).finally(() => { if (affPending?.key === key) affPending = null; });
    affPending = { key, promise }; return promise;
  }
  function refreshCandidates() {
    if (selecting === null) return; const i = selecting, key = candidateTreeKey() + '|' + i; if (candidateKey === key || candidatePending === key) return; candidatePending = key;
    api('/api/candidates', { slots: plan.slots, position: i }).then(a => { if (key === candidateTreeKey() + '|' + selecting) { candidateKey = key; candidateData = a.scores; renderCatalog(); } }).catch(() => { $('resultCount').textContent = 'Catálogo disponible · afinidad no calculada'; }).finally(() => { if (candidatePending === key) candidatePending = null; });
  }
  function sumFactors(i = 0) { return factorsReady() ? affData.factors[i] : { red: Array(10).fill(0), blue: Array(5).fill(0), blueStars: Array(5).fill(0) }; }
  function projected(i = 0) { return factorsReady() ? affData.factors[i]?.apt || null : card(i)?.apt || null; }
  function allowedFactor(i) { const s = plan.slots[i], p = projected(i); return !factorsReady() || !s.id || s.red === null || !s.redStars || !p || RANK.indexOf(p[s.red]) >= 6; }
  function miniApt(c, result = c.apt) { return '<div class="apts-mini">' + APT.map((n, j) => '<div class="apt-cell ' + (c.apt[j] !== result[j] ? 'changed' : '') + '" title="' + esc(n + ': ' + c.apt[j] + (c.apt[j] !== result[j] ? ' → ' + result[j] : '')) + '"><span class="apt-name">' + APTSHORT[j] + '</span><b class="rank-' + result[j] + '">' + result[j] + '</b></div>').join('') + '</div>'; }
  function scopeFor(i) { return i <= 10 ? 1 : 2; }

  function nodeScore(i, aff) {
    if (i === 0) return aff.total !== null ? aff.total + ' pts' : '';
    if (i <= 2) { const matching = aff.terms.filter(t => t.idx.includes(i) && t.idx.length >= 2); if (!matching.length) return ''; return matching.reduce((a, t) => a + t.total, 0) + ' pts'; }
    if (i <= 6) { const t = aff.terms.find(t => t.idx.length === 3 && t.idx[2] === i); return t ? t.total + ' pts' : ''; }
    const sub = affinity(plan.slots, scopeFor(i)); const t = sub.terms.find(t => t.idx.length === 3 && t.idx[2] === i); return t ? t.total + ' pts' : '';
  }

  function slotHTML(i, aff) {
    const s = plan.slots[i], c = card(i), kind = i === 0 ? 'root' : i <= 2 ? 'parent' : '', n = slotName(i), score = nodeScore(i, aff);
    let inner;
    if (!c) inner = '<button class="empty-slot" data-action="choose" data-slot="' + i + '"><span class="plus">+</span><strong>Elegir Uma</strong><small>' + esc(n) + '</small></button>';
    else {
      const f = (s.red !== null && s.redStars) ? APT[s.red] + ' ' + stars(s.redStars) : 'Añadir factor rojo';
      let extra = []; if (s.blueStars) extra.push('Azul ' + stars(s.blueStars)); if (s.greenStars) extra.push('Ulti ' + stars(s.greenStars)); if (s.white.length) extra.push(s.white.length + ' blancas'); if (s.races.length) extra.push(s.races.length + ' G1');
      inner = '<div class="slot-main" role="button" tabindex="0" draggable="true" data-action="choose" data-slot="' + i + '">' + avatar(c) + '<div style="min-width:0"><div class="slot-name">' + esc(c.name) + '</div><div class="slot-version">' + esc(c.title) + '</div><div class="rarity">' + '★'.repeat(c.rarity) + ' · ' + esc(variant(c)) + '</div></div></div>' + miniApt(c, projected(i)) + '<div class="card-actions"><button class="btn tiny" data-action="choose" data-slot="' + i + '">Cambiar</button><button class="btn tiny" data-action="detail" data-slot="' + i + '">Ficha</button><button class="btn tiny icon danger" title="Quitar" aria-label="Quitar ' + esc(n) + '" data-action="remove" data-slot="' + i + '">×</button></div><button data-action="factor" data-slot="' + i + '" class="factor-line ' + (!s.redStars ? 'empty' : '') + (!allowedFactor(i) ? ' warning' : '') + '"><span>' + esc(f) + '</span><span>✎</span></button><div class="factor-meta"><span>' + esc(extra.join(' · ') || 'Sin datos adicionales') + '</span></div>';
    }
    return '<div class="slot-wrap"><article class="slot ' + kind + (c ? ' filled' : '') + '" data-slot="' + i + '" ' + (c ? 'draggable="true"' : '') + '><div class="slot-top"><span>' + esc(n) + '</span>' + (score ? '<span class="badge-aff" title="Contribución a la afinidad">' + score + '</span>' : '') + '</div>' + inner + '</article></div>';
  }

  function renderTree(aff) {
    const levels = plan.extended ? 4 : 3; $('tree').className = 'tree' + (plan.extended ? ' extended' : '');
    const labels = ['Entrenamiento', 'Padres · 1.ª generación', 'Abuelos · 2.ª generación', 'Bisabuelos · 3.ª generación'];
    let html = '';
    for (let l = 0; l < levels; l++) {
      const idx = range(2 ** l, 2 ** l - 1);
      if (l) html += '<div class="connector" style="grid-template-columns:repeat(' + (2 ** (l - 1)) + ',1fr)">' + range(2 ** (l - 1)).map(() => '<div class="fork"></div>').join('') + '</div>';
      html += '<div class="tree-level level' + l + ' ' + (idx.every(i => card(i)) ? 'is-complete' : '') + '"><div class="level-label">' + labels[l] + (idx.every(i => card(i)) ? ' · ✓' : '') + '</div>' + idx.map(i => slotHTML(i, aff)).join('') + '</div>';
    }
    $('tree').innerHTML = html;
    $('view7').classList.toggle('active', !plan.extended); $('view15').classList.toggle('active', plan.extended);
    const size = plan.extended ? 15 : 7, count = plan.slots.slice(0, size).filter(s => s.id).length;
    $('progressLabel').textContent = count + '/' + size + ' posiciones' + (count === size ? ' · Árbol completo' : ''); $('progressLabel').className = 'tag ' + (count === size ? '' : 'sky');
  }

  function render() {
    const a = affinity(); renderTree(a); void refreshAffinity();
    $('score').textContent = a.total ?? '—'; $('symbol').textContent = a.total == null ? '—' : a.total > 150 ? '◎' : a.total > 50 ? '◯' : '△';
    $('affText').textContent = !factorsReady() && card(0) ? 'Calculando afinidad y factores en el servidor…' : a.errors.length ? 'Combinación no válida' : a.total == null ? 'Seleccioná la principal y al menos un padre' : a.total > 150 ? 'Afinidad excelente' : a.total > 50 ? 'Buena afinidad' : 'Afinidad baja';
    $('affProgress').style.width = Math.min(100, (a.total || 0) / 151 * 100) + '%';
    $('threshold').textContent = a.total == null ? 'Objetivo ◎: 151 puntos' : a.total >= 151 ? 'Objetivo ◎ alcanzado' : (151 - a.total) + ' puntos para ◎';
    $('baseScore').textContent = a.total == null ? '—' : a.base; $('raceScore').textContent = a.total == null ? '—' : '+' + a.race; $('linksCount').textContent = a.links + '/7';
    const c = card(0), r = projected(0), { red, blue } = sumFactors();
    if (c) { $('aptSummary').className = 'apt-result'; $('aptSummary').innerHTML = APT.map((n, i) => '<div class="result-row ' + (r[i] !== c.apt[i] ? 'changed' : '') + '"><div><span class="result-name">' + n + '</span>' + (red[i] ? '<em>' + red[i] + '★ rojas</em>' : '') + '</div><div class="grades">' + (r[i] !== c.apt[i] ? '<span class="rank-' + c.apt[i] + '">' + c.apt[i] + '</span> → ' : '') + '<span class="rank-' + r[i] + '">' + r[i] + '</span></div></div>').join(''); }
    else { $('aptSummary').className = 'info-box'; $('aptSummary').textContent = 'Primero elegí la Uma principal para ver sus aptitudes y mejoras.'; }
    $('factorSummary').innerHTML = !factorsReady() && card(0) ? '<span class="tag sky">Calculando factores…</span>' : '<span class="tag rose">' + red.reduce((a, b) => a + b, 0) + '★ rojas</span>' + blue.map((n, i) => n ? '<span class="tag sky">' + BLUE[i] + ' +' + n + '</span>' : '').join('');
    const warnings = [...a.errors]; if (plan.extended) for (const i of [1, 2]) warnings.push(...affinity(plan.slots, i).errors.filter(e => !warnings.includes(e)));
    const factorWarning = plan.slots.slice(0, plan.extended ? 15 : 7).flatMap((s, i) => !allowedFactor(i) ? [slotName(i) + ': ' + APT[s.red] + ' no alcanza A al inicio; verificá el veterano.'] : []);
    if (warnings.length || factorWarning.length) $('warnings').innerHTML = '<div class="notice warn">' + [...warnings, ...factorWarning].map(s => '⚠ ' + esc(s)).join('<br>') + '</div>';
    else $('warnings').innerHTML = '';
    $('notes').value = plan.notes; $('undo').disabled = !undoStack.length;
    $('umaCount').textContent = new Set(db.cards.map(c => c.ch)).size; $('variantCount').textContent = db.cards.length; $('catalogStatus').textContent = 'Catálogo jugable · servidor JP'; $('dateStatus').textContent = 'Base GameTora · corte ' + db.cutoff.split('-').reverse().join('/');
  }

  function openDialog(id) { const d = $(id); if (!d.open) d.showModal(); }
  function closeDialog(id) { if ($(id).open) $(id).close(); }
  function replace(i, c) { edit(() => { const old = plan.slots[i]; plan.slots[i] = old.id === c.id ? old : blank(); plan.slots[i].id = c.id; }, c.name + ' · ' + slotName(i)); closeDialog('detailDialog'); closeDialog('catalog'); }
  function clearSlot(i) { edit(() => plan.slots[i] = blank(), slotName(i) + ' eliminada'); }

  $('tree').addEventListener('click', e => { const b = e.target.closest('[data-action]'); if (!b) return; const i = Number(b.dataset.slot); if (b.dataset.action === 'choose') openCatalog(i); if (b.dataset.action === 'detail') showDetail(card(i), i, false); if (b.dataset.action === 'remove') clearSlot(i); if (b.dataset.action === 'factor') openFactor(i); });
  $('tree').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.slot-main')) { e.preventDefault(); openCatalog(Number(e.target.dataset.slot)); } });
  $('tree').addEventListener('dragstart', e => { const t = e.target.closest('.slot'); if (!t || !card(+t.dataset.slot)) return; dragged = +t.dataset.slot; e.dataTransfer.setData('text/plain', String(dragged)); e.dataTransfer.effectAllowed = 'move'; });
  $('tree').addEventListener('dragover', e => { const t = e.target.closest('.slot'); if (t) { e.preventDefault(); document.querySelectorAll('.dragover').forEach(x => x.classList.remove('dragover')); t.classList.add('dragover'); } });
  $('tree').addEventListener('dragleave', e => { e.target.closest('.slot')?.classList.remove('dragover'); });
  $('tree').addEventListener('drop', e => { e.preventDefault(); const t = e.target.closest('.slot'); document.querySelectorAll('.dragover').forEach(x => x.classList.remove('dragover')); if (!t || dragged === null) return; const i = +t.dataset.slot; if (i !== dragged) edit(() => { [plan.slots[i], plan.slots[dragged]] = [plan.slots[dragged], plan.slots[i]]; }, 'Posiciones intercambiadas'); dragged = null; });
  $('tree').addEventListener('dragend', () => { dragged = null; document.querySelectorAll('.dragover').forEach(x => x.classList.remove('dragover')); });
  document.addEventListener('error', e => { if (e.target instanceof HTMLImageElement && e.target.classList.contains('portrait')) { const div = document.createElement('div'); div.className = 'portrait image-missing'; div.textContent = 'Imagen no disponible'; div.setAttribute('aria-label', e.target.alt); e.target.replaceWith(div); } }, true);
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
  $('view7').onclick = () => { if (plan.extended) edit(() => plan.extended = false); };
  $('view15').onclick = () => { if (!plan.extended) edit(() => plan.extended = true); };
  $('undo').onclick = () => { if (undoStack.length) { plan = undoStack.pop(); persist(); render(); toast('Cambio deshecho'); } };
  let noteTimer; $('notes').addEventListener('input', () => { plan.notes = $('notes').value; clearTimeout(noteTimer); noteTimer = setTimeout(persist, 200); });
  function option(v, label) { return '<option value="' + esc(v) + '">' + esc(label) + '</option>'; }
  function setFilterOptions() {
    $('surfaceFilter').innerHTML = option('', 'Todas') + [0, 1].map(i => option(i, APT[i])).join('');
    $('distanceFilter').innerHTML = option('', 'Todas') + [2, 3, 4, 5].map(i => option(i, APT[i])).join('');
    $('styleFilter').innerHTML = option('', 'Todos') + [6, 7, 8, 9].map(i => option(i, APT[i])).join('');
    $('variantFilter').innerHTML = option('', 'Todas las variantes') + [...new Set(db.cards.map(c => c.variant))].sort((a, b) => (VERS[a] || a).localeCompare(VERS[b] || b, 'es')).map(v => option(v, VERS[v] || v)).join('');
  }
  function norm(x) { return String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function openCatalog(i) { selecting = i; filterPage = 0; compareIds = []; $('catalogSlot').textContent = 'Seleccionar · ' + slotName(i); $('search').value = ''; ['surfaceFilter', 'distanceFilter', 'styleFilter', 'rarityFilter', 'variantFilter'].forEach(x => $(x).value = ''); $('sort').value = 'name'; renderCatalog(); openDialog('catalog'); $('catBody').scrollTop = 0; $('search').focus(); }
  function filterCards() {
    const q = norm($('search').value.trim()), rarity = $('rarityFilter').value, v = $('variantFilter').value, filters = ['surfaceFilter', 'distanceFilter', 'styleFilter'].map(x => $(x).value).filter(x => x !== '').map(Number);
    let list = db.cards.filter(c => (!q || norm([c.name, c.ja, c.title, c.titleJa, c.variant, variant(c), c.id].join(' ')).includes(q)) && (!rarity || c.rarity === +rarity) && (!v || c.variant === v) && filters.every(i => RANK.indexOf(c.apt[i]) >= 6));
    const sort = $('sort').value;
    if (sort === 'new') list.sort((a, b) => b.release.localeCompare(a.release) || a.name.localeCompare(b.name));
    else if (sort === 'affinity') { const score = new Map(list.map(c => [c.id, chooseAffinity(selecting, c).total ?? -1])); list.sort((a, b) => score.get(b.id) - score.get(a.id) || a.name.localeCompare(b.name) || a.id - b.id); }
    else list.sort((a, b) => a.name.localeCompare(b.name) || a.release.localeCompare(b.release) || a.id - b.id);
    return list;
  }
  const PAGE = 40;
  function renderCatalog() {
    if (selecting === null) return; refreshCandidates(); const list = filterCards(), pages = Math.max(1, Math.ceil(list.length / PAGE)); filterPage = Math.min(filterPage, pages - 1);
    $('resultCount').textContent = list.length + ' variantes'; $('pageInfo').textContent = 'Página ' + (filterPage + 1) + ' de ' + pages + ' · ' + list.length + ' resultados'; $('pagePrev').disabled = !filterPage; $('pageNext').disabled = filterPage >= pages - 1;
    $('catalogGrid').innerHTML = list.length ? list.slice(filterPage * PAGE, (filterPage + 1) * PAGE).map(c => {
      const a = chooseAffinity(selecting, c), current = card(selecting)?.id === c.id, delta = a.errors.length ? '⚠ Repetición incompatible' : a.total !== null ? 'Afinidad proyectada: ' + a.total + ' pts' : candidateKey !== treeKey() + '|' + selecting ? 'Calculando afinidad…' : 'Afinidad: elegí sus vínculos';
      return '<article class="catalog-card ' + (current ? 'selected' : '') + '"><div class="cat-main">' + avatar(c) + '<div style="min-width:0"><strong>' + esc(c.name) + '</strong><div class="small">' + esc(c.ja) + '</div><div class="sub">' + esc(c.title) + '</div><div class="rarity">' + '★'.repeat(c.rarity) + ' · ' + esc(variant(c)) + '</div></div></div>' + miniApt(c) + '<span class="delta" style="' + (a.errors.length ? 'color:#b46842' : '') + '">' + esc(delta) + '</span><div class="cat-actions"><button class="btn tiny primary" data-choose="' + c.id + '">' + (current ? 'Seleccionada' : 'Elegir') + '</button><button class="btn tiny" data-detail="' + c.id + '">Ficha</button><button class="btn tiny" title="Comparar aptitudes" data-compare="' + c.id + '">' + (compareIds.includes(c.id) ? '✓' : '＋') + ' Comp.</button></div></article>';
    }).join('') : '<div class="empty-results" style="grid-column:1/-1">No hay Umas que coincidan con estos filtros.</div>';
    $('compareBar').classList.toggle('hide', !compareIds.length); $('compareSelected').innerHTML = compareIds.map(id => '<button class="compare-chip" data-chip="' + id + '">' + esc(byId.get(id).name + ' · ' + byId.get(id).title) + ' ×</button>').join(''); $('compareGo').disabled = compareIds.length < 2;
  }
  let searchTimer; $('search').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { filterPage = 0; renderCatalog(); }, 110); });
  ['surfaceFilter', 'distanceFilter', 'styleFilter', 'rarityFilter', 'variantFilter', 'sort'].forEach(id => $(id).addEventListener('change', () => { filterPage = 0; renderCatalog(); }));
  $('clearFilters').onclick = () => { $('search').value = ''; ['surfaceFilter', 'distanceFilter', 'styleFilter', 'rarityFilter', 'variantFilter'].forEach(x => $(x).value = ''); filterPage = 0; renderCatalog(); };
  $('pagePrev').onclick = () => { filterPage--; renderCatalog(); $('catBody').scrollTop = 0; };
  $('pageNext').onclick = () => { filterPage++; renderCatalog(); $('catBody').scrollTop = 0; };
  $('catalogGrid').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.choose) replace(selecting, byId.get(+b.dataset.choose));
    if (b.dataset.detail) showDetail(byId.get(+b.dataset.detail), selecting, true);
    if (b.dataset.compare) { const id = +b.dataset.compare; if (compareIds.includes(id)) compareIds = compareIds.filter(x => x !== id); else if (compareIds.length < 3) compareIds.push(id); else return toast('Compará hasta 3 variantes a la vez.'); renderCatalog(); }
  });
  $('compareSelected').onclick = e => { const b = e.target.closest('[data-chip]'); if (b) { compareIds = compareIds.filter(i => i !== +b.dataset.chip); renderCatalog(); } };
  $('compareGo').onclick = () => {
    const cs = compareIds.map(id => byId.get(id)); $('detailTitle').textContent = 'Comparar variantes';
    $('detailBody').innerHTML = '<div class="matrix"><table class="score-table"><thead><tr><th>Aptitud</th>' + cs.map(c => '<th>' + avatar(c) + '<br>' + esc(c.name) + '<br><small>' + esc(c.title) + '</small></th>').join('') + '</tr></thead><tbody>' + APT.map((n, j) => '<tr><td>' + n + '</td>' + cs.map(c => '<td><b class="rank-' + c.apt[j] + '">' + c.apt[j] + '</b></td>').join('') + '</tr>').join('') + '<tr><td>Rareza</td>' + cs.map(c => '<td>' + '★'.repeat(c.rarity) + '</td>').join('') + '</tr><tr><td>Afinidad proyectada</td>' + cs.map(c => '<td>' + (chooseAffinity(selecting, c).total ?? '—') + '</td>').join('') + '</tr></tbody></table></div>';
    $('detailFoot').innerHTML = cs.map(c => '<button class="btn primary" data-use="' + c.id + '">Elegir ' + esc(c.name + ' · ' + c.title) + '</button>').join('');
    $('detailFoot').querySelectorAll('[data-use]').forEach(b => b.onclick = () => replace(selecting, byId.get(+b.dataset.use))); openDialog('detailDialog');
  };
  function skillList(ids) { return ids.length ? '<ul class="skill-list">' + ids.map(id => { const s = db.skills[id]; return '<li><strong>' + esc(s.name) + '</strong><small>' + esc(s.ja) + ' · ID ' + id + '</small>' + (s.gene ? '<span class="small">Herencia: ' + esc(s.gene) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="small">Sin habilidades registradas en esta categoría.</p>'; }
  function showDetail(c, i, inCatalog) {
    if (!c) return; $('detailTitle').textContent = 'Ficha de variante'; const current = card(i)?.id === c.id;
    $('detailBody').innerHTML = '<div class="detailshero">' + avatar(c) + '<div><h2>' + esc(c.name) + '</h2><p class="sub">' + esc(c.ja) + ' (nombre japonés)</p><p><b>' + esc(c.title) + '</b> <span class="tag rose">' + esc(variant(c)) + '</span></p><p class="small">' + esc(c.titleJa) + ' · Variante JP · ' + c.release + ' · ID ' + c.id + ' · ' + stars(c.rarity) + '</p></div></div>' + miniApt(c, current ? projected(i) : c.apt) + '<p class="small">Las aptitudes pertenecen al ID ' + c.id + '. La afinidad se calcula con el personaje base ' + c.ch + '.</p>' + [['Ulti (habilidad única)', c.unique], ['Habilidades iniciales', c.innate], ['Habilidades de despertar', c.awakening], ['EvoUlti / habilidades evolucionadas', c.evo], ['Habilidades por eventos', c.event]].map(([n, k]) => '<section class="skillgroup"><h3>' + n + '</h3>' + skillList(k) + '</section>').join('');
    $('detailFoot').innerHTML = '<a class="btn" target="_blank" rel="noopener" href="' + cardUrl(c) + '">Ver ficha en GameTora ↗</a><button class="btn" id="showVariants">Ver todas sus variantes</button>' + (inCatalog ? '<button class="btn primary" id="useDetail">Elegir esta variante</button>' : '<button class="btn primary" id="editDetailsFactor">Editar factores</button>');
    $('showVariants').onclick = () => { closeDialog('detailDialog'); if (!$('catalog').open) openCatalog(i); $('search').value = c.name; ['surfaceFilter', 'distanceFilter', 'styleFilter', 'rarityFilter', 'variantFilter'].forEach(x => $(x).value = ''); filterPage = 0; renderCatalog(); };
    if (inCatalog) $('useDetail').onclick = () => replace(i, c); else $('editDetailsFactor').onclick = () => { closeDialog('detailDialog'); openFactor(i); }; openDialog('detailDialog');
  }
  function starHTML(key, current) { return '<div class="stars" data-star-group="' + key + '">' + [0, 1, 2, 3].map(n => '<button type="button" class="star-button ' + (n === current ? 'active' : '') + '" data-key="' + key + '" data-n="' + n + '" aria-pressed="' + (n === current) + '">' + (n ? '★'.repeat(n) : '0') + '</button>').join('') + '</div>'; }
  async function openFactor(i) { if (!card(i)) return; if (!await refreshAffinity()) return toast('No se pudieron verificar las aptitudes. Intentá nuevamente.'); if (!card(i)) return; factorSlot = i; factorDraft = clone(plan.slots[i]); $('factorSlot').textContent = slotName(i) + ' · ' + card(i).name; renderFactor(); openDialog('factorDialog'); }
  function renderFactor() {
    const p = projected(factorSlot), d = factorDraft, c = card(factorSlot);
    $('factorBody').innerHTML = '<div class="grid2"><div class="field"><label for="redType">Factor rojo · aptitud</label><select id="redType">' + option('', 'Sin factor') + APT.map((n, j) => option(j, n + ' (inicio ' + p[j] + ')')).join('') + '</select><label style="margin-top:8px">Estrellas rojas</label>' + starHTML('redStars', d.redStars) + '</div><div class="field"><label for="blueType">Factor azul · estadística</label><select id="blueType">' + option('', 'Sin factor') + BLUE.map((n, j) => option(j, n)).join('') + '</select><label style="margin-top:8px">Estrellas azules</label>' + starHTML('blueStars', d.blueStars) + '</div></div><div id="factorWarning" class="notice warn hide" style="margin-bottom:10px"></div><div class="field"><label>Factor verde · Ulti</label><p class="small" style="margin:0 0 5px">' + esc(c.unique.map(id => db.skills[id].name).join(' / ')) + ' · registrá el factor del veterano real o deseado.</p>' + starHTML('greenStars', d.greenStars) + '</div><div class="field"><label for="whiteSearch">Factores blancos · habilidades registradas</label><input type="search" id="whiteSearch" placeholder="Buscar skill…"><div class="btnrow" style="margin:7px 0"><select id="whitePicker" style="flex:1;min-width:0"></select><button class="btn" id="whiteAdd">Añadir ★</button></div><div id="whiteItems"></div><p class="small">Hacé clic en las estrellas para cambiar la cantidad. Son datos de planificación, no una garantía de obtención.</p></div><div class="field"><label for="raceSearch">Carreras G1 ganadas (bonificación de afinidad)</label><input type="search" id="raceSearch" placeholder="Buscar G1…"><div class="small" id="raceCount"></div><div class="check-grid" id="raceList"></div></div><div class="field"><label for="slotNote">Notas de esta Uma</label><textarea id="slotNote" maxlength="500" placeholder="Skills objetivo, deck o estado del farmeo…" rows="2">' + esc(d.note) + '</textarea></div>';
    $('redType').value = d.red ?? ''; $('blueType').value = d.blue ?? '';
    const updateWarnings = () => { const warn = d.red !== null && d.redStars && RANK.indexOf(p[d.red]) < 6; const el = $('factorWarning'); el.classList.toggle('hide', !warn); el.textContent = warn ? 'Esta aptitud no alcanza A al inicio de su propio entrenamiento. El factor rojo requiere aptitud final A o S; dejalo si ya tenés ese veterano.' : ''; };
    const refreshStars = key => document.querySelectorAll('#factorBody [data-key="' + key + '"]').forEach(b => { b.classList.toggle('active', +b.dataset.n === d[key]); b.setAttribute('aria-pressed', +b.dataset.n === d[key]); });
    $('redType').onchange = () => { d.red = $('redType').value === '' ? null : +$('redType').value; if (d.red === null) d.redStars = 0; else if (!d.redStars) d.redStars = 1; refreshStars('redStars'); updateWarnings(); };
    $('blueType').onchange = () => { d.blue = $('blueType').value === '' ? null : +$('blueType').value; if (d.blue === null) d.blueStars = 0; else if (!d.blueStars) d.blueStars = 1; refreshStars('blueStars'); };
    $('factorBody').querySelectorAll('[data-key]').forEach(b => b.onclick = () => { const key = b.dataset.key, n = +b.dataset.n; if (key === 'redStars' && d.red === null && n) return toast('Elegí una aptitud primero.'); if (key === 'blueStars' && d.blue === null && n) return toast('Elegí una estadística primero.'); d[key] = n; refreshStars(key); updateWarnings(); });
    const whiteCandidates = () => { const q = norm($('whiteSearch').value); const list = Object.entries(db.skills).filter(([id, s]) => [1, 2].includes(s.rarity) && !d.white.some(w => w.id === +id) && (!q || norm(s.name + ' ' + s.ja).includes(q))).sort((a, b) => a[1].name.localeCompare(b[1].name)); $('whitePicker').innerHTML = list.slice(0, 80).map(([id, s]) => option(id, s.name + ' · ' + s.ja)).join(''); $('whiteAdd').disabled = !list.length; };
    const whiteList = () => { $('whiteItems').innerHTML = d.white.map(w => '<div class="saved-item" style="padding:5px 7px"><span style="font-size:12px">' + esc(db.skills[w.id].name) + '</span><div class="btnrow"><button type="button" class="btn tiny" data-white-star="' + w.id + '">' + stars(w.stars) + '</button><button type="button" class="btn tiny danger" data-white-remove="' + w.id + '">×</button></div></div>').join(''); whiteCandidates(); };
    $('whiteSearch').oninput = whiteCandidates; $('whiteAdd').onclick = () => { if ($('whitePicker').value) { d.white.push({ id: +$('whitePicker').value, stars: 1 }); whiteList(); } };
    $('whiteItems').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.whiteStar) { const w = d.white.find(w => w.id === +b.dataset.whiteStar); w.stars = w.stars % 3 + 1; } else if (b.dataset.whiteRemove) d.white = d.white.filter(w => w.id !== +b.dataset.whiteRemove); whiteList(); }; whiteList();
    const raceList = () => { const q = norm($('raceSearch').value); $('raceCount').textContent = d.races.length + ' G1 seleccionadas · +3 por victoria compartida con un vínculo válido'; $('raceList').innerHTML = db.races.filter(r => !q || norm(r.name + ' ' + r.ja).includes(q)).map(r => '<label><input type="checkbox" data-race="' + r.id + '" ' + (d.races.includes(r.id) ? 'checked' : '') + '><span>' + esc(r.name) + '</span></label>').join(''); };
    $('raceSearch').oninput = raceList; $('raceList').onchange = e => { const id = +e.target.dataset.race; if (!id) return; if (e.target.checked) d.races.push(id); else d.races = d.races.filter(i => i !== id); $('raceCount').textContent = d.races.length + ' G1 seleccionadas'; }; raceList();
    $('slotNote').oninput = () => d.note = $('slotNote').value; updateWarnings();
  }
  $('factorClear').onclick = () => { factorDraft = { ...blank(), id: factorDraft.id }; renderFactor(); };
  $('factorApply').onclick = () => { const i = factorSlot, d = clone(factorDraft); edit(() => plan.slots[i] = d, 'Factores actualizados'); closeDialog('factorDialog'); };
  function scoreBreakdown(root = 0) {
    const a = affinity(plan.slots, root), heading = root === 0 ? 'Uma principal' : slotName(root) + ' como Uma a entrenar';
    let out = '<div class="section-title"><h3>' + heading + '</h3><span class="tag">' + (a.total == null ? 'Incompleto / no válido' : a.total + ' pts · ' + (a.total > 150 ? '◎' : a.total > 50 ? '◯' : '△')) + '</span></div>';
    if (a.errors.length) out += '<div class="notice warn">' + a.errors.map(esc).join('<br>') + '</div>';
    if (!a.terms.length) return out + '<p class="small" style="margin:10px 0">Añadí vínculos para calcular los puntos.</p>';
    return out + '<div style="overflow:auto"><table class="score-table"><thead><tr><th>Vínculo</th><th>Base</th><th>G1 (+3 c/u)</th><th>Total</th></tr></thead><tbody>' + a.terms.map(t => '<tr><td>' + t.idx.map(i => esc(card(i).name + ' (' + sideName(i) + ')')).join(' + ') + '</td><td>' + t.base + '</td><td>' + t.race + '</td><td><b>' + t.total + '</b></td></tr>').join('') + '<tr><td><b>Subtotal</b></td><td>' + a.base + '</td><td>' + a.race + '</td><td><b>' + (a.total ?? '—') + '</b></td></tr></tbody></table></div>';
  }
  $('affDetails').onclick = async () => {
    await refreshAffinity(); const chosen = range(plan.extended ? 15 : 7).filter(i => card(i));
    let html = '<p class="info-box">La suma usa los grupos de relaciones de GameTora. Se calculan tres pares y cuatro intersecciones de tres personajes; cada G1 compartida suma 3 puntos entre padres o padre y abuelo. ◎: 151 o más; ◯: 51–150; △: 0–50.</p><section style="margin-top:16px">' + scoreBreakdown() + '</section>';
    if (plan.extended) html += [1, 2].map(i => '<section style="margin-top:18px">' + scoreBreakdown(i) + '</section>').join('');
    html += '<h3 style="margin:18px 0 6px">Matriz de afinidad base por pares</h3><p class="small">Consulta cualquier par seleccionado. No se deben sumar todas estas celdas al total.</p>';
    if (chosen.length) html += '<div class="matrix" style="margin-top:10px"><table><thead><tr><th>Posición</th>' + chosen.map(i => '<th title="' + esc(card(i).name) + '">' + sideName(i) + '</th>').join('') + '</tr></thead><tbody>' + chosen.map(i => '<tr><th>' + esc(sideName(i) + ' · ' + card(i).name) + '</th>' + chosen.map(j => '<td>' + (i === j ? '—' : relation(card(i).ch, card(j).ch)) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
    $('affBody').innerHTML = html; openDialog('affDialog');
  };
  function utility(title, body, foot = '') { $('utilityTitle').textContent = title; $('utilityBody').innerHTML = body; $('utilityFoot').innerHTML = foot || '<span></span><button class="btn" id="utilClose">Cerrar</button>'; const b = $('utilClose'); if (b) b.onclick = () => closeDialog('utilityDialog'); openDialog('utilityDialog'); }
  function downloadBlob(blob, name) { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
  function downloadJSON(data, name) { downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), name); }
  async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; ($('utilityDialog').open ? $('utilityDialog') : document.body).append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { } t.remove(); return ok; } }
  $('save').onclick = () => {
    utility('Guardar diseño', '<p class="sub">Guardá un diseño con nombre para recuperarlo desde este navegador.</p><div class="field" style="margin-top:10px"><label for="saveName">Nombre del plan</label><input type="text" id="saveName" maxlength="80" value="' + esc(card(0)?.name ? card(0).name + ' · Herencia' : 'Mi herencia') + '"></div><div class="small">El borrador se guarda automáticamente cuando modificás el árbol.</div>', '<button class="btn" id="utilClose">Cancelar</button><button class="btn primary" id="saveConfirm">Guardar</button>');
    $('saveConfirm').onclick = () => { const name = $('saveName').value.trim(); if (!name) return toast('Ingresá un nombre.'); const list = storeGet(STORAGE.saved, []); const old = list.findIndex(x => x.name === name); if (old >= 0 && !confirm('Ya existe un diseño con ese nombre. ¿Reemplazarlo?')) return; const rec = { name, time: new Date().toISOString(), plan: clone(plan) }; if (old >= 0) list[old] = rec; else list.push(rec); if (!storeSet(STORAGE.saved, list)) return toast('No se pudo guardar. Exportá el archivo JSON.'); closeDialog('utilityDialog'); toast('Diseño guardado: ' + name); };
  };
  function loadModal() {
    const list = storeGet(STORAGE.saved, []);
    utility('Cargar diseño', '<p class="sub">Recuperá un diseño guardado o importá uno compartido por otro entrenador.</p><div class="saved-list">' + (list.length ? list.map((r, i) => '<div class="saved-item"><div><b>' + esc(r.name) + '</b><div class="small">' + esc(new Date(r.time).toLocaleString('es-AR')) + '</div></div><div class="btnrow"><button class="btn tiny primary" data-load="' + i + '">Cargar</button><button class="btn tiny danger" data-delete="' + i + '">Borrar</button></div></div>').join('') : '<div class="info-box">Todavía no tenés diseños guardados.</div>') + '</div><div class="field" style="margin-top:18px"><label for="importPlan">Importar archivo JSON</label><input type="file" id="importPlan" accept=".json,application/json"></div><div class="field"><label for="shareInput">Pegar URL o código de un plan</label><textarea id="shareInput" rows="3" placeholder="https://…#plan=… o código"></textarea></div><button class="btn primary" id="importToken">Importar código</button>');
    const apply = p => { try { const valid = sanitizePlan(p); edit(() => plan = valid, 'Diseño cargado'); closeDialog('utilityDialog'); } catch (e) { toast(e.message); } };
    $('utilityBody').querySelectorAll('[data-load]').forEach(b => b.onclick = () => apply(list[+b.dataset.load].plan));
    $('utilityBody').querySelectorAll('[data-delete]').forEach(b => b.onclick = () => { if (confirm('¿Borrar este diseño guardado?')) { list.splice(+b.dataset.delete, 1); storeSet(STORAGE.saved, list); loadModal(); } });
    $('importPlan').onchange = async e => { const f = e.target.files[0]; if (f) try { apply(JSON.parse(await f.text())); } catch { toast('El archivo no contiene un diseño JSON válido.'); } };
    $('importToken').onclick = () => { try { apply(fromToken($('shareInput').value)); } catch (e) { toast('Código inválido: ' + e.message); } };
  }
  $('load').onclick = loadModal;
  $('reset').onclick = () => { if (confirm('¿Vaciar el árbol actual? Los diseños guardados se conservarán.')) edit(() => plan = newPlan(), 'Árbol reiniciado'); };
  $('share').onclick = () => {
    const token = toToken(plan), url = location.href.split('#')[0] + '#plan=' + token, local = location.protocol === 'file:';
    utility('Compartir herencia', '<p class="sub">El diseño viaja dentro del enlace, sin necesidad de una cuenta ni servidor de almacenamiento.</p>' + (local ? '<div class="notice warn" style="margin:10px 0">Abriste un archivo local. La URL funciona en tu equipo; para compartirlo con otra persona, enviá este mismo HTML junto con el código o alojá la página en un sitio web.</div>' : '') + '<div class="field" style="margin-top:12px"><label for="shareUrl">URL del diseño</label><textarea id="shareUrl" readonly rows="3">' + esc(url) + '</textarea></div><div class="btnrow"><button class="btn primary" id="copyUrl">Copiar URL</button><button class="btn" id="copyToken">Copiar código portable</button><button class="btn" id="downloadShare">Descargar JSON</button></div>');
    $('copyUrl').onclick = async () => toast(await copy(url) ? 'URL copiada' : 'Seleccioná la URL y copiala manualmente.');
    $('copyToken').onclick = async () => toast(await copy(token) ? 'Código copiado' : 'No se pudo copiar. Descargá el JSON.');
    $('downloadShare').onclick = () => downloadJSON(plan, 'UmaArc_Herencia.json');
  };
  $('jsonExport').onclick = () => downloadJSON(plan, 'UmaArc_Herencia.json');
  $('treeHelp').onclick = () => utility('Cómo utilizar UmaArc', '<div class="skillgroup"><h3>1. Armá el árbol</h3><p>Elegí la Uma a entrenar y sus padres y abuelos. Las variantes se eligen de forma independiente. Podés intercambiar posiciones arrastrando una tarjeta. El personaje base no puede repetirse como su propio padre ni como ambos integrantes de una pareja.</p></div><div class="skillgroup"><h3>2. Ajustá los factores</h3><p>Ingresá un factor rojo y sus estrellas por veterano. Las estrellas de cada aptitud se suman: 1–3 = +1 rango, 4–6 = +2, 7–9 = +3, 10 o más = +4. El máximo al iniciar la carrera es A, no S. Un factor azul otorga 5/12/21 puntos según sus estrellas.</p></div><div class="skillgroup"><h3>3. Afinidad</h3><p>GameTora utiliza relaciones de personaje base (independientes del traje). Tres vínculos por pares y cuatro por tríos determinan la base. Las G1 ganadas en común aportan 3 puntos por par válido. El modo extendido deja calcular también las herencias de cada padre.</p></div><div class="skillgroup"><h3>4. Guardar y compartir</h3><p>Los diseños se guardan en el navegador. También podés exportar PNG, JSON o copiar una URL. Si usás el archivo local, compartí el código junto con el HTML.</p></div>');

  function statusLabel(s, counts) {
    if (!s) return 'Sin verificación';
    const d = s.delta || {}, v = s.ok ? 'Último control ' + new Date(s.at).toLocaleString('es-AR') : 'Última actualización falló; se conserva el catálogo válido';
    return v + ' · ' + counts.umas + ' Umas · ' + counts.cards + ' cartas · ' + counts.skills + ' habilidades' + (s.ok ? ' · Novedades ' + (d.umas || 0) + ' / ' + (d.cards || 0) + ' / ' + (d.skills || 0) : '');
  }
  let liveStatus = B.status, liveCounts = B.counts, extracting = false;
  function syncIndicator() {
    $('rpTotalCards').textContent = liveCounts.cards.toLocaleString('es-AR');
    $('rpTotalSkills').textContent = liveCounts.skills.toLocaleString('es-AR');
    const t = statusLabel(liveStatus, liveCounts);
    $('secureState').textContent = t;
    $('secureState').classList.toggle('bad', !liveStatus.ok);
    $('extractorStatus').textContent = t;
  }
  async function checkCatalogStatus() {
    if (extracting) return; extracting = true;
    try {
      const res = await api('/api/status'); liveStatus = res.status; liveCounts = res.counts || liveCounts; syncIndicator();
      if (res.version !== B.version) { persist(); toast('Nueva versión verificada. Se conserva tu planificación.'); location.reload(); }
    } catch { } finally { extracting = false; }
  }
  function dataModal() {
    const s = liveStatus || {};
    utility('Catálogo protegido · sincronización JP', '<div id="extractorPanel"><p class="sub">El servidor actualiza Umas, variantes, habilidades, cartas, hints, eventos, afinidad, circuitos y ranking de Kamigame mediante fuentes versionadas. Las guías y el motor permanecen privados.</p><div class="grid2" style="margin-top:12px"><div class="saved-item"><div><b>' + liveCounts.umas + ' variantes</b><small>Umas JP</small></div></div><div class="saved-item"><div><b>' + liveCounts.cards + ' cartas</b><small>Support Cards</small></div></div><div class="saved-item"><div><b>' + liveCounts.skills + ' habilidades</b><small>Más ' + liveCounts.inherited + ' heredables</small></div></div><div class="saved-item"><div><b>' + liveCounts.courses + ' circuitos</b><small>Datos de carrera</small></div></div></div><div class="info-box" style="margin-top:12px">' + esc(statusLabel(s, liveCounts)) + '<br>' + esc(s.tierStatus || 'Kamigame: estado no disponible') + '</div><div id="updateFeedback" class="small" style="margin:10px 0">' + esc(s.error || 'Las nuevas versiones se publican solo si superan la validación.') + '</div><p class="small">Control automático diario a las 09:00 hs de Argentina, incluso con la página cerrada.</p><p class="small">No se ofrece una copia de la base ni del motor. Los planes personales todavía se pueden guardar localmente.</p></div>');
  }
  $('dataSettings').onclick = dataModal;

  function loadPortrait(c) { return new Promise(resolve => { const im = new Image(); let ended = false; const finish = val => { if (ended) return; ended = true; clearTimeout(timer); resolve(val); }; const timer = setTimeout(() => finish(null), 7000); const src = API_BASE + '/api/portrait?id=' + c.id; im.onload = () => finish(im); im.onerror = () => finish(null); im.src = src; }); }
  async function exportPNG() {
    const b = $('export'); b.disabled = true; b.textContent = 'Preparando PNG…';
    try {
      if (!await refreshAffinity()) throw Error('No se pudo calcular la herencia antes de exportar.');
      const size = plan.extended ? 15 : 7, levels = plan.extended ? 4 : 3, width = plan.extended ? 2048 : 1152, height = 240 + levels * 247 + 65;
      const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; const ctx = canvas.getContext('2d'); if (!ctx) throw Error('Canvas no disponible');
      const cards = range(size).map(i => card(i)); const imgs = await Promise.all(cards.map(c => c ? loadPortrait(c) : Promise.resolve(null)));
      const a = affinity(), positions = [], W = plan.extended ? 226 : 245, H = 206;
      const rounded = (x, y, w, h, r, fill, stroke) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); } };
      const text = (v, x, y, f = '600 15px system-ui', color = '#23364b', max) => { ctx.font = f; ctx.fillStyle = color; const str = String(v); if (max && ctx.measureText(str).width > max) { let s = str; while (s.length > 1 && ctx.measureText(s + '…').width > max) s = s.slice(0, -1); ctx.fillText(s + '…', x, y); } else ctx.fillText(str, x, y); };
      const gradient = ctx.createLinearGradient(0, 0, width, height); gradient.addColorStop(0, '#e6f9ed'); gradient.addColorStop(.5, '#f9fff7'); gradient.addColorStop(1, '#e9f4ff'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height);
      rounded(26, 24, width - 52, 166, 24, '#ffffff', '#c6e5d7'); text('UmaArc / JP', 50, 55, '800 17px system-ui', '#168b60'); text('Plan de herencia' + (card(0) ? ' · ' + card(0).name : ''), 50, 92, '900 28px system-ui', '#17493d', width - 350);
      text('Afinidad ' + (a.total ?? '—') + ' ' + (a.total == null ? '' : a.total > 150 ? '◎' : a.total > 50 ? '◯' : '△') + '  ·  Base ' + a.base + '  ·  G1 +' + a.race, 50, 125, '700 19px system-ui', '#357c62');
      const red = sumFactors().red, apt = projected(); text('Factores rojos: ' + red.map((n, i) => n ? APT[i] + ' ' + n + '★' : '').filter(Boolean).join(' · '), 50, 151, '600 14px system-ui', '#c64679', width - 100);
      if (apt) text('Aptitudes iniciales: ' + APT.map((n, i) => n + ' ' + apt[i]).join('  ·  '), 50, 174, '600 12px system-ui', '#4d7468', width - 100);
      for (let l = 0; l < levels; l++) { const n = 2 ** l; for (let j = 0; j < n; j++) { const i = n - 1 + j; positions[i] = { x: (j + .5) * width / n - W / 2, y: 219 + l * 247 }; } }
      ctx.strokeStyle = '#83b9a6'; ctx.lineWidth = 3;
      for (let i = 1; i < size; i++) { const p = positions[Math.floor((i - 1) / 2)], c = positions[i]; ctx.beginPath(); ctx.moveTo(p.x + W / 2, p.y + H); ctx.lineTo(p.x + W / 2, p.y + H + 18); ctx.lineTo(c.x + W / 2, p.y + H + 18); ctx.lineTo(c.x + W / 2, c.y); ctx.stroke(); }
      for (let i = 0; i < size; i++) {
        const { x, y } = positions[i], c = cards[i], s = plan.slots[i]; rounded(x, y, W, H, 17, '#fff', '#c6ddd2');
        rounded(x + 5, y + 5, W - 10, 24, 9, i === 0 ? '#168b60' : i <= 2 ? '#daf4e5' : '#e9f4ee'); text(slotName(i), x + 13, y + 22, '800 11px system-ui', i === 0 ? '#fff' : '#467060');
        if (!c) { text('Sin Uma', x + 22, y + 100, '700 18px system-ui', '#8bac9f'); continue; }
        rounded(x + 10, y + 37, 59, 59, 10, '#e7f5f0'); if (imgs[i]) ctx.drawImage(imgs[i], x + 10, y + 37, 59, 59); else text(String(c.id), x + 16, y + 68, '700 12px system-ui', '#8da49c');
        text(c.name, x + 78, y + 54, '800 15px system-ui', '#23364b', W - 88); text(c.title, x + 78, y + 72, '600 11px system-ui', '#687e79', W - 88); text('★'.repeat(c.rarity) + ' · ' + variant(c), x + 78, y + 88, '700 10px system-ui', '#ad7d13', W - 88);
        const ranks = projected(i); for (let j = 0; j < 10; j++) { const xx = x + 10 + (j % 5) * (W - 20) / 5, yy = y + 106 + Math.floor(j / 5) * 30; rounded(xx, yy, (W - 20) / 5 - 3, 27, 5, c.apt[j] !== ranks[j] ? '#e4f8d7' : '#f0f6f3'); text(APTSHORT[j], xx + 3, yy + 10, '600 8px system-ui', '#71867e'); text(ranks[j], xx + 3, yy + 22, '900 12px system-ui', ranks[j] === 'A' ? '#168b60' : '#5f7180'); }
        rounded(x + 9, y + 170, W - 18, 27, 7, '#fff1f7'); text(s.redStars ? APT[s.red] + ' ' + stars(s.redStars) : 'Sin factor rojo', x + 14, y + 184, '800 11px system-ui', '#c04779', W - 28); text((s.blueStars ? 'Azul ' + s.blueStars + '★ · ' : '') + (s.greenStars ? 'Verde ' + s.greenStars + '★ · ' : '') + (s.races.length ? s.races.length + ' G1' : ''), x + 14, y + 194, '600 8px system-ui', '#84908d', W - 28);
      }
      text('GameTora · datos JP al ' + db.cutoff + ' · ' + db.cards.length + ' variantes · UmaArc', 30, height - 25, '600 12px system-ui', '#57796e');
      if (plan.notes) text('Notas: ' + plan.notes, 30, height - 44, '500 12px system-ui', '#57796e', width - 60);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png')); if (!blob) throw Error('No se pudo generar la imagen'); downloadBlob(blob, 'UmaArc_Herencia.png');
      const missing = cards.filter((c, i) => c && !imgs[i]).length; toast(missing ? 'PNG exportado sin ' + missing + ' retratos (no disponibles).' : 'PNG exportado con retratos.');
    } catch (e) { toast('No se pudo exportar: ' + e.message); } finally { b.disabled = false; b.textContent = '↓ Exportar PNG'; }
  }
  $('export').onclick = exportPNG;
  setFilterOptions(); render(); persist(); if (startupError) toast(startupError);
  syncIndicator();
  if (typeof matchMedia !== 'undefined' && matchMedia('(max-width: 600px)').matches) requestAnimationFrame(() => { const t = $('treeScroll'); t.scrollLeft = (t.scrollWidth - t.clientWidth) / 2; });

  /* Integración Planificador de Carreras */
  (() => {
    const D = B.race, h = esc, imageData = { icons: {}, cards: {} };
    const E = {
      skills: new Map(D.skills.map(s => [s.id, s])), cards: new Map(D.cards.map(c => [c.id, c])),
      styles: ['Runner', 'Leader', 'Betweener', 'Chaser'], distances: ['Short', 'Mile', 'Medium', 'Long'],
      cap: (c, lb) => (c.r === 3 ? 30 : c.r === 2 ? 25 : 20) + lb * 5,
      effect(c, id, lb) { const a = c.effects?.find(e => e[0] === id); if (!a) return 0; const l = this.cap(c, lb), i = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50].findIndex(x => x === l) + 1; for (let j = i; j >= 1; j--) if (a[j] >= 0) return a[j]; return 0; },
      func: s => s.inherit ? 'Únicas heredables' : 'Utilidad competitiva',
      coverage(deck, list, gen, uma = 0) {
        let covered = [], missing = []; const tt = list.filter(x => !x.s.inherit && x.s.r < 3 && (gen === 'ACE' || x.s.r === 1) && x.p <= 3);
        for (const x of tt) { let links = deck.filter(z => this.cards.get(z.id)?.routes?.[x.s.id]).map(z => z.id), own = uma && (x.s.char.includes(uma) || x.s.charE.includes(uma)); (links.length || own ? covered : missing).push({ ...x, links, own: !!own }); }
        let total = tt.filter(x => x.p <= 2).length, priority = covered.filter(x => x.p <= 2).length; return { covered, missing, priority, total, percent: total ? Math.round(priority / total * 100) : 0 };
      }
    };
    function mergeCard(c) { let old = E.cards.get(c.id) || {}; E.cards.set(c.id, { ...old, ...c, routes: { ...old.routes, ...c.routes } }); }
    function umaSettings() { return Object.fromEntries(['Abuelo', 'Padre', 'ACE'].map(g => [g, slotId(g)])); }
    function cfgPayload(c) { return { distance: c.distance, style: c.style, meters: c.meters, terrain: c.terrain, courseId: c.course?.id || 0 }; }
    let raceRequestSerial = 0;
    async function serverPlan(c, old = {}, force = false) {
      const serial = ++raceRequestSerial, res = await api('/api/plan', { config: cfgPayload(c), umas: umaSettings(), decks: old, force });
      if (serial !== raceRequestSerial) return false;
      results = res.results; byResult = new Map(results.map(x => [x.s.id, x]));
      E.cards = new Map(D.cards.map(c => [c.id, c])); for (const c of res.cards) mergeCard(c);
      for (const x of results) E.skills.set(x.s.id, x.s);
      decks = res.decks; return true;
    }

    const priorities = ['', 'Imprescindible', 'Alta', 'Media', 'Situacional'], phaseNames = ['Inicio', 'Media', 'Final', 'Remate'];
    const categories = ['Aceleración', 'Velocidad', 'Recuperación', 'Posicionamiento', 'Verdes', 'Únicas heredables', 'Utilidad competitiva'];
    const typeName = { speed: 'Speed', stamina: 'Stamina', power: 'Power', guts: 'Guts', intelligence: 'Wit', friend: 'Friend', group: 'Group' };
    const methodName = { event_all: 'Evento: recompensa en todas las opciones registradas (si ocurre el evento)', event_choice: 'Evento: elegir la ruta correcta o cumplir la condición', event_random: 'Evento: resultado aleatorio/condicional', event_unknown: 'Evento registrado; garantía no verificada', hint: 'Hint de entrenamiento (aleatorio)' };
    const sourceName = { gacha: 'Gacha', story_event: 'Evento histórico', promo: 'Promoción histórica', limited_quest: 'Misión limitada', main_story: 'Historia principal', shop: 'Tienda' };
    const FX = { 1: 'Speed', 2: 'Stamina', 3: 'Power', 4: 'Guts', 5: 'Wit', 9: 'Recuperación de resistencia', 22: 'Velocidad actual', 27: 'Velocidad objetivo', 28: 'Velocidad lateral', 31: 'Aceleración', 32: 'Estadísticas base', 48: 'Aceleración Zenkai' };
    const conditionES = { running_style: 'Estilo', distance_type: 'Distancia', ground_type: 'Terreno', course_distance: 'Metros', ground_condition: 'Estado del terreno', track_id: 'Circuito', rotation: 'Sentido de giro', is_basis_distance: 'Distancia múltiplo de 400', phase: 'Fase', phase_random: 'Punto aleatorio en fase', phase_firsthalf_random: 'Punto aleatorio en primera mitad de fase', phase_laterhalf_random: 'Punto aleatorio en segunda mitad de fase', phase_firstquarter_random: 'Punto aleatorio en primer cuarto de fase', distance_rate: 'Porcentaje recorrido', remain_distance: 'Metros restantes', order: 'Posición', order_rate: 'Posición relativa en porcentaje', is_finalcorner: 'Curva final o posterior', is_finalcorner_laterhalf: 'Segunda mitad última curva', is_last_straight: 'Recta final', is_lastspurt: 'Último remate', corner: 'Número de curva', all_corner_random: 'Punto aleatorio en curva', phase_corner_random: 'Curva en fase', phase_straight_random: 'Recta en fase', straight_random: 'Punto aleatorio en recta', season: 'Estación', weather: 'Clima', slope: 'Pendiente', accumulatetime: 'Segundos transcurridos', lastspurt: 'Capacidad de remate según resistencia', always: 'Siempre' };
    const condMap = new Map(D.conditions.map(x => [x.name, x]));
    const stateKey = 'turflab-race-planner-v1';
    let saved; try { saved = JSON.parse(localStorage.getItem(stateKey) || '{}') || {}; } catch { saved = {}; }
    let state = { cfg: saved.cfg || { distance: 3, style: 2, meters: 2000, terrain: 1, courseId: 0 }, plans: saved.plans || {}, assigned: saved.assigned || {}, generationSlots: saved.generationSlots || { Abuelo: 3, Padre: 1, ACE: 0 } };
    let config = null, results = [], byResult = new Map(), decks = {}, tab = 'skills', page = 0, currentKey = '', hoverTimer, lastTree = '', autoRebuild = false, lostRoutes = [];
    const persistRace = () => { try { localStorage.setItem(stateKey, JSON.stringify(state)); } catch (e) { console.warn('No se guardaron cambios de carrera', e); } };
    const KEY = cfg => [cfg.distance, cfg.style, cfg.meters, cfg.terrain, cfg.course?.id || 0].join('|');
    const rarity = s => s.inherit ? 'Ulti heredable' : ({ 1: 'Blanca', 2: 'Gold', 3: 'Ulti', 4: 'Ulti', 5: 'Ulti', 6: 'Evo' }[s.r] || 'Otra');
    const skillImg = s => imageData.icons[s.icon] || D.icons[s.icon] || '';
    const cardImg = c => imageData.cards[c.id] || c.image || '';
    const img = (src, alt, cl = '') => src ? '<img class="' + cl + '" loading="lazy" decoding="async" src="' + h(src) + '" alt="' + h(alt) + '" onerror="this.hidden=true;this.insertAdjacentHTML(\'afterend\',\'<span class=rp-missing-img>Imagen no disponible</span>\')">' : '<span class="rp-missing-img">Imagen no disponible</span>';
    const badge = (v, cl = '') => '<span class="rp-tag ' + cl + '">' + h(v) + '</span>';
    const routeTag = rr => [...new Set(rr.map(q => q[0]))].map(x => methodName[x] || x).join(' · ');
    const providerIds = s => [...new Set([...s.events, ...s.hints])].filter(id => E.cards.has(id));
    const getUma = gen => card(state.generationSlots[gen] ?? 0);
    const slotId = gen => getUma(gen)?.id || 0;
    function objective(id) { return (state.plans[currentKey]?.objectives || {})[id] || { gen: '', status: 'Pendiente' }; }
    function setObjective(id, prop, value) {
      const p = state.plans[currentKey]; p.objectives ??= {}; p.objectives[id] = { ...objective(id), [prop]: value }; if (prop === 'gen' && !value) p.objectives[id].status = 'Pendiente';
      const item = state.assigned[currentKey]?.[id]; if (item) Object.assign(item, p.objectives[id]);
      persistRace(); refreshProgress(); renderTreeGoals();
    }
    function showPage(which) {
      $('raceMain').hidden = which !== 'race'; $('legacyMain').hidden = which === 'race';
      for (const k of ['undo', 'save', 'load', 'share', 'export', 'reset']) $(k).hidden = which === 'race';
      $('rpNavRace').classList.toggle('active', which === 'race'); $('rpNavTree').classList.toggle('active', which !== 'race');
      if (which === 'race') { if (config) renderTab(tab); else if (saved.cfg && saved.generated) generate(false).catch(e => toast(e.message)); window.scrollTo({ top: 0, behavior: 'instant' }); }
    }
    function navigatePlanner(which) { showPage(which); history.replaceState(null, '', which === 'tree' ? '/herencias' : '/'); }
    $('rpNavRace').onclick = () => navigatePlanner('race'); $('rpNavTree').onclick = () => navigatePlanner('tree');
    for (const a of categories) $('rpFunction').insertAdjacentHTML('beforeend', '<option>' + h(a) + '</option>');
    function cfgFromUI() {
      const distance = +$('rpDistance').value, style = +$('rpStyle').value, meters = +$('rpMeters').value, terrain = +$('rpTerrain').value;
      const course = D.courses.find(c => String(c.id) === $('rpCourse').value && c.length === meters && c.distance === distance && c.terrain === terrain);
      return { distance, style, meters, terrain, course, ace: slotId('ACE') };
    }
    const bounds = [[800, 1200], [1201, 1800], [1801, 2400], [2401, 4000]];
    function validCfg(c) {
      if (!Number.isInteger(c.meters) || c.meters < 800 || c.meters > 4000) return 'Ingresá un metraje entero entre 800 y 4000 m.';
      let exact = D.courses.filter(x => x.length === c.meters && x.terrain === c.terrain);
      if (exact.length && !exact.some(x => x.distance === c.distance)) return 'Ese metraje está clasificado como ' + E.distances[exact[0].distance - 1] + ' en GameTora para este terreno.';
      if (!exact.length) { let b = bounds[c.distance - 1]; if (c.meters < b[0] || c.meters > b[1]) return 'El metraje no coincide con la categoría seleccionada. Elegí la distancia correcta.'; }
      return '';
    }
    function updateCourse(keep = true) {
      const old = keep ? $('rpCourse').value : ''; let c = cfgFromUI(), arr = D.courses.filter(x => x.length === c.meters && x.distance === c.distance && x.terrain === c.terrain);
      $('rpCourse').innerHTML = '<option value="">Sin definir · geometría pendiente</option>' + arr.map(x => '<option value="' + x.id + '">' + h(x.name + ' · ' + x.length + ' m' + (x.inout > 1 ? ' · trazado ' + x.inout : '') + ' · #' + x.id) + '</option>').join('');
      if (arr.some(x => String(x.id) === old)) $('rpCourse').value = old;
      c = cfgFromUI(); const bad = validCfg(c), note = $('rpValidation');
      note.classList.toggle('error', !!bad); note.textContent = bad || (!arr.length ? 'No hay circuito de ese metraje y terreno en el catálogo. Se permite un análisis teórico, no una carrera confirmada.' : arr.length + ' trazados reales disponibles. Elegí uno para verificar curvas y rectas.');
      $('rpGenerate').disabled = !!bad;
      const pp = c.course?.phases || [{ start: 0, end: c.meters / 6 }, { start: c.meters / 6, end: c.meters * 2 / 3 }, { start: c.meters * 2 / 3, end: c.meters * 5 / 6 }, { start: c.meters * 5 / 6, end: c.meters }];
      $('rpTrack').innerHTML = '<div class="rp-trackbar" aria-label="Fases nominales">' + pp.map(p => '<i style="width:' + ((p.end - p.start) / c.meters * 100) + '%"></i>').join('') + '</div><span>Inicio · Media · Final · Remate</span><b>' + Math.round(c.course?.spurtStart?.meters ?? c.meters * 2 / 3) + ' m: comienzo nominal del final</b>';
      if (config && KEY(c) !== currentKey) { note.textContent += ' Los resultados anteriores no cambiaron: pulsá Generar.'; }
    }
    for (const k of ['rpDistance', 'rpStyle', 'rpTerrain', 'rpMeters', 'rpCourse']) $(k).addEventListener(k === 'rpMeters' ? 'input' : 'change', () => {
      if (k === 'rpDistance') { let ds = +$('rpDistance').value, defaults = [1200, 1600, 2000, 3200]; $('rpMeters').value = defaults[ds - 1]; }
      updateCourse(k !== 'rpDistance' && k !== 'rpTerrain');
    });
    for (const [id, k] of [['rpDistance', 'distance'], ['rpStyle', 'style'], ['rpMeters', 'meters'], ['rpTerrain', 'terrain']]) $(id).value = state.cfg[k];
    updateCourse(); if (state.cfg.courseId) $('rpCourse').value = state.cfg.courseId; updateCourse();

    async function generate(force = false) {
      const c = cfgFromUI(), bad = validCfg(c); if (bad) { toast(bad); return; }
      const key = KEY(c), p = state.plans[key] || { objectives: {}, decks: {} };
      if (!p.manualDecks) p.manualDecks = Object.fromEntries(Object.keys(p.decks || {}).map(k => [k, true]));
      const current = p.version === B.version, preserved = force ? {} : current ? p.decks : Object.fromEntries(Object.entries(p.decks || {}).filter(([k]) => p.manualDecks[k]));
      if (!await serverPlan(c, preserved, force)) return;
      if (force) p.manualDecks = {}; p.version = B.version;
      config = c; currentKey = key; state.cfg = { ...cfgPayload(c) }; state.plans[key] = p; p.decks = decks; state.generated = true;
      $('rpOverview').hidden = false; $('rpEmpty').hidden = true; $('rpSkillCount').textContent = results.length; $('rpPriorityCount').textContent = results.filter(x => x.p <= 2).length;
      $('rpSummaryText').textContent = E.styles[c.style - 1] + ' · ' + E.distances[c.distance - 1] + ' · ' + c.meters + ' m · ' + (c.terrain === 1 ? 'Turf' : 'Dirt') + ' · ' + results.length + ' habilidades';
      page = 0; $('rpLost').hidden = true; persistRace(); renderTab(tab); refreshProgress(); renderTreeGoals();
    }
    async function regenerate() {
      if (!config) return; const before = availablePriorities(); const cfg = { ...config, ace: slotId('ACE') }; if (!await serverPlan(cfg, decks, false)) return;
      config = cfg; state.plans[currentKey].decks = decks; compareLoss(before); persistRace();
      $('rpSkillCount').textContent = results.length; $('rpPriorityCount').textContent = results.filter(x => x.p <= 2).length;
      if (!$('raceMain').hidden) renderTab(tab); refreshProgress();
    }
    $('rpGenerate').onclick = async () => { const b = $('rpGenerate'); b.disabled = true; b.textContent = 'Calculando en servidor…'; try { await generate(true); } catch (e) { toast('No se pudo calcular: ' + e.message); } finally { b.disabled = false; b.innerHTML = 'Generar planificación <span>→</span>'; } };
    function setTab(v) { tab = v; renderTab(v); }
    document.querySelectorAll('[data-rptab]').forEach(b => b.onclick = () => setTab(b.dataset.rptab));
    function renderTab(v) {
      if (!config) return;
      document.querySelectorAll('[data-rptab]').forEach(b => { b.classList.toggle('active', b.dataset.rptab === v); b.setAttribute('aria-selected', String(b.dataset.rptab === v)); });
      $('rpSkills').hidden = v !== 'skills'; $('rpDecks').hidden = !['Abuelo', 'Padre', 'ACE'].includes(v); $('rpCompare').hidden = v !== 'compare';
      if (v === 'skills') renderSkills(); else if (v === 'compare') renderCompare(); else renderDecks(v);
    }
    function refreshProgress() {
      if (!config) return;
      let pri = results.filter(x => x.p <= 2), obj = pri.filter(x => objective(x.s.id).gen && ['Obtenida', 'Incluida'].includes(objective(x.s.id).status)); const pct = pri.length ? Math.round(obj.length / pri.length * 100) : 0;
      $('rpProgressNum').textContent = pct + '%'; $('rpProgressBar').style.width = pct + '%'; $('rpProgressLabel').textContent = obj.length + ' de ' + pri.length + ' objetivos prioritarios marcados como obtenidos o incluidos';
    }
    function filterResults() {
      const q = $('rpSearch').value.toLowerCase().trim(), p = $('rpPriority').value, cat = $('rpFunction').value, src = $('rpSourceFilter').value, m = $('rpMethodFilter').value;
      return results.filter(x => (!q || [x.s.name, x.s.jp, String(x.s.id)].join(' ').toLowerCase().includes(q)) && (!p || x.p === +p) && (!cat || x.category === cat) && (!src || (src === 'guide' ? !!x.guide : !x.guide)) && (!m || (m === 'unique' ? x.s.inherit : providerIds(x.s).some(id => (E.cards.get(id).routes[x.s.id] || []).some(r => r[0] === m)))));
    }
    function skillTile(x) {
      const s = x.s, o = objective(s.id), n = providerIds(s).length;
      return '<div class="rp-skill" data-priority="' + x.p + '"><div class="rp-skill-head" data-skill="' + s.id + '" tabindex="0" role="button">' + img(skillImg(s), s.name) + '<div><div class="rp-skill-name">' + h(s.name) + '</div><div class="rp-skill-jp">' + h(s.jp) + ' · #' + s.id + '</div><div class="rp-tagrow">' + badge(priorities[x.p], 'rp-p' + x.p) + badge(rarity(s), s.r === 2 ? 'rp-gold' : s.inherit ? 'rp-unique' : '') + badge(x.category) + badge(x.guide ? 'Guía' : 'Evaluación estimada') + '</div></div></div><div class="rp-why">' + h(x.why) + '</div><div class="rp-skill-providers" data-skill="' + s.id + '" tabindex="0">' + (s.inherit ? 'Ulti de una Uma · ver portadoras' : n ? n + ' cartas · ver rutas' : 'Sin carta registrada · ver otras fuentes') + ' · ' + h(x.gen) + ' recomendado</div><div class="rp-skill-actions"><select aria-label="Generación para ' + h(s.name) + '" data-goal="' + s.id + '" data-prop="gen">' + ['', 'Abuelo', 'Padre', 'ACE'].map(g => '<option value="' + g + '" ' + (o.gen === g ? 'selected' : '') + '>' + (g || 'Sin asignar') + '</option>').join('') + '</select><select aria-label="Estado de ' + h(s.name) + '" data-goal="' + s.id + '" data-prop="status">' + ['Pendiente', 'Obtenida', 'Incluida'].map(s => '<option ' + (o.status === s ? 'selected' : '') + '>' + s + '</option>').join('') + '</select></div></div>';
    }
    function renderSkills() {
      const r = filterResults(), pages = Math.max(1, Math.ceil(r.length / 30)); page = Math.min(page, pages - 1); $('rpListLabel').textContent = r.length + ' resultados · página ' + (page + 1) + ' de ' + pages;
      $('rpSkillList').innerHTML = r.slice(page * 30, page * 30 + 30).map(skillTile).join('') || '<p>No hay coincidencias para estos filtros.</p>';
      $('rpPage').textContent = (page + 1) + ' / ' + pages; $('rpPrev').disabled = page === 0; $('rpNext').disabled = page + 1 >= pages;
    }
    for (const id of ['rpSearch', 'rpPriority', 'rpFunction', 'rpSourceFilter', 'rpMethodFilter']) $(id).addEventListener(id === 'rpSearch' ? 'input' : 'change', () => { page = 0; renderSkills(); });
    $('rpPrev').onclick = () => { page--; renderSkills(); }; $('rpNext').onclick = () => { page++; renderSkills(); };
    $('rpSkillList').onchange = e => { const t = e.target; if (t.dataset.goal) setObjective(+t.dataset.goal, t.dataset.prop, t.value); };
    function miniSkill(x) { return '<span class="rp-mini-skill" data-skill="' + x.s.id + '" role="button" tabindex="0">' + img(skillImg(x.s), x.s.name) + ' ' + h(x.s.name) + '</span>'; }
    function cardTile(slot, i, gen, mode) {
      const c = E.cards.get(slot.id); if (!c) return '<div class="rp-card">No disponible</div>';
      return '<div class="rp-card" data-card="' + c.id + '" data-gen="' + gen + '" data-mode="' + mode + '" data-slot="' + i + '" tabindex="0">' + (slot.borrow ? '<span class="rp-borrow">PRESTADA</span>' : '') + '<div class="rp-card-art">' + img(cardImg(c), c.name + ' ' + c.title) + '</div><strong>' + h(c.name) + '</strong><div class="rp-card-meta">' + h(c.title) + '<br>' + ['', 'R', 'SR', 'SSR'][c.r] + ' · ' + typeName[c.type] + ' · LB' + slot.lb + (c.tier ? ' · ' + c.tier : '') + '</div><button class="rp-secondary" data-alternative="' + i + '" data-gen="' + gen + '" data-mode="' + mode + '">Cambiar / LB</button></div>';
    }
    function genSelect(gen) {
      const arr = gen === 'ACE' ? [0] : gen === 'Padre' ? [1, 2] : [3, 4, 5, 6];
      return '<label class="rp-deck-context">Uma de referencia: <select data-gen-select="' + gen + '">' + arr.map(i => '<option value="' + i + '" ' + (state.generationSlots[gen] === i ? 'selected' : '') + '>' + h(slotName(i) + (card(i) ? ' · ' + card(i).name : ' · sin Uma')) + '</option>').join('') + '</select><span>' + h(getUma(gen) ? 'Se excluyen cartas del mismo personaje.' : 'Sin Uma asignada; seleccioná una en Herencias para validar restricciones.') + '</span></label>';
    }
    function deckDetails(gen, mode) {
      const deck = decks[gen + '|' + mode] || [], co = E.coverage(deck, results, gen, slotId(gen));
      const all = results.filter(x => deck.some(z => E.cards.get(z.id)?.routes[x.s.id]));
      const label = mode === 'P2W' ? 'Pay to Win' : 'Free to Play';
      return '<section class="rp-deck"><div class="rp-deck-title"><h3>' + label + '</h3>' + badge(co.percent + '% de rutas prioritarias', mode === 'P2W' ? 'rp-gold' : 'rp-p3') + '</div><div class="rp-deck-cards">' + deck.map((s, i) => cardTile(s, i, gen, mode)).join('') + '</div><div class="rp-deck-stat"><span>' + co.priority + ' / ' + co.total + ' prioridades cubiertas</span><span>' + co.covered.length + ' / ' + (co.covered.length + co.missing.length) + ' objetivos</span></div><div class="rp-progress"><i style="width:' + co.percent + '%"></i></div><div class="rp-deck-help">' + (mode === 'P2W' ? 'MLB objetivo y una carta prestada.' : 'Cinco plazas de cartas no gacha o SR/R con LB bajo; una SSR prestada. Las cartas de evento pueden no estar disponibles actualmente.') + ' ' + (gen === 'ACE' ? 'Prioriza entrenamiento, SP y rutas competitivas.' : 'Prioriza rutas para blancas heredables; una gold se aprende en el ACE, no se hereda como gold.') + '</div><details open><summary>Objetivos cubiertos (' + co.covered.length + ')</summary><div>' + co.covered.map(miniSkill).join('') + '</div></details><details><summary>Todas las habilidades recomendadas que estas cartas ofrecen (' + all.length + ')</summary><div>' + all.map(miniSkill).join('') + '</div></details><details><summary>Objetivos pendientes de ruta (' + co.missing.length + ')</summary><div>' + co.missing.map(miniSkill).join('') + '</div></details><details><summary>Justificación por carta y fuente</summary>' + deck.map(z => { const c = E.cards.get(z.id), hits = co.covered.filter(x => x.links.includes(c.id)).length; return '<p><b>' + h(c.name + ' ' + c.title) + '</b> · ' + typeName[c.type] + ' · ' + hits + ' objetivos accesibles · ' + h(sourceName[c.source] || c.source) + ' · ' + (c.tier ? 'Kamigame ' + c.tier : 'Sin tier coincidente') + ' · LB' + z.lb + ' (Lv ' + E.cap(c, z.lb) + ')</p>'; }).join('') + '</details></section>';
    }
    function renderDecks(gen) { $('rpDecks').innerHTML = '<div class="rp-panel-heading"><span class="rp-number">03</span><div><h2>Decks · ' + gen + '</h2><p>Seis cartas de distinta Uma, adaptadas a las rutas y a la generación. La cobertura es acceso potencial, no obtención garantizada.</p></div></div>' + genSelect(gen) + '<div class="rp-deck-grid">' + deckDetails(gen, 'P2W') + deckDetails(gen, 'F2P') + '</div>'; }
    function renderCompare() {
      const cell = (gen, m) => { let c = E.coverage(decks[gen + '|' + m], results, gen, slotId(gen)); return '<div class="rp-compare-stat"><b>' + c.percent + '% · ' + c.priority + '/' + c.total + ' prioridades</b><div class="rp-progress"><i style="width:' + c.percent + '%"></i></div><p>' + c.covered.length + ' rutas cubiertas · ' + c.missing.length + ' pendientes</p></div>'; };
      $('rpCompare').innerHTML = '<div class="rp-panel-heading"><span class="rp-number">04</span><div><h2>Comparación de decks</h2><p>Cuenta rutas posibles, no probabilidades de herencia. Las habilidades únicas se gestionan por Uma.</p></div></div><div class="rp-compare-row"><b>Generación</b><b>Pay to Win</b><b>Free to Play</b></div>' + ['Abuelo', 'Padre', 'ACE'].map(g => '<div class="rp-compare-row"><h3>' + g + '</h3>' + cell(g, 'P2W') + cell(g, 'F2P') + '</div>').join('') + '<div class="rp-note">El P2W usa MLB como objetivo y el F2P conserva una plaza prestada. La disponibilidad real de cartas y Limit Break depende de tu inventario. Ver alternativas por plaza.</div>';
    }
    function effectText(e) {
      const label = FX[e.type] || 'Efecto ID ' + e.type, raw = ' (valor interno ' + e.value + ')'; let formatted = '';
      if (e.type >= 1 && e.type <= 5 || e.type === 32) formatted = (e.value / 10000) + ' puntos';
      else if (e.type === 9) formatted = (e.value / 100) + '% de resistencia';
      else if ([22, 27, 28].includes(e.type)) formatted = (e.value / 10000) + ' m/s';
      else if (e.type === 31) formatted = (e.value / 10000) + ' m/s²';
      else formatted = 'Valor interno: ' + e.value;
      return label + ': ' + formatted + (e.target ? ' · objetivo ' + e.target : '') + (formatted.startsWith('Valor interno') ? '' : raw);
    }
    function prettyCondition(s) {
      if (!s) return 'Sin precondición registrada';
      return s.split('@').map(b => b.split('&').map(t => {
        let k = t.match(/^([a-z_][a-z_0-9]*)(==|!=|>=|<=|>|<)(.+)$/i); if (!k) return t;
        let n = +k[3], v = k[3];
        if (k[1] === 'running_style') v = E.styles[n - 1] || v;
        if (k[1] === 'distance_type') v = E.distances[n - 1] || v;
        if (k[1] === 'ground_type') v = ['', 'Turf', 'Dirt'][n] || v;
        if (k[1] === 'phase' || k[1].startsWith('phase_')) v = phaseNames[n] || v;
        return (conditionES[k[1]] || k[1]) + ' ' + k[2] + ' ' + v;
      }).join(' Y ')).join(' O ');
    }
    function describeRoute(id, s) {
      const c = E.cards.get(id), routes = c.routes[s.id] || [];
      return '<div class="rp-route">' + img(cardImg(c), c.name) + '<div style="flex:1"><b>' + h(c.name + ' ' + c.title) + '</b><div style="font-size:10px">' + h(routeTag(routes)) + '</div><a href="' + h(c.url) + '" target="_blank" rel="noopener">Ficha GameTora</a></div><button class="rp-secondary" data-detail-card="' + id + '">Ver</button></div>';
    }
    let umaRankResult = null;
    $('rpUmaRank').onclick = async () => {
      if (!config) return; const button = $('rpUmaRank'); button.disabled = true; button.textContent = 'Evaluando Umas…';
      try { umaRankResult = await api('/api/uma-rank', { config: cfgPayload(config), umas: umaSettings() }); renderUmaRank('ACE'); }
      catch (e) { toast('No se pudo evaluar: ' + e.message); } finally { button.disabled = false; button.textContent = 'Recomendar Umas'; }
    };
    function renderUmaRank(gen) {
      const rows = umaRankResult?.ranks?.[gen] || [];
      dialog('Umas recomendadas · ' + gen, '<p>Índice comparativo estimado por aptitudes iniciales, habilidades compatibles y afinidad base con el ACE (para herencias). No implica probabilidad de victoria. Todas las variantes siguen disponibles en el catálogo.</p><label>Generación <select id="rpRankGen">' + ['ACE', 'Padre', 'Abuelo'].map(g => '<option ' + (g === gen ? 'selected' : '') + '>' + g + '</option>').join('') + '</select></label><div class="rp-details-grid">' + rows.slice(0, 15).map((r, i) => { const c = byId.get(r.id); if (!c) return ''; return '<div class="rp-route">' + img(imgUrl(c), c.name) + '<div><b>' + h((i + 1) + '. ' + c.name + ' · ' + c.title) + '</b><p>Índice ' + r.score + ' · Turf/Dirt, distancia, estilo: ' + h(r.aptitudes.join(' / ')) + (r.affinity !== null ? ' · Afinidad base ' + r.affinity : '') + '</p><p>' + h(r.skills.map(s => s.name + ' (' + priorities[s.p] + ')').join(' · ') || 'Sin skill compatible evaluada') + '</p><button class="rp-secondary" data-rank-choose="' + r.id + '" data-rank-gen="' + gen + '">Elegir para ' + gen + '</button></div></div>'; }).join('') + '</div>');
      $('rpRankGen').onchange = e => renderUmaRank(e.target.value);
    }
    $('rpDialog').addEventListener('click', e => { const b = e.target.closest('[data-rank-choose]'); if (!b) return; const c = byId.get(+b.dataset.rankChoose), gen = b.dataset.rankGen; if (!c) return; replace(state.generationSlots[gen] ?? 0, c); $('rpDialog').close(); toast(c.name + ' seleccionada para ' + gen); });
    function dialog(title, body) { $('rpHover').hidden = true; $('rpDialogTitle').textContent = title; $('rpDialogBody').innerHTML = body; if (!$('rpDialog').open) $('rpDialog').showModal(); $('rpDialog').scrollTop = 0; }
    async function showSkill(id) {
      try { const d = await api('/api/skill?id=' + id); E.skills.set(id, d.skill); for (const c of d.cards) mergeCard(c); } catch (e) { toast(e.message); return; }
      const s = E.skills.get(id); if (!s) return; const x = byResult.get(id), o = objective(id), providers = providerIds(s);
      const variants = [...new Set([...s.char, ...s.charE])].map(id => byId.get(id)).filter(Boolean);
      const groups = s.groups.map((g, i) => '<div class="rp-raw"><b>Grupo ' + (i + 1) + (x && x.a.groups.some(q => q.condition === g.condition && q.precondition === g.precondition) ? ' · ventana compatible' : '') + '</b><p>' + h(prettyCondition(g.condition)) + '</p><code>' + h(g.condition) + '</code>' + (g.precondition ? '<p>Precondición: ' + h(prettyCondition(g.precondition)) + '</p><code>' + h(g.precondition) + '</code>' : '') + '<p>Duración base: ' + (g.base_time > 0 ? (g.base_time / 10000) + ' s' + (config ? ' · escala nominal a ' + config.meters + ' m: ' + (g.base_time / 10000 * config.meters / 1000).toFixed(2) + ' s' : '') : g.base_time === -1 ? 'Permanente / especial' : 'No especificada') + '</p>' + g.effects.map(e => '<p>' + h(effectText(e)) + '</p>').join('') + '</div>').join('');
      const tokens = [...new Set(s.groups.flatMap(g => [...(g.condition || '').matchAll(/([a-z_]+)[!<>=]/g), ...(g.precondition || '').matchAll(/([a-z_]+)[!<>=]/g)].map(m => m[1])))];
      const glossary = tokens.filter(t => !conditionES[t] && condMap.has(t)).map(t => '<p><b>' + h(t) + '</b> — ' + h(condMap.get(t).desc) + ' <small>(GameTora, texto original)</small></p>').join('');
      dialog(s.name, img(skillImg(s), s.name, 'rp-detail-image') + '<div>' + badge(rarity(s), s.r === 2 ? 'rp-gold' : '') + badge('ID ' + id) + (x ? badge(priorities[x.p], 'rp-p' + x.p) : '') + '</div><p>' + h(s.jp) + ' (nombre japonés de la habilidad)</p><p><b>Descripción GameTora:</b> ' + h(s.desc || s.jpdesc || 'No disponible') + '</p><p><b>Coste:</b> ' + (s.cost ?? 'No registrado') + ' SP · <b>Función:</b> ' + h(x?.category || E.func(s)) + '</p><div class="rp-detail-clear"></div>' + (x ? '<h3>Utilidad para la carrera</h3><p>' + h(x.why) + '</p><p>Ventana nominal: ' + Math.round(x.a.low) + '–' + Math.round(x.a.high) + ' m · fases ' + x.a.phase.map(v => phaseNames[v]).join(', ') + ' · ' + (x.a.conditional ? 'Activación condicional; sin probabilidad verificada' : 'Condiciones conocidas compatibles') + '.</p>' : '') + '<h3>Condiciones, duración y efectos (JP)</h3>' + groups + glossary + '<h3>Rutas de obtención</h3><p>Evento en todas las opciones significa recompensa directa en las opciones del evento registrado; no garantiza que la cadena ocurra completa durante la run.</p><div class="rp-details-grid">' + providers.map(cid => describeRoute(cid, s)).join('') + '</div>' + (variants.length ? '<h3>Umas portadoras / habilidades propias</h3><div class="rp-details-grid">' + variants.map(c => '<div class="rp-route">' + img(imgUrl(c), c.name) + '<a target="_blank" rel="noopener" href="' + h(cardUrl(c)) + '">' + h(c.name + ' ' + c.title) + '</a></div>').join('') + '</div>' : '') + (s.scenario.length ? '<p>También registrada en escenario(s) ID: ' + s.scenario.join(', ') + '</p>' : '') + (!providers.length && !variants.length ? '<p>Sin ruta de carta o portadora registrada. No se infiere una ruta.</p>' : '') + (x?.guide ? '<h3>Guía de herencia</h3><p>' + h(x.guide.gen || 'Sin generación explícita') + ' · ' + h(x.guide.method || 'Sin garantía descrita') + '</p>' : '') + '<p><a href="https://gametora.com/umamusume/skills" target="_blank" rel="noopener">Catálogo oficial de habilidades en GameTora</a> · Buscá por ' + h(s.name) + ' / ' + s.id + '. No se verificó una URL individual estable.</p>' + (x ? '<h3>Asignación al árbol</h3><div class="rp-skill-actions"><select id="rpDialogGen">' + ['', 'Abuelo', 'Padre', 'ACE'].map(g => '<option value="' + g + '" ' + (g === o.gen ? 'selected' : '') + '>' + (g || 'Sin asignar') + '</option>').join('') + '</select><button class="rp-primary" data-assign="' + id + '">Asignar objetivo</button></div>' : ''));
    }
    async function showCard(id, gen, mode, index) {
      try { const d = await api('/api/card?id=' + id); mergeCard(d.card); for (const s of d.skills) if (!E.skills.get(s.id)?.groups?.length) E.skills.set(s.id, s); } catch (e) { toast(e.message); return; }
      const c = E.cards.get(id); if (!c) return; const slot = decks[gen + '|' + mode]?.[index], lb = slot?.lb ?? 4;
      const keys = Object.keys(c.routes).map(Number).filter(id => E.skills.has(id)), all = keys.map(id => ({ s: E.skills.get(id), rr: c.routes[id] }));
      const matching = all.filter(x => byResult.has(x.s.id)).sort((a, b) => byResult.get(a.s.id).p - byResult.get(b.s.id).p);
      const effectLabels = new Map(D.effects.map(x => [x.id, x]));
      const uniq = c.unique ? '<h3>Efecto único · nivel ' + c.unique.level + '</h3><p>' + (E.cap(c, lb) >= c.unique.level ? 'Desbloqueado al nivel seleccionado.' : 'No desbloqueado al nivel seleccionado.') + '</p>' + c.unique.effects.map(z => '<div class="rp-raw">' + h(z.type < 100 && effectLabels.has(z.type) ? effectLabels.get(z.type).name_en : 'Efecto condicional ID ' + z.type) + ' · <code>' + h(JSON.stringify(z)) + '</code></div>').join('') : '<p>Sin efecto único registrado.</p>';
      const effects = c.effects.map(a => { let e = effectLabels.get(a[0]); return '<tr><td>' + h(e?.name_en || e?.name_ja || 'Efecto ' + a[0]) + '</td><td>' + E.effect(c, a[0], lb) + (e?.symbol === 'percent' ? '%' : '') + '</td></tr>'; }).join('');
      dialog(c.name + ' ' + c.title, img(cardImg(c), c.name + ' ' + c.title, 'rp-detail-image') + '<p>' + h(c.jp + ' ' + c.titleJP) + ' (variante de Support Card)</p><p>' + badge(['', 'R', 'SR', 'SSR'][c.r]) + badge(typeName[c.type]) + badge(c.tier ? 'Kamigame ' + c.tier : 'Sin coincidencia de tier') + badge(sourceName[c.source] || c.source) + '</p><p>LB' + lb + ' · Nivel ' + E.cap(c, lb) + ' · ID ' + id + ' · Publicada ' + h(c.release) + '</p><p><a href="' + h(c.url) + '" target="_blank" rel="noopener">Ficha específica de GameTora</a></p><div class="rp-detail-clear"></div><h3>Bonificaciones de soporte · nivel elegido</h3><table class="rp-table">' + effects + '</table><p>Valores extraídos de la tabla por nivel. Los efectos únicos condicionales no se incorporan como bonos permanentes al cálculo.</p>' + uniq + '<h3>Habilidades para esta carrera (' + matching.length + ')</h3>' + matching.map(x => '<div class="rp-route" data-skill="' + x.s.id + '">' + img(skillImg(x.s), x.s.name) + '<div><b>' + h(x.s.name) + '</b><p>' + h(routeTag(x.rr)) + '</p></div></div>').join('') + '<details><summary>Todos los hints y eventos (' + all.length + ')</summary>' + all.map(x => '<p data-skill="' + x.s.id + '" style="cursor:pointer">' + h(x.s.name) + ' · ' + h(routeTag(x.rr)) + '</p>').join('') + '</details>' + (slot ? '<h3>Motivo de selección</h3><p>Plaza ' + (index + 1) + ' de ' + gen + ' · ' + mode + '. Cubre ' + matching.length + ' habilidades compatibles. El optimizador pondera ganancia marginal de rutas, su método, entrenamiento, SP, nivel, tipo, referencia de guía y tier coincidente. ' + (slot.borrow ? 'Carta prestada.' : 'Plaza propia; confirmar disponibilidad.') + '</p><button class="rp-secondary" data-alternative="' + index + '" data-gen="' + gen + '" data-mode="' + mode + '">Cambiar carta o Limit Break</button>' : ''));
    }
    async function showAlternatives(gen, mode, index) {
      const deck = decks[gen + '|' + mode], slot = deck[index], c = E.cards.get(slot.id); let aa;
      try { aa = (await api('/api/alternatives', { config: cfgPayload(config), umas: umaSettings(), deck, gen, mode, index })).alternatives; } catch (e) { toast(e.message); return; }
      dialog('Cambiar plaza ' + (index + 1) + ' · ' + gen + ' / ' + mode, '<p>Tipo ' + typeName[slot.type] + ' · ' + (slot.borrow ? 'Prestada' : 'Propia') + ' · se excluyen personajes repetidos y la Uma entrenada.</p><div class="rp-alt">' + img(cardImg(c), c.name) + '<div><b>' + h(c.name + ' ' + c.title) + '</b><small>Seleccionada · ' + h(sourceName[c.source]) + '</small></div><label>LB <select id="rpLB">' + [0, 1, 2, 3, 4].map(v => '<option ' + (v === slot.lb ? 'selected' : '') + '>' + v + '</option>').join('') + '</select></label><button class="rp-secondary" data-lb="' + index + '" data-gen="' + gen + '" data-mode="' + mode + '">Aplicar</button></div><h3>Alternativas válidas, ordenadas por cobertura y rendimiento</h3>' + aa.map(a => { let c = E.cards.get(a.id); return '<div class="rp-alt">' + img(cardImg(c), c.name) + '<div><strong>' + h(c.name + ' ' + c.title) + '</strong><small>' + ['', 'R', 'SR', 'SSR'][c.r] + ' · ' + h(sourceName[c.source]) + ' · LB' + a.lb + (c.tier ? ' · ' + c.tier : '') + (Number.isFinite(a.score) ? ' · Índice relativo ' + a.score.toFixed(1) : '') + '</small></div><button class="rp-secondary" data-replace="' + a.id + '" data-alt-lb="' + a.lb + '" data-gen="' + gen + '" data-mode="' + mode + '" data-index="' + index + '">Elegir</button></div>'; }).join(''));
    }
    function availablePriorities() { const out = new Map(); if (!config) return out; for (const gen of ['Abuelo', 'Padre', 'ACE']) for (const mode of ['P2W', 'F2P']) { const k = gen + '|' + mode; out.set(k, new Set(E.coverage(decks[k] || [], results, gen, slotId(gen)).covered.filter(x => x.p <= 2).map(x => x.s.id))); } return out; }
    function compareLoss(before) { lostRoutes = []; let after = availablePriorities(); for (const [k, ids] of before) for (const id of ids) if (!after.get(k)?.has(id)) lostRoutes.push(k.replace('|', ' / ') + ': ' + (E.skills.get(id)?.name || String(id))); const box = $('rpLost'); box.hidden = !lostRoutes.length; box.textContent = lostRoutes.length ? 'Rutas prioritarias que dejaron de estar cubiertas: ' + lostRoutes.join(' · ') : ''; }
    function changedDeck(key) { if (key && state.plans[currentKey]) { state.plans[currentKey].manualDecks ??= {}; state.plans[currentKey].manualDecks[key] = true; } persistRace(); if ($('rpDialog').open) $('rpDialog').close(); renderTab(tab); refreshProgress(); renderTreeGoals(); }
    function transfer() {
      if (!config) return; const p = state.plans[currentKey], entries = Object.entries(p.objectives || {}).filter(([id, a]) => a.gen && byResult.has(+id));
      if (!entries.length) { toast('Primero asigná una generación a las habilidades que querés transferir.'); return; }
      state.assigned[currentKey] ??= {}; for (const [id, a] of entries) state.assigned[currentKey][id] = { ...a, config: { ...state.cfg }, slot: state.generationSlots[a.gen] };
      persistRace(); renderTreeGoals(); toast(entries.length + ' objetivos enviados a Herencias. No se inventaron factores obtenidos.'); showPage('tree');
    }
    $('rpTransfer').onclick = transfer;
    function renderTreeGoals() {
      const el = $('rpTreeGoals'); if (!el) return;
      let a = Object.entries(state.assigned).flatMap(([key, x]) => Object.entries(x).map(([id, v]) => ({ key, id: +id, ...v }))).filter(x => E.skills.has(x.id));
      el.innerHTML = '<h3>Objetivos del Planificador de Carreras</h3><p>' + a.length + ' objetivos transferidos · ' + a.filter(x => x.status !== 'Pendiente').length + ' marcados como obtenidos o incluidos.</p><button class="rp-secondary" id="rpBackRace">Abrir Planificador de Carreras</button>' + (a.length ? '<button class="rp-secondary" id="rpManageGoals">Gestionar objetivos y factores</button>' : '');
      $('rpBackRace').onclick = () => showPage('race'); if ($('rpManageGoals')) $('rpManageGoals').onclick = () => manageGoals(a);
    }
    function manageGoals(a) {
      dialog('Objetivos de herencia', '<p>Los objetivos pertenecen a una carrera. El progreso declarado no garantiza que se obtenga el factor. Para blancas confirmadas, podés asignar 1–3 estrellas a una posición ocupada.</p>' + a.map(v => {
        const s = E.skills.get(v.id), slots = v.gen === 'Abuelo' ? [3, 4, 5, 6] : v.gen === 'Padre' ? [1, 2] : [0], poss = slots.filter(i => card(i));
        return '<div class="rp-alt">' + img(skillImg(s), s.name) + '<div><strong>' + h(s.name) + '</strong><small>' + h(v.gen + ' · ' + v.status + ' · ' + E.styles[v.config.style - 1] + ' ' + v.config.meters + ' m') + '</small><select data-goal-state="' + v.key + '" data-goal-id="' + v.id + '">' + ['Pendiente', 'Obtenida', 'Incluida'].map(x => '<option ' + (x === v.status ? 'selected' : '') + '>' + x + '</option>').join('') + '</select></div>' + (s.r === 1 && !s.inherit && v.gen !== 'ACE' && poss.length && db.skills[s.id] ? '<div><select data-factor-slot>' + poss.map(i => '<option value="' + i + '">' + h(slotName(i) + ' · ' + card(i).name) + '</option>').join('') + '</select><select data-factor-stars><option>1</option><option>2</option><option>3</option></select><button class="rp-secondary" data-factor="' + v.id + '" data-fkey="' + v.key + '">Confirmar factor</button></div>' : '<small>' + (s.inherit ? 'Ulti: heredada por la Uma portadora.' : s.r === 2 ? 'Gold: no es factor blanco.' : 'Sin posición ancestral ocupada / objetivo ACE.') + '</small>') + '</div>';
      }).join(''));
    }
    $('rpExport').onclick = () => { if (config) downloadBlob(new Blob([JSON.stringify({ schema: 1, config: state.cfg, objectives: state.plans[currentKey].objectives, decks, skills: results.map(x => ({ id: x.s.id, priority: x.p, gen: x.gen })), sources: ['GameTora', D.tierSource, 'Guías @Cap´s'] }, null, 2)], { type: 'application/json' }), 'UmaArc_Carrera.json'); };
    $('rpClose').onclick = () => $('rpDialog').close();
    function handleClick(e) {
      const t = e.target.closest('button,[data-skill],[data-card]'); if (!t) return;
      if (t.dataset.alternative !== undefined) { e.stopPropagation(); showAlternatives(t.dataset.gen, t.dataset.mode, +t.dataset.alternative); return; }
      if (t.dataset.replace) { const k = t.dataset.gen + '|' + t.dataset.mode, i = +t.dataset.index; const before = availablePriorities(); decks[k][i] = { ...decks[k][i], id: +t.dataset.replace, lb: +t.dataset.altLb }; compareLoss(before); changedDeck(k); return; }
      if (t.dataset.lb !== undefined) { const k = t.dataset.gen + '|' + t.dataset.mode; decks[k][+t.dataset.lb].lb = +$('rpLB').value; changedDeck(k); return; }
      if (t.dataset.detailCard) { showCard(+t.dataset.detailCard); return; }
      if (t.dataset.assign) { setObjective(+t.dataset.assign, 'gen', $('rpDialogGen').value); $('rpDialog').close(); renderTab(tab); return; }
      if (t.dataset.factor) {
        const id = +t.dataset.factor, key = t.dataset.fkey, v = state.assigned[key]?.[id], i = +t.parentElement.querySelector('[data-factor-slot]').value, stars = +t.parentElement.querySelector('[data-factor-stars]').value; if (!v || !card(i) || !db.skills[id]) return;
        edit(() => { const s = plan.slots[i]; s.white = s.white.filter(w => w.id !== id); s.white.push({ id, stars }); }, 'Factor blanco confirmado'); v.status = 'Incluida'; v.slot = i; if (state.plans[key]?.objectives[id]) state.plans[key].objectives[id].status = 'Incluida'; persistRace(); $('rpDialog').close(); renderTreeGoals(); refreshProgress(); return;
      }
      if (t.dataset.skill) { showSkill(+t.dataset.skill); return; }
      if (t.dataset.card) { showCard(+t.dataset.card, t.dataset.gen, t.dataset.mode, +t.dataset.slot); return; }
    }
    $('raceMain').addEventListener('click', handleClick); $('rpDialog').addEventListener('click', handleClick);
    $('raceMain').addEventListener('change', e => { let t = e.target; if (t.dataset.genSelect) { state.generationSlots[t.dataset.genSelect] = +t.value; regenerate().catch(e => toast(e.message)); } });
    $('rpDialog').addEventListener('change', e => { let t = e.target; if (t.dataset.goalState) { const key = t.dataset.goalState, id = t.dataset.goalId, a = state.assigned[key][id]; a.status = t.value; if (state.plans[key]?.objectives[id]) state.plans[key].objectives[id].status = t.value; persistRace(); renderTreeGoals(); refreshProgress(); } });
    function hover(e) {
      const t = e.target.closest('[data-skill],[data-card]'); if (!t || e.pointerType === 'touch') return; clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => {
        const panel = $('rpHover');
        if (t.dataset.skill) { const s = E.skills.get(+t.dataset.skill); if (!s) return; const x = byResult.get(s.id); panel.innerHTML = '<b>' + h(s.name) + '</b><br>' + h(s.desc || s.jpdesc) + '<br><small>' + h(x ? priorities[x.p] + ' · ' + x.category : '') + ' · ' + (s.cost ?? '—') + ' SP</small><br><small>' + h(s.groups[0] ? prettyCondition(s.groups[0].condition) : 'Sin condición registrada') + '</small><br><small>' + h(s.groups[0] ? s.groups[0].effects.map(effectText).join(' · ') : '') + '</small><br><small>Tocá para ver todas las variantes de activación, duración y rutas.</small>'; }
        else { const c = E.cards.get(+t.dataset.card); if (!c) return; panel.innerHTML = '<b>' + h(c.name + ' ' + c.title) + '</b><br>' + h(typeName[c.type]) + ' · ' + ['', 'R', 'SR', 'SSR'][c.r] + ' · ' + h(sourceName[c.source]) + '<br><small>' + Object.keys(c.routes).length + ' rutas registradas · Tocá para ver efectos y eventos.</small>'; }
        panel.hidden = false; let b = t.getBoundingClientRect(); panel.style.left = Math.max(6, Math.min(b.left, innerWidth - panel.offsetWidth - 8)) + 'px'; panel.style.top = Math.max(6, Math.min(b.bottom + 7, innerHeight - panel.offsetHeight - 8)) + 'px';
      }, 320);
    }
    $('raceMain').addEventListener('pointerover', hover); $('raceMain').addEventListener('pointerout', () => { clearTimeout(hoverTimer); $('rpHover').hidden = true; });
    $('raceMain').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-skill],[data-card]')) { e.preventDefault(); handleClick(e); } });
    $('rpAudit').innerHTML = '<p><b>Base estructurada privada:</b> ' + B.counts.skills + ' habilidades base, ' + B.counts.inherited + ' versiones heredables, ' + B.counts.cards + ' Support Cards y ' + B.counts.courses + ' trazados. ' + D.audit.guideCombinations + ' combinaciones indexadas de las cuatro guías. El motor y los documentos indexados se mantienen en el servidor y se actualizan con el catálogo.</p><p><b>Fuentes:</b> <a href="https://gametora.com/umamusume" target="_blank" rel="noopener">GameTora</a> · <a href="' + D.tierSource + '" target="_blank" rel="noopener">Kamigame</a> · Datos JP al ' + D.snapshot + ' · Tier List ' + D.lastTier + '. ' + D.audit.tierMatches + ' coincidencias exactas de cartas. Las novedades sin tier comprobado conservan la etiqueta sin verificar.</p><p><b>Motor:</b> el servidor contrasta prioridades de las guías con efectos, coste de SP, ventanas y geometría del circuito; las skills nuevas reciben una prioridad estimada, no simula todas las variables de carrera ni garantiza factores. Los resultados y datos visuales necesarios se entregan al navegador. El código estratégico no se entrega.</p>';
    renderTreeGoals();
    const originalRender = render;
    render = function () { originalRender(); renderTreeGoals(); const sig = plan.slots.map(s => s.id || 0).join('|'); if (sig !== lastTree) { lastTree = sig; if (config && !autoRebuild) { autoRebuild = true; regenerate().catch(e => toast(e.message)).finally(() => { autoRebuild = false; }); } } };
    lastTree = plan.slots.map(s => s.id || 0).join('|');
    showPage(sharedAtOpen ? 'tree' : 'race');
  })();

  $('secureLoader').hidden = true;
  syncIndicator();
  setInterval(checkCatalogStatus, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkCatalogStatus(); });
})().catch(e => {
  const n = document.getElementById('secureLoader');
  if (n) n.textContent = 'No se pudo cargar el catálogo. Recargá la página. ' + e.message;
  console.error(e);
});
