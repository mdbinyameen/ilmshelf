// Hardware-independent Quran AI foundation; callers supply canonical records.
export const normalizeArabic = value => String(value ?? '').normalize('NFKC')
  .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/gu,'')
  .replace(/[أإآٱ]/gu,'ا').replace(/ى/gu,'ي')
  .replace(/[^\p{Script=Arabic}\s]/gu,' ').replace(/\s+/gu,' ').trim();

export function createMatcher(verses) {
  const index = new Map();
  for (const verse of verses) {
    const key = normalizeArabic(verse.arabic);
    if (key) index.set(key,[...(index.get(key) ?? []),verse]);
  }
  return text => {
    const candidates = index.get(normalizeArabic(text)) ?? [];
    return {status:candidates.length===1?'matched':candidates.length?'ambiguous':'unknown',
      verse:candidates.length===1?candidates[0]:null,candidates};
  };
}

export function capabilities(env=globalThis) {
  return {camera:!!env.navigator?.mediaDevices?.getUserMedia,
    microphone:!!env.navigator?.mediaDevices?.getUserMedia,
    speechRecognition:!!(env.SpeechRecognition||env.webkitSpeechRecognition),
    speechOutput:!!env.speechSynthesis, xr:!!env.navigator?.xr};
}

// OCR provider is deliberately injected: no fabricated OCR or cloud upload.
export async function scanQuran(image, recognizeArabic, match) {
  if(typeof recognizeArabic!=='function') throw new Error('Arabic OCR provider required');
  const text=await recognizeArabic(image);
  return match(text);
}

export async function openCamera(env=globalThis) {
  return env.navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
}
export function closeCamera(stream) { for(const track of stream?.getTracks() ?? []) track.stop(); }

// Browser speech recognition is optional and may use a remote service.
// Require explicit consent before invoking this adapter.
export function listen({match,onResult,onError,onEnd,allowRemote=false,env=globalThis}) {
  if(!allowRemote) throw new Error('Speech provider consent required');
  const Recognition=env.SpeechRecognition||env.webkitSpeechRecognition;
  if(!Recognition) throw new Error('Speech recognition unavailable');
  const recognition=new Recognition();
  recognition.lang='ar'; recognition.continuous=true; recognition.interimResults=false;
  recognition.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++) {
    if(e.results[i].isFinal) onResult(match(e.results[i][0].transcript));
  }};
  recognition.onerror=e=>onError?.(e.error);
  // Recognition can end on its own (silence, interruption, network loss).
  let stopped=false;
  recognition.onend=()=>{if(!stopped) onEnd?.();};
  recognition.start();
  return ()=>{stopped=true;recognition.abort();};
}

// OS routes audio to connected Bluetooth headphones by default.
export function speak(text,language,env=globalThis) {
  const locale={English:'en',Urdu:'ur'}[language];
  if(!locale||!text?.trim()) throw new Error('Supported translation required');
  const voice=env.speechSynthesis?.getVoices().find(v=>v.lang.toLowerCase().startsWith(locale));
  if(!voice) throw new Error('Compatible speech voice unavailable');
  const utterance=new env.SpeechSynthesisUtterance(text);
  utterance.voice=voice; utterance.lang=voice.lang;
  return new Promise((resolve,reject)=>{
    utterance.onend=resolve; utterance.onerror=e=>reject(new Error(e.error));
    env.speechSynthesis.speak(utterance);
  });
}
export function createPlayback({getTranslation,play=speak,language='English',mode='on-demand'}) {
  let current=null;
  return {
    async accept(result) {
      current=result.status==='matched'?result.verse:null;
      if(current&&mode==='automatic') await this.replay();
    },
    async replay() {
      if(!current) return false;
      const text=await getTranslation(current,language);
      if(!text) return false;
      await play(text,language); return true;
    }
  };
}
export async function displayMode(env=globalThis) {
  try {if(await env.navigator?.xr?.isSessionSupported('immersive-ar')) return 'immersive-ar';}catch{}
  return 'phone-or-external-display';
}
