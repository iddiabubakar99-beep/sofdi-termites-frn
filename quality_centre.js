(()=>{
'use strict';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
function init(){
 if(document.getElementById('quality-centre'))return;
 const tabs=[...document.querySelectorAll('.tab[data-page]')], pages=[...document.querySelectorAll('.page')];
 if(!tabs.length||!pages.length){console.warn('Quality centre: navigation not found');return;}
 const tab=el('button','Data Quality');tab.type='button';tab.className='tab';tab.dataset.page='quality-centre';tabs.at(-1).after(tab);
 const page=el('section');page.id='quality-centre';page.className='page';pages.at(-1).after(page);
 const panel=el('article');panel.className='panel';page.append(panel);
 // Existing navigation listeners may have captured a static list before this module runs.
 document.addEventListener('click',e=>{const t=e.target.closest('.tab[data-page]');if(!t)return;const target=document.getElementById(t.dataset.page);if(!target)return;if(t===tab||page.classList.contains('active')){document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===t));document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x===target));}},true);
 panel.append(el('h2','M&E Quality Assurance Centre'),el('p','Loading latest validation results...'));
 async function load(){try{const r=await fetch('data/quality.json',{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();panel.replaceChildren(el('h2','M&E Quality Assurance Centre'),el('p','Programme-wide validation snapshot | '+new Date(d.generated_at).toLocaleString()));const n=d.checks.filter(x=>x.status==='Review').length;panel.append(el('h3',`${d.checks.length-n} passed | ${n} require review`),el('p',`Registered: ${d.summary.registered} | Assessed: ${d.summary.assessed} | Pending: ${d.summary.pending} | Usable: ${d.summary.usable} | Cleaning flags (all seasons): ${d.summary.flags_all_seasons??'Unknown'}`));const table=el('table'),head=el('thead'),hr=el('tr');['Validation check','Status','Details'].forEach(v=>hr.append(el('th',v)));head.append(hr);table.append(head);const body=el('tbody');d.checks.forEach(c=>{const tr=el('tr'),st=el('td',c.status);st.style.color=c.status==='Passed'?'#28744f':'#9a6117';tr.append(el('td',c.title),st,el('td',c.detail));body.append(tr);});table.append(body);panel.append(table,el('h3','Response status counts'));const ul=el('ul');Object.entries(d.status_counts).sort().forEach(([k,v])=>ul.append(el('li',`${k.replaceAll('_',' ')}: ${v}`)));panel.append(ul,el('h3','Interpretation and limitations'));const notes=el('ul');d.limitations.forEach(x=>notes.append(el('li',x)));panel.append(notes);}catch(e){panel.replaceChildren(el('h2','M&E Quality Assurance Centre'),el('p','Validation snapshot unavailable. Run the publisher and reload.'));console.warn('Quality centre:',e);}}
 load();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
