'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createHmac}=require('node:crypto'),fs=require('node:fs'),vm=require('node:vm');
const {validateLead,sign}=require('../lib/security');
const base={name:'Test Person',phone:'+91 9876543210',email:'test@example.com',volume:'50+',services:['Creative'],website:'',consent:true,requestId:'11111111-1111-4111-8111-111111111111'};
const secret='a'.repeat(64);
test('strict validation of types, boundaries, phone format and protected fields',()=>{
 assert.deepEqual(validateLead(base),base);
 for(const [key,value] of [['name',{x:1}],['name','a'.repeat(81)],['name','bad\nname'],['phone','abc9876543210'],['phone','123'],['email','invalid'],['consent','true'],['volume','999'],['services',['Admin']],['services',Array(4).fill('Creative')],['requestId','x'],['website','spam'],['role','admin']])assert.throws(()=>validateLead({...base,[key]:value}),key);
 assert.throws(()=>validateLead(null));
});
function receiver(){
 const rows=[],cache=new Map();let scans=0;
 const headings=['Submitted at','Full name','Phone','Email','Creatives per month','Services you need','Source','Submission ID','Consent'];
 const sheet={getLastRow:()=>rows.length+1,getLastColumn:()=>9,getRange:r=>r===1?{getValues:()=>[headings]}:{createTextFinder:id=>({matchEntireCell:()=>({findNext:()=>{scans++;return rows.find(r=>r[7]===id)||null;}})})},appendRow:r=>rows.push(r)};
 const c={console,PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='LEAD_SIGNING_SECRET'?secret:'mock'})},Utilities:{Charset:{UTF_8:'utf8'},computeHmacSha256Signature:(m,k)=>[...createHmac('sha256',k).update(m).digest()]},SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush(){}},CacheService:{getScriptCache:()=>({put:(k,v)=>cache.set(k,v),get:k=>cache.get(k)})},LockService:{getScriptLock:()=>({waitLock(){},hasLock:()=>true,releaseLock(){}})},ContentService:{MimeType:{JSON:'json'},createTextOutput:text=>({text,setMimeType(){return this;}})}};
 vm.createContext(c);vm.runInContext(fs.readFileSync('integrations/Hooksfly-Google-Sheets.gs','utf8'),c);
 return {c,rows,scans:()=>scans,post:p=>JSON.parse(c.doPost({postData:{contents:JSON.stringify(p)}}).text),envelope:(p,time=String(Date.now()))=>{const payload=JSON.stringify(p);return {payload,timestamp:time,signature:sign(payload,time,secret)};}};
}
test('receiver rejects unsigned, tampered, stale and malformed signed requests',()=>{
 const r=receiver(),e=r.envelope(base);
 for(const p of [base,{...e,payload:e.payload+' '},r.envelope(base,String(Date.now()-180000)),{...e,signature:'0'.repeat(64)},r.envelope({...base,phone:'abc9876543210'}),r.envelope({...base,name:{x:1}})])assert.equal(r.post(p).ok,false);
 assert.equal(r.rows.length,0);
});
test('receiver saves signed enquiries once, escapes formulas and disables public receipt scans',()=>{
 const r=receiver(),e=r.envelope({...base,name:'=1+1'});
 assert.equal(r.post(e).ok,true);assert.equal(r.post(e).ok,true);assert.equal(r.rows.length,1);assert.equal(r.rows[0][1],"'=1+1");
 const scans=r.scans();assert.equal(JSON.parse(r.c.doGet({parameter:{action:'status',requestId:base.requestId}}).text).ok,false);assert.equal(r.scans(),scans);
});
test('API rejects forbidden origin, bots, replay, wrong hostname, rate excess and failed receipt',async()=>{
 const previous={...process.env},original=global.fetch;
 Object.assign(process.env,{ALLOWED_ORIGINS:'https://example.com',TURNSTILE_SITE_KEY:'public',TURNSTILE_SECRET_KEY:'private',GOOGLE_SCRIPT_URL:'https://script.google.com/macros/s/mock/exec',LEAD_SIGNING_SECRET:secret,UPSTASH_REDIS_REST_URL:'https://mock.upstash.io',UPSTASH_REDIS_REST_TOKEN:'private'});
 const handler=require('../api/leads');let mode='ok',writes=0;
 global.fetch=async(url,options)=>{
  if(url.includes('upstash.io')){const cmd=JSON.parse(options.body);return {ok:true,json:async()=>({result:cmd[0]==='EVAL'?(mode==='limited'?999:1):(mode==='replay'?null:'OK')})};}
  if(url.includes('siteverify'))return {ok:true,json:async()=>({success:mode!=='bot',action:'lead',hostname:mode==='hostname'?'evil.test':'example.com'})};
  writes++;const e=JSON.parse(options.body);assert.equal(e.signature,sign(e.payload,e.timestamp,secret));
  return {ok:true,json:async()=>mode==='receipt'?{ok:false}:{ok:true,requestId:base.requestId}};
 };
 async function request(overrides={}){
  let code,body;const res={setHeader(){},status:n=>{code=n;return res;},json:v=>{body=v;return res;}};
  await handler({method:'POST',headers:{origin:'https://example.com','content-type':'application/json','x-vercel-forwarded-for':'192.0.2.1'},body:{...base,turnstileToken:'test'},...overrides},res);return {code,body};
 }
 try{
  assert.equal((await request()).code,200);assert.equal(writes,1);const before=writes;
  assert.equal((await request({headers:{origin:'https://evil.test'}})).code,403);
  assert.equal((await request({method:'DELETE'})).code,405);
  assert.equal((await request({body:{...base,phone:'abc9876543210',turnstileToken:'test'}})).code,400);
  for(const m of ['bot','hostname','replay']){mode=m;assert.equal((await request()).code,400,m);}
  mode='limited';assert.equal((await request()).code,429);assert.equal(writes,before);
  mode='receipt';assert.equal((await request()).code,503);
  mode='ok';delete process.env.UPSTASH_REDIS_REST_TOKEN;assert.equal((await request()).code,503);
 }finally{global.fetch=original;for(const k of Object.keys(process.env))if(!(k in previous))delete process.env[k];Object.assign(process.env,previous);}
});
