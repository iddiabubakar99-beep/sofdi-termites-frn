(() => {
'use strict';
const ids=['county-filter','region-filter','season-filter','damage-filter'], key='sofdi-refresh-view';
const get=id=>document.getElementById(id);
let seen=null, busy=false, token=null, pending=false, polls=0, priorRun=null;
function reload(){try{sessionStorage.setItem(key,JSON.stringify({tab:document.querySelector('.tab.active')?.dataset.page,values:ids.map(id=>get(id)?.value||'')}));}catch(e){} location.reload();}
function restore(){let s;try{s=JSON.parse(sessionStorage.getItem(key)||'null');}catch(e){return;}if(!s)return;let n=0;const t=setInterval(()=>{const cs=ids.map(get);if(!get('global-filter-note')||cs.some(c=>!c||c.disabled)){if(++n>150)clearInterval(t);return;}clearInterval(t);cs.forEach((c,i)=>{if([...c.options].some(o=>o.value===s.values[i])){c.value=s.values[i];c.dispatchEvent(new Event('change',{bubbles:true}));}});[...document.querySelectorAll('.tab')].find(t=>t.dataset.page===s.tab)?.click();sessionStorage.removeItem(key);},200);}
function element(tag,text){const e=document.createElement(tag);e.textContent=text;return e;}
async function read(path,options={}){const r=await fetch(path,{cache:'no-store',...options});if(!r.ok)throw Error('HTTP '+r.status);return r.json();}
function init(){
 if(get('sofdi-controls'))return;
 const bar=element('section','');bar.id='sofdi-controls';bar.setAttribute('aria-label','Dashboard refresh controls');
 const info=element('div','Checking refresh status...');info.className='sofdi-sync-info';info.setAttribute('role','status');
 const buttons=element('div','');buttons.className='sofdi-sync-buttons';
 const refresh=element('button','Refresh Dashboard');refresh.type='button';refresh.onclick=reload;
 const sync=element('button','Sync Now');sync.type='button';sync.disabled=true;buttons.append(refresh,sync);bar.append(info,buttons);
 const filters=document.querySelector('.filters');if(filters)filters.before(bar);else document.body.prepend(bar);
 restore();
 async function check(){if(busy)return;busy=true;try{
   const m=await read('data/refresh_version.json');if(typeof m.version!=='string')throw Error('Invalid marker');
   if(seen!==null&&seen!==m.version){reload();return;}seen=m.version;
   try{const s=await read('api/status');token=s.token;const running=s.state==='Running';
     if(pending&&!running&&(s.last!==priorRun||++polls>=6)){pending=false;}
     sync.disabled=running||pending||s.state!=='Ready'||s.policy!=='IgnoreNew';
     sync.textContent=running||pending?'Syncing...':'Sync Now';
     const next=new Date(s.next);const last=m.published_at?new Date(m.published_at).toLocaleString():'See dashboard timestamp';
     info.textContent=(running||pending?'Sync in progress':s.state==='Ready'?'Scheduled sync ready':`Task: ${s.state}`)+' | Last publish: '+last+' | Next sync: '+(Number.isNaN(+next)?'Unavailable':next.toLocaleString())+(s.result!==0&&!running&&!pending?' | Last task result: '+s.result:'');
     if(!pending)priorRun=s.last;
   }catch(e){token=null;sync.disabled=true;info.textContent='Browser checks every 60 seconds | Live Kobo sync disabled in demo';}
 }catch(e){info.textContent='Refresh check unavailable; showing current view.';}finally{busy=false;}}
 sync.onclick=async()=>{if(!token||pending)return;pending=true;polls=0;sync.disabled=true;sync.textContent='Syncing...';info.textContent='Requesting Kobo sync...';try{await read('api/sync',{method:'POST',headers:{'X-SOFDI-Token':token}});check();}catch(e){pending=false;sync.disabled=false;sync.textContent='Sync Now';info.textContent='Sync request failed; live Kobo sync is disabled in demo.';}};
 check();let ticks=0;setInterval(()=>{if(pending||++ticks>=12){ticks=0;check();}},5000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
