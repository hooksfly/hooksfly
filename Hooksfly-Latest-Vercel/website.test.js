'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('Website page preserves service navigation, pricing and references without retired portfolio links', () => {
  const home = fs.readFileSync('index.html', 'utf8');
  const page = fs.readFileSync('website.html', 'utf8');
  assert.match(home, /<a class="service-choice" id="web" href="website\.html">/);
  for (const section of ['platforms', 'case-studies', 'pricing', 'reviews']) {
    assert(page.includes(`id="${section}"`));
    assert(page.includes(`href="#${section}"`));
  }
  assert.doesNotMatch(page, /id="portfolio"|href="#portfolio"|Explore this concept|class="template-card"/);
  assert.equal((page.match(/class="price-value">Custom quote/g) || []).length, 3);
  assert.equal((page.match(/class="price-water" aria-hidden="true"/g) || []).length, 3);
  assert.match(page, /Real feedback\./);
  assert.doesNotMatch(page, /<form\b|<input\b|<iframe\b/);
});

test('platform logos are complete embedded images, independent of uploaded image-file paths', () => {
  const page = fs.readFileSync('website.html', 'utf8');
  const images = [...page.matchAll(/src="data:(image\/(?:svg\+xml|png));base64,([A-Za-z0-9+/=]+)"/g)];
  assert.equal(images.length, 4);
  for (const [, type, encoded] of images) {
    const bytes=Buffer.from(encoded,'base64');
    if (type==='image/svg+xml') {
      assert(bytes.toString().includes('<svg'));
      assert(!bytes.toString().includes('<script'));
      assert(bytes.toString().includes('path'));
      assert(bytes.length > 1000);
    } else {
      assert.equal(bytes.subarray(1,4).toString(),'PNG');
      assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
      assert(bytes.length > 1000);
    }
  }
  assert.doesNotMatch(page, /src="assets\/platforms\//);
  const config=JSON.parse(fs.readFileSync('vercel.json','utf8'));
  const csp=config.headers.flatMap(group=>group.headers).find(h=>h.key==='Content-Security-Policy').value;
  assert.match(csp,/img-src[^;]*data:/);
});

test('reel pause control respects user choice, reduced motion and page visibility', () => {
  const vm = require('node:vm');
  const events = {};
  const media = {matches:false, addEventListener(name, fn) {events.motion=fn;}};
  const toggle = {hidden:true, attrs:{}, textContent:'', addEventListener(name, fn) {events.click=fn;}, setAttribute(key, value) {this.attrs[key]=value;}};
  const reel = {dataset:{}, querySelector() {return toggle;}};
  const document = {hidden:false, querySelectorAll() {return [reel];}, addEventListener(name, fn) {events.visibility=fn;}};
  const context = {document, window:{matchMedia() {return media;}}};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('website.js', 'utf8'), context);
  assert.equal(reel.dataset.paused, 'false');
  assert.equal(toggle.hidden, false);
  assert.equal(toggle.textContent, 'Pause previews');
  events.click();
  assert.equal(reel.dataset.paused, 'true');
  assert.equal(toggle.attrs['aria-pressed'], 'true');
  assert.equal(toggle.textContent, 'Play previews');
  events.click();
  document.hidden=true;events.visibility();assert.equal(reel.dataset.paused, 'true');
  document.hidden=false;events.visibility();assert.equal(reel.dataset.paused, 'false');
  media.matches=true;events.motion();assert.equal(reel.dataset.paused, 'true');assert.equal(toggle.hidden,true);
  media.matches=false;events.motion();assert.equal(reel.dataset.paused,'false');assert.equal(toggle.hidden,false);
});
