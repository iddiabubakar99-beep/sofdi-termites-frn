(()=>{
'use strict';
const el=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;};
async function init(){
 if(document.getElementById('reporting-centre'))return;
 const tabs=[...document.querySelectorAll('.tab[data-page]')],pages=[...document.querySelectorAll('.page')];if(!tabs.length||!pages.length)return;
 const tab=el('button','Reporting Centre');tab.type='button';tab.className='tab';tab.dataset.page='reporting-centre';tabs.at(-1).after(tab);
 const page=el('section');page.id='reporting-centre';page.className='page';pages.at(-1).after(page);
 document.addEventListener('click',e=>{const t=e.target.closest('.tab[data-page]');if(!t)return;const target=document.getElementById(t.dataset.page);if(!target)return;if(t===tab||page.classList.contains('active')){document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===t));document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x===target));}},true);
 const panel=el('article');panel.className='panel';page.append(panel);panel.append(el('h2','Reporting Centre'),el('p','Programme-wide reports from the latest matching analysis and quality snapshots. Global filters do not apply. Internal reports contain confidential information; do not share externally.'));
 const message=el('p','Connecting to local reporting service...');message.setAttribute('role','status');panel.append(message);
 let session;try{const r=await fetch('/api/reporting/session',{cache:'no-store'});if(!r.ok)throw Error();session=await r.json();if(!session.token||!session.types)throw Error();}catch(e){message.textContent='Reporting service unavailable. Restart using python dashboard_server.py.';return;}
 async function post(path,data){const r=await fetch('/api/reporting/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-SOFDI-Token':session.token},body:JSON.stringify(data)});if(!r.ok){let m='Request failed';try{m=(await r.json()).error||m;}catch(e){}throw Error(m);}return r;}
 function field(parent,label,tag,id){const l=el('label',label),v=el(tag);v.id=id;l.htmlFor=id;l.style.display='block';l.style.margin='10px 0';v.style.cssText='display:block;width:100%;max-width:600px;padding:8px;margin-top:4px';l.append(v);parent.append(l);return v;}
 function options(s,vals){vals.forEach(([v,t])=>s.add(new Option(t,v)));}
 const type=field(panel,'Report type','select','report-type');options(type,Object.entries(session.types));
 const audience=field(panel,'Audience','select','report-audience');options(audience,[['donor','External / donor (aggregate, suppressed small cells)'],['internal','Internal management (confidential)']]);
 const format=field(panel,'Format','select','report-format');options(format,[['docx','Word (.docx)'],['xlsx','Excel (.xlsx)'],['pdf','PDF (.pdf)']]);
 function audienceChange(){const internal=['farmers','actions','quality'].includes(type.value);if(internal)audience.value='internal';audience.disabled=internal;}
 type.onchange=audienceChange;audienceChange();
 const download=el('button','Generate and download');download.type='button';panel.append(download);message.textContent='Ready.';
 download.onclick=async()=>{download.disabled=true;message.textContent='Generating report...';try{const fmt=format.value,kind=type.value;const r=await post('download',{kind,format:fmt,audience:audience.value});const url=URL.createObjectURL(await r.blob());const a=el('a');a.href=url;a.download=`SOFDI_${kind}_${new Date().toISOString().slice(0,10)}.${fmt}`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);message.textContent='Report generated. Check Downloads.';}catch(e){message.textContent=e.message;}finally{download.disabled=false;}};
 const track=el('article');track.className='panel';track.append(el('h2','Management Action Tracker'),el('p','Internal only. Actions are saved independently from Kobo and survive synchronisation. Save changes before an automatic page refresh.'));
 // Keep existing Action Plan content and append tracker there when its page is found.
 const actionTab=tabs.find(t=>/action plan/i.test(t.textContent));const actionPage=actionTab&&document.getElementById(actionTab.dataset.page);(actionPage||page).append(track);
 const form=el('form');track.append(form);let ident=null;const fields={};
 for(const [k,l,t] of [['title','Action','input'],['officer','Responsible officer','input'],['due','Deadline','input'],['priority','Priority','select'],['status','Status','select'],['notes','Notes','textarea']])fields[k]=field(form,l,t,'action-'+k);
 fields.title.required=true;fields.title.maxLength=250;fields.officer.maxLength=120;fields.notes.maxLength=2000;fields.due.type='date';options(fields.priority,[['High','High'],['Medium','Medium'],['Low','Low']]);options(fields.status,['Pending','In progress','Completed','Cancelled'].map(x=>[x,x]));
 const save=el('button','Save action');save.type='submit';const clear=el('button','New action');clear.type='button';form.append(save,clear);const notice=el('p','');notice.setAttribute('role','status');track.append(notice);const list=el('div');list.style.overflowX='auto';track.append(list);
 clear.onclick=()=>{ident=null;form.reset();notice.textContent='New action.';};
 function show(rows){list.replaceChildren();const table=el('table'),head=el('tr');['Action','Officer','Deadline','Priority','Status','Edit'].forEach(x=>head.append(el('th',x)));table.append(head);const today=new Date();const local=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;rows.forEach(r=>{const tr=el('tr');[r.title,r.officer,r.due,r.priority,r.status+(r.due&&r.due<local&&!['Completed','Cancelled'].includes(r.status)?' — overdue':'')].forEach(x=>tr.append(el('td',x)));const td=el('td'),b=el('button','Edit');b.type='button';b.onclick=()=>{ident=r.id;Object.keys(fields).forEach(k=>fields[k].value=r[k]||'');notice.textContent='Editing saved action.';form.scrollIntoView({block:'nearest'});};td.append(b);tr.append(td);table.append(tr);});list.append(table);if(!rows.length)list.append(el('p','No management actions saved yet.'));}
 form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{const data=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]));const r=await post('actions',{operation:'save',id:ident,...data});show((await r.json()).actions);clear.click();notice.textContent='Action saved.';}catch(e){notice.textContent=e.message;}finally{save.disabled=false;}};
 try{show((await (await post('actions',{operation:'list'})).json()).actions);}catch(e){notice.textContent=e.message;}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
