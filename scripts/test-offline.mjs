import assert from 'node:assert/strict';import vm from 'node:vm';import{readFileSync}from'node:fs';
const events={},data=new Map(),messages=[];let online=true,valid=true,responded=false,promise;
const caches={async keys(){return['unrelated-cache','visit-eg-public-guide-v4',...data.keys()]},async delete(k){data.delete(k);return true},async open(k){if(!data.has(k))data.set(k,new Map());return{async put(url,r){data.get(k).set(url,r.clone())}}},async match(url){for(const c of data.values())if(c.has(url))return c.get(url).clone()}};
vm.runInNewContext(readFileSync('src/offline-sw.js','utf8'),{self:{addEventListener:(k,f)=>events[k]=f,skipWaiting(){},clients:{async claim(){}},location:{origin:'https://review.invalid'}},caches,fetch:async()=>{if(!online)throw Error('offline');return new Response('Public guide only',{headers:valid?{'x-visit-eg-pack':'public-facts'}:{}})},URL,Response});
async function message(v){events.message({data:v,waitUntil:p=>promise=p,source:{postMessage:m=>messages.push(m)}});await promise}
await message('save-guide');assert.equal(messages.at(-1).guideSaved,true);assert.deepEqual([...data.values()][0].keys().toArray(),['/offline-guide']);
online=false;events.fetch({request:new Request('https://review.invalid/offline-guide'),respondWith:p=>{responded=true;promise=p}});assert.equal(await(await promise).text(),'Public guide only');
for(const path of ['/api/session','/api/programme/cases','/operations','/shared/example']){responded=false;events.fetch({request:new Request('https://review.invalid'+path),respondWith:()=>responded=true});assert.equal(responded,false)}
await message('clear-guide');assert.equal(data.size,0);events.fetch({request:new Request('https://review.invalid/offline-guide'),respondWith:p=>promise=p});assert.equal((await promise).status,503);
online=true;valid=false;await message('save-guide');assert.equal(messages.at(-1).guideSaved,false);assert.equal(data.size,0);
// Execute the actual reduced-motion selection branch with observable hooks.
const app=readFileSync('src/app.js','utf8'),start=app.indexOf('function animateScene()'),end=app.indexOf('\nfunction setPlace',start);let renders=0,animations=0;
const svg={getAttribute:()=> '0 0 820 550',setAttribute(){animations++}};
vm.runInNewContext('let transition=null;'+readFileSync('src/visitor-app.js','utf8').split('\n').find(l=>l.startsWith('function motionReduced()'))+app.slice(start,end)+';animateScene()',{localStorage:{getItem:()=>null},$:()=>svg,render:()=>renders++,matchMedia:()=>({matches:true}),document:{startViewTransition(){animations++}},performance:{now:()=>0},requestAnimationFrame(){animations++}});assert.equal(renders,1);assert.equal(animations,0);
console.log('PASS: offline cache allowlist, failed-save/retry boundary, removal, uncached error, and actual reduced-motion selection branch. Browser server-stop recovery verified separately.');
