import React,{useEffect,useRef,useState} from 'react';
import {quran} from '../../library-data.js';
import {createMatcher,capabilities,openCamera,closeCamera,listen,speak,displayMode,scanQuran} from './core.js';
export default function QuranAI({onClose}){
 const [rows,setRows]=useState(null),[result,setResult]=useState(null),[input,setInput]=useState(''),[status,setStatus]=useState('Loading Quran'),[language,setLanguage]=useState('English'),[automatic,setAutomatic]=useState(false),[consent,setConsent]=useState(false);
 const video=useRef(null),stream=useRef(null),stop=useRef(null),alive=useRef(true);
 const can=capabilities(),canScan=can.camera&&!!globalThis.TextDetector;
 const prefs=useRef({automatic,language});prefs.current={automatic,language};
 const stopCamera=()=>{closeCamera(stream.current);stream.current=null;if(video.current)video.current.srcObject=null};
 const stopListening=()=>{stop.current?.();stop.current=null};
 useEffect(()=>{const hidden=()=>{if(!document.hidden)return;stopCamera();stopListening();globalThis.speechSynthesis?.cancel();setStatus('Paused: camera and microphone stopped')};
  document.addEventListener('visibilitychange',hidden);return ()=>document.removeEventListener('visibilitychange',hidden)},[]);
 useEffect(()=>{alive.current=true;const controller=new AbortController();quran(controller.signal).then(data=>{if(alive.current){setRows(data.flatMap((chapter,i)=>chapter.map(([arabic,english,urdu],j)=>({arabic,english,urdu,surah:i+1,ayah:j+1}))));setStatus('Ready')}}).catch(e=>{if(alive.current)setStatus(e.message)});
 return ()=>{alive.current=false;controller.abort();closeCamera(stream.current);stop.current?.();globalThis.speechSynthesis?.cancel()};},[]);
 const match=React.useMemo(()=>createMatcher(rows??[]),[rows]);
 const guard=async fn=>{try{await fn()}catch(e){if(alive.current)setStatus(e.message)}};
 const play=async verse=>{const chosen=prefs.current.language;if(verse)await speak(chosen==='Urdu'?verse.urdu:verse.english,chosen)};
 const accept=async r=>{if(!alive.current)return;setResult(r);setStatus(r.status);if(prefs.current.automatic&&r.verse&&can.speechOutput)await play(r.verse)};
 return <section style={{position:'fixed',inset:0,zIndex:10000,background:'#092e42',color:'white',overflow:'auto',padding:'max(24px, env(safe-area-inset-top)) 20px'}}>
 <button onClick={onClose}>Close</button><h2>Quran Lens &amp; Live (experimental)</h2><p role="status">{status}</p>
 <label>Translation <select value={language} onChange={e=>setLanguage(e.target.value)}><option>English</option><option>Urdu</option></select></label>
 <label><input type="checkbox" checked={automatic} onChange={e=>setAutomatic(e.target.checked)}/> Automatic playback</label>
 <h3>Quran Lens</h3>
 {canScan?<>
<video ref={video} autoPlay playsInline muted style={{width:'100%',maxHeight:300}}/>
 <button onClick={()=>guard(async()=>{closeCamera(stream.current);const s=await openCamera();if(!alive.current){closeCamera(s);return}stream.current=s;video.current.srcObject=s;setStatus('Camera ready')})}>Open camera</button>
 <button onClick={stopCamera}>Stop camera</button>
 <button disabled={!rows} onClick={()=>guard(async()=>{if(!video.current.videoWidth)throw Error('Open camera first');const canvas=document.createElement('canvas');canvas.width=video.current.videoWidth;canvas.height=video.current.videoHeight;canvas.getContext('2d').drawImage(video.current,0,0);await accept(await scanQuran(canvas,async image=>(await new globalThis.TextDetector().detect(image)).map(x=>x.rawValue).join(' '),match))})}>Scan one ayah</button>
 </>:<p>Camera scanning is not available on this device. Enter the Arabic verse instead.</p>}
 <textarea aria-label="Arabic verse" dir="rtl" value={input} onChange={e=>setInput(e.target.value)} placeholder="Enter Arabic verse"/>
 <button disabled={!rows} onClick={()=>guard(()=>accept(match(input)))}>Identify verse</button>
 <h3>Quran Live</h3>
 {can.speechRecognition?<>
 <p>Device speech recognition may send audio to its provider. Bluetooth output follows your system audio settings.</p>
 <label><input type="checkbox" checked={consent} onChange={e=>{setConsent(e.target.checked);if(!e.target.checked){stopListening();setStatus('Stopped')}}}/> Allow speech provider</label>
 <button disabled={!rows||!consent} onClick={()=>guard(()=>{stopListening();stop.current=listen({match,allowRemote:consent,onResult:r=>guard(()=>accept(r)),onError:setStatus,onEnd:()=>{stop.current=null;setStatus('Listening ended')}});setStatus('Listening')})}>Listen</button>
 <button onClick={()=>{stopListening();setStatus('Stopped')}}>Stop listening</button>
 </>:<p>Live listening is not available on this device.</p>}
 <button onClick={()=>guard(async()=>setStatus(await displayMode()))}>Check XR support</button>
 {result?.verse&&<article><h3>{result.verse.surah}:{result.verse.ayah}</h3><p dir="rtl" lang="ar">{result.verse.arabic}</p><p>{language==='Urdu'?result.verse.urdu:result.verse.english}</p>{can.speechOutput?<><button onClick={()=>guard(()=>play(result.verse))}>Play translation</button><button onClick={()=>globalThis.speechSynthesis?.pause()}>Pause</button><button onClick={()=>globalThis.speechSynthesis?.resume()}>Resume</button><button onClick={()=>globalThis.speechSynthesis?.cancel()}>Stop audio</button></>:<p>Spoken translation is not available on this device.</p>}</article>}
 {result?.status==='ambiguous'&&<p>Multiple verses match. No translation played.</p>}
 </section>
}
