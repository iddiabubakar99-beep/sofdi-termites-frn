"""Local SOFDI reporting and action tracking. Never expose this server publicly."""
import io, json, re, sqlite3, secrets, uuid
from pathlib import Path
from datetime import datetime, date
from urllib.parse import urlsplit
from xml.sax.saxutils import escape
ROOT=Path(__file__).resolve().parent
PRIVATE=ROOT/'private_data'; WEB=ROOT/'local_dashboard'/'data'
PRACTICES='lemon mulch residues ombosh lablab mbili manure ca tithonia'.split()
GROUPS={
 'infestation':'termite_presence crop_damage damage_rate affected_crops damage_stage damage_kind damage_when hotspots hotspot_areas damage_causes action_taken action_effect persistent_damage',
 'comparison':'damage_change protect_factors deliberate alternative_feeding feeding_materials',
 'weather':'rainfall dry_spell dry_length dry_damage dry_soil moisture_help rain_effect dry_effect patterns_changed',
 'maize':'maize_type local_damage hybrid_damage maize_reason maize_compare maize_preference',
 'homestead':'home_damage_now home_damage_items home_severity home_change home_trials pit_termites pit_change pit_adverse pit_continue powder_change powder_return powder_adverse powder_continue liquid_change liquid_return liquid_adverse liquid_continue home_research_interest home_barriers',
 'learning':'helpful_practices innovation continue continue_practices shared peer_adoption support_needs',
 'interventions':' '.join(['status_'+p for p in PRACTICES]+[p+'_barrier' for p in PRACTICES])+ ' lemon_use mulch_timing mulch_depleted mulch_replenish mulch_moisture residue_management ombosh_establish ombosh_cover lablab_establish lablab_cover mbili_design mbili_practical soil_inputs manure_benefits tillage ca_practices tithonia_ants tithonia_predation',
 'actions':'technical_support technical_priority followup_required followup_priority support_needs'}
TITLES={'comprehensive':'Comprehensive FRN follow-up','executive':'Executive summary','regional':'Regional performance','farmers':'Farmer monitoring','interventions':'Intervention implementation','infestation':'Termite infestation','comparison':'Seasonal comparison','weather':'Weather and climate','maize':'Maize varieties','homestead':'Homestead research','learning':'Farmer learning','actions':'Management action plan','quality':'Data quality'}
STATUSES=['Pending','In progress','Completed','Cancelled']
def now():return datetime.now().astimezone().isoformat(timespec='seconds')
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def snapshot():
    a=read(PRIVATE/'dashboard_analysis.json'); q=read(WEB/'quality.json'); d=read(WEB/'dashboard.json')
    stamp=a.get('source_last_updated')
    if not stamp or any(x.get('source_last_updated')!=stamp for x in (q,d)) or any(a['summary'].get(k)!=v for k,v in d['summary'].items()):
        raise ValueError('Snapshots do not match. Complete a successful sync and retry.')
    return a,q

def db():
    c=sqlite3.connect(PRIVATE/'management_actions.sqlite3',timeout=10)
    c.row_factory=sqlite3.Row
    c.execute('CREATE TABLE IF NOT EXISTS actions (id TEXT PRIMARY KEY, title TEXT, officer TEXT, due TEXT, priority TEXT, status TEXT, notes TEXT, updated TEXT)')
    return c

def actions():
    with db() as c:return [dict(r) for r in c.execute('SELECT * FROM actions ORDER BY due="",due,title')]
def save_action(p):
    keys=['title','officer','due','priority','status','notes']; v={k:str(p.get(k,'')).strip() for k in keys}
    if not v['title'] or len(v['title'])>250 or len(v['officer'])>120 or len(v['notes'])>2000:raise ValueError('Enter a title and keep text within field limits.')
    if v['due']:date.fromisoformat(v['due'])
    if v['priority'] not in ('High','Medium','Low') or v['status'] not in STATUSES:raise ValueError('Invalid priority or status.')
    ident=p.get('id') or uuid.uuid4().hex
    if not re.fullmatch('[a-f0-9]{32}',str(ident)):raise ValueError('Invalid action ID.')
    with db() as c:c.execute('INSERT OR REPLACE INTO actions VALUES (?,?,?,?,?,?,?,?)',(ident,*(v[k] for k in keys),now()))
    return actions()

def report_model(kind,audience):
    if kind not in TITLES or audience not in ('internal','donor'):raise ValueError('Invalid report selection.')
    if kind in ('farmers','actions','quality') and audience!='internal':raise ValueError('This report is internal only.')
    a,q=snapshot(); s=a['summary']; donor=audience=='donor'; blocks=[]; narratives={}; findings=[]
    def section(title,headers,rows, narrative=None):
        blocks.append((title,headers,rows))
        if narrative: narratives[str(len(blocks)-1)]=narrative
    def metric(m):
        n=m.get('count'); d=m.get('denominator'); p=m.get('percent')
        if donor and (not d or d<5 or n is None or 0<n<5 or 0<d-n<5):return ['Suppressed','Suppressed','Suppressed']
        return [n,d,('Not available' if p is None else str(p)+'%')]
    def evidence(m):
        n,d,p=metric(m)
        return f'{n} of {d} ({p})' if isinstance(n,int) and d else None
    def describe(key, label, implication):
        v=evidence(s.get(key,{}))
        if v: findings.append(f'{label}: {v}. {implication}')
    describe('coverage','Assessment coverage','This measures progress against the registered farmer population, not intervention performance. Complete outstanding assessments before generalising to the network.')
    describe('current_adoption','Farmers currently using at least one agreed practice','Adoption indicates reported implementation, not the effectiveness of any individual practice. Examine timing, maintenance and combinations of practices.')
    describe('crop_damage','Farmers reporting crop damage among eligible respondents','Reported crop damage warrants investigation of affected crops, growth stages and environmental conditions.')
    describe('reduced_damage','Farmers reporting reduced damage','This is a retrospective farmer-reported change, not a measured baseline-to-endline effect.')
    describe('dry_spell_damage','Reported damage among eligible dry-spell respondents','Examine moisture stress and implementation conditions together; this is not evidence that dry spells caused damage.')
    section('Assessment and key indicators',['Indicator','Count','Denominator','Percent'],[[k.replace('_',' ').title(),*metric(s[k])] for k in ('coverage','current_adoption','crop_damage','no_crop_damage','reduced_damage','dry_spell_damage') if k in s], ' '.join(findings) or 'No disclosable key indicators are available.')
    if kind in ('comprehensive','executive','regional'):
        if donor:section('Regional performance',['Note'],[['Regional breakdown omitted for external reports to reduce small-cell disclosure risk.']])
        else:
            reached=[r for r in a['regions'] if r['assessed']>0]
            ranked=sorted(reached,key=lambda r:r['assessed'],reverse=True)
            text=f'Assessments are recorded in {len(reached)} regions. ' + ('Largest assessed group: '+str(ranked[0]['region'])+' ('+str(ranked[0]['assessed'])+' farmers). ' if ranked else '') + 'Counts measure recorded reach; regional coverage rates cannot be established without confirmed regional targets. Small denominators limit interpretation of damage percentages.'
            section('Regional performance',['Region','Assessed','Damage count','Valid responses','Damage percent'],[[r['region'],r['assessed'],*metric(r['crop_damage'])] for r in a['regions']],text)
    selected=list(GROUPS) if kind=='comprehensive' else ['interventions','comparison','actions'] if kind=='executive' else [kind] if kind in GROUPS else []
    contexts={
      'infestation':('Termite presence is distinct from crop damage; conditional questions describe eligible respondents only.','Use affected crops, stages and hotspots to prioritise field verification.'),
      'comparison':('Reported changes describe farmer recollection rather than matched historical measurements.','Investigate reported protective factors without attributing change to a single practice.'),
      'weather':('Weather observations help contextualise seasonal termite pressure.','Review rainfall, dry spells and moisture management together; no causal relationship is established.'),
      'maize':('Variety experiences reflect farmers who answered the relevant questions.','Investigate variety choices alongside site conditions; do not rank genetic resistance from these responses.'),
      'homestead':('Homestead trials are exploratory and distinct from field crop management.','Review reported adverse outcomes and seek technical safety guidance before promoting treatments.'),
      'learning':('Farmer experiences and sharing document the learning process.','Use reported helpful practices and support needs to guide peer learning and verification.'),
      'interventions':('The nine agreed practices have separate eligible response denominators.','Review ongoing use, discontinuation, barriers and implementation methods rather than treating adoption as effectiveness.'),
      'actions':('Reported support needs inform management decisions but are not approved commitments.','Agree responsible officers and timelines using the action tracker.')}
    for group in selected:
        context,recommendation=contexts[group]
        section(TITLES[group]+' - interpretation',['Context and programme implications'],[[context],[recommendation]],context+' '+recommendation)
        for k in GROUPS[group].split():
            d=a['distributions'].get(k)
            if not d:continue
            opts=d['options']; n=d['answered']
            if donor and (n<5 or any(0<o['count']<5 or 0<n-o['count']<5 for o in opts)):
                section(d.get('question') or k,['Note'],[['Distribution suppressed for external reporting.']]);continue
            rows=[[o['label'],*metric(o)] for o in opts]
            positive=[r for r in rows if isinstance(r[1],int) and r[1]>0 and r[2]]
            positive.sort(key=lambda r:r[1],reverse=True)
            if positive:
                top=positive[:3]
                text=f'Among {n} valid respondents, recorded responses included '+ '; '.join(f'{r[0]}: {r[1]} of {r[2]} ({r[3]})' for r in top)+'.'
                if len(positive)>3:text+=' Additional responses are shown in the table.'
                if d.get('multiple'):text+=' Multiple selections were permitted; percentages need not sum to 100%.'
                text+=' These findings describe recorded responses, not all registered farmers.'
            else:text='No disclosable positive responses are available for this question.'
            section((d.get('question') or k)+(' (multiple responses)' if d.get('multiple') else ''),['Response','Count','Valid responses','Percent'],rows,text)
    if kind=='farmers':
        fields=['farmer_name','county','region','assessment_status','crop_damage','current_practice_count','priority']
        section('Confidential farmer register',[k.replace('_',' ').title() for k in fields],[[f.get(k) if k!='crop_damage' or not f.get('damage_conflict') else 'Requires verification' for k in fields] for f in a['farmers']])
    if kind=='actions':section('Management actions',['Action','Officer','Due','Priority','Status','Notes'],[[r[k] for k in ('title','officer','due','priority','status','notes')] for r in actions()])
    reviews=[x for x in q['checks'] if x['status']=='Review']
    section('Quality and limitations',['Finding'],[[f'{len(reviews)} of {len(q["checks"])} automated checks require review.'],*[[x] for x in q.get('limitations',[]) if not donor],*[[x] for x in a.get('notes',[]) if not donor]])
    if not donor:section('Quality review findings',['Check','Detail'],[[x['title'],x['detail']] for x in (q['checks'] if kind=='quality' else reviews)])
    notes=['Synthetic test data only. Not actual SOFDI findings. Do not use for reporting.', 'Programme-wide snapshot; dashboard filters are not applied.', 'Reported changes and associations do not establish causal intervention effectiveness.', 'LRS 2026 harvesting-stage termite problems (16/45) are not directly comparable with SRS crop damage.']
    if donor:notes.append('Small cells and complementary cells below five are suppressed; review external reports before sharing.')
    if kind in ('comprehensive','executive'):
        notes += ['Historical context (programme narrative): The 2025 long rains provided a diagnostic phase with relatively low observable termite pressure; drier short rains enabled clearer observations. At the January 2026 MHAC review, farmers and technical staff redesigned trials around cover crops, residues, repellents and attractants. In LRS 2026, lemongrass feeding did not necessarily divert termites from the main crop, and an alternative homestead feeding site did not reduce house infestation. The SRS 2026 follow-up monitors application of the nine agreed practices under actual farm conditions.', 'Priorities: complete outstanding assessments, verify inconsistencies, examine implementation and seasonal conditions, and agree targeted support.']
    return {'title':'DEMONSTRATION ONLY - '+TITLES[kind],'audience':audience,'season':a['season'].upper().replace('_',' '),'source':a['source_last_updated'],'generated':now(),'blocks':blocks,'notes':notes,'narratives':narratives,'findings':findings}

def txt(x):return '' if x is None else str(x)

def visual_chart(m):
    # Only use the disclosure-checked report model, never private raw records.
    import matplotlib
    matplotlib.use('Agg')
    from matplotlib.figure import Figure
    from textwrap import fill
    rows=[r for r in m['blocks'][0][2] if isinstance(r[1],int) and isinstance(r[2],int) and 0<=r[1]<=r[2] and r[2]>0 and isinstance(r[3],str) and r[3].endswith('%')]
    if not rows:return None
    rows=rows[:6]; cols=min(3,len(rows)); nr=(len(rows)+cols-1)//cols
    fig=Figure(figsize=(7.2,2.45*nr),layout='constrained',facecolor='white')
    for i,(label,n,d,p) in enumerate(rows):
        ax=fig.add_subplot(nr,cols,i+1);ax.pie([n,d-n],startangle=90,counterclock=False,colors=['#d2a04c' if 'damage' in label.lower() and 'no ' not in label.lower() and 'reduced' not in label.lower() else '#28765c','#e2ebe5'],wedgeprops={'width':.25,'edgecolor':'white'});ax.text(0,.06,p,ha='center',va='center',fontsize=15,weight='bold',color='#244b37');ax.text(0,-.19,f'{n}/{d}',ha='center',fontsize=9,color='#52665b');ax.set_title(fill(label,24),fontsize=10,color='#244b37',pad=5)
    out=io.BytesIO();fig.savefig(out,format='png',dpi=200);out.seek(0);return out

def comparison_chart(headers,rows):
    from matplotlib.figure import Figure
    from textwrap import fill
    if headers==['Region','Assessed','Damage count','Valid responses','Damage percent']:
        entries=[(r[0],r[2],r[3]) for r in rows]
    elif headers==['Response','Count','Valid responses','Percent']:
        entries=[(r[0],r[1],r[2]) for r in rows]
    else:return None
    entries=[(str(l),n,d) for l,n,d in entries if isinstance(n,int) and isinstance(d,int) and d>0 and 0<=n<=d]
    if not 2<=len(entries)<=12:return None
    fig=Figure(figsize=(7.2,max(2.2,.36*len(entries)+.7)),layout='constrained');ax=fig.subplots();labels=[fill(l,28) for l,n,d in entries];vals=[100*n/d for l,n,d in entries];bars=ax.barh(labels,vals,color='#28765c',height=.58);ax.invert_yaxis();ax.set_xlim(0,132);ax.set_xticks([0,25,50,75,100]);ax.set_xlabel('Percent of eligible responses');ax.tick_params(labelsize=8);ax.spines[['top','right','left']].set_visible(False);ax.grid(axis='x',alpha=.15);ax.set_axisbelow(True)
    for bar,(_,n,d),v in zip(bars,entries,vals):ax.text(v+2,bar.get_y()+bar.get_height()/2,f'{n}/{d} ({v:.1f}%)',va='center',fontsize=8)
    out=io.BytesIO();fig.savefig(out,format='png',dpi=180);out.seek(0);return out

def native_visuals(w,m):
    from openpyxl.chart import DoughnutChart, BarChart, Reference
    from openpyxl.styles import Font, PatternFill
    s=w.create_sheet('Visual comparisons',1);s.column_dimensions['A'].width=42;s.column_dimensions['B'].width=18;s.column_dimensions['C'].width=18;s.column_dimensions['D'].width=18
    s.append(['Figure data (disclosed values only)']);s['A1'].font=Font(bold=True,color='244B37',size=14)
    pos=3
    for label,n,d,p in m['blocks'][0][2]:
        if not (isinstance(n,int) and isinstance(d,int) and 0<=n<=d and d>0):continue
        s.cell(pos,1,label);s.cell(pos+1,1,'Reported / achieved');s.cell(pos+1,2,n);s.cell(pos+2,1,'Other eligible');s.cell(pos+2,2,d-n)
        c=DoughnutChart();c.title=label;c.holeSize=70;c.add_data(Reference(s,min_col=2,min_row=pos+1,max_row=pos+2));c.set_categories(Reference(s,min_col=1,min_row=pos+1,max_row=pos+2));c.width=13;c.height=8;s.add_chart(c,f'E{pos}');pos+=17
    for name,headers,rows in m['blocks'][1:]:
        if headers!=['Response','Count','Valid responses','Percent']:continue
        valid=[r for r in rows if isinstance(r[1],int) and isinstance(r[2],int) and r[2]>0 and 0<=r[1]<=r[2]]
        if not 2<=len(valid)<=12:continue
        s.cell(pos,1,name);s.cell(pos+1,1,'Response');s.cell(pos+1,2,'Percent');s.cell(pos+1,3,'Count');s.cell(pos+1,4,'Denominator')
        for i,(l,n,d,p) in enumerate(valid,pos+2):
            c=s.cell(i,1,str(l));c.data_type='s';s.cell(i,2,n/d).number_format='0.0%';s.cell(i,3,n);s.cell(i,4,d)
        c=BarChart();c.type='bar';c.title=str(name)[:100];c.add_data(Reference(s,min_col=2,min_row=pos+1,max_row=pos+1+len(valid)),titles_from_data=True);c.set_categories(Reference(s,min_col=1,min_row=pos+2,max_row=pos+1+len(valid)));c.x_axis.scaling.max=1;c.x_axis.numFmt='0%';c.width=19;c.height=10;c.legend=None;s.add_chart(c,f'E{pos}');pos+=max(22,len(valid)+4)
        if pos>300:break


def make_report(m,fmt):
    out=io.BytesIO(); title='SOFDI | '+m['title']; subtitle=f"{m['season']} | {m['audience'].upper()} | Source: {m['source']} | Generated: {m['generated']}"
    logo=ROOT/'assets'/'sofdi-logo.png'
    chart=visual_chart(m)
    if fmt=='docx':
        from docx import Document
        from docx.shared import Inches, Pt, RGBColor
        d=Document(); normal=d.styles['Normal'];normal.font.name='Calibri';normal.font.size=Pt(10)
        if logo.is_file():d.add_picture(str(logo),width=Inches(0.9))
        d.add_heading(title,0);d.add_paragraph(subtitle)
        d.add_heading('Executive findings',1)
        for n in m['findings']:d.add_paragraph(n)
        if chart:
            d.add_picture(chart,width=Inches(6));d.add_paragraph('Figure 1. Key monitoring indicators; denominators differ by indicator. See the assessment table for counts.','Caption')
        for n in m['notes']:d.add_paragraph(n)
        for i,(name,headers,rows) in enumerate(m['blocks']):
            d.add_heading(name,2)
            if i and str(i) in m['narratives']:d.add_paragraph(m['narratives'][str(i)])
            extra=comparison_chart(headers,rows) if i else None
            if extra:
                d.add_picture(extra,width=Inches(5.8));d.add_paragraph(f'Figure {i+1}. {name}: counts and eligible denominators.','Caption')
            t=d.add_table(rows=1,cols=len(headers));t.style='Light Shading Accent 1'
            for c,v in zip(t.rows[0].cells,headers):c.text=txt(v)
            for row in rows:
                for c,v in zip(t.add_row().cells,row):c.text=txt(v)
        d.save(out)
    elif fmt=='xlsx':
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill, Alignment
        from openpyxl.utils import get_column_letter
        w=Workbook();s=w.active;s.title='Report';s.append([title]);s.append([subtitle]);s.append(['Executive findings'])
        for n in m['findings']:s.append([n])
        for n in m['notes']:s.append([n])
        narrative=w.create_sheet('Analytical narrative');narrative.append(['Section','Evidence and interpretation'])
        for i,(name,headers,rows) in enumerate(m['blocks'],1):
            if str(i-1) in m['narratives']:narrative.append([name,m['narratives'][str(i-1)]])
            s=w.create_sheet(f'{i:02d} '+re.sub(r'[\\/*?:\[\]]',' ',name)[:25]);s.append(headers)
            for row in rows:
                s.append([("'"+v if isinstance(v,str) and v.startswith(('=','+','-','@','\t','\r')) else v) for v in row])
            for c in s[1]:c.font=Font(bold=True,color='FFFFFF');c.fill=PatternFill('solid',fgColor='244B37')
            for j in range(1,len(headers)+1):s.column_dimensions[get_column_letter(j)].width= min(65,max(18,max(len(txt(s.cell(i,j).value)) for i in range(1,s.max_row+1))+2))
            for row in s.iter_rows():
                for c in row:c.alignment=Alignment(vertical='top',wrap_text=True)
            s.freeze_panes='A2';s.auto_filter.ref=s.dimensions
        native_visuals(w,m)
        w['Report'].column_dimensions['A'].width=100
        for row in w['Report'].iter_rows():
            for c in row:c.alignment=Alignment(wrap_text=True,vertical='top')
        narrative.column_dimensions['A'].width=42;narrative.column_dimensions['B'].width=105
        for row in narrative.iter_rows():
            for c in row:c.alignment=Alignment(wrap_text=True,vertical='top')
            narrative.row_dimensions[row[0].row].height=min(160,max(32,15*(len(txt(row[1].value))//95+2)))
        for row in w['Report'].iter_rows():
            w['Report'].row_dimensions[row[0].row].height=min(150,max(20,15*(len(txt(row[0].value))//95+2)))
        w.save(out)
    elif fmt=='pdf':
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4, landscape
        st=getSampleStyleSheet();story=[]
        def p(v,style='BodyText'):return Paragraph(escape(txt(v)),st[style])
        if logo.is_file():story.append(Image(str(logo),width=52,height=52))
        story += [p(title,'Title'),p(subtitle),Spacer(1,10)]+[p(n) for n in m['notes']]
        story.append(p('Executive findings','Heading1'));story.extend(p(n) for n in m['findings'])
        if chart:story.extend([Image(chart,width=420,height=420*2.45*(1 if len(m['blocks'][0][2])<=3 else 2)/7.2),p('Figure 1. Key monitoring indicators; denominators differ by indicator.')])
        for i,(name,headers,rows) in enumerate(m['blocks']):
            story.append(p(name,'Heading2'))
            if i and str(i) in m['narratives']:story.append(p(m['narratives'][str(i)]))
            extra=comparison_chart(headers,rows) if i else None
            if extra:
                from PIL import Image as PILImage
                with PILImage.open(extra) as im: ratio=im.height/im.width
                extra.seek(0);story.extend([Image(extra,width=410,height=410*ratio),p(f'Figure {i+1}. {name}: counts and eligible denominators.')])
            t=Table([[p(v) for v in headers]]+[[p(v) for v in r] for r in rows],colWidths=[750/len(headers)]*len(headers),repeatRows=1);t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#DCE9DF')),('VALIGN',(0,0),(-1,-1),'TOP'),('GRID',(0,0),(-1,-1),.3,colors.HexColor('#D0D8D0'))]));story.extend([t,Spacer(1,8)])
        def footer(c,d):c.setFont('Helvetica',9);c.drawString(36,20,'SOFDI | '+m['audience'].upper());c.drawRightString(805,20,str(d.page))
        SimpleDocTemplate(out,pagesize=landscape(A4),leftMargin=36,rightMargin=36,topMargin=36,bottomMargin=36).build(story,onFirstPage=footer,onLaterPages=footer)
    else:raise ValueError('Unsupported format.')
    return out.getvalue()

def handle(h,token,method):
    path=urlsplit(h.path).path
    if path not in ('/api/reporting/session','/api/reporting/actions','/api/reporting/download'):return False
    try:
        if method=='GET' and path=='/api/reporting/session':h.reply({'token':token,'types':TITLES});return True
        if method!='POST' or h.headers.get('Origin')!=__import__('os').environ.get('APP_ORIGIN','http://127.0.0.1:8000') or not secrets.compare_digest(h.headers.get('X-SOFDI-Token',''),token):h.send_error(403);return True
        length=int(h.headers.get('Content-Length','0'))
        if not 0<length<=16000:raise ValueError('Invalid request size.')
        p=json.loads(h.rfile.read(length))
        if path=='/api/reporting/actions':h.reply({'actions':save_action(p) if p.get('operation')=='save' else actions()});return True
        if path!='/api/reporting/download':h.send_error(405);return True
        kind=p.get('kind');fmt=p.get('format');m=report_model(kind,p.get('audience'));b=make_report(m,fmt)
        mime={'docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','pdf':'application/pdf'}[fmt]
        h.send_response(200);h.send_header('Content-Type',mime);h.send_header('Content-Disposition',f'attachment; filename="SOFDI_{kind}_{date.today()}.{fmt}"');h.send_header('Content-Length',str(len(b)));h.end_headers();h.wfile.write(b)
    except ValueError as e:h.reply({'error':str(e)},400)
    except Exception as e:h.reply({'error':'Report or action unavailable. Check dependencies and refresh status.'},500);print('Reporting error:',type(e).__name__,flush=True)
    return True