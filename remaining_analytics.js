/* SOFDI remaining analytical tabs. Confidential localhost only. */
(() => {
'use strict';
let data, selection=null;
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
function drawQuestion(parent,rows,k){
 const m=data.metadata[k];
 if(!m)return;
 const answered=rows.filter(r=>r[k]!=null&&(!Array.isArray(r[k])||r[k].length));
 const n=answered.length, box=el('section');
 box.style.cssText='margin:14px 0;padding:12px;border:1px solid #dce5dc;border-radius:8px';
 box.append(el('h4',m.question||k),el('p',`Valid responses: ${n} of ${rows.length}${m.multiple?' | Multiple answers allowed':''}`));
 if(!n){box.append(el('p','No eligible recorded responses.'));parent.append(box);return;}
 for(const o of m.options){
  const count=answered.filter(r=>Array.isArray(r[k])?r[k].includes(o.code):r[k]===o.code).length;
  const p=100*count/n, row=el('div',`${o.label}: ${count}/${n} (${p.toFixed(1)}%)`);
  row.style.margin='8px 0';const track=el('div'),fill=el('div');
  track.style.cssText='height:10px;background:#e5ece5;border-radius:4px;overflow:hidden';
  fill.style.cssText=`height:100%;background:#428578;width:${p}%`;
  track.append(fill);row.append(track);box.append(row);
 }
 parent.append(box);
}
function render(){
 if(!data)return;
 const rows=selection===null?data.records:data.records.filter(r=>selection.has(r.farmer));
 for(const [id,[title,fields]] of Object.entries(data.groups)){
  const host=document.getElementById(id);
  if(!host){console.warn('Missing analytical container:',id);continue;}
  host.replaceChildren(el('h3',title),el('p',`${rows.length} usable assessments in current selection.`));
  for(const k of fields)drawQuestion(host,rows,k);
  if(!fields.some(k=>data.metadata[k]))host.append(el('p','No coded indicators available for this panel.'));
  if(id==='damage-comparison-chart')host.append(el('p','Reported change, not a measured comparison with historical baseline data.'));
  if(id==='dry-spell-chart'||id==='maize-types-chart')host.append(el('p','Observational responses do not establish causal effects.'));
  if(id==='action-plan-table')host.append(el('p','Review reported priorities with field staff before assigning actions, owners or deadlines.'));
  if(id==='farmer-innovations')host.append(el('p','Narrative responses require separate confidential qualitative review.'));
 }
}
window.addEventListener('sofdi:selection',e=>{selection=new Set(e.detail.farmerCodes);render();});
async function init(){try{const r=await fetch('data/remaining_analytics.json',{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);data=await r.json();render();}catch(e){console.error('Remaining analytics:',e);for(const id of ['infestation-chart','damage-comparison-chart','rainfall-chart','maize-types-chart','waste-pit-research','farmer-experiences','action-plan-table'])document.getElementById(id)?.replaceChildren(el('p','Analytics unavailable. Check publisher and console.'));}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
