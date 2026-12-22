// Programme domain: content publication, assigned cases and statistical evidence.
const recordKinds=['venue','route','provider','culture','event','conservation','media','itinerary','campaign','training','regional','readiness','action','translation'];
const caseKinds=['event','trade','support','complaint','lost-property','partnership','environment','correction','cruise'];
const metricDefs={'visa-applications':['applications','National online tourist visa applications; not approvals, arrivals, visitors or conversions.'],arrivals:['persons','Overnight visitors arriving in the stated geography; not web visits or enquiries.'],stay:['nights','Mean nights per overnight visitor in the stated reporting population.'],occupancy:['percent','Occupied room-nights divided by available room-nights, multiplied by 100.'],spending:['XAF','Visitor expenditure in XAF for the stated period and population.'],employment:['jobs','Reported tourism jobs; methodology must state jobs versus persons.'],satisfaction:['percent','Satisfied respondents divided by valid survey responses, multiplied by 100.']};
const calendarDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const httpsURL=x=>{try{return typeof x==='string'&&x.length<1500&&new URL(x).protocol==='https:'}catch{return false}};
const regionOK=x=>['bioko','mainland','islands','national'].includes(x);
const recordView=r=>({...r,payload:JSON.parse(r.payload)});
const regionalAccess=(a,r)=>!a?.region||a.region===r;
const editorRoles=['reviewer','editor','coordinator','director','campaigns','regional'];
const caseRoles=['desk','coordinator','director','regional'];
function validRecord(b){
 if(!recordKinds.includes(b.kind)||!regionOK(b.region)||![b.es,b.en].every(x=>valid(x,140))||![b.body_es,b.body_en].every(x=>valid(x,2200))||!httpsURL(b.source_url)||!calendarDate(b.reviewed_on)||!calendarDate(b.expires_on)||b.reviewed_on>b.expires_on||b.reviewed_on>new Date().toISOString().slice(0,10))return false;
 const p=b.payload;if(!p||typeof p!=='object'||Array.isArray(p)||JSON.stringify(p).length>3500)return false;
 const fields={venue:['capacity','rooms','facilities','accessibility','unknown'],route:['from','to','mode','availability','permit','accessibility'],provider:['category','licence_ref','licence_expiry','verification','follow_up','languages','specialties','accessibility','business_url'],culture:['community','consent','topic'],event:['date','end_date','organizer','status','city','category','venue','organizer_url'],conservation:['authority','access','closure','community_benefit'],media:['asset','author','licence','licence_url','rights','place'],itinerary:['stops','conditions'],campaign:['channel','audience','landing','start','end','status'],training:['audience','completion','material'],regional:['countries','status','conditions'],readiness:['place','guide','sanitation','terrain','signage','facilities','conservation','gaps','authority'],action:['authority','deadline','planned_budget','approved_budget','currency','evidence','status'],translation:['locale','record','translation','reviewer_note']};
 if(Object.keys(p).some(k=>!fields[b.kind].includes(k))||Object.values(p).some(v=>typeof v!=='string'||v.length>1000))return false;
 const rights={oyala:['Mehlauge','3.0'],sipopo:['Denis Barthel','3.0'],ureka:['Francesca Calisti','4.0'],malabo:['Denis Barthel','3.0'],monte:['Mehlauge','4.0'],corisco:['Bioko Islander','3.0']};
 if(b.kind==='media'&&(!rights[p.asset]||p.author!==rights[p.asset][0]||p.licence_url!=='https://creativecommons.org/licenses/by-sa/'+rights[p.asset][1]+'/'||p.rights!=='cleared'))return false;
 if(b.kind==='route'&&!['unconfirmed','confirmed','closed'].includes(p.availability))return false;
 if(b.kind==='provider'&&(!calendarDate(p.licence_expiry)||!['pending','checked'].includes(p.verification)||!httpsURL(p.business_url)||!valid(p.licence_ref,300)||b.expires_on>p.licence_expiry))return false;
 if(b.kind==='event'&&(!calendarDate(p.date)||(p.end_date&&(!calendarDate(p.end_date)||p.end_date<p.date))||!httpsURL(p.organizer_url)||!valid(p.venue,300)||!valid(p.city,140)||!valid(p.category,140)||!['provisional','confirmed','cancelled'].includes(p.status)))return false;
 if(b.kind==='campaign'&&(!/^\/(?!\/)[a-z0-9/?=&-]*$/i.test(p.landing||'')||p.status!=='draft'))return false;
 if(b.kind==='readiness'&&!PLACES.some(v=>v.id===p.place&&v.region===b.region))return false;
 if(b.kind==='action'&&(!calendarDate(p.deadline)||!['planned','in-progress','blocked','complete'].includes(p.status)||!['XAF','USD','EUR'].includes(p.currency)||![p.planned_budget,p.approved_budget].every(v=>v==='unknown'||/^\d+(\.\d{1,2})?$/.test(v))))return false;
 if(b.kind==='action'&&p.approved_budget!=='unknown'&&Number(p.approved_budget)>0&&!httpsURL(p.evidence))return false;
 if(b.kind==='translation'&&(!['es','en','fr','pt','zh-Hans','ru'].includes(p.locale)||!valid(p.translation,1000)||!valid(p.record,180)))return false;
 if(b.kind==='itinerary'&&(!p.stops||p.stops.split(',').some(id=>!PLACES.some(v=>v.id===id.trim()))))return false;
 return true;
}
async function programmeAPI(req,env){
 const db=env.DB,url=new URL(req.url),path=url.pathname,a=await principal(req,env),subject=uid(req),today=new Date().toISOString().slice(0,10);
 if(!db)return reply({error:'Database unavailable'},503);
 const allowed=(roles,r)=>a&&roles.includes(a.role)&&(!r||regionalAccess(a,r));
 if(req.method==='GET'){
  if(path==='/api/programme/catalogue')return reply({records:(await rows(db,"SELECT id,kind,region,es,en,body_es,body_en,source_url,reviewed_on,expires_on,payload,version FROM programme_records WHERE state='published' AND expires_on>=? AND kind NOT IN ('readiness','action','translation','campaign','training') ORDER BY kind,es",today)).map(recordView),metrics:metricDefs});
  if(!subject)return reply({error:'Sign in required'},401);
  if(path==='/api/programme/cases'){
   const staff=allowed(caseRoles), list=staff?await rows(db,'SELECT * FROM service_cases ORDER BY updated DESC LIMIT 200'):await rows(db,'SELECT * FROM service_cases WHERE owner=? ORDER BY updated DESC LIMIT 100',subject);
   const visible=list.filter(c=>!staff||regionalAccess(a,c.region));
   const events=await rows(db,'SELECT * FROM case_events ORDER BY created DESC LIMIT 1000');
   return reply({cases:visible.map(c=>staff?({...c,payload:JSON.parse(c.payload),events:events.filter(e=>e.case_id===c.id)}):({id:c.id,kind:c.kind,region:c.region,brief:c.brief,state:c.state,payload:JSON.parse(c.payload),events:events.filter(e=>e.case_id===c.id&&['received','resolve','close'].includes(e.action)).map(e=>({created:e.created,action:e.action,note:e.action==='received'?'Fictional case received':e.action==='resolve'?'Case resolved; outcome reviewed by staff':'Case closed after review'}))}))});
  }
  if(path==='/api/programme/work'){
   if(!allowed([...editorRoles,...caseRoles,'finance','admin','regional']))return reply({error:'Assigned staff access required'},403);
   return reply({records:allowed(editorRoles)?(await rows(db,'SELECT * FROM programme_records ORDER BY updated DESC LIMIT 300')).filter(r=>regionalAccess(a,r.region)).map(recordView):[],observations:allowed(['coordinator','reviewer','director','finance'])?[...(await rows(db,'SELECT * FROM tourism_observations ORDER BY period DESC LIMIT 300')),...(env.LOCAL_PUBLIC_STATS==='true'&&env.REVIEW_OWNER_ID?await rows(db,'SELECT * FROM official_tourism_observations ORDER BY period DESC LIMIT 300'):[])].filter(r=>regionalAccess(a,r.region)):[],staff:allowed(['admin'])?await rows(db,'SELECT subject,display_name,role,operator_id,region,active FROM staff_members ORDER BY display_name'):[],metrics:metricDefs,assignees:allowed(['coordinator','director'])?(a.rehearsal?Object.entries(reviewPersonas).filter(([k,v])=>caseRoles.includes(v.role)).map(([k,v])=>({subject:'review:'+k,name:v.name,region:v.region||null})):(await rows(db,"SELECT subject,display_name AS name,region FROM staff_members WHERE active=1 AND role IN ('desk','coordinator','director','regional')")).filter(m=>!a.region||!m.region||m.region===a.region)):[]});
  }
  if(path==='/api/programme/history'){
   if(!allowed(editorRoles))return reply({error:'Staff access required'},403);
   const rec=await one(db,'SELECT region FROM programme_records WHERE id=?',url.searchParams.get('id'));
   if(!rec||!regionalAccess(a,rec.region))return reply({error:'No accessible record'},404);
   return reply({history:await rows(db,'SELECT actor,action,version,created,snapshot FROM programme_history WHERE record_id=? ORDER BY version DESC',url.searchParams.get('id'))});
  }
  return reply({error:'Not found'},404);
 }
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 if(!subject)return reply({error:'Sign in required'},401);
 if(req.headers.get('origin')!==url.origin||!req.headers.get('content-type')?.includes('application/json'))return reply({error:'Invalid origin'},403);
 const raw=await req.text();if(raw.length>14000)return reply({error:'Request too large'},413);
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'Invalid request'},400)}
 if(!b||typeof b!=='object'||Array.isArray(b))return reply({error:'Invalid request'},400);
 // Fixed short window protects private mutation endpoints; deployment gateway must also rate-limit public traffic.
 const bucket=Math.floor(Date.now()/60000);
 await q(db,'INSERT INTO request_windows(subject,bucket,count) VALUES(?,?,1) ON CONFLICT(subject,bucket) DO UPDATE SET count=count+1',subject,bucket).run();
 if((await one(db,'SELECT count FROM request_windows WHERE subject=? AND bucket=?',subject,bucket)).count>90)return reply({error:'Too many changes. Try again shortly.'},429);
 await q(db,'DELETE FROM request_windows WHERE bucket<?',bucket-2).run();
 if(path==='/api/programme/record'){
  if(!allowed(['coordinator','campaigns','regional'],b.region))return reply({error:'Content preparation access required'},403);
  if(!validRecord(b))return reply({error:'Check bilingual content, source, dates and type-specific details'},400);
  if(a.role==='campaigns'&&!['media','campaign','training'].includes(b.kind))return reply({error:'Outside campaign scope'},403);
  const id=b.id||crypto.randomUUID(),old=b.id?await one(db,'SELECT * FROM programme_records WHERE id=?',b.id):null;
  if(b.id&&(!old||!regionalAccess(a,old.region)))return reply({error:'No accessible record'},404);
  if(old&&(!['draft','returned'].includes(old.state)||old.version!==b.version||old.created_by!==a.subject))return reply({error:'Record changed or is not your editable draft'},409);
  const args=[b.kind,b.region,b.es.trim(),b.en.trim(),b.body_es.trim(),b.body_en.trim(),b.source_url,b.reviewed_on,b.expires_on,JSON.stringify(b.payload)];
  if(old){const changed=await q(db,"UPDATE programme_records SET kind=?,region=?,es=?,en=?,body_es=?,body_en=?,source_url=?,reviewed_on=?,expires_on=?,payload=?,state='draft',version=version+1,updated=CURRENT_TIMESTAMP WHERE id=? AND version=?",...args,id,b.version).run();if(changed.meta.changes!==1)return reply({error:'Concurrent change; reload'},409);}
  else await q(db,'INSERT INTO programme_records(kind,region,es,en,body_es,body_en,source_url,reviewed_on,expires_on,payload,id,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',...args,id,a.subject).run();
  return reply({id},old?200:201);
 }
 if(path==='/api/programme/record-change'){
  const r=await one(db,'SELECT * FROM programme_records WHERE id=?',b.id);
  if(!r||!regionalAccess(a,r.region))return reply({error:'No accessible record'},404);
  const rules={submit:[['coordinator','campaigns','regional'],['draft','returned'],'submitted'],verify:[['reviewer'],['submitted'],'verified'],publish:[['editor'],['verified'],'published'],return:[['reviewer','editor'],['submitted','verified'],'returned'],withdraw:[['director'],['published'],'withdrawn'],revise:[['coordinator','campaigns','regional'],['published','withdrawn'],'draft']};
  const rule=rules[b.action];if(!rule||!allowed(rule[0],r.region))return reply({error:'Not allowed'},403);
  if(!rule[1].includes(r.state)||r.version!==b.version)return reply({error:'Stale record; reload before changing it'},409);
  if(['verify','publish'].includes(b.action)&&(a.subject===r.created_by||(b.action==='publish'&&a.subject===r.checked_by)))return reply({error:'Independent approval required'},403);
  if(b.action==='submit'&&r.created_by!==a.subject)return reply({error:'Only the author may submit'},403);
  if(a.role==='campaigns'&&!['media','campaign','training'].includes(r.kind))return reply({error:'Outside campaign scope'},403);
  if(b.action==='verify'&&r.kind==='provider'&&JSON.parse(r.payload).verification!=='checked')return reply({error:'Complete the external licence evidence check before verification'},409);
  if(['verify','publish'].includes(b.action)&&r.expires_on<today)return reply({error:'Source review has expired'},409);
  if(!valid(b.note,600))return reply({error:'Record the reason for this decision'},400);
  const tx=await db.batch([q(db,'UPDATE programme_records SET state=?,checked_by=?,created_by=?,version=version+1,updated=CURRENT_TIMESTAMP WHERE id=? AND version=?',rule[2],b.action==='revise'?null:b.action==='verify'?a.subject:r.checked_by,b.action==='revise'?a.subject:r.created_by,r.id,r.version),q(db,'INSERT INTO programme_history(id,record_id,version,snapshot,actor,action) SELECT ?,?,?,?,?,? WHERE changes()=1',crypto.randomUUID(),r.id,r.version,JSON.stringify({...r,decision:b.note}),a.subject,b.action)]);
  if(tx[0].meta.changes!==1)return reply({error:'Concurrent change; reload'},409);
  return reply({state:rule[2]});
 }
 if(path==='/api/programme/case'){
  if(b.synthetic!==true||!caseKinds.includes(b.kind)||!regionOK(b.region)||!valid(b.brief,1200)||!valid(b.nonce,100))return reply({error:'Use a fictional brief, category and region; no personal data'},400);
  const p=b.payload||{};if(typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['date','delegates','needs','stops','campaign','source','landing','source_url','rights'].includes(k))||Object.values(p).some(v=>typeof v!=='string'||v.length>800))return reply({error:'Invalid planning fields'},400);
  if(p.date&&!calendarDate(p.date))return reply({error:'Invalid event date'},400);
  if(p.delegates&&(!/^\d+$/.test(p.delegates)||Number(p.delegates)<1||Number(p.delegates)>100000))return reply({error:'Invalid delegate count'},400);
  if(b.record_id&&!await one(db,"SELECT id FROM programme_records WHERE id=? AND state='published' AND expires_on>=?",b.record_id,today))return reply({error:'Selected information is no longer current'},409);
  if(p.campaign&&(!campaignSources.includes(p.source)||!campaignLandings.includes(p.landing)||!await one(db,"SELECT id FROM programme_records WHERE id=? AND kind='campaign' AND state='published' AND expires_on>=?",p.campaign,today)))return reply({error:'Attribution requires a current campaign and known source/landing'},400);
  if(b.kind==='correction'&&(!httpsURL(p.source_url)||!['factual-correction','own-material-permission'].includes(p.rights)))return reply({error:'Provide a public source and contribution rights basis'},400);
  const old=await one(db,'SELECT * FROM service_cases WHERE owner=? AND nonce=?',subject,b.nonce);if(old){if(old.kind!==b.kind||old.region!==b.region||old.brief!==b.brief||old.record_id!==(b.record_id||null)||old.payload!==JSON.stringify(p))return reply({error:'Request reference already used for different details'},409);return reply({id:old.id,reused:true});}
  const id=crypto.randomUUID();await db.batch([q(db,'INSERT INTO service_cases(id,nonce,owner,kind,region,record_id,brief,payload) VALUES(?,?,?,?,?,?,?,?)',id,b.nonce,subject,b.kind,b.region,b.record_id||null,b.brief,JSON.stringify(p)),q(db,'INSERT INTO case_events(id,case_id,actor,action,note) VALUES(?,?,?,?,?)',crypto.randomUUID(),id,subject,'received','Fictional case received')]);return reply({id},201);
 }
 if(path==='/api/programme/case-change'){
  if(!allowed(caseRoles))return reply({error:'Case management access required'},403);
  const c=await one(db,'SELECT * FROM service_cases WHERE id=?',b.id);
  if(!c||!regionalAccess(a,c.region))return reply({error:'No accessible case'},404);
  if(c.version!==b.version)return reply({error:'Case changed; reload'},409);
  if(!valid(b.note,800))return reply({error:'Add a decision or outcome note'},400);
  let next=c.state,assignee=c.assigned_to;
  if(b.action==='assign'){
   if(!allowed(['coordinator','director'])||c.state==='closed')return reply({error:'Assignment not permitted'},403);
   const target=await one(db,'SELECT * FROM staff_members WHERE subject=? AND active=1',b.assigned_to);
   const persona=a.rehearsal&&b.assigned_to?.startsWith('review:')?reviewPersonas[b.assigned_to.slice(7)]:null;
   const member=target||persona;if(!member||!caseRoles.includes(member.role)||(member.region&&member.region!==c.region))return reply({error:'Choose active staff with access to this region'},400);
   assignee=b.assigned_to;next='assigned';
  }else{
   if(c.assigned_to!==a.subject&&a.role!=='director')return reply({error:'Only assigned staff or director may act'},403);
   const moves={start:[['assigned'],'in-progress'],escalate:[['assigned','in-progress'],'escalated'],resolve:[['in-progress','escalated'],'resolved'],close:[['resolved'],'closed'],reopen:[['closed','resolved'],'assigned']};
   const m=moves[b.action];if(!m||!m[0].includes(c.state))return reply({error:'Invalid case transition'},409);next=m[1];
   if(b.action==='close'&&a.role!=='director')return reply({error:'Director closes resolved cases'},403);
  }
  const tx=await db.batch([q(db,'UPDATE service_cases SET state=?,assigned_to=?,resolution=?,version=version+1,updated=CURRENT_TIMESTAMP WHERE id=? AND version=?',next,assignee,['resolve','close'].includes(b.action)?b.note:c.resolution,c.id,c.version),q(db,'INSERT INTO case_events(id,case_id,actor,action,note) SELECT ?,?,?,?,? WHERE changes()=1',crypto.randomUUID(),c.id,a.subject,b.action,b.note)]);
  if(tx[0].meta.changes!==1)return reply({error:'Concurrent change; reload'},409);return reply({state:next});
 }
 if(path==='/api/programme/observation'){
  if(!allowed(['coordinator','finance'],b.region))return reply({error:'Statistics intake access required'},403);
  if(b.synthetic===false){
   if(env.LOCAL_PUBLIC_STATS!=='true'||!env.REVIEW_OWNER_ID)return reply({error:'Official-source intake is disabled outside the isolated rehearsal'},403);
   const series={'2024':[246,203,232,258,205,273,262,272,290,825,658,282],'2025':[279,299,301,275,285,398,435,333,342,449,441,413]},period=/^(2024|2025)-(0[1-9]|1[0-2])$/.exec(b.period||'');
   if(b.metric!=='visa-applications'||b.region!=='national'||b.source_class!=='official'||b.source!=='https://inege.org/wp-content/uploads/2026/12/Guinea_Ecuatorial_en_Cifras_2026.pdf#page=75'||!period||b.value!==series[period[1]][Number(period[2])-1]||b.coverage!==null||b.denominator!==null||b.definition!=='INEGE 2026, Table 46, printed p64 / PDF p75; source MTIT. National online tourist visa applications, not approvals, arrivals, visitors or conversions. Coverage and regional breakdown not supplied.')return reply({error:'Preserve exact source, metric, national geography, monthly value and unknown coverage'},400);
   if(await one(db,'SELECT id FROM official_tourism_observations WHERE metric=? AND period=? AND region=? AND source=?',b.metric,b.period,b.region,b.source))return reply({error:'Official source/period already staged'},409);
   const id='official-'+crypto.randomUUID();await q(db,'INSERT INTO official_tourism_observations(id,metric,period,region,value,source,definition,created_by) VALUES(?,?,?,?,?,?,?,?)',id,b.metric,b.period,b.region,b.value,b.source,b.definition,a.subject).run();return reply({id},201);
  }
  if(b.metric==='visa-applications')return reply({error:'Use the separately gated official historical intake'},400);
  if(!metricDefs[b.metric]||!regionOK(b.region)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(b.period)||!Number.isFinite(b.value)||b.value<0||!Number.isFinite(b.coverage)||b.coverage<=0||b.coverage>100||!valid(b.source,500)||!valid(b.definition,1000)||!['official','partner','survey'].includes(b.source_class)||b.synthetic!==true)return reply({error:'Provide valid sample aggregate, population, source and coverage'},400);
  if(b.denominator!==undefined&&b.denominator!==null&&(!Number.isFinite(b.denominator)||b.denominator<=0))return reply({error:'Denominator must be positive when supplied'},400);
  if(['occupancy','satisfaction'].includes(b.metric)&&(b.value>100||!Number.isFinite(b.denominator)||b.denominator<=0))return reply({error:'Percentage requires a positive denominator and a value from 0 to 100'},400);
  const prior=await one(db,'SELECT id FROM tourism_observations WHERE metric=? AND period=? AND region=? AND source=? AND synthetic=1',b.metric,b.period,b.region,b.source);if(prior)return reply({error:'Duplicate source/period/metric; withdraw and correct through review'},409);
  const id=crypto.randomUUID();await q(db,'INSERT INTO tourism_observations(id,metric,period,region,value,denominator,coverage,source,definition,source_class,synthetic,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,1,?)',id,b.metric,b.period,b.region,b.value,b.denominator||null,b.coverage,b.source,b.definition,b.source_class,a.subject).run();return reply({id},201);
 }
 if(path==='/api/programme/observation-change'){
  if(!allowed(['reviewer','director']))return reply({error:'Independent statistical review required'},403);
  const official=typeof b.id==='string'&&b.id.startsWith('official-');if(official&&(env.LOCAL_PUBLIC_STATS!=='true'||!env.REVIEW_OWNER_ID))return reply({error:'Official-source rehearsal disabled'},403);const table=official?'official_tourism_observations':'tourism_observations';
  const o=await one(db,'SELECT * FROM '+table+' WHERE id=?',b.id);if(!o||!regionalAccess(a,o.region))return reply({error:'No accessible observation'},404);
  if(o.created_by===a.subject)return reply({error:'Independent reviewer required'},403);
  const next=b.action==='validate'&&o.state==='submitted'?'validated':b.action==='withdraw'&&o.state==='validated'?'withdrawn':null;
  if(!next||o.version!==b.version||!valid(b.note,600))return reply({error:'Check state, revision and review note'},409);
  const tx=await db.batch([q(db,'UPDATE '+table+' SET state=?,checked_by=?,version=version+1 WHERE id=? AND version=?',next,a.subject,o.id,o.version),audit(db,a.subject,'observation '+next,o.id)]);if(tx[0].meta.changes!==1)return reply({error:'Concurrent change'},409);return reply({state:next});
 }
 if(path==='/api/programme/revoke'){
  if(!allowed(['admin'])||!valid(b.subject)||b.subject===a.subject)return reply({error:'Administrator may revoke another staff member'},403);
  const tx=await db.batch([q(db,'UPDATE staff_members SET active=0 WHERE subject=? AND active=1',b.subject),audit(db,a.subject,'revoke staff',b.subject)]);return reply({revoked:tx[0].meta.changes===1});
 }
 return reply({error:'Not found'},404);
}
