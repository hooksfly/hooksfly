'use strict';
// Loopback-only test fixture. NEVER deploy this server or its mock configuration.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { timingSafeEqual } = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const handler = require('../../api/leads');
const {sign} = require('../../lib/security');
function createMockServer() {
  const previousEnv = {...process.env};
  const previousFetch = global.fetch;
  const secret = 'local-fixture-only-'.repeat(4);
  Object.assign(process.env, {
    ALLOWED_ORIGINS:'https://load.example.test', TURNSTILE_SITE_KEY:'local-mock',
    TURNSTILE_SECRET_KEY:'local-mock', LEAD_SIGNING_SECRET:secret,
    GOOGLE_SCRIPT_URL:'https://script.google.com/macros/s/local-fixture/exec',
    UPSTASH_REDIS_REST_URL:'https://local-fixture.upstash.io', UPSTASH_REDIS_REST_TOKEN:'local-mock'
  });
  const entries = new Map(), rows = new Map();
  const response = value => ({ok:true,json:async()=>value});
  global.fetch = async (url, options) => {
    // Only these three external services are permitted, and NONE makes a network request.
    if (url === process.env.UPSTASH_REDIS_REST_URL) {
      const [command, ...args] = JSON.parse(options.body);
      const key = command === 'EVAL' ? args[2] : args[0];
      let item=entries.get(key);
      if (item && item.expires <= Date.now()) {entries.delete(key);item=null;}
      if (command === 'EVAL') {
        const count=(item?.value || 0)+1;
        entries.set(key,{value:count,expires:item?.expires || Date.now()+Number(args[3])*1000});
        return response({result:count});
      }
      if (command === 'SET') {
        if(item)return response({result:null});
        entries.set(key,{value:args[1],expires:Date.now()+Number(args[3])*1000});
        return response({result:'OK'});
      }
      throw new Error('Unsupported fixture command');
    }
    if (url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
      return response({success:options.body.get('response').startsWith('local-token-'),hostname:'load.example.test',action:'lead'});
    }
    if (url === process.env.GOOGLE_SCRIPT_URL) {
      const e=JSON.parse(options.body);
      const expected=sign(e.payload,e.timestamp,secret);
      if(!timingSafeEqual(Buffer.from(e.signature),Buffer.from(expected)))throw new Error('Bad signature');
      const p=JSON.parse(e.payload);rows.set(p.requestId,p);
      return response({ok:true,requestId:p.requestId});
    }
    throw new Error('External network blocked in fixture: '+url);
  };
  const server=http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1');
    if(url.pathname==='/api/leads'){
      let body='';for await(const chunk of req){body+=chunk;if(body.length>8192){res.writeHead(413);res.end();return;}}
      req.body=body;
      // Synthetic IP only inside this loopback-only mock server. Production uses Vercel's header.
      req.headers['x-vercel-forwarded-for']='192.0.2.'+String(Number(req.headers['x-local-user'] || 1)%250+1);
      const adapter={setHeader:(k,v)=>res.setHeader(k,v),status:n=>{res.statusCode=n;return adapter;},json:value=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value));}};
      return handler(req,adapter);
    }
    const allowed = {'/':'index.html','/app.js':'app.js','/video-loading.js':'video-loading.js','/style.css':'style.css'};
    if(!allowed[url.pathname]){res.writeHead(404);res.end();return;}
    res.setHeader('Cache-Control','public, max-age=0, must-revalidate');
    res.end(fs.readFileSync(path.join(root,allowed[url.pathname])));
  });
  return {server,rows,restore(){global.fetch=previousFetch;for(const k of Object.keys(process.env))if(!(k in previousEnv))delete process.env[k];Object.assign(process.env,previousEnv);}};
}
module.exports={createMockServer};
if(require.main===module){
  const fixture=createMockServer();fixture.server.listen(4173,'127.0.0.1',()=>console.log('Mock-only fixture at http://127.0.0.1:4173; no external writes.'));
}
