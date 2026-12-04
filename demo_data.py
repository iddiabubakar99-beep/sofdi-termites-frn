"""Synthetic test data only. Never use as actual monitoring evidence."""
import json, subprocess, sys
from pathlib import Path
from datetime import datetime, timezone
ROOT=Path(__file__).resolve().parent
P=ROOT/'private_data'; P.mkdir(exist_ok=True)
W=ROOT/'local_dashboard'; W.mkdir(exist_ok=True)
from scripts.analyse_data import PRACTICES
stamp=datetime.now(timezone.utc).isoformat()
def write(name,v): (P/name).write_text(json.dumps(v),encoding='utf-8')
choices=[]; survey=[]; records=[]
def question(k,opts,group='b'):
    survey.append({'name':k,'label':k.replace('_',' ').title(),'type':'select_one','select_from_list_name':k,'$xpath':group+'/'+k})
    choices.extend({'list_name':k,'name':code,'label':label} for code,label in opts.items())
    return opts
yn={'yes':'Yes','no':'No'}
status={'ongoing':'Ongoing','previous':'Previously used','stopped':'Stopped','planned':'Planned','none':'Never used'}
fields={k:question(k,yn) for k in ['planted','termite_presence','crop_damage','dry_spell','dry_damage','home_damage_now','innovation','shared','followup_required','technical_support','local_damage','hybrid_damage','pit_adverse','powder_adverse','liquid_adverse']}
fields['damage_change']=question('damage_change',{'greatly_reduced':'Greatly reduced','slightly_reduced':'Slightly reduced','same':'Same','increased':'Increased','unsure':'Unsure'})
fields['damage_rate']=question('damage_rate',{'lt10':'Below 10%','10_25':'10-25%','25_50':'25-50%','50_75':'50-75%','gt75':'Above 75%'})
fields['rainfall']=question('rainfall',{'adequate':'Adequate','low':'Low'})
fields['maize_type']=question('maize_type',{'local':'Local','hybrid':'Hybrid','both':'Both'})
fields['maize_preference']=question('maize_preference',{'local':'Local','hybrid':'Hybrid','both':'Both'})
fields['followup_priority']=question('followup_priority',{'high':'High','medium':'Medium','low':'Low'})
for p in PRACTICES: fields['status_'+p]=question('status_'+p,status,'f')
for i in range(1,13): choices.append({'list_name':'farmer','name':f'demo_{i:02}','label':f'Demo farmer {i:02}'})
for code,label in [('demo_a','Demo region A'),('demo_b','Demo region B')]:choices.append({'list_name':'region','name':code,'label':label})
for i in range(1,9):
    r={'farmer':f'demo_{i:02}','season':'srs_2026','county':'demo_county','county__label':'Demo county','region':'demo_a' if i<=4 else 'demo_b','region__label':'Demo region A' if i<=4 else 'Demo region B'}
    for j,(k,opts) in enumerate(fields.items()):
        v=list(opts)[(i+j)%len(opts)]
        if k=='planted':v='yes'
        if k=='dry_damage':v='yes' if r.get('crop_damage')=='yes' else 'no'
        r[k]=v;r[k+'__label']=opts[v];r[k+'__status']='answered'
    r['current_practice_count']=sum(r['status_'+p]=='ongoing' for p in PRACTICES)
    r['ever_practice_count']=sum(r['status_'+p] in ('ongoing','previous','stopped') for p in PRACTICES)
    records.append(r)
write('cleaned_data.json',{'records':records,'source_last_updated':stamp});write('survey_structure.json',survey);write('choice_lists.json',choices)
import pandas as pd
pd.DataFrame(columns=['submission_id','field','issue']).to_excel(P/'data_quality_report.xlsx',index=False)
for script in ['analyse_data.py','publish_dashboard.py']:subprocess.run([sys.executable,str(ROOT/'scripts'/script)],check=True,cwd=ROOT)
import shutil
for name in ['browser_refresh.js','dashboard_polish.css']:shutil.copy2(ROOT/name,W/name)
(W/'data'/'refresh_version.json').write_text(json.dumps({'version':'demo','published_at':stamp}),encoding='utf-8')
