/* SOFDI: local Overview integration. Append to dashboard.js once. */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const labels = ['Lemongrass','Mulching','Crop residues','Ombosh','Lablab','Mbili Mbili','Organic manure','Conservation Agriculture','Tithonia'];
    const practices = ['lemon','mulch','residues','ombosh','lablab','mbili','manure','ca','tithonia'];
    const pct = m => m && m.percent != null ? `${m.percent}%` : '—';
    const detail = m => m && m.denominator ? `${m.count} of ${m.denominator}` : 'No eligible responses';
    function node(tag, text) { const e = document.createElement(tag); if(text != null) e.textContent = text; return e; }
    function bar(parent, label, metric, color) {
        const row = node('div'); row.style.marginBottom = '14px';
        row.append(node('div', `${label}: ${pct(metric)} (${detail(metric)})`));
        const track = node('div'); track.style.cssText = 'height:13px;background:#e5ece5;border-radius:4px;overflow:hidden;margin-top:5px';
        const fill = node('div'); fill.style.cssText = `height:100%;background:${color};width:${Math.max(0,Math.min(100,Number(metric?.percent)||0))}%`;
        track.append(fill); row.append(track); parent.append(row);
    }
    function render(d) {
        const s = d.summary;
        const fields = {'farmers-assessed':s.assessed,'damage-rate':pct(s.crop_damage),'no-damage-rate':pct(s.no_crop_damage),'adoption-rate':pct(s.current_adoption),'reduced-damage':pct(s.reduced_damage)};
        for(const [id,value] of Object.entries(fields)) if($(id)) $(id).textContent = value;
        const damage = $('termite-situation-chart'); damage.replaceChildren();
        bar(damage,'Reported damage',s.crop_damage,'#b58c53'); bar(damage,'No damage',s.no_crop_damage,'#39836c'); bar(damage,'Uncertain',s.uncertain_damage,'#89938c');
        damage.append(node('p','Farmer-reported outcomes; conflicting records excluded from affected indicators.'));
        const adoption = $('adoption-chart'); adoption.replaceChildren();
        practices.forEach((p,i)=>bar(adoption,labels[i],d.distributions['status_'+p]?.options.find(o=>o.code==='ongoing'),'#428578'));
        const regional = $('regional-coverage'); regional.replaceChildren();
        const table=node('table'), head=node('thead'), hr=node('tr');
        ['Region','Assessed','Crop damage','Current adoption'].forEach(v=>hr.append(node('th',v))); head.append(hr); table.append(head);
        const body=node('tbody'); d.regions.forEach(r=>{const tr=node('tr'); [r.region,r.assessed,`${pct(r.crop_damage)} (${detail(r.crop_damage)})`,`${pct(r.current_adoption)} (${detail(r.current_adoption)})`].forEach(v=>tr.append(node('td',v)));body.append(tr);}); table.append(body);regional.append(table);
        regional.append(node('p','Regional targets and pending farmer allocations are not yet confirmed.'));
        let quality=$('overview-quality'); if(!quality){quality=node('article');quality.id='overview-quality';quality.className='panel';$('overview').append(quality);}
        quality.replaceChildren(node('h3','Assessment coverage and data quality'));
        if(s.coverage) bar(quality,'Assessment coverage',s.coverage,'#39836c');
        quality.append(node('p',d.filter_note || `Registered: ${s.registered} | Assessed: ${s.assessed} | Pending: ${s.pending}`),node('p',`Conflicting damage records in selection: ${s.conflicting_records} | Excluded duplicate rows (all): ${s.excluded_duplicate_rows} | Data quality flags (all seasons): ${s.data_quality_flags_all_seasons}`));
        $('connection-status').textContent='● Analysis loaded (local snapshot)'; $('connection-status').style.color='#b8e5bd';
        $('last-updated').textContent=d.source_last_updated ? new Date(d.source_last_updated).toLocaleString() : 'Unknown';
    }
    window.sofdiRenderOverview = render;
})();

/* SOFDI Farmers tab: append once to dashboard.js; local confidential use only. */
(() => {
  'use strict';
  const practices = [['lemon','LG','Lemongrass'],['mulch','MU','Mulching'],['residues','CR','Crop residues'],['ombosh','OM','Ombosh'],['lablab','LB','Lablab'],['mbili','MM','Mbili Mbili'],['manure','MN','Organic manure'],['ca','CA','Conservation agriculture'],['tithonia','TI','Tithonia']];
  const statuses = {
    'Using this season':['Ongoing','#d1e9d5','#174b29'],
    'Used in a previous season only':['Previous','#d5e7f5','#234a69'],
    'Tried but stopped':['Stopped','#f5d4d0','#842d25'],
    'Not yet used, but planning to':['Planned','#fce7b7','#654600'],
    'Never used':['Never','#e7e9e7','#39413b']
  };
  const el = (tag,text) => {const n=document.createElement(tag); if(text!==undefined)n.textContent=text; return n;};
  const show = v => v == null || v === '' ? 'Not recorded' : Array.isArray(v) ? v.join(', ') : String(v);
  const table = (host, headings) => {const wrap=el('div');wrap.style.overflowX='auto';const t=el('table');t.style.width='100%';const head=el('thead'), tr=el('tr');headings.forEach(h=>tr.append(el('th',h)));head.append(tr);t.append(head);const body=el('tbody');t.append(body);wrap.append(t);host.append(wrap);return body;};
  function init(farmers, register, matrix) {
    register.replaceChildren();matrix.replaceChildren();
    const n = farmers.length, assessed = farmers.filter(f=>f.assessment_status==='Assessed').length, pending = farmers.filter(f=>f.assessment_status==='Pending').length, review=n-assessed-pending;
    register.append(el('h3','Farmer assessment register'),el('p',`Farmers in selection: ${n} | Assessed: ${assessed} | Pending: ${pending} | Duplicate review: ${review}`),el('p','Confidential internal use only. Unknown locations are not inferred.'));
    const controls=el('div');controls.style.cssText='display:flex;flex-wrap:wrap;gap:10px;margin:12px 0';
    const search=el('input');search.type='search';search.placeholder='Search farmer name or code';search.setAttribute('aria-label','Search farmer');
    function select(label,values){const s=el('select');s.setAttribute('aria-label',label);s.append(new Option(label,''));values.forEach(v=>s.append(new Option(v,v)));return s;}
    const status=select('All assessment statuses',['Assessed','Pending','Review duplicate']);
    const region=select('All regions',[...new Set(farmers.map(f=>f.region||'Not recorded'))].sort());
    const county=select('All counties',[...new Set(farmers.map(f=>f.county||'Not recorded'))].sort());
    const priority=select('All follow-up priorities',[...new Set(farmers.map(f=>show(f.priority)))].sort());
    const reset=el('button','Reset farmer filters');reset.type='button';
    controls.append(search,status,region,county,priority,reset);register.append(controls);
    const count=el('p');register.append(count);
    const profile=el('section');profile.style.cssText='padding:12px;border:1px solid #a9c5ad;border-radius:8px;margin:12px 0';profile.hidden=true;register.append(profile);
    const body=table(register,['Farmer','County','Region','Assessment','Crop damage','Current practices','Follow-up priority']);
    matrix.append(el('h3','Farmer intervention matrix'),el('p','Same filters as farmer register. Select a farmer name to view their profile.'));
    const legend=el('div');legend.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:10px 0';
    [...Object.values(statuses),['Not recorded','#eeeeee','#555555'],['Pending','#d8dce1','#414954']].forEach(([label,bg,fg])=>{const item=el('span',label);item.style.cssText=`padding:5px 8px;border-radius:4px;background:${bg};color:${fg}`;legend.append(item);});matrix.append(legend);
    matrix.append(el('p',practices.map(p=>`${p[1]} = ${p[2]}`).join(' | ')));
    const heat=table(matrix,['Farmer',...practices.map(p=>p[1])]);
    function openProfile(f){profile.hidden=false;profile.replaceChildren(el('h3',show(f.farmer_name)));const close=el('button','Close profile');close.type='button';close.onclick=()=>{profile.hidden=true;};profile.append(close);const details=table(profile,['Indicator','Recorded response']);const fields=[['Assessment status','assessment_status'],['County','county'],['Region','region'],['Crop damage','crop_damage'],['Damage severity','damage_rate'],['Reported change','damage_change'],['Dry spell','dry_spell'],['Maize type','maize_type'],['Homestead damage','home_damage'],['Homestead trials','home_trials'],['Current practices','current_practice_count'],['Follow-up priority','priority']];fields.forEach(([label,k])=>{const tr=el('tr');tr.append(el('td',label),el('td',show(f[k])));details.append(tr);});if(f.damage_conflict)profile.append(el('p','Data quality warning: conflicting crop damage responses require verification.'));const pb=table(profile,['Practice','Status']);practices.forEach(([k,short,label])=>{const tr=el('tr');tr.append(el('td',label),el('td',show(f.practices?.[k])));pb.append(tr);});profile.scrollIntoView({block:'nearest'});}
    function nameButton(f){const b=el('button',show(f.farmer_name));b.type='button';b.onclick=()=>openProfile(f);return b;}
    function render(){profile.hidden=true;const query=search.value.trim().toLowerCase();const rows=farmers.filter(f=>(!query||`${f.farmer_name} ${f.farmer_code}`.toLowerCase().includes(query))&&(!status.value||f.assessment_status===status.value)&&(!region.value||(f.region||'Not recorded')===region.value)&&(!county.value||(f.county||'Not recorded')===county.value)&&(!priority.value||show(f.priority)===priority.value));count.textContent=`Showing ${rows.length} of ${n} farmers in selection`;body.replaceChildren();heat.replaceChildren();rows.forEach(f=>{const tr=el('tr'), name=el('td');name.append(nameButton(f));tr.append(name);[f.county,f.region,f.assessment_status,f.damage_conflict?'Verify conflicting responses':f.crop_damage,f.current_practice_count,f.priority].forEach(v=>tr.append(el('td',show(v))));body.append(tr);const hr=el('tr'),hn=el('td');hn.append(nameButton(f));hr.append(hn);practices.forEach(([k])=>{const v=f.practices?.[k];const [label,bg,fg]=f.assessment_status==='Pending'?['Pending','#d8dce1','#414954']:statuses[v]||[v||'Not recorded','#eeeeee','#555555'];const td=el('td',label);td.title=show(v);td.style.cssText=`background:${bg};color:${fg};text-align:center;min-width:75px`;hr.append(td);});heat.append(hr);});}
    search.addEventListener('input',render);[status,region,county,priority].forEach(s=>s.addEventListener('change',render));reset.onclick=()=>{[search,status,region,county,priority].forEach(s=>s.value='');render();};render();
  }
  window.sofdiRenderFarmers = farmers => {
    const register=document.getElementById('farmer-register'), matrix=document.getElementById('farmer-matrix');
    if(register&&matrix) init(farmers,register,matrix);
  };
})();

/* Navigation */
document.addEventListener('DOMContentLoaded',()=>{
 const tabs=document.querySelectorAll('.tab'),pages=document.querySelectorAll('.page');
 tabs.forEach(t=>t.addEventListener('click',e=>{e.preventDefault();const target=document.getElementById(t.dataset.page);if(!target)return;tabs.forEach(x=>x.classList.remove('active'));pages.forEach(x=>x.classList.remove('active'));t.classList.add('active');target.classList.add('active');}));
});
/* Shared local filter engine. */
(() => {
 const $=id=>document.getElementById(id);
 const metric=(count,denominator)=>({count,denominator,percent:denominator?Math.round(1000*count/denominator)/10:null});
 const valid=(r,k)=>r[k+'__status']==='answered'&&r[k]!=null;
 const conflict=r=>r.crop_damage==='no'&&r.dry_damage==='yes';
 function summarise(rows){
   const damage=rows.filter(r=>r.planted==='yes'&&valid(r,'crop_damage')&&!conflict(r));
   const trend=rows.filter(r=>valid(r,'damage_change')&&!conflict(r));
   const current=rows.filter(r=>r.current_practice_count!=null);
   return {assessed:rows.length,crop_damage:metric(damage.filter(r=>r.crop_damage==='yes').length,damage.length),no_crop_damage:metric(damage.filter(r=>r.crop_damage==='no').length,damage.length),uncertain_damage:metric(damage.filter(r=>r.crop_damage==='unsure').length,damage.length),reduced_damage:metric(trend.filter(r=>['greatly_reduced','slightly_reduced'].includes(r.damage_change)).length,trend.length),current_adoption:metric(current.filter(r=>r.current_practice_count>0).length,current.length),conflicting_records:rows.filter(conflict).length};
 }
 async function init(){
   const controls=['county-filter','region-filter','season-filter','damage-filter','reset-filters'].map($);
   const [county,region,season,damage,reset]=controls;
   if(controls.some(x=>!x))throw Error('Missing global filter control');
   const load=async name=>{const r=await fetch('data/'+name+'.json',{cache:'no-store'});if(!r.ok)throw Error(name+': HTTP '+r.status);return r.json();};
   const [base,profiles,records]=await Promise.all(['dashboard','farmers','filter_records'].map(load));
   const farmers=profiles.farmers;
   const byCode=new Map(records.map(r=>[r.farmer,r]));
   const label=(f,k)=>f[k]||'Not recorded';
   const options=(el,first,values)=>{el.replaceChildren(new Option(first,''));for(const [v,l] of values)el.add(new Option(l,v));};
   const locations=(list,k)=>[...new Set(list.map(f=>label(f,k)))].sort().map(v=>[v,v]);
   options(county,'All Counties',locations(farmers,'county'));
   const updateRegions=()=>{const prev=region.value;options(region,'All Regions',locations(farmers.filter(f=>!county.value||label(f,'county')===county.value),'region'));if([...region.options].some(o=>o.value===prev))region.value=prev;};
   updateRegions();
   options(season,'All available seasons',[[base.season,'SRS 2026']]);
   options(damage,'All Farmers',[['yes','Reported crop damage'],['no','No crop damage'],['unsure','Uncertain'],['verify','Requires verification'],['pending','Pending assessment']]);
   const note=document.createElement('p');note.id='global-filter-note';document.querySelector('.filters')?.append(note);
   function render(){
     const filtered=!!(county.value||region.value||damage.value);
     const selected=farmers.filter(f=>{
       if(county.value&&label(f,'county')!==county.value)return false;
       if(region.value&&label(f,'region')!==region.value)return false;
       if(!damage.value)return true;
       if(damage.value==='pending')return f.assessment_status==='Pending';
       if(damage.value==='verify')return f.damage_conflict||f.assessment_status==='Review duplicate';
       const r=byCode.get(f.farmer_code);return !!r&&!conflict(r)&&valid(r,'crop_damage')&&r.planted==='yes'&&r.crop_damage===damage.value;
     });
     const ids=new Set(selected.map(f=>f.farmer_code));
     const rows=records.filter(r=>ids.has(r.farmer));
     if(!filtered){window.sofdiRenderOverview(base);}else{
       const summary={...base.summary,...summarise(rows),assessed:selected.filter(f=>f.assessment_status!=='Pending').length,coverage:null};
       const distributions={};
       for(const [k,d] of Object.entries(base.distributions)){
         const answered=rows.filter(r=>valid(r,k));
         distributions[k]={...d,options:d.options.map(o=>({...o,...metric(answered.filter(r=>Array.isArray(r[k])?r[k].includes(o.code):r[k]===o.code).length,answered.length)}))};
       }
       const regions=base.regions.filter(r=>selected.some(f=>f.region===r.region)).map(r=>({...r,...summarise(rows.filter(x=>x.region__label===r.region)),assessed:selected.filter(f=>f.region===r.region&&f.assessment_status!=='Pending').length}));
       window.sofdiRenderOverview({...base,summary,distributions,regions,filter_note:`Selected farmers: ${selected.length} | Assessed: ${summary.assessed} | Pending: ${selected.filter(f=>f.assessment_status==='Pending').length}. Coverage not calculated for filtered selections; regional roster targets are unconfirmed.`});
     }
     window.sofdiRenderFarmers(selected);
     window.dispatchEvent(new CustomEvent('sofdi:selection', {
    detail: {
        farmerCodes: selected.map(f => f.farmer_code)
    }
}));
     note.textContent=`Showing ${selected.length} of ${farmers.length} registered farmers. Filters apply to analytical tabs; SRS 2026 is the only analysed season. Unknown locations are not inferred. Farmer-tab search resets when global filters change.`;
   }
   county.addEventListener('change',()=>{updateRegions();render();});[region,season,damage].forEach(c=>c.addEventListener('change',render));
   reset.addEventListener('click',e=>{e.preventDefault();county.value='';updateRegions();region.value='';season.value='';damage.value='';render();});
   render(); controls.forEach(c=>c.disabled=false);
 }
 document.addEventListener('DOMContentLoaded',()=>{init().catch(e=>{console.error('Global filters failed',e);if($('connection-status'))$('connection-status').textContent='Data unavailable — check publisher and console';});});
})();

/* SOFDI EXECUTIVE REPORT V2 START */
(()=>{
'use strict';
const el=(t,v)=>{const n=document.createElement(t);if(v!=null)n.textContent=v;return n;};
const metric=m=>m?.denominator>0?`${m.count} of ${m.denominator} (${m.percent}%)`:'Not available';
const pct=m=>m?.percent!=null?`${m.percent}%`:'Not available';
const names={lemon:'Lemongrass',mulch:'Mulching',residues:'Crop residue retention',ombosh:'Ombosh',lablab:'Lablab',mbili:'Mbili Mbili',manure:'Organic manure',ca:'Conservation agriculture',tithonia:'Tithonia'};
function init(){
 const tab=[...document.querySelectorAll('.tab')].find(t=>/background/i.test(t.textContent+' '+t.dataset.page));
 const page=tab&&document.getElementById(tab.dataset.page);if(!page){console.warn('Executive report: background page not found');return;}
 if(document.getElementById('sofdi-executive-report'))return;
 const style=el('style',`#sofdi-followup-summary{display:none!important} #sofdi-executive-report{line-height:1.65;color:#263e32} #sofdi-executive-report .ex-panel{background:#fff;border:1px solid #dce7df;border-radius:12px;padding:clamp(14px,2vw,24px);margin:16px 0} #sofdi-executive-report h2,#sofdi-executive-report h3{color:#244b37;margin:0 0 12px} #sofdi-executive-report p{margin:8px 0 14px} #sofdi-executive-report .ex-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:16px 0} #sofdi-executive-report .ex-kpi{background:#eef5ef;border-radius:8px;padding:14px} #sofdi-executive-report .ex-kpi strong{display:block;font-size:26px;color:#244b37} #sofdi-executive-report .ex-note{font-size:13px;color:#52645a} #sofdi-executive-report .ex-line{border-left:3px solid #79a58b;padding:0 0 8px 16px;margin:12px 0} #sofdi-executive-report .ex-line strong{color:#244b37} #sofdi-executive-report summary{cursor:pointer;font-weight:600;color:#244b37}`);document.head.append(style);
 const report=el('div');report.id='sofdi-executive-report';const old=el('details');old.className='ex-panel';old.append(el('summary','Original background and objectives (reference)'));[...page.childNodes].forEach(n=>old.append(n));page.append(report,old);tab.textContent='Background & Summary';
 const panel=(title)=>{const p=el('section');p.className='ex-panel';p.append(el('h2',title));report.append(p);return p;};
 const section=(p,title,text)=>p.append(el('h3',title),el('p',text));
 const hero=panel('Termites FRN | Executive follow-up report');hero.append(el('p','From farmer-led research to adaptive implementation in western Kenya. SRS 2026 | Programme-wide findings, independent of global filters.'));
 const live=panel('1. Current implementation follow-up');live.append(el('p','Loading published analysis...'));
 const history=panel('2. Executive summary of the research journey');
 [
 'The Termite Farmer Research Network (FRN) was established to generate farmer-led evidence on practical, affordable and agroecological approaches to termite management in smallholder farming systems in western Kenya. The research began with farmers identifying termite damage as a constraint to crop establishment and productivity. Farmer observations, field experimentation, seasonal monitoring and collective reflection progressively shaped the research questions and interventions.',
 'The 2025 research cycle demonstrated the importance of seasonal and environmental conditions. Above-average, well-distributed rainfall during LRS 2025 supported crop establishment but coincided with low observable termite pressure, limiting treatment differentiation. This was a diagnostic and learning phase rather than a conclusive efficacy trial. Drier conditions during SRS 2025 enabled clearer observations of termite presence, damage and seasonal behaviour.',
 'The 2025 evidence also highlighted soil health, crop residues, cover crops and intercropping. Farmers using organic manure and compost reported improved crop vigour and reduced damage; intercropped systems generally performed better than pure maize. Lablab showed better biomass and soil cover than brown gram/omboshi at several sites. These observations informed the next research questions rather than establishing universal treatment effects.',
 'In January 2026, farmers, technical staff and partners met at Manor House Agricultural Centre (MHAC) to review the two 2025 seasons, identify unresolved questions and redesign research around cover crops, crop residue management, and termite repellents and attractants.',
 'The LRS 2026 harvesting-stage analysis retained 45 farmers, of whom 16 (35.6%) reported termite problems. Emasatsi recorded 88.9% incidence. The reported geographic variation reinforced the need for location-specific monitoring and targeted investigation of hotspots.',
 'The 2026 cycle also generated evidence from interventions that did not produce the expected effect. Termites fed on lemongrass to exhaustion but continued to infest the main crop. A homestead alternative feeding site near the house did not reduce household infestation. These observations distinguish attraction or feeding from actual protection of crops or households.',
 'The FRN has progressed from problem identification through experimentation, evidence generation, reflection and adaptive redesign. The emerging learning is that sustainable termite management may require combinations of seasonal timing, soil-health management, crop and residue cover, locally adapted crops, targeted hotspot management and continued farmer-led experimentation.'
 ].forEach(t=>history.append(el('p',t)));
 const bg=panel('3. Background and participatory research approach');bg.append(el('p','Termites constrain maize-based smallholder production through seedling loss, root and stem damage, lodging and reduced crop vigour, particularly during moisture stress. The FRN was designed to document farmer knowledge and generate field evidence on management approaches without relying exclusively on synthetic pesticides.'),el('p','The approach combined farmer-led experimentation, on-farm trials, seasonal monitoring, field observation, interviews and reflection, soil assessment, quantitative data collection and joint review. Farmers participated as researchers, observers and decision-makers. The 2025 trials focused on maize-based systems with legume cover crops, organic fertility management and planting arrangements, with monitoring at germination, first and second weeding, tasseling and harvesting.'));
 const timeline=panel('4. Research milestones');[['LRS 2025','Diagnosis under favourable rainfall; limited treatment differentiation.'],['SRS 2025','Clearer observations of pressure and damage under drier conditions.'],['January 2026 | MHAC','Collective reflection and research redesign.'],['LRS 2026','Field monitoring, location-specific variation and intervention limitations.'],['SRS 2026 | Current phase','Follow-up on implementation, reported outcomes and technical support needs.']].forEach(([a,b])=>{const x=el('div');x.className='ex-line';x.append(el('strong',a),el('p',b));timeline.append(x);});
 const obj=panel('5. Transition to implementation follow-up');obj.append(el('p','The current phase monitors how farmers translate research learning into practice under actual farm conditions. It is implementation monitoring, not a controlled efficacy trial.'));const ul=el('ul');['Assess adoption and continued use of the nine agreed practices.','Document termite presence, crop damage and farmer-reported change.','Examine implementation methods, barriers and seasonal weather observations.','Document maize variety experiences, farmer innovations and knowledge sharing.','Monitor homestead research outcomes and reported adverse effects.','Identify outstanding assessments and targeted technical support needs.'].forEach(v=>ul.append(el('li',v)));obj.append(ul,el('p','Agreed practices: '+Object.values(names).join('; ')+'.'));
 const compare=panel('6. Historical evidence and current observations');compare.append(el('p','LRS 2026 harvesting-stage monitoring: 16 of 45 farmers (35.6%) reported termite problems; Emasatsi recorded 88.9%.'),el('p','Loading SRS 2026 crop damage indicator...'));const caveat=el('p','These measures differ in question definition, monitoring stage and respondent population. They cannot establish a directly comparable change in incidence or intervention effectiveness.');caveat.className='ex-note';compare.append(caveat);
 const implications=panel('7. Programme implications and follow-up priorities');implications.append(el('p','Loading latest findings...'));
 const quality=panel('8. Data quality and interpretation');quality.append(el('p','Loading validation indicators...'));
 async function load(){try{
 const res=await fetch('data/dashboard.json',{cache:'no-store'});if(!res.ok)throw Error('HTTP '+res.status);const d=await res.json(),s=d.summary;if(!s)throw Error('Missing summary');
 live.replaceChildren(el('h2','1. Current implementation follow-up'));const g=el('div');g.className='ex-grid';[['Registered',s.registered],['Assessed',s.assessed],['Pending',s.pending],['Coverage',pct(s.coverage)],['Current adoption',pct(s.current_adoption)],['Reported crop damage',pct(s.crop_damage)]].forEach(([k,v])=>{const c=el('div');c.className='ex-kpi';c.append(el('span',k),el('strong',v??'Not available'));g.append(c);});live.append(g);
 const track=el('div');track.style.cssText='height:16px;background:#dce7df;border-radius:8px;overflow:hidden';const fill=el('div');fill.style.cssText=`height:100%;background:#39836c;width:${Math.max(0,Math.min(100,s.coverage?.percent??0))}%`;track.append(fill);live.append(track);
 section(live,'Assessment progress',`The follow-up has reached ${s.assessed} of ${s.registered} registered farmers (${pct(s.coverage)}). ${s.pending} remain pending. ${s.pending>0?'Findings remain preliminary because coverage is incomplete.':'The registered target has been reached.'}`);
 section(live,'Implementation and crop protection',`Current adoption of at least one agreed practice: ${metric(s.current_adoption)} eligible assessed farmers. Reported crop damage: ${metric(s.crop_damage)} eligible respondents. Adoption does not by itself establish effective crop protection. Reported reduction in damage compared with the previous season: ${metric(s.reduced_damage)} eligible respondents; this is retrospective self-report, not a measured baseline comparison.`);
 const practices=Object.entries(names).map(([k,label])=>({label,m:d.distributions?.['status_'+k]?.options?.find(o=>o.code==='ongoing')})).filter(x=>x.m?.denominator>0).sort((a,b)=>b.m.count/b.m.denominator-a.m.count/a.m.denominator);
 if(practices.length){live.append(el('h3','Ongoing use of agreed practices'));practices.forEach(({label,m})=>{const row=el('div');row.append(el('span',`${label}: ${metric(m)}`));const t=el('div'),f=el('div');t.style.cssText='height:9px;background:#e4ece5;border-radius:5px;overflow:hidden;margin:4px 0 12px';f.style.cssText=`height:100%;background:#428578;width:${Math.max(0,Math.min(100,m.percent))}%`;t.append(f);row.append(t);live.append(row);});}
 const regions=(d.regions||[]).filter(r=>r.assessed>0);if(regions.length)section(live,'Geographic reach',regions.map(r=>`${r.region}: ${r.assessed} assessed`).join('; ')+'. These are assessment counts, not regional coverage rates; regional target allocations remain unconfirmed.');
 compare.children[2].textContent=`SRS 2026 follow-up: ${metric(s.crop_damage)} eligible respondents reported crop damage.`;
 implications.replaceChildren(el('h2','7. Programme implications and follow-up priorities'));
 section(implications,'Priority actions',`${s.pending>0?`Complete the remaining ${s.pending} farmer assessments. `:'Review the completed assessment dataset. '}${s.crop_damage?.count>0?'Investigate reported damage and implementation barriers, including seasonal moisture conditions and combinations of practices. ':'Continue monitoring reported crop damage and termite presence. '}Use the detailed analytical tabs to guide targeted technical support rather than treating these preliminary findings as proof of efficacy.`);
 try{const rr=await fetch('data/remaining_analytics.json',{cache:'no-store'});if(!rr.ok)throw Error('HTTP '+rr.status);const a=await rr.json();function findings(k,title){const m=a.metadata?.[k];if(!m)return;const rows=(a.records||[]).filter(r=>r[k]!=null&&(!Array.isArray(r[k])||r[k].length));if(!rows.length)return;const counts=m.options.map(o=>({label:o.label,n:rows.filter(r=>Array.isArray(r[k])?r[k].includes(o.code):r[k]===o.code).length})).filter(o=>o.n>0).sort((a,b)=>b.n-a.n);if(counts.length)section(implications,title,counts.slice(0,3).map(o=>`${o.label}: ${o.n} of ${rows.length} (${(100*o.n/rows.length).toFixed(1)}%)`).join('; ')+`. ${m.multiple?'Multiple responses allowed. ':''}Leading recorded responses among eligible respondents.`);}
 [['dry_spell','Seasonal conditions'],['maize_preference','Maize preferences'],['home_damage_now','Homestead termite damage'],['pit_adverse','Waste pit adverse observations'],['powder_adverse','Tephrosia powder adverse observations'],['liquid_adverse','Tephrosia liquid adverse observations'],['shared','Farmer knowledge sharing'],['innovation','Farmer-led innovation'],['support_needs','Reported support needs'],['followup_priority','Follow-up priorities']].forEach(([k,t])=>findings(k,t));
 }catch(e){implications.append(el('p','Detailed coded summaries are unavailable; refer to the analytical tabs.'));}
 quality.replaceChildren(el('h2','8. Data quality and interpretation'),el('p',`Conflicting damage records: ${s.conflicting_records??'Unavailable'}. Excluded duplicate rows: ${s.excluded_duplicate_rows??'Unavailable'}. Data quality flags across all seasons: ${s.data_quality_flags_all_seasons??'Unavailable'}. Missing or ineligible answers are not counted as negative responses. Conflicting records are excluded from affected indicators but retained for assessment coverage.`),el('p','Historical narrative and LRS figures: programme account supplied by the M&E officer. Current findings: published Kobo analysis. Neither the historical observations nor current follow-up establish causal intervention effectiveness.'));
 const dt=d.source_last_updated?new Date(d.source_last_updated):null;const stamp=el('p','Source data timestamp: '+(dt&&!Number.isNaN(+dt)?dt.toLocaleString():'Unavailable'));stamp.className='ex-note';quality.append(stamp);
 }catch(e){live.replaceChildren(el('h2','1. Current implementation follow-up'),el('p','Published analysis unavailable. Run the dashboard refresh and reload.'));console.warn('Executive report:',e);}}
 load();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
/* SOFDI EXECUTIVE REPORT V2 END */
