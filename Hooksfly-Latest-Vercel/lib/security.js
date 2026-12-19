'use strict';
const { createHmac } = require('node:crypto');
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
function validateLead(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('input');
  const keys = ['name','phone','email','volume','website','consent','services','requestId','turnstileToken'];
  if (Object.keys(p).some(k => !keys.includes(k))) throw new Error('input');
  for (const key of ['name','phone','email','volume','website','requestId']) {
    if (typeof p[key] !== 'string') throw new Error('input');
  }
  const name = p.name.trim(), phone = p.phone.trim(), email = p.email.trim();
  if (!name || name.length > 80 || /[\u0000-\u001f\u007f]/.test(name) ||
      phone.length > 20 || !/^\+?[0-9 ()-]+$/.test(phone) ||
      !/^[0-9]{10,15}$/.test(phone.replace(/\D/g, '')) ||
      email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !['50+','100+','150+','200+'].includes(p.volume) ||
      !Array.isArray(p.services) || p.services.length < 1 || p.services.length > 2 ||
      p.services.some(s => typeof s !== 'string' || !['Creative','Website'].includes(s)) ||
      p.consent !== true || p.website !== '' || !UUID.test(p.requestId)) throw new Error('input');
  return {name, phone, email, volume:p.volume, services:[...new Set(p.services)],
    consent:true, website:'', requestId:p.requestId};
}
function sign(payload, timestamp, secret) {
  return createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');
}
module.exports = {validateLead, sign};
