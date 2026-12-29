import { APTITUDES, SLOTS } from './config.js';
const GROUPS = [
  ['blue','Azules · Estadísticas',[['speed','Velocidad'],['stamina','Resistencia'],['power','Potencia'],['guts','Aguante'],['wit','智力 / Wit']]],
  ['red','Rojos · Aptitudes',APTITUDES],
  ['white','Blancos · Otros',[['skills','Habilidades'],['races','Carreras'],['other','Otros']]]
];
export function factorSummary(factors) {
  const lines=[];
  for(const [slot,groups] of Object.entries(factors||{})) for(const [type,values] of Object.entries(groups||{})) {
    const total=Object.values(values||{}).reduce((a,b)=>a+Number(b||0),0);
    if(total) lines.push(`${SLOTS[slot]||slot}: ${type==='blue'?'Azules':type==='red'?'Rojos':'Blancos'} ${total}★`);
  }
  return lines.length?lines.join(' · '):'Todavía no hay factores registrados.';
}
export function showFactorEditor(slot,uma,current,onSave) {
  const dialog=document.getElementById('factorModal');
  document.getElementById('factorTitle').textContent=`${uma.nameEn} · ${SLOTS[slot]}`;
  const host=document.getElementById('factorFields'); host.replaceChildren();
  GROUPS.forEach(([type,title,items])=>{
    const group=document.createElement('section'); group.className='factor-group';
    const heading=document.createElement('p'); heading.className='eyebrow'; heading.textContent=title; group.append(heading);
    items.forEach(([key,label])=>{
      const row=document.createElement('label'); row.className='factor-field';
      const text=document.createElement('span'); text.textContent=label;
      const select=document.createElement('select'); select.dataset.type=type; select.dataset.key=key;
      [0,1,2,3].forEach(n=>{const opt=document.createElement('option');opt.value=n;opt.textContent=n+'★';opt.selected=Number(current?.[type]?.[key]||0)===n;select.append(opt);});
      row.append(text,select);group.append(row);
    }); host.append(group);
  });
  document.getElementById('applyFactors').onclick=()=>{
    const value={};host.querySelectorAll('select').forEach(select=>{value[select.dataset.type]??={};value[select.dataset.type][select.dataset.key]=Number(select.value);});
    onSave(value);dialog.close();
  };
  dialog.showModal();
}
