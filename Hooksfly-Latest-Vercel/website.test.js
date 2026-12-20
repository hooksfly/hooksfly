'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');

test('reference sections replace platform cards and keep separate landing/product pricing', () => {
  const page = fs.readFileSync('website.html','utf8');
  assert.doesNotMatch(page,/id="platforms"|Two platforms\.|Good design starts|id="portfolio"|Explore this concept/);
  const hero = page.indexOf('class="web-hero ');
  const reel = page.indexOf('id="template-reel"');
  const cases = page.indexOf('id="case-studies"');
  const pricing = page.indexOf('id="pricing"');
  const reviews = page.indexOf('id="reviews"');
  assert(hero>=0 && hero<reel && reel<cases && cases<pricing && pricing<reviews);
  assert.equal((page.match(/class="ref-case-card"/g)||[]).length,3);
  assert.equal((page.match(/class="ref-review-card"/g)||[]).length,6);
  assert.equal((page.match(/class="price-water"/g)||[]).length,4);
  assert.match(page,/<h3>Landing page<\/h3><strong class="price-value">₹5,999/);
  assert.match(page,/<h3>Product page<\/h3><strong class="price-value">₹1,499/);
  assert.match(page,/Per additional custom product page/);
  assert.match(page,/<h3>Shopify store<\/h3><strong class="price-value">₹14,999/);
  assert.match(page,/<h3>WordPress website<\/h3><strong class="price-value">₹19,999\+/);
  assert.equal((page.match(/class="ref-sample">Sample review/g)||[]).length,6);
  assert.match(page,/Sample rating/);
  assert.match(page,/not verified HooksFly client results/);
  assert.match(page,/not customer endorsements/);
});

test('hero, reel, logos, contacts and matching stylesheet version survive redesign', () => {
  const page=fs.readFileSync('website.html','utf8');
  const css=fs.readFileSync('website.css','utf8');
  assert.equal((page.match(/class="hero-preview-card"/g)||[]).length,4);
  assert.equal((page.match(/class="template-reel-card"/g)||[]).length,12);
  assert.doesNotMatch(page,/<a class="(?:hero-preview-shot|template-reel-image)"/);
  assert.match(page,/href="tel:\+919870234057"/);
  assert.match(page,/href="#template-reel">Templates/);
  assert.doesNotMatch(page,/href="#platforms"/);
  const logos=[...page.matchAll(/src="data:(image\/(?:svg\+xml|png));base64,([A-Za-z0-9+/=]+)"/g)];
  assert.equal(logos.length,2);
  for (const [,type,data] of logos) {
    const bytes=Buffer.from(data,'base64');
    assert(bytes.length>1000);
    if(type==='image/png')assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    else assert(bytes.toString().includes('<svg'));
  }
  const digest=createHash('sha256').update(css).digest('hex').slice(0,12);
  assert(page.includes(`website.css?v=${digest}`));
  assert.match(css,/template-reel-right/);
  assert.match(css,/pricing-water-sway/);
});
