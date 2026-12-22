// Isolated rehearsal harness only. Not imported into the Worker, no public endpoint.
// Callers pass an isolated SQLite database and an explicitly synthetic-only policy.
const scopes={shares:['shared_trips','created'],learning:['learning_attempts','created'],campaign:['campaign_counts','day']};
function policyOK(p){if(p?.mode!=='isolated-synthetic'||p.enabled!==true||!/^https:\/\//.test(p.purposeSource||''))throw Error('Disabled: explicit isolated purpose policy required')}
export function referral(db,policy,event,now=new Date()){
 policyOK(policy);if(Object.keys(event).some(k=>!['provider','campaign','source','landing','place','consent','synthetic'].includes(k))||event.synthetic!==true)throw Error('No identities or arbitrary event fields');
 if(event.consent!==true)return {recorded:false};
 if(!['direct','trade','fair','embassy','diaspora','press'].includes(event.source)||!['/meet','/trade','/explore','/culture','/cruise'].includes(event.landing))throw Error('Invalid attribution dimensions');
 const day=now.toISOString().slice(0,10),provider=db.prepare("SELECT * FROM programme_records WHERE id=? AND kind='provider' AND state='published' AND expires_on>=?").get(event.provider,day),campaign=db.prepare("SELECT * FROM programme_records WHERE id=? AND kind='campaign' AND state='published' AND expires_on>=?").get(event.campaign,day);
 if(!provider||!campaign)throw Error('Current reviewed provider and campaign required');
 const url=new URL(JSON.parse(provider.payload).business_url);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||!policy.allowedOrigins?.includes(url.origin))throw Error('Unapproved provider destination');
 if(!policy.places?.includes(event.place))throw Error('Unknown destination');
 db.prepare("INSERT INTO campaign_counts(day,campaign,source,landing,place,stage,n,synthetic) VALUES(?,?,?,?,?,'referral',1,1) ON CONFLICT(day,campaign,source,landing,place,stage) DO UPDATE SET n=n+1").run(day,event.campaign,event.source,event.landing,event.place);
 return {recorded:true,destination:url.href,synthetic:true}; // no network or redirect performed
}
export function retention(db,policy,{execute=false,now=new Date()}={}){
 policyOK(policy);const hold=new Set(policy.holdIds||[]),plan=[];
 for(const [scope,days] of Object.entries(policy.days||{})){
  if(!scopes[scope]||!Number.isInteger(days)||days<1||days>3650)throw Error('Invalid retention scope or days');
  const [table,date]=scopes[scope],cutoff=new Date(now.getTime()-days*86400000).toISOString().slice(0,10);
  const candidates=db.prepare(`SELECT rowid AS rid,* FROM ${table} WHERE synthetic=1 AND ${date}<?`).all(cutoff).filter(r=>!hold.has(r.id)&&!hold.has(scope+':'+r.rid));
  plan.push({scope,table,cutoff,rows:candidates.map(r=>r.rid)});
 }
 if(execute){if(policy.allowDeletion!==true)throw Error('Deletion not enabled');db.exec('BEGIN');try{for(const p of plan)for(const rid of p.rows)db.prepare(`DELETE FROM ${p.table} WHERE rowid=? AND synthetic=1`).run(rid);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}
 return {executed:execute,scope:'isolated synthetic only',counts:plan.map(p=>({scope:p.scope,cutoff:p.cutoff,count:p.rows.length})),preserved:'official observations, source history, staff, cases and audit are outside this rehearsal policy'};
}
