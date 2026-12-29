import { SLOTS } from './config.js';
export const emptyTree = () => Object.fromEntries(Object.keys(SLOTS).map(key=>[key,null]));
export const filledSlots = tree => Object.values(tree).filter(Boolean).length;

export function drawTree({tree,catalog,onChoose,onFactors,imageFor}) {
  document.querySelectorAll('.slot[data-slot]').forEach(el=>{
    const key=el.dataset.slot;
    const uma=catalog.find(x=>x.cardId===tree[key]);
    el.innerHTML=`<div class="slot-top"><span>${SLOTS[key]}</span><span>${uma?'Asignada':'+ Seleccionar'}</span></div>`;
    if (!uma) {
      el.insertAdjacentHTML('beforeend','<div class="slot-empty"><div><b>＋</b>Seleccionar Uma Musume</div></div>');
    } else {
      const imageBox=document.createElement('div'); imageBox.className='slot-image'; imageBox.textContent='Buscando imagen…';
      const name=document.createElement('div'); name.className='slot-name'; name.textContent=uma.nameEn;
      const version=document.createElement('div'); version.className='slot-version'; version.textContent=uma.title || uma.version;
      el.append(imageBox,name,version);
      imageFor(uma).then(url=>{
        if (!imageBox.isConnected) return;
        if (!url) {imageBox.textContent='Imagen no disponible';return;}
        const img=new Image(); img.alt=uma.nameEn; img.loading='lazy'; img.src=url;
        img.onerror=()=>{imageBox.textContent='Imagen no disponible';}; imageBox.replaceChildren(img);
      });
      if(key!=='target') {
        const tools=document.createElement('div'); tools.className='slot-tools';
        const factor=document.createElement('button'); factor.type='button'; factor.textContent='✦ Factores';
        factor.onclick=e=>{e.stopPropagation();onFactors(key);};
        const change=document.createElement('button'); change.type='button'; change.textContent='Cambiar';
        change.onclick=e=>{e.stopPropagation();onChoose(key);}; tools.append(factor,change); el.append(tools);
      }
    }
    el.onclick=()=>onChoose(key);
  });
}
