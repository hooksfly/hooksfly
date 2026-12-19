'use strict';
const http=require('node:http');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs');
const {performance}=require('node:perf_hooks');
const {createMockServer}=require('./mock-server.cjs');
const fixture=createMockServer();
const agent=new http.Agent({keepAlive:true,maxSockets:200});
let port;
async function request(route, user, payload) {
 const start=performance.now();
 return new Promise((resolve,reject)=>{
  const body=payload?JSON.stringify(payload):null;
  const req=http.request({hostname:'127.0.0.1',port,path:route,method:body?'POST':'GET',agent,
   headers:{Origin:'https://load.example.test','x-local-user':String(user),...(body?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}:{})}},res=>{
   let result='';res.on('data',c=>result+=c);res.on('end',()=>resolve({ms:performance.now()-start,status:res.statusCode,body:result}));
  });req.setTimeout(5000,()=>req.destroy(new Error('timeout')));req.on('error',reject);req.end(body);
 });
}
(async()=>{
 await new Promise(resolve=>fixture.server.listen(0,'127.0.0.1',resolve));port=fixture.server.address().port;
 const stages=[];let userOffset=0;
 try{
  for(const users of [1,10,25,50,100]){
   const samples=[];let failures=0;
   await Promise.all(Array.from({length:users},async(_,index)=>{
    const user=userOffset+index+1;
    const id=randomUUID();
    const lead={name:'LOCAL LOAD TEST',phone:'+91 9876543210',email:'load@example.test',volume:'50+',services:['Creative'],website:'',consent:true,requestId:id,turnstileToken:'local-token-'+id};
    for(const [route,payload] of [['/',null],['/app.js',null],['/api/leads',null],['/api/leads',lead]]){
     try{const r=await request(route,user,payload);samples.push(r.ms);if(r.status!==200 || (payload && JSON.parse(r.body).ok!==true))failures++;}
     catch{failures++;samples.push(5000);}
     await new Promise(resolve=>setTimeout(resolve,25));
    }
   }));
   userOffset+=users;samples.sort((a,b)=>a-b);
   const stage={users,requests:samples.length,p95Ms:Number(samples[Math.ceil(samples.length*.95)-1].toFixed(2)),maxMs:Number(samples.at(-1).toFixed(2)),failures};
   stages.push(stage);console.log(JSON.stringify(stage));
  }
  const result={environment:'Local Node HTTP fixture; Redis, Turnstile and Google responses mocked without network latency. Not production capacity.',stages,savedMockRows:fixture.rows.size,passed:stages.every(s=>s.failures===0 && s.p95Ms<500)};
  fs.writeFileSync(require('node:path').join(__dirname,'results.json'),JSON.stringify(result,null,2)+'\n');
  if(!result.passed)process.exitCode=1;
 }finally{agent.destroy();await new Promise(r=>fixture.server.close(r));fixture.restore();}
})().catch(e=>{console.error(e);fixture.server.close();fixture.restore();process.exitCode=1});
