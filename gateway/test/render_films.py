"""Render the demo's synthetic spine films to PNG (test input only).
Usage: python render_films.py APP_HTML OUT_DIR"""
import sys, base64, json, os
from playwright.sync_api import sync_playwright
app, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = b.new_page()
    pg.goto('file://' + os.path.abspath(app))
    shots = pg.evaluate("""()=>{
      const c={region:'Cervical',radio:{pre:{rom:{'C5-C6':9}},'1y':{rom:{'C5-C6':8}}},levels:{'C5-C6':{tx:'adr'},'C6-C7':{tx:'fusion'}}};
      const r={};
      for(const tp of ['pre','1y']) for(const v of ['neutral','flexion','extension']){
        const cv=syntheticFilm(c,tp,v); r[tp+'_'+v]=cv.toDataURL('image/png'); }
      return r;}""")
    for k, d in shots.items():
        open(os.path.join(out, k + '.png'), 'wb').write(base64.b64decode(d.split(',')[1]))
    b.close()
print('rendered', len(shots))
