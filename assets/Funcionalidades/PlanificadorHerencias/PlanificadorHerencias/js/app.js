import { URLS, TIME_ZONE, REFRESH_HOUR, SLOTS, APTITUDES } from './config.js';
import { fetchUmaCatalog, normalizeCatalog, getUmaImage } from './catalogo.js';
import { emptyTree, filledSlots, drawTree } from './arbol.js';
import { factorSummary, showFactorEditor } from './factores.js';
import { getCompatibilityStatus } from './compatibilidad.js';
import { saveState, readState, encodeState, decodeState } from './almacenamiento.js';

const $=id=>document.getElementById(id);
const state={tree:emptyTree(),factors:{},notes:''};
let catalog=[],toastTimer;
const cardImageObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries=>{entries.forEach(entry=>{if(!entry.isIntersecting)return;const img=entry.target;cardImageObserver.unobserve(img);const uma=catalog.find(x=>x.cardId===img.dataset.cardId);if(uma)imageFor(uma).then(url=>{if(url)img.src=url;else img.alt='Retrato externo no disponible';});});},{root:$('catalogGrid'),rootMargin:'180px'}) : null;
const imageCache=new Map();
const imageFor=uma=>{if(!imageCache.has(uma.cardId))imageCache.set(uma.cardId,getUmaImage(uma));return imageCache.get(uma.cardId);};
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),2300);}
function persist(){state.notes=$('notes').value;saveState(state);}
function render(){
  drawTree({tree:state.tree,catalog,onChoose:openPicker,onFactors:editFactors,imageFor});
  const count=filledSlots(state.tree);$('treeTotal').textContent=`${count}/7`;$('treeCount').textContent=`${count} de 7`;
  $('factorSummary').textContent=factorSummary(state.factors);renderAptitudes();
  const status=getCompatibilityStatus();$('.compat-value').textContent=status.available?`${status.score}%`:'Pendiente';
}
function renderAptitudes(){
  const target=catalog.find(x=>x.cardId===state.tree.target);
  if(!target){$('aptitudeList').innerHTML='<p class="empty">Seleccioná la Uma objetivo.</p>';return;}
  $('aptitudeList').innerHTML=APTITUDES.map(([key,label])=>`<div class="apt-item"><span>${label}</span><b>${escapeHtml(target.aptitude[key])}</b></div>`).join('');
}
function restore(data){if(!data)return;const ids=new Set(catalog.map(x=>x.cardId));state.tree={...emptyTree(),...(data.tree||{})};Object.keys(state.tree).forEach(k=>{if(state.tree[k]&&!ids.has(String(state.tree[k])))state.tree[k]=null;});state.factors=data.factors||{};state.notes=data.notes||'';$('notes').value=state.notes;render();}
function openPicker(slot){window.activeUmaSlot=slot;$('modalPosition').textContent=`SELECCIONAR · ${SLOTS[slot]}`;$('searchInput').value='';$('variantSelect').value='';$('raritySelect').value='';renderCatalog();$('umaModal').showModal();$('searchInput').focus();}
function fillVariantFilter(){const variants=[...new Set(catalog.map(x=>x.version))].sort();$('variantSelect').innerHTML='<option value="">Todas las variantes</option>'+variants.map(v=>`<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');}
function renderCatalog(){
  const q=$('searchInput').value.trim().toLocaleLowerCase(),variant=$('variantSelect').value,rarity=$('raritySelect').value,sort=$('sortSelect').value;
  const rows=catalog.filter(x=>`${x.nameEn} ${x.nameJp} ${x.title} ${x.cardId}`.toLocaleLowerCase().includes(q)&&(!variant||x.version===variant)&&(!rarity||String(x.rarity)===rarity));
  if(sort==='newest')rows.sort((a,b)=>b.release.localeCompare(a.release));else if(sort==='rarity')rows.sort((a,b)=>b.rarity-a.rarity);else rows.sort((a,b)=>a.nameEn.localeCompare(b.nameEn)||a.cardId.localeCompare(b.cardId));
  $('resultCount').textContent=`${rows.length.toLocaleString('es-MX')} variantes`;
  const grid=$('catalogGrid');grid.replaceChildren();if(!rows.length){grid.innerHTML='<p class="empty">No hay personajes que coincidan con la búsqueda.</p>';return;}
  const fragment=document.createDocumentFragment();
  rows.forEach(uma=>{
    const card=document.createElement('button');card.type='button';card.className='uma-card';
    const img=document.createElement('img');img.alt=uma.nameEn;img.loading='lazy';img.src='';
    const body=document.createElement('span');body.className='uma-card-body';
    const name=document.createElement('strong');name.textContent=uma.nameEn;
    const detail=document.createElement('small');detail.textContent=`${uma.title||uma.version} · ${'★'.repeat(uma.rarity)} · ${uma.release||'Fecha N/D'}`;
    body.append(name,detail);card.append(img,body);
    img.dataset.cardId=uma.cardId;
    if(cardImageObserver)cardImageObserver.observe(img);else imageFor(uma).then(url=>{if(url)img.src=url;else img.alt='Retrato externo no disponible';});
    card.addEventListener('click',()=>{const slot=window.activeUmaSlot;state.tree[slot]=uma.cardId;state.factors[slot]??={};$('umaModal').close();persist();render();toast(`${uma.nameEn} asignada a ${SLOTS[slot]}`);});
    fragment.append(card);
  });grid.append(fragment);
}
function editFactors(slot){const uma=catalog.find(x=>x.cardId===state.tree[slot]);if(!uma)return;showFactorEditor(slot,uma,state.factors[slot]||{},value=>{state.factors[slot]=value;persist();render();toast('Factores registrados');});}
function clearTree(){if(!confirm('¿Vaciar las siete posiciones y los factores registrados?'))return;state.tree=emptyTree();state.factors={};state.notes='';$('notes').value='';persist();render();toast('Árbol vaciado');}
function share(){persist();const url=new URL(location.href);url.hash='plan='+encodeState(state);if(navigator.clipboard?.writeText)navigator.clipboard.writeText(url.href).then(()=>toast('Enlace copiado')).catch(()=>prompt('Copiá este enlace:',url.href));else prompt('Copiá este enlace:',url.href);}
function loadShared(){const match=location.hash.match(/^#plan=(.+)$/);if(!match)return false;try{restore(decodeState(match[1]));return true;}catch(e){console.warn(e);toast('No se pudo abrir el plan compartido');return false;}}
function mexicoTime(){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:TIME_ZONE,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date());return Object.fromEntries(parts.map(p=>[p.type,p.value]));}
function scheduleDailyRefresh(){const t=mexicoTime(),h=Number(t.hour),m=Number(t.minute),s=Number(t.second);let wait=((REFRESH_HOUR-h+24)%24)*3600000-m*60000-s*1000;if(wait<1000)wait+=86400000;const hours=Math.floor(wait/3600000),mins=Math.floor(wait%3600000/60000);$('nextUpdate').textContent=`Próxima revisión: 14:00 · México (en ${hours} h ${mins} min)`;setTimeout(async()=>{await refreshCatalog();scheduleDailyRefresh();},wait);}
async function refreshCatalog(){
  $('updateLabel').textContent='Actualizando catálogo…';
  try{
    const response=await fetch(URLS.umas+(URLS.umas.includes('?')?'&':'?')+'v='+Date.now(),{cache:'no-store'});
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    catalog=normalizeCatalog(await response.json());
    $('umaTotal').textContent=catalog.length.toLocaleString('es-MX');
    $('lastSync').textContent=new Date().toLocaleTimeString('es-MX',{timeZone:TIME_ZONE,hour:'2-digit',minute:'2-digit'});
    $('updateLabel').textContent='Catálogo conectado';$('errorBanner').hidden=true;
    fillVariantFilter();render();if($('umaModal').open)renderCatalog();
  }catch(error){$('updateLabel').textContent='Error al actualizar';$('errorBanner').hidden=false;$('errorBanner').textContent=`No se pudo leer CatalogoUmas.json: ${error.message}. Confirmá que el repositorio sea público y que la ruta exista.`;console.error(error);}
}

$('closeModal').onclick=()=>$('umaModal').close();$('closeFactorModal').onclick=()=>$('factorModal').close();$('cancelFactors').onclick=()=>$('factorModal').close();
$('searchInput').addEventListener('input',renderCatalog);['variantSelect','raritySelect','sortSelect'].forEach(id=>$(id).addEventListener('change',renderCatalog));
$('syncButton').onclick=refreshCatalog;$('saveButton').onclick=()=>{persist();toast('Plan guardado en este navegador');};$('shareButton').onclick=share;$('clearButton').onclick=clearTree;$('notes').addEventListener('input',persist);
$('themeButton').onclick=()=>{document.body.classList.toggle('light');$('themeButton').textContent=document.body.classList.contains('light')?'☾ Oscuro':'☼ Claro';};
const shared=loadShared();if(!shared)restore(readState());else $('notes').value=state.notes;
render();await refreshCatalog();scheduleDailyRefresh();
