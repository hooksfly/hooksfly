import http from 'k6/http';
import {check, sleep} from 'k6';
// Fixed loopback target by design. Start `node tests/load/mock-server.cjs` first.
const base='http://127.0.0.1:4173';
export const options={
 stages:[{duration:'10s',target:20},{duration:'10s',target:50},{duration:'10s',target:100},{duration:'10s',target:0}],
 thresholds:{http_req_duration:['p(95)<500'],http_req_failed:['rate<0.01'],checks:['rate>0.99']}
};
function uuid(){return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.floor(Math.random()*16);return (c==='x'?r:(r&3)|8).toString(16);});}
export default function(){
 const headers={Origin:'https://load.example.test','x-local-user':String(__VU)};
 for(const path of ['/','/app.js','/api/leads']){
  const r=http.get(base+path,{headers});check(r,{'read succeeds':r=>r.status===200});sleep(.2);
 }
 // One fake enquiry per virtual user keeps rate-limit behavior separate from read throughput.
 if(__ITER===0){
  const id=uuid(),r=http.post(base+'/api/leads',JSON.stringify({name:'LOCAL K6 TEST',phone:'+91 9876543210',email:'load@example.test',volume:'50+',services:['Creative'],website:'',consent:true,requestId:id,turnstileToken:'local-token-'+id}),{headers:{...headers,'Content-Type':'application/json'}});
  check(r,{'mock enquiry confirmed':r=>r.status===200&&r.json('ok')===true});
 }
 sleep(1);
}
