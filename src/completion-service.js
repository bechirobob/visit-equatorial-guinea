const campaignSources=['direct','trade','fair','embassy','diaspora','press'];
const campaignLandings=['/meet','/trade','/explore','/culture','/cruise'];
const planOK=x=>Array.isArray(x)&&x.length>0&&x.length<=24&&x.every(t=>t&&Object.keys(t).every(k=>['place','day'].includes(k))&&PLACES.some(p=>p.id===t.place)&&Number.isInteger(t.day)&&t.day>=1&&t.day<=14);
const learningModules=[
 {id:'access',es:'Preparar una visita responsable',en:'Prepare a responsible visit',source:'https://travel.gc.ca/destinations/equatorial-guinea',body_es:'Revisa la orientación oficial vigente y la ficha del destino. Una isla en el mapa no confirma un transporte disponible. Los permisos se confirman con la autoridad competente; esta plataforma no los expide. Annobón requiere especial atención al aviso vigente.',body_en:'Read current official advice and the destination guide. An island on a map does not confirm an available connection. Permissions must be confirmed with the competent authority; this platform does not issue them. Pay particular attention to current advice for Annobón.',questions:[{es:'¿Quién confirma los permisos?',en:'Who confirms permissions?',options_es:['La autoridad competente','El mapa de esta web'],options_en:['The competent authority','This website’s map'],answer:0},{es:'¿Un itinerario confirma transporte?',en:'Does an itinerary confirm transport?',options_es:['Sí','No; hay que confirmar el servicio'],options_en:['Yes','No; the service must be confirmed'],answer:1}]},
 {id:'referrals',es:'Información, derechos y referencias',en:'Information, rights and referrals',source:'https://minturismo.gob.gq/guinea-ecuatorial-te-invita-a-viajar-con-confianza-descubre-nuestras-agencias-de-viajes-autorizadas/',body_es:'Consulta la fuente ministerial y confirma la vigencia de cada proveedor. Una revisión comercial no sustituye la licencia oficial. Conserva autor, fuente y licencia al reutilizar fotografías. Las consultas no son reservas ni llegadas de turistas.',body_en:'Consult the ministry source and confirm each provider’s current status. Marketing review does not replace an official licence. Retain author, source and licence when reusing photography. Enquiries are neither reservations nor tourist arrivals.',questions:[{es:'¿Qué acredita una consulta?',en:'What does an enquiry establish?',options_es:['Una consulta recibida','Una reserva confirmada'],options_en:['An enquiry received','A confirmed reservation'],answer:0},{es:'¿Qué se conserva al reutilizar una fotografía?',en:'What must accompany a reused photograph?',options_es:['Solo el nombre del destino','Autor, fuente y condiciones de licencia'],options_en:['Only the destination name','Author, source and licence conditions'],answer:1}]}
];
async function completionAPI(req,env){
 const u=new URL(req.url),path=u.pathname,db=env.DB,subject=uid(req),actor=await principal(req,env),today=new Date().toISOString().slice(0,10);
 const can=roles=>actor&&roles.includes(actor.role),scope=r=>regionalAccess(actor,r);
 if(!subject)return reply({error:'Private review access required'},401);
 if(req.method==='GET'){
  if(path==='/api/completion/shared'){const r=await one(db,'SELECT itinerary,expires,revoked FROM shared_trips WHERE id=?',u.searchParams.get('id'));if(!r||r.revoked||r.expires<today)return reply({error:'This shared plan has expired or was withdrawn.'},410);return reply({itinerary:JSON.parse(r.itinerary),expires:r.expires,synthetic:true});}
  if(path==='/api/completion/shares')return reply({shares:await rows(db,'SELECT id,expires,revoked,created FROM shared_trips WHERE owner=? ORDER BY created DESC LIMIT 50',subject)});
  if(path==='/api/completion/learning')return reply({modules:[...learningModules,...await approvedLessons(db,today)].map(({questions,...m})=>({...m,reviewed:m.reviewed||'2026-12-22',questions:questions.map(({answer,...q})=>q)})),attempts:await rows(db,'SELECT module,score,total,created FROM learning_attempts WHERE owner=? ORDER BY created DESC LIMIT 30',subject)});
  if(path==='/api/completion/report'){
   if(!can(['coordinator','director','campaigns','regional','reviewer','finance','desk']))return reply({error:'Reporting access not assigned'},403);
   const records=(await rows(db,'SELECT id,kind,region,es,en,state,expires_on,payload,version FROM programme_records')).filter(r=>scope(r.region)).map(recordView);
   const cases=(await rows(db,'SELECT id,kind,region,state,assigned_to,created,updated,payload FROM service_cases')).filter(r=>scope(r.region));
   const visibleCampaigns=records.filter(r=>r.kind==='campaign').map(r=>r.id);
   return reply({records:can(['coordinator','director','campaigns','regional','reviewer'])?records:[],cases:can(['coordinator','director','regional','desk'])?cases.map(c=>({...c,payload:undefined})):[],counts:can(['coordinator','director','campaigns','finance'])?(await rows(db,'SELECT * FROM campaign_counts ORDER BY day DESC')).filter(r=>visibleCampaigns.includes(r.campaign)):[],outcomes:can(['coordinator','director','campaigns','finance','reviewer'])?(await rows(db,'SELECT * FROM campaign_outcomes ORDER BY created DESC')).filter(r=>scope(r.region)):[],enquiries:can(['coordinator','director','campaigns','finance'])?cases.filter(c=>{try{return visibleCampaigns.includes(JSON.parse(c.payload).campaign)}catch{return false}}).map(c=>({campaign:JSON.parse(c.payload).campaign,source:JSON.parse(c.payload).source||'direct',state:c.state,kind:c.kind})):[]});
  }
  return reply({error:'Not found'},404);
 }
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 if(req.headers.get('origin')!==u.origin||!req.headers.get('content-type')?.includes('application/json'))return reply({error:'Invalid origin'},403);
 const raw=await req.text();if(raw.length>9000)return reply({error:'Too large'},413);let b;try{b=JSON.parse(raw)}catch{return reply({error:'Invalid request'},400)}if(!b||typeof b!=='object'||Array.isArray(b))return reply({error:'Invalid request'},400);
 const bucket=Math.floor(Date.now()/60000);await q(db,'INSERT INTO request_windows(subject,bucket,count) VALUES(?,?,1) ON CONFLICT(subject,bucket) DO UPDATE SET count=count+1',subject,bucket).run();if((await one(db,'SELECT count FROM request_windows WHERE subject=? AND bucket=?',subject,bucket)).count>90)return reply({error:'Too many changes. Try again shortly.'},429);
 if(path==='/api/completion/share'){
  if(b.synthetic!==true||b.consent!==true||!planOK(b.itinerary)||!Number.isInteger(b.days)||b.days<1||b.days>30)return reply({error:'Confirm fictional, destination-only sharing and choose 1–30 days.'},400);
  const id=crypto.randomUUID(),expires=new Date(Date.now()+b.days*86400000).toISOString().slice(0,10);await q(db,'INSERT INTO shared_trips(id,owner,itinerary,expires,synthetic) VALUES(?,?,?,?,1)',id,subject,JSON.stringify(b.itinerary),expires).run();return reply({id,expires,url:'/shared/'+id},201);
 }
 if(path==='/api/completion/revoke-share'){const r=await q(db,'UPDATE shared_trips SET revoked=1 WHERE id=? AND owner=?',b.id,subject).run();return r.meta.changes?reply({revoked:true}):reply({error:'No owned plan'},404);}
 if(path==='/api/completion/count'){
  if(b.synthetic!==true||b.consent!==true||!campaignSources.includes(b.source)||!campaignLandings.includes(b.landing)||!['landing','referral'].includes(b.stage)||!(b.place===''||PLACES.some(p=>p.id===b.place)))return reply({error:'Invalid aggregate rehearsal event'},400);
  const c=await one(db,"SELECT id FROM programme_records WHERE id=? AND kind='campaign' AND state='published' AND expires_on>=?",b.campaign,today);if(!c)return reply({error:'Campaign unavailable'},409);
  await q(db,'INSERT INTO campaign_counts(day,campaign,source,landing,place,stage,synthetic,n) VALUES(?,?,?,?,?,?,1,1) ON CONFLICT(day,campaign,source,landing,place,stage) DO UPDATE SET n=n+1',today,b.campaign,b.source,b.landing,b.place,b.stage).run();return reply({counted:true});
 }
 if(path==='/api/completion/outcome'){
  if(!can(['coordinator','campaigns'])||!scope(b.region))return reply({error:'Outcome intake access required'},403);
  const c=await one(db,"SELECT region FROM programme_records WHERE id=? AND kind='campaign'",b.campaign);
  if(!c||!scope(c.region)||(c.region!=='national'&&b.region!==c.region)||b.synthetic!==true||!regionOK(b.region)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(b.period)||!['reported-attendees','reported-referrals','reported-participants'].includes(b.measure)||!Number.isInteger(b.value)||b.value<0||!httpsURL(b.evidence)||!valid(b.method,1000))return reply({error:'Provide fictional reported outcome, method and independent source'},400);
  const id=crypto.randomUUID();await q(db,'INSERT INTO campaign_outcomes(id,campaign,region,period,measure,value,evidence,method,created_by,synthetic) VALUES(?,?,?,?,?,?,?,?,?,1)',id,b.campaign,b.region,b.period,b.measure,b.value,b.evidence,b.method,actor.subject).run();return reply({id},201);
 }
 if(path==='/api/completion/outcome-review'){
  if(!can(['reviewer','director']))return reply({error:'Independent review required'},403);const r=await one(db,'SELECT * FROM campaign_outcomes WHERE id=?',b.id);if(!r||!scope(r.region))return reply({error:'No accessible outcome'},404);if(r.created_by===actor.subject)return reply({error:'Independent review required'},403);if(r.version!==b.version||!['validate','withdraw'].includes(b.action)||(b.action==='validate'?r.state!=='submitted':r.state!=='validated')||!valid(b.note,600))return reply({error:'Stale or invalid review'},409);
  const changed=await db.batch([q(db,'UPDATE campaign_outcomes SET state=?,checked_by=?,version=version+1 WHERE id=? AND version=?',b.action==='validate'?'validated':'withdrawn',actor.subject,r.id,r.version),q(db,'INSERT INTO audit(id,actor,action,entity) SELECT ?,?,?,? WHERE changes()=1',crypto.randomUUID(),actor.subject,'outcome '+b.action+': '+b.note,r.id)]);return changed[0].meta.changes?reply({saved:true}):reply({error:'Concurrent review'},409);
 }
 if(path==='/api/completion/learn'){
  const m=[...learningModules,...await approvedLessons(db,today)].find(m=>m.id===b.module);if(!m||b.synthetic!==true||!Array.isArray(b.answers)||b.answers.length!==m.questions.length||b.answers.some((x,i)=>!Number.isInteger(x)||x<0||x>=m.questions[i].options_en.length))return reply({error:'Complete the fictional learning exercise'},400);
  const score=b.answers.filter((x,i)=>x===m.questions[i].answer).length;await q(db,'INSERT INTO learning_attempts(id,owner,module,score,total,synthetic) VALUES(?,?,?,?,?,1)',crypto.randomUUID(),subject,m.id,score,m.questions.length).run();return reply({score,total:m.questions.length,certification:false},201);
 }
 return reply({error:'Not found'},404);
}

async function approvedLessons(db,today){return (await rows(db,"SELECT * FROM programme_records WHERE kind='training' AND state='published' AND expires_on>=?",today)).map(r=>({id:r.id+':'+r.version,es:r.es,en:r.en,source:r.source_url,body_es:r.body_es,body_en:r.body_en,reviewed:r.reviewed_on,questions:[]}));}
