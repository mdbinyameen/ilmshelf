import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatcher,scanQuran,createPlayback,displayMode,listen,closeCamera} from './core.js';
const verse={arabic:'قُلْ هُوَ اللَّهُ أَحَدٌ',surah:112,ayah:1};
test('canonical match',()=>assert.equal(createMatcher([verse])('قل هو الله احد').verse,verse));
test('ambiguous verses rejected',()=>assert.equal(createMatcher([verse,verse])(verse.arabic).status,'ambiguous'));
test('unknown text rejected',()=>assert.equal(createMatcher([verse])('hello').status,'unknown'));
test('OCR adapter uses canonical matching',async()=>assert.equal((await scanQuran({},async()=>verse.arabic,createMatcher([verse]))).verse,verse));
test('OCR provider required',async()=>assert.rejects(scanQuran({},null,createMatcher([]))));
test('on-demand playback uses supplied translation',async()=>{
  const played=[];
  const p=createPlayback({getTranslation:async()=> 'Verified translation fixture',play:async t=>played.push(t)});
  await p.accept({status:'matched',verse}); assert.equal(played.length,0);
  assert.equal(await p.replay(),true); assert.deepEqual(played,['Verified translation fixture']);
  await p.accept({status:'unknown'}); assert.equal(await p.replay(),false);
});
test('automatic playback',async()=>{
  let count=0;
  const p=createPlayback({mode:'automatic',getTranslation:async()=> 'fixture',play:async()=>count++});
  await p.accept({status:'matched',verse}); assert.equal(count,1);
});
test('XR fallback',async()=>assert.equal(await displayMode({}),'phone-or-external-display'));
test('XR supported',async()=>assert.equal(await displayMode({navigator:{xr:{isSessionSupported:async()=>true}}}),'immersive-ar'));
test('speech consent required',()=>assert.throws(()=>listen({})));
test('camera cleanup',()=>{let stopped=false;closeCamera({getTracks:()=>[{stop:()=>stopped=true}]});assert.equal(stopped,true)});
test('recognition ending by itself is reported, a manual stop is not',()=>{
  let instance, ended=0;
  class Recognition { constructor(){instance=this} start(){} abort(){this.onend()} }
  const stop=listen({allowRemote:true,env:{SpeechRecognition:Recognition},onEnd:()=>ended++});
  instance.onend(); assert.equal(ended,1);
  stop(); assert.equal(ended,1);
});
