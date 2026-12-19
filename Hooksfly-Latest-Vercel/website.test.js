'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('website service opens a real local page with required sections and working template routes', () => {
  const home = fs.readFileSync('index.html', 'utf8');
  const page = fs.readFileSync('website.html', 'utf8');
  assert.match(home, /<a class="service-choice" id="web" href="website\.html">/);
  assert.doesNotMatch(home, /id="web"[^>]*data-enquire/);
  for (const section of ['platforms', 'case-studies', 'portfolio', 'pricing', 'reviews']) {
    assert(page.includes(`id="${section}"`));
    assert(page.includes(`href="#${section}"`));
  }
  assert.equal((page.match(/class="template-card"/g) || []).length, 4);
  assert.equal((page.match(/class="price-value">Custom quote/g) || []).length, 3);
  assert.match(page, /Real feedback\./);
  assert.doesNotMatch(page, /<form\b|<input\b|<iframe\b/);
  for (const name of ['northline', 'noura', 'forma', 'studio']) {
    assert(page.includes(`templates/${name}.html`));
    const preview = fs.readFileSync(`templates/${name}.html`, 'utf8');
    assert.match(preview, /Concept template · not a live client website/);
    assert.match(preview, /href="\.\.\/website\.html#portfolio"/);
  }
  assert(fs.statSync('assets/platforms/shopify-logo.svg').size > 1000);
  assert(fs.statSync('assets/platforms/wordpress-logo.png').size > 1000);
});

test('template filters preserve all cards, select the correct platform and expose the result count', () => {
  const cards = ['shopify', 'shopify', 'wordpress', 'wordpress'].map(platform => ({dataset:{platform},hidden:false}));
  const buttons = ['all', 'shopify', 'wordpress'].map(filter => ({
    dataset:{filter}, attrs:{}, click:null,
    addEventListener(event, callback) { this.click=callback; },
    classList:{toggle() {}}, setAttribute(key,value) {this.attrs[key]=value;}
  }));
  const count={textContent:''};
  const context={document:{
    querySelectorAll(selector) {return selector.startsWith('.template-card')?cards:buttons;},
    getElementById() {return count;}
  }};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('website.js', 'utf8'), context);
  buttons[1].click();
  assert.deepEqual(cards.map(card=>card.hidden), [false,false,true,true]);
  assert.equal(buttons[1].attrs['aria-pressed'], 'true');
  assert.equal(count.textContent, '2 concept templates');
  buttons[2].click();
  assert.deepEqual(cards.map(card=>card.hidden), [true,true,false,false]);
  buttons[0].click();
  assert(cards.every(card=>!card.hidden));
  assert.equal(count.textContent, '4 concept templates');
});
