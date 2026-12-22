import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,existsSync} from 'node:fs';
const places=JSON.parse(readFileSync('src/data.json'));
let preference=null,osReduced=false;
const c={URLSearchParams,location:{search:''},places,selected:'basile',region:'bioko',trip:[],filter:'',localStorage:{getItem:()=>preference},matchMedia:()=>({matches:osReduced}),document:{addEventListener(){}},safe:x=>String(x??''),lookup:id=>places.find(p=>p.id===id),imageCredit:()=>'<a href="/credits">Rights</a>',addPlaceButton:p=>'<button data-place="'+p.id+'">Add</button>',kind:x=>x,mapHTML:()=>'',filteredRows:()=>'',destinationReadingSource:()=>'<section id="visit-details">Advice</section>'};
c.regions=()=>[['bioko','Bioko'],['mainland','Mainland'],['islands','Islands']];c.regionName=id=>c.regions().find(x=>x[0]===id)?.[1];c.tr=(es,en)=>c.en?en:es;vm.createContext(c);vm.runInContext(readFileSync('src/visitor-app.js','utf8'),c);
for(const en of [true,false]){c.en=en;const home=c.home();for(const path of ['/culture','/nature','/trip','/guide','/transport','/support','/meet'])assert.ok(home.includes('href="'+path+'"'));for(const region of ['bioko','mainland','islands']){c.region=region;for(const p of places.filter(p=>p.region===region)){c.selected=p.id;const explore=c.explore(),guide=c.destinationPage();assert.ok(explore.includes('href="/places/'+p.id+'"'));assert.ok(guide.includes('id="visit-details"'));for(const html of [explore,guide])for(const m of html.matchAll(/src="\/media\/([^\"]+)"/g))assert.ok(existsSync('media/'+m[1].split('?')[0]),m[1]);if(!p.image)assert.ok(guide.includes(en?'rights clearance':'autorización'));}}}
assert.equal(c.motionReduced(),false);osReduced=true;assert.equal(c.motionReduced(),true);osReduced=false;preference='true';assert.equal(c.motionReduced(),true);
console.log('PASS integrated visitor: both languages, all destination guides/region choices, connected planning/support routes, real media files, honest missing imagery and OS/user reduced-motion preferences.');

// A restored destination drives the selected region and actual guide, in either locale.
c.location.search='?discover=elobey-chico';assert.match(c.home(),/data-scene="elobey-chico"/);assert.match(c.home(),/href="\/places\/elobey-chico"/);c.location.search='?discover=not-a-place';assert.doesNotThrow(()=>c.home());
// Keyboard movement starts at the focused button, even when it is not the selected button.
const handlers={};let chosen,focus;const k={...c,document:{addEventListener:(n,f)=>handlers[n]=f,querySelector:()=>({focus(){focus=true}})}};vm.createContext(k);vm.runInContext(readFileSync('src/visitor-app.js','utf8'),k);k.selectHomePlace=(id)=>chosen=id;const target={closest:s=>s==='[data-home-place]'?{dataset:{homePlace:'ureka'}}:null};let prevented=false;handlers.keydown({target,key:'ArrowRight',preventDefault(){prevented=true}});assert.equal(chosen,'malabo');assert.equal(prevented,true);handlers.keydown({target,key:'Home',preventDefault(){}});assert.equal(chosen,'basile');
console.log('PASS restored region/place route and focused-button keyboard movement.');
