"""Password-protected synthetic demo. Not a production or live-data server."""
import os, base64, secrets, json, subprocess, sys, threading
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parent
WEB=(ROOT/'local_dashboard').resolve()
USER=os.environ.get('DASHBOARD_USER','')
PASSWORD=os.environ.get('DASHBOARD_PASSWORD','')
ORIGIN=os.environ.get('APP_ORIGIN') or ('https://'+os.environ['RENDER_EXTERNAL_HOSTNAME'] if os.environ.get('RENDER_EXTERNAL_HOSTNAME') else '')
if not USER or ':' in USER or len(PASSWORD)<16 or not ORIGIN.startswith('https://') and os.environ.get('LOCAL_DEMO')!='1':
    raise SystemExit('Set DASHBOARD_USER, DASHBOARD_PASSWORD (16+ characters), and HTTPS APP_ORIGIN or Render hostname.')
os.environ['APP_ORIGIN']=ORIGIN
TOKEN=secrets.token_urlsafe(32)
from reporting_backend import handle
LOCK=threading.Lock()
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(WEB),**kw)
    def log_message(self,*args):pass
    def end_headers(self):
        self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('X-Frame-Options','DENY');self.send_header('Referrer-Policy','no-referrer');super().end_headers()
    def reply(self,d,code=200):
        b=json.dumps(d).encode();self.send_response(code);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
    def allowed(self):
        if self.headers.get('Sec-Fetch-Site')=='cross-site':self.send_error(403);return False
        expected='Basic '+base64.b64encode((USER+':'+PASSWORD).encode()).decode()
        if not secrets.compare_digest(self.headers.get('Authorization','').encode(),expected.encode()):
            self.send_response(401);self.send_header('WWW-Authenticate','Basic realm="SOFDI demonstration"');self.end_headers();return False
        return True
    def list_directory(self,path):self.send_error(403);return None
    def static_ok(self):
        p=Path(self.translate_path(self.path)).resolve()
        if not p.is_relative_to(WEB):self.send_error(403);return False
        return True
    def do_HEAD(self):
        if urlsplit(self.path).path=='/healthz':self.send_response(200);self.end_headers();return
        if self.allowed() and self.static_ok():super().do_HEAD()
    def do_GET(self):
        path=urlsplit(self.path).path
        if path=='/healthz':self.reply({'status':'ok','mode':'demo'});return
        if not self.allowed():return
        if path=='/api/status':self.reply({'state':'Demo only','policy':'Disabled','next':None,'last':None,'result':0,'token':TOKEN});return
        if handle(self,TOKEN,'GET'):return
        if self.static_ok():super().do_GET()
    def do_POST(self):
        if not self.allowed():return
        if self.headers.get('Origin')!=ORIGIN:self.send_error(403);return
        if urlsplit(self.path).path=='/api/sync':self.reply({'error':'Live sync disabled in demonstration'},403);return
        if not LOCK.acquire(blocking=False):self.reply({'error':'Another report or action is processing. Retry.'},429);return
        try:
            if not handle(self,TOKEN,'POST'):self.send_error(404)
        finally:LOCK.release()
if __name__=='__main__':
    subprocess.run([sys.executable,str(ROOT/'demo_data.py')],check=True,cwd=ROOT)
    ThreadingHTTPServer(('0.0.0.0',int(os.environ.get('PORT','10000'))),Handler).serve_forever()
