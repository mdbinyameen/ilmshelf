import React,{useEffect,useRef,useState} from 'react';
import {quran} from '../../library-data.js';
import {createMatcher,openCamera,closeCamera,listen,speak,displayMode,scanQuran} from './core.js';
export default function QuranAI({onClose}){
 const [rows,setRows]=useState(null),[result,setResult]=useState(null),[input,setInput]=useState(''),[status,setStatus]=useState('Loading Quran'),[language,setLanguage]=useState('English'),[automatic,setAutomatic]=useState(false),[consent,setConsent]=useState(false);
 const video=useRef(null),stream=useRef(null),stop=useRef(null),alive=useRef(true);
 useEffect(()=>{alive.current=true;const controller=new AbortController();quran(controller.signal).then(data=>{if(alive.current){setRows(data.flatMap((chapter,i)=>chapter.map(([arabic,english,urdu],j)=>({arabic,english,urdu,surah:i+1,ayah:j+1}))));setStatus('Ready')}}).catch(e=>{if(alive.current)setStatus(e.message)});
 return ()=>{alive.current=false;controller.abort();closeCamera(stream.current);stop.current?.();globalThis.speechSynthesis?.cancel()};},[]);
 const match=React.useMemo(()=>createMatcher(rows??[]),[rows]);
 const guard=async fn=>{try{await fn()}catch(e){if(alive.current)setStatus(e.message)}};
 const play=async verse=>{if(verse)await speak(language==='Urdu'?verse.urdu:verse.english,language)};
 const accept=async r=>{if(!alive.current)return;setResult(r);setStatus(r.status);if(automatic&&r.verse)await play(r.verse)};
 return <section style={{position:'fixed',inset:0,zIndex:10000,background:'#092e42',color:'white',overflow:'auto',padding:'max(24px, env(safe-area-inset-top)) 20px'}}>
 <button onClick={onClose}>Close</button><h2>Quran Lens &amp; Live (experimental)</h2><p role="status">{status}</p>
 <label>Translation <select value={language} onChange={e=>setLanguage(e.target.value)}><option>English</option><option>Urdu</option></select></label>
 <label><input type="checkbox" checked={automatic} onChange={e=>setAutomatic(e.target.checked)}/> Automatic playback</label>
 <h3>Quran Lens</h3><video ref={video} autoPlay playsInline muted style={{width:'100%',maxHeight:300}}/>
 <button onClick={()=>guard(async()=>{closeCamera(stream.current);const s=await openCamera();if(!alive.current){closeCamera(s);return}stream.current=s;video.current.srcObject=s;setStatus('Camera ready')})}>Open camera</button>
 <button onClick={()=>{closeCamera(stream.current);stream.current=null}}>Stop camera</button>
 <button disabled={!rows} onClick={()=>guard(async()=>{if(!globalThis.TextDetector)throw Error('Device OCR unavailable; enter Arabic manually');if(!video.current.videoWidth)throw Error('Open camera first');const canvas=document.createElement('canvas');canvas.width=video.current.videoWidth;canvas.height=video.current.videoHeight;canvas.getContext('2d').drawImage(video.current,0,0);await accept(await scanQuran(canvas,async image=>(await new globalThis.TextDetector().detect(image)).map(x=>x.rawValue).join(' '),match))})}>Scan one ayah</button>
 <textarea aria-label="Arabic verse" dir="rtl" value={input} onChange={e=>setInput(e.target.value)} placeholder="Enter Arabic verse if OCR is unavailable"/>
 <button disabled={!rows} onClick={()=>guard(()=>accept(match(input)))}>Identify verse</button>
 <h3>Quran Live</h3><p>Device speech recognition may send audio to its provider. Bluetooth output follows your system audio settings.</p>
 <label><input type="checkbox" checked={consent} onChange={e=>{setConsent(e.target.checked);if(!e.target.checked){stop.current?.();stop.current=null}}}/> Allow speech provider</label>
 <button disabled={!rows||!consent} onClick={()=>guard(()=>{stop.current?.();stop.current=listen({match,allowRemote:consent,onResult:r=>guard(()=>accept(r)),onError:setStatus});setStatus('Listening')})}>Listen</button>
 <button onClick={()=>{stop.current?.();stop.current=null;setStatus('Stopped')}}>Stop listening</button>
 <button onClick={()=>guard(async()=>setStatus(await displayMode()))}>Check XR support</button>
 {result?.verse&&<article><h3>{result.verse.surah}:{result.verse.ayah}</h3><p dir="rtl" lang="ar">{result.verse.arabic}</p><p>{language==='Urdu'?result.verse.urdu:result.verse.english}</p><button onClick={()=>guard(()=>play(result.verse))}>Play translation</button><button onClick={()=>globalThis.speechSynthesis?.pause()}>Pause</button><button onClick={()=>globalThis.speechSynthesis?.resume()}>Resume</button><button onClick={()=>globalThis.speechSynthesis?.cancel()}>Stop audio</button></article>}
 {result?.status==='ambiguous'&&<p>Multiple verses match. No translation played.</p>}
 </section>
}
