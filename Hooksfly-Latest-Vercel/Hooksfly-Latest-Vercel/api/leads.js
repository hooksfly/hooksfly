'use strict';
const {createHash, createHmac} = require('node:crypto');
const {validateLead, sign} = require('../lib/security');
const RATE_SCRIPT = "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n";
async function redis(command) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  if (!/^https:\/\/[a-z0-9-]+\.upstash\.io\/?$/i.test(url || '')) throw new Error('configuration');
  const response = await fetch(url, {method:'POST', headers:{Authorization:`Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`,
    'Content-Type':'application/json'}, body:JSON.stringify(command), signal:AbortSignal.timeout(5000)});
  if (!response.ok) throw new Error('storage');
  const body = await response.json();
  if (body.error || !Object.hasOwn(body,'result')) throw new Error('storage');
  return body.result;
}
async function limited(key, maximum, seconds) {
  return Number(await redis(['EVAL',RATE_SCRIPT,'1',key,String(seconds)])) > maximum;
}
function origins() {
  return (process.env.ALLOWED_ORIGINS || '').split(',').map(s=>s.trim()).filter(Boolean).map(s=>{
    const u = new URL(s);
    if (u.protocol !== 'https:' || u.origin !== s) throw new Error('configuration');
    return s;
  });
}
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  const reply = (status, message) => res.status(status).json({ok:false,message});
  if (req.method !== 'POST' && req.method !== 'GET') {
    res.setHeader('Allow','GET, POST');return reply(405,'Method not allowed.');
  }
  try {
    const allowed = origins();
    const required = ['TURNSTILE_SITE_KEY','TURNSTILE_SECRET_KEY','GOOGLE_SCRIPT_URL','LEAD_SIGNING_SECRET','UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN'];
    if (!allowed.length || required.some(k=>!process.env[k]) || process.env.LEAD_SIGNING_SECRET.length<64 ||
        !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(process.env.GOOGLE_SCRIPT_URL)) throw new Error('configuration');
    if (req.method === 'GET') return res.status(200).json({siteKey:process.env.TURNSTILE_SITE_KEY});
    if (!allowed.includes(req.headers.origin)) return reply(403,'Request origin not allowed.');
    if (!(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) return reply(415,'JSON required.');
    // On Vercel this header is populated by the platform. Do not deploy behind an untrusted proxy.
    const ip = (req.headers['x-vercel-forwarded-for'] || '').split(',')[0].trim();
    if (!ip) throw new Error('configuration');
    const ipKey = createHmac('sha256',process.env.LEAD_SIGNING_SECRET).update(ip).digest('hex');
    if (await limited('hooksfly:ip:'+ipKey,10,600)) {
      res.setHeader('Retry-After','600');return reply(429,'Too many attempts. Please try again later.');
    }
    if (Number(req.headers['content-length'] || 0)>8192) return reply(413,'Request too large.');
    let input = req.body;
    if (typeof input === 'string') {
      if (Buffer.byteLength(input)>8192) return reply(413,'Request too large.');
      try {input=JSON.parse(input);} catch {return reply(400,'Invalid JSON.');}
    }
    if (Buffer.byteLength(JSON.stringify(input || {}))>8192) return reply(413,'Request too large.');
    let lead;
    try {lead=validateLead(input);} catch {return reply(400,'Please check your enquiry details.');}
    if (typeof input.turnstileToken !== 'string' || !input.turnstileToken || input.turnstileToken.length>2048) return reply(400,'Please complete verification.');
    const verification = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method:'POST',body:new URLSearchParams({secret:process.env.TURNSTILE_SECRET_KEY,response:input.turnstileToken,remoteip:ip}),signal:AbortSignal.timeout(10000)});
    if (!verification.ok) throw new Error('verification');
    const check = await verification.json();
    if (!check.success || check.action !== 'lead' || !allowed.some(o=>new URL(o).hostname===check.hostname)) return reply(400,'Verification expired or failed. Please try again.');
    const tokenHash=createHash('sha256').update(input.turnstileToken).digest('hex');
    if (await redis(['SET','hooksfly:token:'+tokenHash,'1','EX','600','NX']) !== 'OK') return reply(400,'Please verify again.');
    if (await limited('hooksfly:verified-global',300,3600)) {
      res.setHeader('Retry-After','3600');return reply(429,'Enquiries are temporarily at capacity. Please try again later.');
    }
    const payload = JSON.stringify(lead), timestamp=String(Date.now());
    const response = await fetch(process.env.GOOGLE_SCRIPT_URL, {method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({payload,timestamp,signature:sign(payload,timestamp,process.env.LEAD_SIGNING_SECRET)}),signal:AbortSignal.timeout(20000)});
    if (!response.ok) throw new Error('receiver');
    const receipt = await response.json();
    if (receipt.ok !== true || receipt.requestId !== lead.requestId) throw new Error('receipt');
    return res.status(200).json({ok:true});
  } catch {
    return reply(503,'We could not confirm your enquiry. Please try again shortly; repeat attempts use the same enquiry ID.');
  }
};
