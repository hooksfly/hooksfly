'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { createHash } = require('node:crypto');

test('homepage has the call link, updated community and proof cards without retired media or form requests', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(html, /href="tel:\+919870234057"/);
  assert.equal((html.match(/chat\.whatsapp\.com\/Lug47NfJEgwKrgGl2OYqDr\?s=cl&amp;p=a&amp;iam=2/g) || []).length, 1);
  assert.match(html, /<strong>12\+<\/strong><span>Team Members<\/span>/);
  assert.match(html, /<strong>180\+<\/strong><span>Clients<\/span>/);
  for (const retired of [/Book a Call/, /<video\b/, /<form\b/, /<input\b/, /video-showcase/, /Strategy built around ROAS/, /₹12 Cr\+/, /id="ads"/, /data-tab=/]) assert.doesNotMatch(html, retired);
  assert.match(html, /<\/div><section class="strategy growth-services" id="services">/);
  assert.doesNotMatch(html, /class="tab-panel/);
  assert.equal((html.match(/class="service-choice"/g) || []).length, 2);
  assert.match(html, /id="creative"[^>]*data-enquire/);
  assert.match(html, /<a[^>]*id="web"[^>]*href="website\.html"/);
  assert.match(html, /Four AI-generated illustrative Indian professional portraits/);
  assert.doesNotMatch(html, /assets\/form-ai-avatars\.png/);
  assert.doesNotMatch(html, /<script[^>]+(?:leads|video-loading)\.js/);
  for (const name of ['app.js', 'pixel.js', 'style.css', 'blueprint.css']) {
    const hash = createHash('sha256').update(fs.readFileSync(name)).digest('hex').slice(0,12);
    assert(html.includes(`${name}?v=${hash}`));
  }
});

test('contact triggers open the dialog without dependencies; dismiss and About transitions restore focus', () => {
  const dialogs = [], triggers = [];
  let document;
  function element(id, owner = null) {
    return { id, open:false, events:{}, focused:false,
      addEventListener(name, fn) { this.events[name] = fn; },
      fire(name, event) { this.events[name]?.(event); },
      focus() { this.focused=true;document.activeElement=this; },
      closest() { return owner; },
      showModal() { this.open=true; },
      close() { this.open=false;this.fire('close'); },
      getBoundingClientRect() { return {left:10,top:10,right:100,bottom:100}; },
      querySelector() { return this.closeButton; }
    };
  }
  const contact=element('enquiry'), about=element('about'), privacy=element('privacy');
  dialogs.push(contact,about,privacy);
  for (const d of dialogs) d.closeButton=element(d.id+'-close', d);
  const hero=element('hero'), footer=element('footer'), aboutCall=element('about-call',about);
  triggers.push(hero,footer,aboutCall);
  const aboutButton=element('aboutButton'),privacyButton=element('privacyButton'),year=element('year');
  const ids={enquiry:contact,about,privacy,aboutButton,privacyButton,year};
  document={activeElement:hero,
    getElementById:id=>ids[id],
    querySelectorAll:selector=>selector==='dialog'?dialogs:selector==='dialog[open]'?dialogs.filter(d=>d.open):selector==='[data-enquire]'?triggers:[],
    querySelector:selector=>selector==='dialog[open]'?dialogs.find(d=>d.open):null
  };
  const context={document, WeakMap, Date};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('app.js','utf8'),context);
  assert.equal(contact.open,false);
  hero.fire('click');assert.equal(contact.open,true);
  contact.closeButton.fire('click');assert.equal(contact.open,false);assert.equal(document.activeElement,hero);
  document.activeElement=aboutButton;aboutButton.fire('click');assert.equal(about.open,true);
  document.activeElement=aboutCall;aboutCall.fire('click');assert.equal(about.open,false);assert.equal(contact.open,true);
  contact.closeButton.fire('click');assert.equal(document.activeElement,aboutButton);
  document.activeElement=footer;footer.fire('click');
  contact.fire('click',{target:contact,clientX:0,clientY:0});assert.equal(contact.open,false);
  document.activeElement=privacyButton;privacyButton.fire('click');assert.equal(privacy.open,true);
  privacy.closeButton.fire('click');assert.equal(document.activeElement,privacyButton);
});
