/* Family Fighters 2 – gravações originais, bancos compactos e mixer de efeitos. */
(() => {
'use strict';
const ROOT='assets/ff11-';
const CUES={"hit":{"bank":"combat","start":0,"duration":0.34},"kick":{"bank":"combat","start":0.49,"duration":0.45},"block":{"bank":"combat","start":1.09,"duration":0.42},"whoosh":{"bank":"combat","start":1.66,"duration":0.49},"throw":{"bank":"combat","start":2.3,"duration":2.12},"jump":{"bank":"combat","start":4.57,"duration":0.48},"slap":{"bank":"combat","start":5.2,"duration":0.52},"ko":{"bank":"combat","start":5.87,"duration":1.76},"power":{"bank":"creatures","start":0,"duration":2.84},"bark":{"bank":"creatures","start":2.99,"duration":1.37},"meow":{"bank":"creatures","start":4.51,"duration":0.42},"engine":{"bank":"creatures","start":5.08,"duration":1.6},"horn":{"bank":"creatures","start":6.83,"duration":0.73},"gavel":{"bank":"creatures","start":7.71,"duration":0.28},"splat":{"bank":"creatures","start":8.14,"duration":0.89},"print":{"bank":"creatures","start":9.18,"duration":2.86},"heal":{"bank":"creatures","start":12.19,"duration":1.02},"whistle":{"bank":"creatures","start":13.36,"duration":0.78},"roar":{"bank":"comedy","start":0,"duration":2.63},"scream":{"bank":"comedy","start":2.78,"duration":1.84},"pump":{"bank":"comedy","start":4.77,"duration":0.36},"cri":{"bank":"comedy","start":5.28,"duration":1.18},"pop":{"bank":"comedy","start":6.61,"duration":0.22},"boing":{"bank":"comedy","start":6.98,"duration":0.63},"cash":{"bank":"comedy","start":7.76,"duration":0.58},"water":{"bank":"comedy","start":8.49,"duration":0.76},"pan":{"bank":"comedy","start":9.4,"duration":0.84},"plim":{"bank":"comedy","start":10.39,"duration":1.3},"select":{"bank":"ui","start":0,"duration":0.17},"ready":{"bank":"ui","start":0.32,"duration":0.3},"win":{"bank":"ui","start":0.77,"duration":1.79},"freeze":{"bank":"ui","start":2.71,"duration":1.34},"dash":{"bank":"ui","start":4.2,"duration":1.48},"shield":{"bank":"ui","start":5.83,"duration":1.8},"hook":{"bank":"ui","start":7.78,"duration":1.28},"burst":{"bank":"ui","start":9.21,"duration":2.86}};
const ALIASES={thud:'kick',angel:'heal',uia:'boing',voot:'dash',sweep:'kick',upper:'ko',flykick:'kick',belly:'throw'};
const BANKS=['combat','ui','creatures','comedy'];
const fetched=new Map(),decoded=new Map(),pending=new Map(),active=new Set();
let mixer=null,context=null;
function download(n){if(!fetched.has(n)){const p=fetch(ROOT+n+'.mp3').then(r=>{if(!r.ok)throw new Error('audio '+r.status);return r.arrayBuffer()});p.catch(()=>fetched.delete(n));fetched.set(n,p)}return fetched.get(n)}
// Pre-fetch in parallel; decoding is unlocked by the first interaction.
BANKS.forEach(n=>download(n));
function prepare(ctx){
 if(!ctx)return;if(context!==ctx){context=ctx;decoded.clear();pending.clear();mixer=ctx.createDynamicsCompressor();mixer.threshold.value=-15;mixer.knee.value=16;mixer.ratio.value=4;mixer.attack.value=.003;mixer.release.value=.16;mixer.connect(ctx.destination)}
 for(const n of BANKS)if(!decoded.has(n)&&!pending.has(n)){const p=download(n).then(bytes=>ctx.decodeAudioData(bytes.slice(0))).then(buffer=>{if(context===ctx)decoded.set(n,buffer)}).catch(()=>{}).finally(()=>pending.delete(n));pending.set(n,p)}
}
const variations=new Set(['hit','kick','block','whoosh','throw','jump','slap','splat','pump']);
const gainBy={hit:.60,kick:.65,ko:.75,block:.55,whoosh:.40,throw:.66,jump:.46,select:.45,power:.52,win:.62,ready:.55,roar:.63,thud:.34,angel:.50,pump:.30,splat:.52,heal:.64,scream:.55,cri:.50};
function play(kind,ctx,pan=0){
 if(!ctx)return false;
 if(context!==ctx)prepare(ctx);
 const cue=CUES[ALIASES[kind]||kind];if(!cue||!decoded.has(cue.bank)||ctx.state==='closed')return false;
 try{
  const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=decoded.get(cue.bank);src.playbackRate.value=variations.has(kind)?.96+Math.random()*.08:1;
  gain.gain.value=gainBy[kind]??.57;src.connect(gain);
  if(typeof ctx.createStereoPanner==='function'){const panner=ctx.createStereoPanner();panner.pan.value=Math.max(-.7,Math.min(.7,pan));gain.connect(panner);panner.connect(mixer)}else gain.connect(mixer);
  if(active.size>=16){const oldest=active.values().next().value;try{oldest.stop()}catch(e){}active.delete(oldest)}
  active.add(src);src.onended=()=>active.delete(src);src.start(0,cue.start,Math.min(cue.duration,src.buffer.duration-cue.start));return true;
 }catch(e){return false}
}
function stop(){for(const src of active){try{src.stop()}catch(e){}}active.clear()}
window.FF_AUDIO={prepare,play,stop};
})();