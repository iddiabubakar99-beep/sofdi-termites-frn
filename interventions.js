/* SOFDI intervention module: confidential localhost only. */
(() => {
  'use strict';
  const names = {lemon:'Lemongrass',mulch:'Mulching',residues:'Crop residue retention',ombosh:'Ombosh',lablab:'Lablab',mbili:'Mbili Mbili',manure:'Organic manure',ca:'Conservation agriculture',tithonia:'Tithonia'};
  const colors = {ongoing:'#39836c',previous:'#85b3db',stopped:'#cf7770',planned:'#e9b758',none:'#dfe3df'};
  const el = (tag,text) => {const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
  let data, selected = null, active='lemon';
  const host = id=>document.getElementById(id);
  function distribution(rows,k){
    const meta=data.metadata[k];if(!meta)return null;
    const answered=rows.filter(r=>r[k]!=null && (!Array.isArray(r[k])||r[k].length));
    return {meta,n:answered.length,options:meta.options.map(o=>({...o,count:answered.filter(r=>Array.isArray(r[k])?r[k].includes(o.code):r[k]===o.code).length}))};
  }
  const percent=(n,d)=>d?(100*n/d).toFixed(1)+'%':'Not available';
  function question(parent,rows,k){
    const d=distribution(rows,k);if(!d)return;
    const panel=el('section');panel.style.cssText='margin:16px 0;padding:12px;border:1px solid #dce5dc;border-radius:8px';
    panel.append(el('h4',d.meta.question||k),el('p',`Valid responses: ${d.n}${d.meta.multiple?' | Multiple selections allowed':''}`));
    if(!d.n){panel.append(el('p','No eligible recorded responses in this selection.'));parent.append(panel);return;}
    d.options.forEach(o=>{const row=el('div',`${o.label}: ${o.count} / ${d.n} (${percent(o.count,d.n)})`);row.style.margin='8px 0';const track=el('div');track.style.cssText='height:9px;background:#e5ece5;border-radius:4px;overflow:hidden';const fill=el('div');fill.style.cssText=`height:100%;background:#428578;width:${100*o.count/d.n}%`;track.append(fill);row.append(track);panel.append(row);});parent.append(panel);
  }
  function render(){
   
if (!data) return;

const rows = selected === null
    ? data.records
    : data.records.filter(r => selected.has(r.farmer));

    const chart=host('intervention-chart'), quality=host('implementation-quality');
    if(!chart||!quality){console.warn('Intervention chart containers not found');return;}
    chart.replaceChildren(el('h3','Adoption and implementation status'),el('p',`${rows.length} usable assessments in current global selection. Each practice uses its own valid-response denominator.`));
    const legend=el('div');legend.style.cssText='display:flex;flex-wrap:wrap;gap:10px;margin:12px 0';Object.entries(colors).forEach(([k,c])=>{const s=el('span',({ongoing:'Ongoing',previous:'Previously used',stopped:'Stopped',planned:'Planned',none:'Never used'})[k]);s.style.cssText=`border-left:12px solid ${c};padding-left:5px`;legend.append(s);});chart.append(legend);
    Object.entries(names).forEach(([p,name])=>{const d=distribution(rows,'status_'+p);if(!d)return;const box=el('div');box.style.margin='14px 0';box.append(el('strong',`${name} (n=${d.n})`));const track=el('div');track.style.cssText='display:flex;height:20px;background:#eee;border-radius:4px;overflow:hidden;margin:6px 0';d.options.forEach(o=>{if(!d.n||!o.count)return;const seg=el('div');seg.style.cssText=`width:${100*o.count/d.n}%;background:${colors[o.code]||'#999'}`;seg.title=`${o.label}: ${o.count}/${d.n}`;track.append(seg);});box.append(track,el('p',d.n?d.options.map(o=>`${o.label}: ${o.count} (${percent(o.count,d.n)})`).join(' | '):'No valid responses'));chart.append(box);});
    quality.replaceChildren(el('h3','Implementation practices and barriers'),el('p','Reported implementation characteristics, not a validated quality score or causal effectiveness measure.'));
    const select=el('select');select.setAttribute('aria-label','Choose intervention');Object.entries(names).forEach(([k,v])=>select.add(new Option(v,k)));select.value=active;quality.append(select);const detail=el('div');quality.append(detail);
    function update(){active=select.value;detail.replaceChildren();question(detail,rows,'status_'+active);question(detail,rows,active+'_barrier');(data.groups[active]||[]).forEach(k=>question(detail,rows,k));detail.append(el('p','Free-text reasons for discontinuation remain private and require qualitative review.'));}
    select.addEventListener('change',update);update();
  }
  window.addEventListener('sofdi:selection',e=>{selected=new Set(e.detail.farmerCodes);render();});
  document.addEventListener('DOMContentLoaded',async()=>{try{const res=await fetch('data/interventions.json',{cache:'no-store'});if(!res.ok)throw Error('HTTP '+res.status);data=await res.json();render();}catch(e){console.error('Interventions loading failed',e);host('intervention-chart')?.replaceChildren(el('p','Intervention data unavailable. Run updated publisher.'));}});
})();
