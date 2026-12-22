import base64,json
from pathlib import Path
root=Path(__file__).resolve().parent.parent
src=root/'src'
places=json.load(open(src/'data.json'))
outlines=json.load(open(src/'outline.json'))
app=((src/'app.js').read_text().replace('// PROGRAMME_MODULE', (src/'programme-app.js').read_text()+'\n'+(src/'completion-app.js').read_text())).replace('// VISITOR_MODULE', (src/'visitor-app.js').read_text()).replace('__PLACES__',json.dumps(places,ensure_ascii=False)).replace('__OUTLINES__',json.dumps(outlines))
media={p.stem:base64.b64encode(p.read_bytes()).decode() for p in (root/'media').glob('*.jpg')}
assert {'ureka','malabo','corisco','monte'}<=set(media)
parts={"MAP_JS":'/* ' +(root/'vendor/leaflet/LICENSE').read_text()+' */\n'+(root/'vendor/leaflet/leaflet.js').read_text(),"MAP_CSS":(root/'vendor/leaflet/leaflet.css').read_text(),"PLACES":places,"OUTLINES":outlines,"GUIDE_QRS":json.loads((src/'guide-qrs.json').read_text()),"OFFLINE_SW":(src/'offline-sw.js').read_text(),"CSS":(src/'style.css').read_text()+'\n'+(src/'editorial.css').read_text()+'\n'+(src/'visual.css').read_text()+'\n'+(src/'visitor.css').read_text()+'\n/* '+(root/'fonts/YoungSerif-OFL.txt').read_text()+'\n'+(root/'fonts/WorkSans-OFL.txt').read_text()+' */'+'\n'+''.join('@font-face{font-family:'+name+';src:url(data:font/woff2;base64,'+base64.b64encode((root/'fonts'/file).read_bytes()).decode()+') format("woff2");font-display:swap;font-weight:'+weight+';}' for name,file,weight in [('Young','YoungSerif-Regular.woff2','400'),('Work','WorkSans-Regular.woff2','400'),('Work','WorkSans-Medium.woff2','500')]),"HTML":(src/'page.html').read_text(),"APP":app,"MEDIA":media}
out='\n'.join(f'const {k}={json.dumps(v,ensure_ascii=False)};' for k,v in parts.items())+'\n'+(src/'service.js').read_text()+'\n'+(src/'programme-service.js').read_text()+'\n'+(src/'completion-service.js').read_text()+'\n'+(src/'guide-pack.js').read_text()
(root/'worker').mkdir(exist_ok=True)
(root/'worker/index.js').write_text(out)
