import { URLS, IMAGE_API, APTITUDES } from './config.js';

async function getJson(url) {
  const response = await fetch(url, {cache:'no-store'});
  if (!response.ok) throw new Error(`HTTP ${response.status} al consultar ${url}`);
  return response.json();
}

export function normalizeCatalog(payload) {
  const rows = Array.isArray(payload) ? payload : payload?.['character-cards'];
  if (!Array.isArray(rows)) throw new Error('CatalogoUmas.json no contiene el arreglo "character-cards".');
  return rows.filter(x => x && x.card_id != null && x.char_id != null).map(x => ({
    cardId:String(x.card_id), charId:String(x.char_id), nameEn:x.name_en || `Uma ${x.char_id}`,
    nameJp:x.name_jp || '', title:x.title_en_gl || x.title || x.title_jp || '',
    version:x.version || 'original', rarity:Number(x.rarity || 0), release:x.release || '',
    aptitude:Object.fromEntries(APTITUDES.map(([key],i)=>[key,x.aptitude?.[i] || '—'])),
    baseStats:x.base_stats || [], threeStarStats:x.three_star_stats || [],
    fourStarStats:x.four_star_stats || [], fiveStarStats:x.five_star_stats || [],
    statBonus:x.stat_bonus || [], skillIds:[...(x.skills_unique||[]),...(x.skills_innate||[]),...(x.skills_awakening||[])]
  }));
}
export async function fetchUmaCatalog() {
  const url = URLS.umas + (URLS.umas.includes('?')?'&':'?') + 'refresh=' + Date.now();
  return normalizeCatalog(await getJson(url));
}

const imagePromises = new Map();
function findImageUrls(data, out=[]) {
  if (typeof data === 'string') {
    if (/^https?:\/\//i.test(data) && /\.(png|jpe?g|webp)(\?|$)/i.test(data)) out.push(data);
  } else if (Array.isArray(data)) data.forEach(x=>findImageUrls(x,out));
  else if (data && typeof data === 'object') Object.values(data).forEach(x=>findImageUrls(x,out));
  return out;
}
// Umapyoi documenta un endpoint de imágenes por char_id. No descarga ni guarda imágenes localmente.
export function getUmaImage(uma) {
  if (!imagePromises.has(uma.charId)) {
    imagePromises.set(uma.charId, getJson(IMAGE_API + encodeURIComponent(uma.charId))
      .then(data => {
        const urls = [...new Set(findImageUrls(data))];
        return urls.find(url=>url.includes(uma.cardId)) || urls.find(url=>/portrait|stand|chara/i.test(url)) || urls[0] || '';
      }).catch(error => { console.warn('Imagen externa no disponible:', uma.nameEn, error); return ''; }));
  }
  return imagePromises.get(uma.charId);
}
