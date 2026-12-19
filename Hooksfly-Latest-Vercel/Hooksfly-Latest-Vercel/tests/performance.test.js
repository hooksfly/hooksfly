'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),{createHash}=require('node:crypto');
test('all 11 optimized videos are lazy; immutable media paths match file hashes',()=>{
 const html=fs.readFileSync('index.html','utf8'),manifest=JSON.parse(fs.readFileSync('media-optimization.json'));
 assert.equal((html.match(/<video /g)||[]).length,11);
 assert.equal((html.match(/<video data-src=/g)||[]).length,11);
 assert.equal((html.match(/preload="none"/g)||[]).length,11);
 assert(!/<video[^>]*\ssrc=/.test(html));
 assert.equal(manifest.length,11);
 for(const m of manifest)for(const name of [m.video,m.poster]){
  assert(html.includes(name));const digest=createHash('sha256').update(fs.readFileSync(name)).digest('hex').slice(0,12);
  assert(name.includes('.'+digest+'.'));
 }
 assert(manifest.reduce((n,m)=>n+m.after,0)<manifest.reduce((n,m)=>n+m.before,0));
 const config=JSON.parse(fs.readFileSync('vercel.json'));
 assert.equal(config.headers.at(-1).source,'/api/:path*');assert.equal(config.headers.at(-1).headers[0].value,'no-store');
 assert(config.headers.find(r=>r.source==='/assets/media/:path*').headers[0].value.includes('immutable'));
 for(const name of ['app.js','leads.js','pixel.js','video-loading.js','style.css','blueprint.css']){
  const hash=createHash('sha256').update(fs.readFileSync(name)).digest('hex').slice(0,12);assert(html.includes(name+'?v='+hash));
 }
});
test('video controller defers offscreen downloads and respects page visibility, reduced motion and data saver',async()=>{
 const observers=[],events={},timers=new Map();let nextTimer=1;
 const motion={matches:false,addEventListener:(e,fn)=>{motion.changed=fn;}};
 const connection={saveData:false,addEventListener:(e,fn)=>{connection.changed=fn;}};
 function video(){let src;return {dataset:{src:'assets/media/test.mp4'},plays:0,pauses:0,loads:0,hasAttribute:k=>k==='src'&&!!src,removeAttribute:()=>{src=null;},load(){this.loads++;},play(){this.plays++;return Promise.resolve();},pause(){this.pauses++;},set src(v){src=v;},get src(){return src;}};}
 const a=video(),b=video(),reel={};
 const c={navigator:{connection},matchMedia:()=>motion,window:{IntersectionObserver:true},document:{hidden:false,addEventListener:(e,fn)=>events[e]=fn},IntersectionObserver:class{constructor(fn,options){this.fn=fn;this.options=options;observers.push(this);}observe(){}},setTimeout:fn=>{const id=nextTimer++;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id)};
 vm.createContext(c);vm.runInContext(fs.readFileSync('video-loading.js','utf8'),c);c.observeCreativeVideos(reel,{querySelectorAll:()=>[a,b]});
 assert.equal(a.src,undefined);observers[0].fn([{target:a,isIntersecting:true}]);assert.equal(a.src,undefined);
 observers[1].fn([{isIntersecting:true}]);await Promise.resolve();assert.equal(a.src,a.dataset.src);assert.equal(a.plays,1);assert.equal(b.src,undefined);
 motion.matches=true;motion.changed();assert(a.pauses>0);const played=a.plays;
 motion.matches=false;connection.saveData=true;connection.changed();assert.equal(a.plays,played);
 connection.saveData=false;c.document.hidden=true;events.visibilitychange();assert.equal(a.plays,played);
 for(const fn of [...timers.values()])fn();assert.equal(a.src,null);assert(a.loads>=2);
});
