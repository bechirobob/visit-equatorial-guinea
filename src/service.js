const security={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'same-origin','x-robots-tag':'noindex, nofollow'};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:security});
const valid=(x,max=180)=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=max;
const uid=(r)=>r.headers.get('oai-authenticated-user-id');
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
const rows=async(db,sql,...params)=>(await q(db,sql,...params).all()).results;
const one=async(db,sql,...params)=>await q(db,sql,...params).first();
const audit=(db,role,action,id)=>q(db,'INSERT INTO audit(id,actor,action,entity) VALUES(?,?,?,?)',crypto.randomUUID(),role,action,id);
const publicOffers=async db=>rows(db,"SELECT id,operator,place,es,en,detail_es,detail_en FROM offers WHERE status='published' ORDER BY updated DESC");
const cat=['directions','transport','accommodation','visa','access','other'];
// Identity is supplied only by the authenticated hosting gateway. Future national
// hosting must verify its own OIDC session and strip caller-supplied identity headers.
const reviewPersonas={
 'provider-a':{role:'provider',operator:'provider-a',name:'Sample operator A'},
 'provider-b':{role:'provider',operator:'provider-b',name:'Sample operator B'},
 reviewer:{role:'reviewer',name:'Sample verification officer'},
 editor:{role:'editor',name:'Sample content editor'},
 director:{role:'director',name:'Sample director'},
 desk:{role:'desk',name:'Sample visitor desk officer'},
 coordinator:{role:'coordinator',name:'Sample digital coordinator'},
 campaigns:{role:'campaigns',name:'Sample campaigns officer'},
 finance:{role:'finance',name:'Sample statistics intake'},
 admin:{role:'admin',name:'Sample access administrator'},
 regional:{role:'regional',name:'Sample mainland coordinator',region:'mainland'}
};
const tokenHash=async token=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))).map(b=>b.toString(16).padStart(2,'0')).join('');
async function principal(req,env){
 const subject=uid(req);if(!subject)return null;
 const member=await one(env.DB,'SELECT * FROM staff_members WHERE subject=? AND active=1',subject);
 if(member)return {subject,role:member.role,operator:member.operator_id,region:member.region,name:member.display_name,rehearsal:false};
 if(subject!==(env.REVIEW_OWNER_ID||undefined))return null;
 const token=req.headers.get('cookie')?.match(/(?:^|;\s*)veg_review=([^;]+)/)?.[1];
 if(!token)return null;
 const session=await one(env.DB,'SELECT persona FROM review_sessions WHERE token_hash=? AND owner=? AND expires>?',await tokenHash(token),subject,Date.now());
 return session&&reviewPersonas[session.persona]?{...reviewPersonas[session.persona],subject:'review:'+session.persona,rehearsal:true,region:reviewPersonas[session.persona].region||null}:null;
}
async function api(req,env){
 const url=new URL(req.url), db=env.DB, owner=uid(req);
 if(!db)return reply({error:'Database unavailable'},503);
 const path=url.pathname;
 const actor=await principal(req,env), staffRole=actor?.role, providerRoles=staffRole==='provider'?[actor.operator]:[], effectiveRole=staffRole==='provider'?actor.operator:staffRole;
 const withinRegion=place=>!actor?.region||PLACES.find(p=>p.id===place)?.region===actor.region;
 const scoped=items=>items.filter(x=>withinRegion(x.place));
 if(req.method==='GET'){
  if(path==='/api/session')return reply({authenticated:!!owner,canReview:owner===(env.REVIEW_OWNER_ID||undefined),identity:actor?{subject:actor.subject,name:actor.name,role:actor.role,operator:actor.operator,region:actor.region,rehearsal:actor.rehearsal}:null});
  if(path==='/api/catalogue')return reply({places:PLACES,offers:await publicOffers(db),notes:await rows(db,"SELECT id,place,es,en,created,kind,source_url,source_note,reviewed_on,expires_on FROM destination_notes WHERE state='published' AND (expires_on IS NULL OR expires_on>=date('now')) ORDER BY created DESC")});
  if(!owner)return reply({error:'Sign in required'},401);
  if(path==='/api/trip')return reply({itinerary:JSON.parse((await one(db,'SELECT itinerary FROM trips WHERE owner=?',owner))?.itinerary||'[]')});
  if(path==='/api/work'){
   const role=effectiveRole;
   if(!actor)return reply({error:'Staff access has not been assigned'},403);
   if(!['provider','desk','reviewer','editor','director','regional','coordinator'].includes(staffRole))return reply({error:'This role has no catalogue operations access'},403);
   if(providerRoles.includes(role))return reply({offers:scoped(await rows(db,'SELECT * FROM offers WHERE operator=? ORDER BY updated DESC',role)),enquiries:await rows(db,'SELECT * FROM enquiries WHERE operator=? ORDER BY updated DESC',role)});
   if(role==='desk')return reply({desk:scoped(await rows(db,'SELECT category,place,created FROM desk ORDER BY created DESC LIMIT 40'))});
   const offerFilter=role==='reviewer'?"WHERE status='submitted'":role==='editor'?"WHERE status='verified'":'';
   return reply({notes:scoped(await rows(db,'SELECT * FROM destination_notes ORDER BY created DESC')),offers:scoped(await rows(db,'SELECT * FROM offers '+offerFilter+' ORDER BY updated DESC')),counts:scoped(await rows(db,'SELECT status,place FROM offers')).reduce((a,o)=>{let c=a.find(x=>x.status===o.status);if(c)c.n++;else a.push({status:o.status,n:1});return a},[]),enquiries:role==='director'&&!actor.region?await rows(db,'SELECT status,COUNT(*) AS n FROM enquiries GROUP BY status'):[],desk:role==='director'&&!actor.region?await rows(db,'SELECT category,COUNT(*) AS n FROM desk GROUP BY category'):[],audit:role==='director'&&!actor.region?await rows(db,'SELECT actor,action,entity,created FROM audit ORDER BY created DESC LIMIT 30'):[]});
  }
  return reply({error:'Not found'},404);
 }
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 // The private Site gateway authenticates callers; staff membership or an explicit owner test session authorizes protected operations.
 if(!owner)return reply({error:'Sign in required'},401);
 if(req.headers.get('origin')!==url.origin||!req.headers.get('content-type')?.includes('application/json'))return reply({error:'Invalid origin'},403);
 const bucket=Math.floor(Date.now()/60000);await q(db,'INSERT INTO request_windows(subject,bucket,count) VALUES(?,?,1) ON CONFLICT(subject,bucket) DO UPDATE SET count=count+1',owner,bucket).run();if((await one(db,'SELECT count FROM request_windows WHERE subject=? AND bucket=?',owner,bucket)).count>90)return reply({error:'Too many changes. Try again shortly.'},429);await q(db,'DELETE FROM request_windows WHERE bucket<?',bucket-2).run();
 const raw=await req.text();if(raw.length>10000)return reply({error:'Request too large'},413);
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'Invalid request'},400)}
 if(!b||typeof b!=='object'||Array.isArray(b))return reply({error:'Invalid request'},400);
 if(path==='/api/review-session'){
  if(owner!==(env.REVIEW_OWNER_ID||undefined))return reply({error:'Owner review access required'},403);
  const old=req.headers.get('cookie')?.match(/(?:^|;\s*)veg_review=([^;]+)/)?.[1];
  if(b.persona!=='logout'&&!Object.hasOwn(reviewPersonas,b.persona))return reply({error:'Unknown review persona'},400);
  if(old)await q(db,'DELETE FROM review_sessions WHERE token_hash=? AND owner=?',await tokenHash(old),owner).run();
  await q(db,'DELETE FROM review_sessions WHERE expires<=?',Date.now()).run();
  const token=b.persona==='logout'?'':crypto.randomUUID();
  if(token)await q(db,'INSERT INTO review_sessions(token_hash,owner,persona,expires) VALUES(?,?,?,?)',await tokenHash(token),owner,b.persona,Date.now()+1800000).run();
  return new Response(JSON.stringify({saved:true}),{headers:{...security,'set-cookie':'veg_review='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+(token?1800:0)}});
 }
 const role=effectiveRole,id=b.id;
 if(!['/api/trip','/api/enquiry'].includes(path)&&!actor)return reply({error:'Staff sign-in required'},403);
 if(b.role&&b.role!==role)return reply({error:'Requested role does not match this identity'},403);
 if(b.place&&!withinRegion(b.place))return reply({error:'Outside assigned region'},403);
 if(path==='/api/trip'){
  if(!Array.isArray(b.itinerary)||b.itinerary.length>24||b.itinerary.some(x=>!PLACES.some(p=>p.id===x.place)||!Number.isInteger(x.day)||x.day<1||x.day>14))return reply({error:'Invalid trip'},400);
  await q(db,'INSERT INTO trips(owner,itinerary) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET itinerary=excluded.itinerary,updated=CURRENT_TIMESTAMP',owner,JSON.stringify(b.itinerary)).run();
  return reply({saved:true});
 }
 if(path==='/api/offer'){
  if(!providerRoles.includes(role)||!PLACES.some(p=>p.id===b.place)||![b.es,b.en].every(x=>valid(x,100))||![b.detail_es,b.detail_en].every(x=>valid(x,800)))return reply({error:'Required sample details'},400);
  const ref=crypto.randomUUID();
  await db.batch([q(db,"INSERT INTO offers(id,operator,place,es,en,detail_es,detail_en,status,created_by) VALUES(?,?,?,?,?,?,?,'draft',?)",ref,role,b.place,b.es.trim(),b.en.trim(),b.detail_es.trim(),b.detail_en.trim(),actor.subject),audit(db,actor.subject,'draft',ref)]);
  return reply({id:ref},201);
 }
 if(path==='/api/change'){
  const transitions={submit:['provider','draft','submitted'],verify:['reviewer','submitted','verified'],publish:['editor','verified','published'],withdraw:['director','published','withdrawn']};
  const tr=transitions[b.action];
  if(!tr||!valid(id)||!(tr[0]==='provider'?providerRoles.includes(role):role===tr[0]))return reply({error:'Not allowed'},403);
  const old=await one(db,'SELECT status,operator,place,created_by,verified_by FROM offers WHERE id=?',id);
  if(old&&(!withinRegion(old.place)||(b.action==='verify'&&old.created_by===actor.subject)||(b.action==='publish'&&[old.created_by,old.verified_by].includes(actor.subject))))return reply({error:'Independent assigned reviewer required'},403);
  if(!old||old.status!==tr[1]||(tr[0]==='provider'&&old.operator!==role))return reply({error:'Not allowed or stale status'},409);
  // Conditional transition; audit only when the state changed.
  const transaction=await db.batch([q(db,"UPDATE offers SET status=?,verified_by=CASE WHEN ?='verified' THEN ? ELSE verified_by END,updated=CURRENT_TIMESTAMP WHERE id=? AND status=? AND operator=?",tr[2],tr[2],actor.subject,id,tr[1],old.operator),
   q(db,"INSERT INTO audit(id,actor,action,entity) SELECT ?,?,?,? WHERE changes()=1",crypto.randomUUID(),actor.subject,b.action,id)]);
  if(transaction[0].meta.changes!==1)return reply({error:'Concurrent update'},409);
  return reply({status:tr[2]});
 }
 if(path==='/api/enquiry'){
  if(!valid(b.nonce,100)||!valid(b.offer)||!['guide','availability','access','language'].includes(b.topic))return reply({error:'Invalid sample enquiry'},400);
  const prev=await one(db,'SELECT id,offer,topic FROM enquiries WHERE nonce=?',b.nonce);
  if(prev){if(prev.offer!==b.offer||prev.topic!==b.topic)return reply({error:'Retry conflict'},409);return reply({receipt:prev.id});}
  const offer=await one(db,"SELECT operator FROM offers WHERE id=? AND status='published'",b.offer);
  if(!offer)return reply({error:'Experience not available'},409);
  const ref=crypto.randomUUID();
  await db.batch([q(db,"INSERT INTO enquiries(id,nonce,offer,operator,topic,status) SELECT ?,?,?,?,?, 'received' WHERE EXISTS(SELECT 1 FROM offers WHERE id=? AND status='published') ON CONFLICT(nonce) DO NOTHING",ref,b.nonce,b.offer,offer.operator,b.topic,b.offer),q(db,"INSERT INTO audit(id,actor,action,entity) SELECT ?,?,?,? WHERE changes()=1",crypto.randomUUID(),'visitor','enquiry',ref)]);
  const read=await one(db,'SELECT id,offer,topic FROM enquiries WHERE nonce=?',b.nonce);
  if(!read||read.offer!==b.offer||read.topic!==b.topic)return reply({error:'Not available or retry conflict'},409);
  return reply({receipt:read.id});
 }
 if(path==='/api/answer'){
  if(!providerRoles.includes(role)||!valid(id)||!['answered','declined'].includes(b.status)||!['sample-confirm','sample-followup','sample-unavailable'].includes(b.response))return reply({error:'Invalid response'},400);
  const tx=await db.batch([q(db,"UPDATE enquiries SET status=?,response=?,updated=CURRENT_TIMESTAMP WHERE id=? AND operator=? AND status='received'",b.status,b.response,id,role),q(db,"INSERT INTO audit(id,actor,action,entity) SELECT ?,?,?,? WHERE changes()=1",crypto.randomUUID(),actor.subject,b.status,id)]);
  if(tx[0].meta.changes!==1)return reply({error:'No matching open enquiry'},409);
  return reply({answered:true});
 }
 if(path==='/api/note'){
  if(role!=='reviewer'||!PLACES.some(p=>p.id===b.place)||!valid(b.es,400)||!valid(b.en,400)||!valid(b.source_note,400))return reply({error:'Invalid sample note'},400);
  const kind=b.kind||'note';
  const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(Date.parse(x));
  if(!['note','advisory'].includes(kind))return reply({error:'Invalid note type'},400);
  if(kind==='advisory'&&(!valid(b.source_url,1000)||!/^https:\/\//.test(b.source_url)||!validDate(b.reviewed_on)||!validDate(b.expires_on)||b.reviewed_on>b.expires_on||b.reviewed_on>new Date().toISOString().slice(0,10)))return reply({error:'Source URL and valid review/expiry dates are required'},400);
  const ref=crypto.randomUUID();
  await db.batch([q(db,"INSERT INTO destination_notes(id,place,es,en,source_note,state,created_by,kind,source_url,reviewed_on,expires_on) VALUES(?,?,?,?,?,'submitted',?,?,?,?,?)",ref,b.place,b.es.trim(),b.en.trim(),b.source_note.trim(),actor.subject,kind,kind==='advisory'?b.source_url:null,kind==='advisory'?b.reviewed_on:null,kind==='advisory'?b.expires_on:null),audit(db,actor.subject,'note submitted',ref)]);
  return reply({id:ref},201);
 }
 if(path==='/api/note-change'){
  const tr=b.action==='publish'?['editor','submitted','published']:b.action==='withdraw'?['director','published','withdrawn']:null;
  if(!tr||role!==tr[0]||!valid(id))return reply({error:'Not allowed'},403);
  const note=await one(db,'SELECT place,created_by,expires_on FROM destination_notes WHERE id=?',id);
  if(note&&b.action==='publish'&&note.expires_on&&note.expires_on<new Date().toISOString().slice(0,10))return reply({error:'Advisory review has expired'},409);
  if(note&&(!withinRegion(note.place)||(b.action==='publish'&&note.created_by===actor.subject)))return reply({error:'Independent assigned editor required'},403);
  const tx=await db.batch([q(db,"UPDATE destination_notes SET state=? WHERE id=? AND state=?",tr[2],id,tr[1]),q(db,"INSERT INTO audit(id,actor,action,entity) SELECT ?,?,?,? WHERE changes()=1",crypto.randomUUID(),actor.subject,'note '+b.action,id)]);
  if(tx[0].meta.changes!==1)return reply({error:'Stale note state'},409);
  return reply({state:tr[2]});
 }
 if(path==='/api/desk'){
  if(role!=='desk'||!cat.includes(b.category)||!PLACES.some(p=>p.id===b.place))return reply({error:'Invalid anonymous support record'},400);
  const ref=crypto.randomUUID();await q(db,'INSERT INTO desk(id,category,place) VALUES(?,?,?)',ref,b.category,b.place).run();
  return reply({saved:true},201);
 }
 return reply({error:'Not found'},404);
}
export default {async fetch(req,env){try{let u=new URL(req.url),p=u.pathname;if(!p.startsWith('/api/')&&!['GET','HEAD'].includes(req.method))return reply({error:'Method not allowed'},405);if(p==='/robots.txt')return new Response('User-agent: *\nDisallow: /\n',{headers:{'content-type':'text/plain','x-robots-tag':'noindex, nofollow'}});if(p==='/sitemap.xml')return new Response(stagedSitemap(u.origin),{headers:{'content-type':'application/xml','x-robots-tag':'noindex, nofollow'}});if(p.startsWith('/api/completion/'))return await completionAPI(req,env);if(p==='/offline-sw.js')return new Response(OFFLINE_SW,{headers:{'content-type':'application/javascript','cache-control':'no-cache','service-worker-allowed':'/'}});if(p==='/offline-guide'||p==='/print-guide')return await guidePack(req,env);if(p.startsWith('/g/')){const id=p.slice(3);return PLACES.some(x=>x.id===id)?new Response(null,{status:302,headers:{location:'/places/'+id,'cache-control':'no-store','x-robots-tag':'noindex, nofollow'}}):new Response('Guide withdrawn or unavailable. Visit /explore for current information.',{status:410,headers:{'content-type':'text/plain','x-robots-tag':'noindex, nofollow'}})}if(p.startsWith('/api/programme/'))return await programmeAPI(req,env);if(p.startsWith('/api/'))return await api(req,env);if(req.method!=='GET'&&req.method!=='HEAD')return reply({error:'Method not allowed'},405);if(p==='/map.js')return new Response(MAP_JS,{headers:{'content-type':'application/javascript','cache-control':'public,max-age=86400'}});if(p==='/map.css')return new Response(MAP_CSS,{headers:{'content-type':'text/css','cache-control':'public,max-age=86400'}});if(p==='/style.css')return new Response(CSS,{headers:{'content-type':'text/css','cache-control':'no-cache'}});if(p==='/app.js')return new Response(APP,{headers:{'content-type':'application/javascript','cache-control':'no-cache'}});if(p.startsWith('/media/')){let k=p.slice(7).replace('.jpg','');if(!Object.hasOwn(MEDIA,k))return new Response('Not found',{status:404});return new Response(Uint8Array.from(atob(MEDIA[k]),c=>c.charCodeAt(0)),{headers:{'content-type':'image/jpeg','cache-control':'public,max-age=86400'}})}if(!(/^\/shared\/[a-z0-9-]{36}$/.test(p))&&!(p.startsWith('/places/')&&PLACES.some(x=>x.id===p.split('/')[2]))&&!['/','/explore','/trip','/guide','/operator','/getur','/desk','/credits','/review','/nature','/meet','/trade','/transport','/culture','/support','/media','/businesses','/regional','/operations','/intelligence','/cruise','/learning','/reporting','/press-kit'].includes(p))return new Response('Not found',{status:404});return new Response(pageDocument(u),{headers:{'content-type':'text/html;charset=utf-8','x-robots-tag':'noindex, nofollow','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'same-origin','content-security-policy':"default-src 'self'; img-src 'self' data:; script-src 'self'; style-src 'self'; font-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"}})}catch(e){return reply({error:'Service unavailable. Please retry.'},503)}}};

const htmlSafe=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function pageDocument(url){const lang=url.searchParams.get('lang')==='en'?'en':'es',p=PLACES.find(p=>url.pathname==='/places/'+p.id),labels={'/meet':['Reunirse en Guinea Ecuatorial','Meet in Equatorial Guinea'],'/trip':['Mi itinerario','My itinerary'],'/culture':['Cultura y agenda','Culture and calendar'],'/transport':['Información de transporte','Transport information'],'/trade':['Agencias y prensa','Travel trade and press'],'/explore':['Destinos de Guinea Ecuatorial','Equatorial Guinea destinations']},title=p?p.name+' · Visit Equatorial Guinea':labels[url.pathname]?.[lang==='en'?1:0]||'Visit Equatorial Guinea',description=p?p['detail_'+lang]:lang==='en'?'Discover Equatorial Guinea, prepare your itinerary and consult travel guidance.':'Descubre Guinea Ecuatorial, prepara tu itinerario y consulta información para viajar.',canonical=url.origin+url.pathname;return HTML.replace('<html lang="es">','<html lang="'+lang+'">').replace('<title>Visita Guinea Ecuatorial</title>','<title>'+htmlSafe(title)+'</title><meta name="description" content="'+htmlSafe(description)+'"><meta name="robots" content="noindex,nofollow"><link rel="canonical" href="'+htmlSafe(canonical)+'"><link rel="alternate" hreflang="es" href="'+htmlSafe(canonical)+'?lang=es"><link rel="alternate" hreflang="en" href="'+htmlSafe(canonical)+'?lang=en">')}
function stagedSitemap(origin){return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+['/','/explore','/guide','/nature','/meet','/culture','/transport','/trade',...PLACES.map(p=>'/places/'+p.id)].map(p=>'<url><loc>'+htmlSafe(origin+p)+'</loc></url>').join('')+'</urlset>'}
