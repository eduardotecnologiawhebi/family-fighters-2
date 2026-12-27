'use strict';
const $=id=>document.getElementById(id), data=window.FF_DATA, roster=data.fighters;
// Mundo fixo de 1280x720. A janela visível (VW x VH) muda conforme o formato da tela; VT é a faixa extra do placar na vertical.
let VW=1280,VH=720,VT=0,RK=1;
const W=1280,H=720,GROUND=630,clamp=(n,min,max)=>Math.max(min,Math.min(max,n)),rand=(a,b)=>a+Math.random()*(b-a);
let names={};try{names=JSON.parse(localStorage.getItem('ff-names-v1')||'{}')||{};if(names[19]==='Cai')delete names[19]}catch(e){}
const displayName=f=>names[f.id]?.trim()||f.name||f.alias;
const atlas={},attackAtlas={},kickAtlas={},img=(src)=>{const i=new Image();i.src=src;return i};
for(let n=1;n<=Math.max(...roster.map(f=>f.sprite[0]));n++){atlas[n]=img('assets/pose-0'+n+'.webp');if(Object.keys(data.attackSprites).length)attackAtlas[n]=img('assets/attack-0'+n+'.webp');if(Object.keys(data.kickSprites||{}).length)kickAtlas[n]=img('assets/kick-0'+n+'.webp')}
const stage=img('assets/arena.webp');const matheusVictory=img('assets/matheus-vitoria.webp');const guardian=img('assets/setsuo.webp');const hair=data.hair?img('assets/claudio-power.webp'):null;
const imageReady=x=>x&&x.complete&&x.naturalWidth>0;
// Lutadores com poses novas (anim.js). As folhas só são baixadas quando o lutador é escolhido.
const ANIM=window.FF_ANIM||{},animImg={};
function loadAnim(id){if(ANIM[id]&&!animImg[id])animImg[id]=img(ANIM[id].src)}
const animOf=id=>ANIM[id]&&imageReady(animImg[id])?ANIM[id]:null;
const HAIR_POSE={idle:'h_idle',power:'h_idle',block:'h_idle',walk1:'h_walk1',walk2:'h_walk2',walk3:'h_walk1',walk4:'h_walk2',windup:'h_windup',punch1:'h_punch',punch2:'h_punch',upper:'h_punch',grab:'h_punch',throw:'h_windup',kickup:'h_idle',kick:'h_kick',flykick:'h_kick',sweep:'h_kick',jump:'h_jump',crouch:'h_jump',hurt:'h_hurt',win:'h_idle'};
const poseName=(a,n,hairOn)=>{if(hairOn&&a.f[HAIR_POSE[n]])n=HAIR_POSE[n];return a.f[n]?n:'idle'};
// Desenha uma pose com os pés em (x,y). o.breath = tempo da respiração.
function drawPose(c,id,name,x,y,height,face,o={}){
 const a=animOf(id);if(!a)return false;
 const F=a.f[poseName(a,name,o.hair)],k=height/a.H*(a.s?.[poseName(a,name,o.hair)]||1),im=animImg[id],h=F[3];
 c.save();c.globalAlpha*=o.alpha??1;if(o.lighter)c.globalCompositeOperation='lighter';
 c.translate(x,y);if(o.rot){const v=o.pivot||0;c.translate(0,-v);c.rotate(o.rot);c.translate(0,v)}c.scale(face*k*(o.sx||1),k*(o.sy||1));
 if(o.breath!==undefined){
  const n=26,q=h/n,b=Math.sin(o.breath*3.1),sw=Math.sin(o.breath*1.55),amp=o.hair?11:6;
  for(let i=n-1;i>=0;i--){const u=1-(i+.5)/n,sy=i*q,sh=Math.min(q+1.5,h-sy),lift=1+.013*b*u;
   c.drawImage(im,F[0],F[1]+sy,F[2],sh,-F[4]+sw*amp*u*u,-(h-sy)*lift,F[2],sh*lift)}
 }else c.drawImage(im,F[0],F[1],F[2],h,-F[4],-h,F[2],h);
 c.restore();return true;
}
const spriteOf=(f,attacking=false,transformed=false,kicking=false,classic=false)=>{
 const an=!classic&&animOf(f.id);
 if(an){const F=an.f[poseName(an,kicking?'kick':attacking?'punch1':'idle',transformed)];return{img:animImg[f.id],x:F[0],y:F[1],w:F[2],h:F[3]}}
 if(transformed&&f.id===1&&imageReady(hair))return{img:hair,x:0,y:0,w:hair.naturalWidth,h:hair.naturalHeight};
 let k=kicking&&data.kickSprites?.[f.id],a=k||(attacking&&data.attackSprites[f.id]),s=a||f.sprite,i=a?(k?kickAtlas[s[0]]:attackAtlas[s[0]]):atlas[s[0]];
 if(!imageReady(i)&&a){s=f.sprite;i=atlas[s[0]]}
 return{img:i,x:s[1],y:s[2],w:s[3],h:s[4]};
};
function fitSprite(ctx,s,x,y,w,h,flip=false,anchor='bottom'){
 if(!imageReady(s.img))return;
 const scale=Math.min(w/s.w,h/s.h),dw=s.w*scale,dh=s.h*scale;
 ctx.save();ctx.translate(x+w/2,y+(anchor==='bottom'?h-dh/2:h/2));if(flip)ctx.scale(-1,1);
 ctx.drawImage(s.img,s.x,s.y,s.w,s.h,-dw/2,-dh/2,dw,dh);ctx.restore();
}
function portrait(c,f,full=false,flip=false){
 const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);const s=spriteOf(f,false,false,false,true);
 if(!imageReady(s.img))return;
 if(full){fitSprite(ctx,s,0,0,c.width,c.height,flip);return;}
 // Portrait from original atlas, use upper body while retaining real face.
 const cropH=Math.min(s.h,Math.round(s.h*.56)), scale=Math.max(c.width/s.w,c.height/cropH);
 const dw=s.w*scale,dh=cropH*scale;
 ctx.drawImage(s.img,s.x,s.y,s.w,cropH,(c.width-dw)/2,0,dw,dh);
}
let selected=[0,1],pick=0,mode='solo',scheme='simple',playing=false,sound=true;
const keys=new Set(),pressed=new Set(); let audioCtx=null,music=null,musicTheme=null,musicGain=null,musicPositions={},sceneSpeech=null;
function soundReady(){if(!sound)return;try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});window.FF_AUDIO?.prepare(audioCtx);}catch(e){}}
let noiseBuf=null;
function noise(freq,dur,vol,type='bandpass',sweep=1){
 try{const c=audioCtx,t=c.currentTime;if(!noiseBuf){noiseBuf=c.createBuffer(1,c.sampleRate*.6,c.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
 const n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();n.buffer=noiseBuf;f.type=type;f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(Math.max(40,freq*sweep),t+dur);
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);n.connect(f).connect(g).connect(c.destination);n.start(t);n.stop(t+dur+.02)}catch(e){}
}
function tone(f1,f2,wait,len,type,vol){try{const t=audioCtx.currentTime+wait,o=audioCtx.createOscillator(),g=audioCtx.createGain(),f=audioCtx.createBiquadFilter();o.type=type;o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(f2,t+len);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+len);f.type='lowpass';f.frequency.value=2600;o.connect(f).connect(g).connect(audioCtx.destination);o.start(t);o.stop(t+len+.02)}catch(e){}}
function sfx(kind,pan=0){
 if(!sound||!audioCtx)return;
 if(window.FF_AUDIO?.play(kind,audioCtx,pan))return;
 if(kind==='whoosh'){noise(900,.13,.10,'bandpass',2.2);return}
 if(kind==='hit')noise(1500,.09,.30,'lowpass',.3);
 if(kind==='kick')noise(1000,.15,.42,'lowpass',.2);
 if(kind==='thud'){noise(260,.24,.55,'lowpass',.3);kind='kick'}
 if(kind==='bark'){for(const w of [0,.16])try{const t=audioCtx.currentTime+w,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sawtooth';o.frequency.setValueAtTime(620,t);o.frequency.exponentialRampToValueAtTime(260,t+.1);g.gain.setValueAtTime(.09,t);g.gain.exponentialRampToValueAtTime(.0001,t+.11);o.connect(g).connect(audioCtx.destination);o.start(t);o.stop(t+.12)}catch(e){}return}
 if(kind==='print'){for(let i=0;i<8;i++)tone(300+[0,140,60,200,90,240,30,170][i],320+[90,30,180,60,220,20,150,80][i],i*.12,.11,'square',.022);return}
 if(kind==='roar'){tone(150,62,0,.75,'sawtooth',.10);tone(95,48,.04,.8,'square',.05);noise(380,.6,.20,'lowpass',1.2);return}
 if(kind==='scream'){tone(900,1500,0,.18,'sawtooth',.045);tone(1500,1350,.18,.34,'sawtooth',.05);tone(1350,700,.52,.18,'sawtooth',.035);return}
 if(kind==='pump'){noise(1500,.09,.22,'bandpass',.7);tone(260,520,0,.08,'sine',.07);return}
 if(kind==='boing'){tone(180,720,0,.16,'sine',.10);tone(720,260,.16,.26,'sine',.08);return}
 if(kind==='plim'){tone(1568,1568,0,.18,'triangle',.09);tone(2093,2093,.12,.4,'triangle',.09);return}
 if(kind==='cri'){for(let i=0;i<3;i++){tone(3300,3500,i*.11,.05,'square',.022);tone(3500,3300,i*.11+.055,.04,'square',.022)}return}
 if(kind==='cash'){[1047,1319,1568,2093].forEach((f,i)=>tone(f,f,i*.07,.35,'triangle',.07));return}
 if(kind==='uia'){tone(330,620,0,.13,'triangle',.09);tone(620,430,.13,.20,'triangle',.09);return}
 if(kind==='voot'){tone(120,420,0,.42,'sawtooth',.07);tone(420,390,.42,.10,'square',.05);return}
 if(kind==='meow'){tone(620,1080,0,.15,'sawtooth',.05);tone(1080,500,.15,.36,'sawtooth',.05);return}
 if(kind==='horn'){for(const [w,l] of [[0,.16],[.22,.5]])for(const f of [233,294])tone(f,f,w,l,'sawtooth',.05);return}
 if(kind==='engine'){for(let i=0;i<9;i++)tone(70+i*13,55+i*13,i*.075,.09,'sawtooth',.09);noise(300,.6,.16,'lowpass',1.6);return}
 if(kind==='whistle'){tone(2100,2500,0,.12,'sine',.05);tone(2500,2000,.13,.24,'sine',.05);return}
 if(kind==='slap'){noise(3200,.07,.42,'bandpass',.5);kind='hit'}
 if(kind==='gavel'){noise(420,.13,.6,'lowpass',.3);tone(180,70,.0,.16,'square',.10);return}
 if(kind==='pan'){tone(880,820,0,.55,'triangle',.10);tone(1330,1290,0,.4,'sine',.05);return}
 if(kind==='splat'){noise(700,.16,.34,'lowpass',.35);kind='pop'}
 if(kind==='block')noise(2600,.06,.14,'bandpass',.7);
 try{const t=audioCtx.currentTime;let o=audioCtx.createOscillator(),g=audioCtx.createGain(),f=audioCtx.createBiquadFilter();const presets={hit:[100,47,.12,'triangle'],kick:[78,30,.18,'sawtooth'],block:[260,85,.08,'triangle'],jump:[210,480,.12,'sine'],power:[210,680,.35,'triangle'],ready:[440,100,.18,'square'],angel:[520,1560,1.1,'sine'],pop:[300,900,.12,'square'],win:[440,780,.32,'sine'],heal:[500,900,.45,'sine'],select:[420,250,.08,'sine']};const p=presets[kind]||presets.hit;
 o.type=p[3];o.frequency.setValueAtTime(p[0],t);o.frequency.exponentialRampToValueAtTime(p[1],t+p[2]);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.065,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+p[2]);f.type='lowpass';f.frequency.value=1700;o.connect(f).connect(g).connect(audioCtx.destination);o.start(t);o.stop(t+p[2]+.02);
 }catch(e){}
}
const GAME_MUSIC={
 rock:{src:'assets/ff11-rock.mp3',loop:true,volume:.42},
 night:{src:'assets/ff11-night.mp3',loop:true,volume:.42},
 martial:{src:'assets/ff11-martial.mp3',loop:true,volume:.42},
 funk:{src:'assets/ff11-funk.mp3',loop:true,volume:.42},
 boss:{src:'assets/ff11-boss.mp3',loop:true,volume:.43},
 batchan:{src:'assets/ff11-batchan.mp3',loop:false,volume:.48}
};
function battleTheme(){
 const ids=state.players.map(p=>p.data.id).sort((a,b)=>a-b);
 if(ids.includes(12))return 'boss';
 const options=state.stage==='night'?['night','night','martial','rock']:['rock','funk','martial','rock'];
 return options[(ids[0]*7+ids[1]*11)%options.length];
}
function musicForState(){
 if(!playing||!state||state.phase==='finished')return null;
 if(state.phase==='result'&&state.drama){
  const b=state.drama.batchan;
  return b&&state.drama.t>=b.start?'batchan':null;
 }
 if(state.phase==='revive')return 'batchan';
 if(state.phase==='intro'&&state.players.some(p=>p.data.id===12))return 'batchan';
 return battleTheme();
}
// A single reusable media element, unlocked by the player's initial click.
// WebAudio gain keeps the mix consistent even on mobile browsers with fixed element volume.
function playMusic(restart=false){
 if(!sound||paused)return;
 const theme=musicForState();if(!theme){stopMusic();return;}
 const track=GAME_MUSIC[theme];
 try{
  if(!music){music=new Audio();music.preload='auto';if(audioCtx){try{musicGain=audioCtx.createGain();audioCtx.createMediaElementSource(music).connect(musicGain).connect(audioCtx.destination)}catch(e){musicGain=null}}}
  if(musicTheme!==theme){
   if(musicTheme&&GAME_MUSIC[musicTheme]?.loop)musicPositions[musicTheme]=music.currentTime;
   music.pause();music.src=track.src;musicTheme=theme;
   if(track.loop&&!restart&&musicPositions[theme]>0){const pos=musicPositions[theme];music.addEventListener('loadedmetadata',()=>{if(musicTheme===theme&&Number.isFinite(music.duration)&&music.duration>0)music.currentTime=pos%music.duration},{once:true})}
  }else if(restart)music.currentTime=0;
  music.loop=track.loop;if(musicGain){music.volume=1;musicGain.gain.value=track.volume}else music.volume=track.volume;
  music.play().catch(()=>{});
 }catch(e){}
}
function stopMusic(){if(music)music.pause()}
function stopSceneSpeech(){if(sceneSpeech){try{window.speechSynthesis?.cancel()}catch(e){}sceneSpeech=null;}}
function shoutMom(){
 if(!sound)return;
 // Use the device's generic Brazilian Portuguese speech voice, not an imitation of Ryan.
 try{const synth=window.speechSynthesis,Speech=window.SpeechSynthesisUtterance;if(!synth||!Speech)return;
  const line=new Speech('Mamãe!');line.lang='pt-BR';line.pitch=1.45;line.rate=1.14;line.volume=1;
  const voices=synth.getVoices();const pt=voices.find(v=>v.lang.toLowerCase()==='pt-br'&&v.localService)||voices.find(v=>v.lang.toLowerCase()==='pt-br');if(pt)line.voice=pt;
  sceneSpeech=line;line.onend=line.onerror=()=>{if(sceneSpeech===line)sceneSpeech=null;};synth.speak(line);
 }catch(e){}
}
function setSound(){sound=!sound;$('soundToggle').innerHTML=sound?'♪ <span>Som</span>':'× <span>Mudo</span>';$('soundToggle').setAttribute('aria-label',sound?'Desativar som':'Ativar som');if(sound){soundReady();if(playing&&!paused)playMusic()}else{stopMusic();window.FF_AUDIO?.stop();stopSceneSpeech()}}
$('soundToggle').onclick=setSound;$('soundBtn2').onclick=()=>{setSound();$('soundBtn2').classList.toggle('off',!sound)};
function buildRoster(){
 const grid=$('roster');grid.replaceChildren();
 roster.forEach((f,i)=>{const b=document.createElement('button');b.className='fighter-card';b.type='button';b.dataset.fighter=i;b.setAttribute('aria-label',f.id+' - '+displayName(f));b.title=f.desc+' — '+f.power;
 const cv=document.createElement('canvas');cv.width=140;cv.height=180;portrait(cv,f);b.append(cv);
 const idx=document.createElement('span');idx.className='index';idx.textContent=String(f.id).padStart(2,'0');b.append(idx);
 const title=document.createElement('span');title.className='fighter-name';title.textContent=displayName(f);b.append(title);
 b.onclick=()=>{soundReady();sfx('select');selected[pick]=i;if(selected[0]===selected[1])selected[1-pick]=(i+1)%roster.length;pick=1-pick;updateSelection();};grid.append(b);
 });updateSelection();
}
// Prévia viva no menu: respira e mostra um golpe de vez em quando.
const heroId=[0,0],heroT=[0,0],HERO_SHOW=[['power',.45],['windup',.10],['punch1',.18],['punch2',.20],['kickup',.13],['kick',.30],['kickup',.12]];
const HERO_OWN={17:[['g_drink',1.1],['punch2',.4],['g_off',.5],['g_aim',.35],['g_threw',.5],['g_angry',.6],['win',.9]],9:[['d_show',.8],['d_grab',.4],['d_pull',.7],['d_tooth',1],['d_brush',.5]],10:[['l_rest',.9],['l_lift',.45],['l_slam',.6],['l_book',.4],['l_scales',1]],19:[['c_tray',.9],['c_aim',.35],['c_throw',.45],['c_pan',.45],['c_cake',1]],8:[['r_hang',.3],['r_pull',.3],['r_hang',.3],['r_pull',.3],['r_hand',.5],['r_hkick',.45],['r_flex',1]],15:[['x_plan',.9],['x_bat',.35],['x_wrench',.45],['x_drive',.6],['x_win',.9]],2:[['b_cheer',.7],['b_crouch',.3],['b_rocket',.45],['b_pom',.45],['b_mega',.7],['b_win',.8]],3:[['i_hold',.9],['i_whistle',.5],['i_aim',.6],['i_hug',1.2],['i_lift',.8]],4:[['m_cool',.9],['m_helmet',.5],['m_rev',.5],['m_helm',.5]],16:[['y_brag',.9],['y_hat',.6],['y_cast',.4],['y_pull',.7],['y_bat',.35],['y_slap',.45],['y_tape',.9],['y_cup',1.1]],13:[['p_chair',1.1],['p_note',.7],['p_brup',.4],['p_broc',.5],['p_salad',.9],['p_hug',1.2]],5:[['t_arms',1.1],['t_shake',.8],['t_point',.7],['t_bagup',.35],['t_bag',.5],['t_chair',1.5]],7:[['n_list',.9],['n_nag',.8],['n_ram',.5],['n_broom',.35],['n_sweep',.5],['n_watch',.7],['n_rich',1.6]],20:[['z_hold',1],['z_press',.7],['z_go',.6],['z_up',.35],['z_bat',.5],['z_fail',.8],['z_win',1.1]],6:[['a_tea',1.1],['a_flower',.9],['a_gasp',.6],['a_rage',.7],['u_roar',.9],['u_up',.4],['u_smash',.7],['u_tea',1.1],['a_shy',.9]],22:[['e_bliss',1],['e_dry',.7],['e_fit',.6],['e_pump',.8],['e_batup',.35],['e_bat',.5],['e_win',1.1]],14:[['k_belt',.7],['k_bow',.6],['k_crane',.7],['k_chopup',.2],['k_chop',.5],['k_highkick',.4],['k_proud',.8]],21:[['f_stool',.9],['f_sardine',.9],['f_fish',.9],['f_lift',.8]],12:[['nono',.6],['disco1',.25],['disco2',.25],['disco1',.25],['disco2',.25],['laugh',.6]]};
function drawHero(i){
 const c=$('hero'+(i+1)),x=c.getContext('2d'),f=roster[selected[i]];
 if(!animOf(f.id)){portrait(c,f,true,i===1);return}
 x.clearRect(0,0,c.width,c.height);let t=heroT[i]%6.5,name='idle';
 for(const [n,d] of HERO_OWN[f.id]||HERO_SHOW){if(t<d){name=n;break}t-=d}
 drawPose(x,f.id,name,i?200:140,c.height-14,f.id===12?345:402,i?-1:1,name==='idle'?{breath:heroT[i]}:{});
}
let menuPrev=0;
function menuLoop(t){
 requestAnimationFrame(menuLoop);if(playing||t-menuPrev<30)return;
 const dt=Math.min(.1,(t-menuPrev)/1000);menuPrev=t;for(let i=0;i<2;i++){heroT[i]+=dt;if(animOf(roster[selected[i]].id))drawHero(i)}
}
function updateSelection(){
 Array.from($('roster').children).forEach((b,i)=>{b.classList.toggle('selected1',selected[0]===i);b.classList.toggle('selected2',selected[1]===i);b.querySelector('.tag')?.remove();if(selected.includes(i)){const s=document.createElement('span');s.className='tag';s.textContent=selected[0]===i?'P1':mode==='solo'?'CPU':'P2';b.append(s)}});
 $('selectHint').textContent=pick===0?'Selecione o jogador 1':mode==='solo'?'Selecione o adversário':'Selecione o jogador 2';$('switchPick').textContent=pick===0?'Escolher adversário ↔':'Escolher jogador 1 ↔';
 for(let i=0;i<2;i++){const f=roster[selected[i]],n=i+1;loadAnim(f.id);if(f.id===20)loadAnim('chi');if(f.id===13||f.id===5)loadAnim('cat');if(f.id===5){loadAnim('cat2');loadAnim('cat3')}if(f.id===3||f.id===11)loadAnim('dog');if(f.id===3)loadAnim('pin');if(heroId[i]!==f.id){heroId[i]=f.id;heroT[i]=0}drawHero(i);$('number'+n).textContent=String(f.id).padStart(2,'0');$('name'+n).textContent=displayName(f);$('class'+n).textContent=f.alias;$('power'+n).textContent=f.power;
 const s=$('stats'+n);s.replaceChildren();[['Força',f.force],['Velocidade',f.speed],['Defesa',f.guard]].forEach(([label,value])=>{const d=document.createElement('div');d.className='stat';d.innerHTML='<span>'+label+'</span><div class="stat-bar"><b style="width:'+value+'%"></b></div>';s.append(d)});
 }
}
$('switchPick').onclick=()=>{pick=1-pick;updateSelection()};function setMode(m){mode=m;$('soloMode').classList.toggle('active',mode==='solo');$('duoMode').classList.toggle('active',mode==='duo');$('opponentLabel').textContent=mode==='solo'?'COMPUTADOR':'JOGADOR 2';$('difficultyBox').style.visibility=mode==='solo'?'visible':'hidden';updateSelection()}
$('soloMode').onclick=()=>setMode('solo');$('duoMode').onclick=()=>setMode('duo');
function openNames(){
 const d=$('nameFields');d.replaceChildren();roster.forEach(f=>{const row=document.createElement('div');row.className='name-row';const c=document.createElement('canvas');c.width=88;c.height=110;portrait(c,f);const label=document.createElement('label');label.textContent=f.id+' • '+f.desc;const input=document.createElement('input');input.maxLength=40;input.placeholder=f.alias;input.value=names[f.id]??f.name;input.dataset.nameId=f.id;label.append(input);row.append(c,label);d.append(row)});
 $('namesDialog').showModal();
}
function collectNames(){let n={};document.querySelectorAll('[data-name-id]').forEach(x=>{n[x.dataset.nameId]=x.value.trim()});return n;}
$('editBtn').onclick=openNames;$('closeNames').onclick=()=>$('namesDialog').close();
$('saveNames').onclick=()=>{names=collectNames();try{localStorage.setItem('ff-names-v1',JSON.stringify(names))}catch(e){}$('namesDialog').close();buildRoster()};
$('exportNames').onclick=()=>{const a=document.createElement('a'),n=collectNames();a.href=URL.createObjectURL(new Blob([JSON.stringify(n,null,2)],{type:'application/json'}));a.download='family-fighters-nomes.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)};
$('helpBtn').onclick=()=>{if(playing&&!paused&&state.phase!=='finished')pauseGame();$('helpDialog').showModal()};$('closeHelp').onclick=$('helpOk').onclick=()=>$('helpDialog').close();
for(const i of Object.values(atlas))i.addEventListener('load',buildRoster);buildRoster();requestAnimationFrame(menuLoop);

const canvas=$('gameCanvas'),ctx=canvas.getContext('2d');
// ---- Tela: a janela do jogo se molda ao espaço livre, sem cortar lutadores nem botões ----
const isTouch=matchMedia('(pointer:coarse)').matches,cell=$('stageCell'),view=canvas.parentElement;
function fitScreen(){
 const a=cell.clientWidth,b=cell.clientHeight;if(!a||!b)return;const ratio=a/b;
 if(ratio<1.15){VT=130;VH=850;VW=Math.round(clamp(850*ratio,690,977))}else{VT=0;VH=720;VW=Math.round(clamp(720*ratio,828,W))}
 const k=Math.min(a/VW,b/VH);view.style.width=Math.floor(VW*k)+'px';view.style.height=Math.floor(VH*k)+'px';
 RK=clamp(k*(window.devicePixelRatio||1),.7,isTouch?1.2:1.5);
 const cw=Math.round(VW*RK),ch=Math.round(VH*RK);if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;if(state)draw()}
}
new ResizeObserver(fitScreen).observe(cell);
const root=document.documentElement,fullOn=()=>!!(document.fullscreenElement||document.webkitFullscreenElement),canFull=!!(root.requestFullscreen||root.webkitRequestFullscreen);
const installed=()=>matchMedia('(display-mode:standalone)').matches||matchMedia('(display-mode:fullscreen)').matches||navigator.standalone===true;
let wantFull=true;try{wantFull=localStorage.getItem('ff-full')!=='0'}catch(e){}
function goFull(){if(!canFull||fullOn())return;try{const p=root.requestFullscreen?root.requestFullscreen({navigationUI:'hide'}):root.webkitRequestFullscreen();p?.catch?.(()=>{})}catch(e){}}
function toggleFull(){wantFull=!fullOn();try{localStorage.setItem('ff-full',wantFull?'1':'0')}catch(e){}if(wantFull)goFull();else(document.exitFullscreen||document.webkitExitFullscreen).call(document)}
function syncFull(){const on=fullOn();for(const id of ['fullBtn','fullBtn2']){$(id).hidden=!canFull||(!on&&installed()&&!matchMedia('(display-mode:standalone)').matches);$(id).setAttribute('aria-label',on?'Sair da tela cheia':'Tela cheia');$(id).title=on?'Sair da tela cheia':'Tela cheia'}$('fullBtn').querySelector('span').textContent=on?'Sair da tela cheia':'Tela cheia'}
$('fullBtn').onclick=$('fullBtn2').onclick=toggleFull;for(const e of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(e,syncFull);syncFull();
// Instalar como aplicativo: Chrome/Edge avisam quando é possível; no iPhone é pelo menu Compartilhar.
let installAsk=null;const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
if(isIOS&&!installed())$('installBtn').hidden=false;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installAsk=e;$('installBtn').hidden=false});
addEventListener('appinstalled',()=>{installAsk=null;$('installBtn').hidden=true});
$('installBtn').onclick=async()=>{if(!installAsk){$('installDialog').showModal();return}const a=installAsk;installAsk=null;a.prompt();const c=await a.userChoice;$('installBtn').hidden=c.outcome==='accepted'};
$('closeInstall').onclick=$('installOk').onclick=()=>$('installDialog').close();
let state=null,paused=false,previous=0,raf=0;
const bind1={left:'a',right:'d',jump:'w',block:'s',punch:'j',kick:'k',special:'l',guardian:'i',attack:' '},bind2={left:'arrowleft',right:'arrowright',jump:'arrowup',block:'arrowdown',punch:'b',kick:'n',special:'m',guardian:'h',attack:'enter'};
const gameKeys=new Set([...Object.values(bind1),...Object.values(bind2),'escape',' ']);function down(k){if(!keys.has(k))pressed.add(k);keys.add(k)}function up(k){keys.delete(k)}
addEventListener('keydown',ev=>{if(!playing||ev.target?.matches?.('input,select,textarea'))return;let k=ev.key.toLowerCase();if(gameKeys.has(k))ev.preventDefault();if(k==='escape'&&!ev.repeat){if(state.phase!=='finished')pauseGame();return}if(gameKeys.has(k))down(k)});
addEventListener('keyup',ev=>up(ev.key.toLowerCase()));addEventListener('blur',()=>{keys.clear();pressed.clear();document.querySelectorAll('.held').forEach(b=>b.classList.remove('held'));if(playing&&!paused&&state?.phase==='fight')pauseGame()});
document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;const release=e=>{up(k);b.classList.remove('held')};b.addEventListener('pointerdown',e=>{e.preventDefault();soundReady();b.setPointerCapture(e.pointerId);down(k);b.classList.add('held')});for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,release)});
function fighter(index,x,face,team){return{data:roster[index],x,y:0,vy:0,face,team,hp:100,shownHP:100,energy:scheme==='simple'&&(team===0||mode==='duo')?65:25,shield:0,transformed:0,freeze:0,stun:0,flash:0,attack:null,block:false,move:0,guardianUsed:false,guardianFx:0,dogFx:0,autoAttack:0,autoSpecial:0,nextKick:true,cpuWait:0,cpuBlock:0,cpuMove:0,cpuCombo:0,combo:0,comboTimer:0,
 chain:0,chainT:0,seq:0,flyNext:false,push:0,kd:null,inv:0,hurtT:0,land:0,walkT:0,pose:'idle',prevPose:'idle',poseT:1,trail:[],trailT:0,revives:0}};
// Em telas estreitas os dois lutadores nunca se afastam mais do que cabe na janela.
const maxGap=()=>VW>=W?W:VW-250,spawnGap=()=>Math.min(250,maxGap()/2-10);
function keepInView(players,x0){
 if(VW>=W||players!==state.players)return;const [p,q]=players;let over=Math.abs(p.x-q.x)-maxGap();if(over<=0)return;
 const s=q.x>=p.x?1:-1,a=Math.max(0,(x0[0]-p.x)*s),b=Math.max(0,(q.x-x0[1])*s);
 if(a+b>0){const k=Math.min(1,over/(a+b));p.x+=s*a*k;q.x-=s*b*k;over-=(a+b)*k}
 if(over>0){const m=Math.min(over/2,14);p.x+=s*m;q.x-=s*m}
}
function startRound(round,wins){
 stopSceneSpeech();window.FF_AUDIO?.stop();if(round===1)musicPositions={};
 state={round,wins,phase:'intro',intro:2.35,time:60,phaseTimer:0,players:[fighter(selected[0],W/2-spawnGap(),1,0),fighter(selected[1],W/2+spawnGap(),-1,1)],particles:[],projectiles:[],ripples:[],texts:[],shake:0,flash:0,elapsed:0,sparks:[],dust:[],hitstop:0,slow:0,ko:0,revive:null,cam:{x:W/2,z:1,kick:0},stage:$('arenaSelect').value,fx:[],lastWinner:-1,drama:null};
 $('roundText').textContent='ROUND '+state.round; $('pauseOverlay').classList.remove('matheus-win');paused=false;$('pauseOverlay').hidden=true;$('pauseBtn').innerHTML='Ⅱ <span>Pausar</span>';keys.clear();pressed.clear();updateSimpleStatus();sfx('ready');
 if(playing)playMusic(round===1||musicForState()==='batchan');
}
function startMatch(){selected.forEach(i=>loadAnim(roster[i].id));if(selected.some(i=>roster[i].id===11||roster[i].id===3))loadAnim('dog');if(selected.some(i=>roster[i].id===3))loadAnim('pin');if(selected.some(i=>roster[i].id===13||roster[i].id===5))loadAnim('cat');if(selected.some(i=>roster[i].id===20))loadAnim('chi');if(selected.some(i=>roster[i].id===5)){loadAnim('cat2');loadAnim('cat3')}if(selected.some(i=>roster[i].id===1)&&selected.some(i=>roster[i].id===8))loadAnim(10);scheme=$('controlMode').value==='classic'?'classic':'simple';soundReady();$('selection').hidden=true;$('battle').hidden=false;document.body.classList.add('in-battle');$('classicControls').hidden=scheme==='simple';$('p2Touch').hidden=mode==='solo'||scheme==='simple';$('simpleControls').hidden=scheme!=='simple';$('simpleP2').hidden=mode==='solo';document.body.classList.toggle('simple-battle',scheme==='simple');document.body.classList.toggle('duo-battle',mode==='duo');$('simpleName1').textContent='P1 · '+displayName(roster[selected[0]]);$('simpleName2').textContent='P2 · '+displayName(roster[selected[1]]);playing=true;startRound(1,[0,0]);previous=0;canvas.focus({preventScroll:true});if(!raf)raf=requestAnimationFrame(loop)}
function backToSelect(){stopSceneSpeech();$('pauseOverlay').classList.remove('matheus-win');playing=false;paused=false;stopMusic();window.FF_AUDIO?.stop();keys.clear();pressed.clear();$('battle').hidden=true;$('selection').hidden=false;document.body.classList.remove('in-battle');document.body.classList.remove('simple-battle');document.body.classList.remove('duo-battle');$('pauseOverlay').hidden=true;updateSelection()}
function pauseGame(){if(!playing||state.phase==='finished')return;paused=!paused;$('pauseOverlay').hidden=!paused;$('pauseBtn').innerHTML=paused?'▶ <span>Voltar</span>':'Ⅱ <span>Pausar</span>';if(paused){keys.clear();pressed.clear();stopMusic();window.FF_AUDIO?.stop();stopSceneSpeech();$('overlayTitle').textContent='Pausa';$('overlayMessage').textContent='A luta está pausada.';$('resumeBtn').hidden=false;$('resumeBtn').textContent='Continuar'}else{playMusic();previous=0;canvas.focus({preventScroll:true})}}
$('startBtn').onclick=()=>{if(isTouch&&wantFull)goFull();startMatch();fitScreen()};$('backBtn').onclick=$('chooseBtn').onclick=backToSelect;$('pauseBtn').onclick=pauseGame;$('resumeBtn').onclick=()=>{if(paused)pauseGame()};$('rematchBtn').onclick=()=>{startRound(1,[0,0]);canvas.focus({preventScroll:true})};
function getInput(map){return{combo:keys.has(map.block)?(pressed.has(map.kick)?'sweep':pressed.has(map.punch)?'throw':null):null,move:(keys.has(map.right)?1:0)-(keys.has(map.left)?1:0),jump:pressed.has(map.jump),block:keys.has(map.block),punch:pressed.has(map.punch)||keys.has(map.punch),kick:pressed.has(map.kick)||keys.has(map.kick),special:pressed.has(map.special),guardian:pressed.has(map.guardian)}}
function easySolo(){return scheme==='simple'&&mode==='solo'&&$('difficulty').value==='easy'}
const AUTO_SEQ=['punch','punch','punch','kick','sweep','punch','punch','punch','fly','throw'];
function simpleInput(map,p,q,dt){
 const manual=getInput(map),out={move:manual.move,jump:manual.jump,block:manual.block,punch:false,kick:false,special:false,guardian:manual.guardian,combo:manual.combo};
 const wants=pressed.has(map.attack)||pressed.has(map.punch)||pressed.has(map.kick);
 const held=keys.has(map.attack)||keys.has(map.punch)||keys.has(map.kick);
 const distance=Math.abs(q.x-p.x),direction=Math.sign(q.x-p.x);
 if(out.block&&pressed.has(map.attack))out.combo=distance<172?'throw':'sweep';
 if(wants||held)p.autoAttack=2.8;else p.autoAttack=Math.max(0,p.autoAttack-dt);
 if(manual.special&&p.energy>=65)p.autoSpecial=2.8;else p.autoSpecial=Math.max(0,p.autoSpecial-dt);
 if(out.block){p.autoAttack=0;p.autoSpecial=0;return out}
 if(p.flyNext){if(p.y>0){out.move=distance>150?direction:0;if(p.vy<330){out.kick=true;p.flyNext=false}}else p.flyNext=false;return out}
 if(p.attack||p.stun||p.freeze||p.kd)return out;
 if(p.autoSpecial>0&&p.energy>=65){
  if(distance>powerDist(p.data))out.move=direction;
  else if(!q.kd){out.special=true;p.autoSpecial=0;}
  return out;
 }
 if(p.autoAttack>0&&raging(p)&&!(p.slipCd>0)&&distance>250&&!q.kd&&p.y===0){out.slipper=true;p.autoAttack=0;return out}
 if(p.autoAttack>0){
  if(q.kd||q.inv>0){if(distance>230)out.move=direction;return out}
  const type=keys.has(map.kick)?'kick':keys.has(map.punch)?'punch':AUTO_SEQ[p.seq%AUTO_SEQ.length];
  const reach=type==='fly'?300:MOVES[type==='punch'?'punch1':type].range-16;
  if(distance>reach||Math.abs(q.y-p.y)>145)out.move=direction;
  else{p.seq++;p.autoAttack=0;out.move=0;
   if(type==='fly'){out.jump=true;out.move=direction;p.flyNext=true}
   else if(type==='sweep'||type==='throw')out.combo=type;
   else{out.kick=type==='kick';out.punch=type==='punch'}}
 }
 return out;
}
function playerInput(map,p,q,dt){if(scheme==='simple')return simpleInput(map,p,q,dt);const o=getInput(map);if(o.kick&&raging(p)&&!(p.slipCd>0)&&Math.abs(q.x-p.x)>250&&p.y===0){o.slipper=true;o.kick=false}return o}
function updateSimpleStatus(){
 if(scheme!=='simple'||!state)return;
 for(let i=0;i<2;i++){
  const f=state.players[i],n=i+1,ready=f.energy>=65;
  $('powerLabel'+n).textContent=(i?'M':'L')+' · '+(ready?'Pronto!':Math.floor(f.energy/65*100)+'%');
  $('powerButton'+n).classList.toggle('ready',ready);
  $('guardianLabel'+n).textContent=(i?'H':'I')+' · '+(f.guardianUsed?'Usado':'Surpresa');
  $('guardianButton'+n).classList.toggle('used',f.guardianUsed);
 }
}
function cpuInput(p,q,dt){
 const difficulty=$('difficulty').value,d=Math.abs(q.x-p.x),approach=Math.sign(q.x-p.x);const out={move:0,jump:false,block:false,punch:false,kick:false,special:false,guardian:false,combo:null};
 if(p.kd)return out;
 p.cpuWait-=dt;p.cpuBlock=Math.max(0,p.cpuBlock-dt);
 if(p.y>0){out.move=d>150?approach:0;if(p.vy<260&&d<290)out.kick=true;return out}
 if(q.kd||q.inv>0){out.move=d<250?-approach*.6:d>380?approach*.6:0;return out}
 if(easySolo()){
  if(p.cpuWait>0){out.move=d>230?approach*.55:0;return out}
  p.cpuWait=rand(.95,1.7);
  if(raging(p)&&d>250&&!(p.slipCd>0)&&Math.random()<.6){out.slipper=true;return out}
  if(d>195){out.move=approach*.55;return out}
  const r=Math.random();if(r<.40)out.punch=true;else if(r<.52)out.kick=true;else if(r<.58)out.combo='sweep';
  return out;
 }
 if(p.cpuBlock>0){out.block=true;return out}
 if(p.cpuCombo>0&&!p.attack&&p.chainT>0&&d<200){p.cpuCombo--;out.punch=true;return out}
 // The surprise is activated only by a human player.
 if(p.cpuWait>0){out.move=d>195?approach:0;return out;}
 const skill=difficulty==='hard'?1:difficulty==='easy'?.36:.68;p.cpuWait=rand(.2,.75)*(1.2-skill*.55);
 if(raging(p)&&d>250&&!(p.slipCd>0)&&Math.random()<.75){out.slipper=true;return out}
 if(p.energy>=65&&d<powerDist(p.data)&&Math.random()<skill*.58)out.special=true;
 if(q.attack&&d<250&&Math.random()<skill*.62){p.cpuBlock=rand(.25,.55);out.block=true}
 else if(d>195){out.move=approach;out.jump=Math.random()<skill*.22&&d>250}
 else{const r=Math.random();
  if(r<.46){out.punch=true;p.cpuCombo=Math.random()<skill?2:1}
  else if(r<.70)out.kick=true;else if(r<.84)out.combo='sweep';else if(d<170)out.combo='throw';else out.kick=true}
 return out;
}
// wind = preparação, active = acerto, recover = retorno. launch = [vel. horizontal, vertical] derruba.
const MOVES={
 punch1:{wind:.075,active:.10,recover:.15,range:200,damage:5,knock:30,at:300,poses:['windup','punch1','punch1']},
 punch2:{wind:.065,active:.10,recover:.17,range:206,damage:6,knock:38,at:300,poses:['idle','punch2','punch2']},
 upper:{wind:.10,active:.13,recover:.27,range:192,damage:10,launch:[210,640],at:330,poses:['crouch','upper','upper'],heavy:true},
 kick:{wind:.13,active:.13,recover:.24,range:232,damage:10,knock:85,at:270,poses:['kickup','kick','kickup']},
 sweep:{wind:.12,active:.13,recover:.26,range:226,damage:8,launch:[110,330],at:60,poses:['crouch','sweep','crouch'],heavy:true},
 flykick:{wind:.04,active:.50,recover:.05,range:216,damage:11,launch:[320,330],at:250,poses:['jump','flykick','jump'],air:true,heavy:true},
 throw:{wind:.15,active:.08,recover:.44,range:176,damage:12,launch:[-330,600],at:250,poses:['grab','grab','throw'],grab:true,heavy:true},
 dash:{wind:.17,active:.30,recover:.24,range:216,damage:24,launch:[380,430],at:260,poses:['power','flykick','kickup'],heavy:true},
 burst:{wind:.27,active:.30,recover:.30,range:272,damage:21,launch:[350,500],at:260,poses:['power','upper','upper'],heavy:true},
 cast:{wind:.16,active:.16,recover:.16,poses:['power','punch2','punch2']},
 landed:{launch:[-300,560],at:250},
 pose:{wind:.5,active:.08,recover:.05,poses:['power','power','idle']}
};
 // Neusa: garça, golpe de mão aberta e risada
const KIAI={wind:.42,active:.26,recover:.42,range:262,damage:22,launch:[360,520],at:240,poses:['k_crane','k_chop','k_proud'],heavy:true};MOVES.kiai=KIAI;
// Marcelo: arma a vara, lança e puxa quem fisgar
MOVES.fish={wind:.34,active:.30,recover:.80,poses:['f_back','f_cast','f_reel']};
const isKick=t=>['kick','sweep','flykick','dash'].includes(t);
function addText(text,x,y,color='#fff',size=26){state.texts.push({text,x,y,color,size,t:1.0,max:1})}
function emit(x,y,color,num=15,force=240){for(let i=0;i<num;i++){let a=rand(0,Math.PI*2),v=rand(force*.18,force);state.particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-30,t:rand(.22,.6),max:.6,color,size:rand(2,6)})}}
function puff(x,n=6,spread=120,y=GROUND){for(let i=0;i<n;i++)state.dust.push({x:x+rand(-26,26),y:y+rand(-4,6),vx:rand(-spread,spread),t:0,max:rand(.35,.7),r:rand(9,22)})}
function spark(x,y,color,big){state.sparks.push({x,y,color,t:0,max:big?.24:.17,r:big?118:74,a:rand(0,3)})}
function ring(x,y,color,r=140){state.ripples.push({x,y,color,t:.55,max:.55,r});}
// ===== Golpes com a cara de cada um =====
const has=(id,n)=>!!animOf(id)?.f[n];
Object.assign(MOVES,{
 belly:{...MOVES.throw,launch:[440,430],poses:['crouch','grab','grab'],txt:'BARRIGADA!'},
 slip:{at:310},slipend:{at:310,launch:[260,430]},cup:{at:320},cupend:{at:320,launch:[240,420]},
 truck:{at:190,launch:[640,560]},bite:{at:90},biteend:{at:90,launch:[230,430]},
 tooth:{at:330,launch:[230,460]},gavel:{at:320,launch:[320,540]},toss:{at:260,launch:[360,470]},
 tuna:{at:270,launch:[330,520]},torp:{at:260,launch:[430,440]},cream:{at:330},creamend:{at:60,launch:[330,440]},quake:{at:60,launch:[330,470]},bike:{at:230,launch:[560,560]}
});
// golpe que fecha o combo: cada um usa a ferramenta da profissão
const SIGN={9:{poses:['d_bat','d_brush','d_brush'],txt:'ESCOVA AÍ!'},10:{poses:['l_point','l_book','l_book'],txt:'ARTIGO 1º!'},
 19:{poses:['c_aim','c_pan','c_pan'],txt:'TÓIN!',snd:'pan'},15:{poses:['x_bat','x_wrench','x_wrench'],txt:'APERTA AÍ!',snd:'pan'},
 8:{poses:['r_hand','r_hkick','r_hand'],txt:'PARADA DE MÃO!'},2:{poses:['b_crouch','b_pom','b_pom'],txt:'VAI, TIME!'},
 3:{poses:['i_point','i_aim','i_aim'],txt:'GRRRR!',snd:'bark'},4:{poses:['windup','m_helm','m_helm'],txt:'CAPACETADA!'},16:{poses:['y_bat','y_slap','y_slap'],txt:'VOOOOOT!',snd:'splat'},13:{poses:['p_brup','p_broc','p_broc'],txt:'FIBRA NELES!',snd:'slap'},5:{poses:['t_bagup','t_bag','t_bag'],txt:'OLHA A RAÇÃO!',snd:'slap'},7:{poses:['n_broom','n_sweep','n_sweep'],txt:'VASSOURADA!',snd:'slap'},20:{poses:['z_up','z_bat','z_bat'],txt:'CHIHUAHUADA!',snd:'slap'},6:{poses:['a_cakeup','a_cake','a_cake'],txt:'BOLO NA CARA!',snd:'splat',frost:true},22:{poses:['e_batup','e_bat','e_bat'],txt:'HIDRATADA!',snd:'slap',frost:true,cream:true}};
// poder próprio: golpe roteirizado em updateOwn. dist = de quão perto ele é usado
const OWN={17:{type:'slippers',total:1.36,dist:640},9:{type:'dent',total:1.2,dist:300},10:{type:'court',total:1.15,dist:290},19:{type:'cupcakes',total:1.25,dist:640},
 8:{type:'plank',total:1.62,dist:560},15:{type:'lorry',total:1.35,dist:9999},2:{type:'cheer',total:1.32,dist:520},3:{type:'pack',total:1.0,dist:9999},4:{type:'moto',total:1.5,dist:9999},16:{type:'derby',total:2.0,dist:640},13:{type:'therapy',total:1.7,dist:640},5:{type:'cats',total:2.6,dist:640},7:{type:'sermon',total:2.25,dist:640},20:{type:'print',total:3.4,dist:640},6:{type:'giant',total:2.15,dist:520},22:{type:'lotion',total:2.75,dist:640}};
const OWN_NEED={17:'g_off',9:'d_pull',10:'l_slam',19:'c_throw',8:'r_torp',15:'x_truck',2:'b_dive',3:'i_whistle',4:'m_wheelie',16:'y_fish',13:'p_couch',5:'t_shake',7:'n_ram',20:'z_print',6:'u_smash',22:'e_pump'};
const powerDist=d=>OWN[d.id]?OWN[d.id].dist:d.kind==='dash'||d.kind==='burst'?210:9999;
const INTRO={17:'g_drink',9:'d_invite',10:'l_rest',19:'c_tray',8:'r_pull',15:'x_plan',2:'b_cheer',3:'i_hold',4:'m_cool',16:'y_brag',13:'p_chair',5:'t_arms',7:'n_list',20:'z_hold',6:'a_tea',22:'e_bliss'};
const WINS={17:[['win',1.1],['g_drink',1.1]],9:[['d_tooth',1.2],['d_invite',1]],10:[['l_scales',1.2],['l_proud',1.1]],19:[['c_cake',1.2],['c_taste',1.1]],8:[['r_flex',1.1],['r_push',.5],['r_plank',.4],['r_push',.4]],
 15:[['x_win',1.1],['x_idea',1]],2:[['b_win',.7],['b_cheer',.6],['b_mega',.9]],3:[['i_hug',1.5],['i_lift',1.1]],4:[['m_win',9]],16:[['y_cup',1.4],['y_tape',1.1],['y_brag',.9]],13:[['p_hug',1.5],['p_salad',1.2],['p_note',.8]],5:[['t_chair',2.2],['t_arms',1.2]],7:[['n_rich',9]],20:[['z_win',1.6],['z_hold',1.3]],6:[['a_tea',1.5],['a_flower',1.3]],22:[['e_win',1.6],['e_bliss',1.4]]};
const NAGS=['OLHA ESSA BAGUNÇA!','E A LOUÇA?!','LEVA O CASACO!','TIRA O SAPATO!','APAGA ESSA LUZ!','JÁ COMEU HOJE?','LARGA O CELULAR!','AQUI NÃO É HOTEL!','E ESSE CABELO?!','TOALHA NA CAMA?!'];
const LOSER={9:'CADÊ MEU DENTE?!',10:'EU VOU RECORRER!',17:'CHINELO NÃO VALE!',19:'QUE GLACÊ GOSTOSO!',15:'ANOTA A PLACA!',8:'VOU PRA ACADEMIA!',2:'DE ONDE ELA VEIO?!',3:'TIRA O PINSCHER!',4:'CADÊ O CAPACETE?!',16:'HISTÓRIA DE PESCADOR!',13:'EU SÓ QUERIA DESABAFAR!',5:'ATCHIM! É MUITO GATO!',20:'ISSO É PLÁSTICO?!',6:'ELA ERA TÃO DELICADA!',22:'TÔ ESCORREGANDO!',14:'ELA É FAIXA PRETA!',21:'FUI FISGADO!',11:'CUIDADO, CACHORRA!'};
// Yo de chapéu: modo competição até o fim do round
const COMP={idle:'y_idle',crouch:'y_idle',windup:'y_idle',walk1:'y_walk1',walk2:'y_walk2',walk3:'y_walk1',walk4:'y_walk2',kickup:'y_walk2',punch1:'y_punch',punch2:'y_punch',kick:'y_kick',block:'y_block',hurt:'y_hurt',power:'y_brag'};
// Thata: super delicada... até se irritar
const BIG={idle:'u_idle',crouch:'u_idle',block:'u_idle',windup:'u_idle',kickup:'u_idle',hurt:'u_idle',walk1:'u_walk1',walk2:'u_walk2',walk3:'u_walk1',walk4:'u_walk2',punch1:'u_punch',punch2:'u_punch',kick:'u_punch',upper:'u_up',jump:'u_up',grab:'u_up',sweep:'u_smash',flykick:'u_smash',throw:'u_smash',power:'u_roar',win:'u_roar',a_cakeup:'u_up',a_cake:'u_smash',a_tea:'u_tea',a_flower:'u_roar'};
const compPose=(p,n)=>{const m=p.comp?COMP:p.big>0&&!p.kd?BIG:null;return m&&m[n]&&has(p.data.id,m[n])?m[n]:n};
const SORRY=['DESCULPA!','FOI SEM QUERER!','COM LICENÇA!','AI, PERDÃO!','MACHUCOU?'];
const onCouch=p=>p.couch>state.elapsed;
const raging=p=>!!p.rage&&!p.kd&&has(17,'g_angry');
const pick1=l=>l[Math.floor(Math.random()*l.length)];
function addFx(o){state.fx.push({t:0,h:0,rot:0,vr:0,vx:0,vh:0,g:0,life:2.4,color:'#fff',...o})}
function throwSlipper(p,last,low){
 addFx({kind:'prop',id:17,name:'g_slipper',size:40,team:p.team,x:p.x+p.face*120,h:p.y+(low?205:300),vx:p.face*820,vh:low?90:40,g:260,vr:p.face*17,dmg:last?11:8,type:last?'slipend':'slip',knock:55,color:'#ffca65',txt:pick1(['PLAFT!','CHINELADA!','TOMA!']),snd:'slap'});sfx('whoosh');
}
function strike(o,p,q){
 const e=p.energy,clean=!(q.block&&q.y<25)&&q.shield<=0;o.hit=true;hit(p,q,o.dmg,o.knock||50,o.color,o.type);p.energy=Math.min(p.energy,e+4);if(o.snd)sfx(o.snd);
 if(clean){if(o.txt)addText(o.txt,q.x,GROUND-q.y-405,o.color,30);if(o.frost)addFx({kind:'frost',cream:o.cream,team:p.team,life:2.2,seed:Math.random()*9})}
 if(o.kind==='prop'){o.vx*=-.22;o.vh=330;o.g=1350;o.life=o.t+.85}
 return clean;
}
function a_quake(q){emit(q.x,GROUND-30,'#ff9aba',26,380);state.shake=Math.max(state.shake,14)}
function updateFx(dt){
 for(const o of state.fx){
  if(o.kind==='quake'&&state.shake<5)state.shake=5;
  o.t+=dt;if(o.x===undefined)continue;o.x+=o.vx*dt;o.h+=o.vh*dt;o.vh-=o.g*dt;o.rot+=o.vr*dt;
  if(o.kind==='prop'&&o.h<14&&o.vh<0){o.h=14;o.vh*=-.35;o.vx*=.5;o.vr*=.4;if(!o.hit){o.hit=true;o.life=Math.min(o.life,o.t+.7)}}
  const p=state.players[o.team],q=state.players[1-o.team];
  if(o.kind==='truck'&&Math.random()<dt*40)puff(o.x-Math.sign(o.vx)*230,1,60);
  if(!o.dmg||o.hit||state.phase!=='fight'||q.kd||q.inv>0||q.hp<=0)continue;
  const nose=o.kind==='truck'?o.x+Math.sign(o.vx)*190:o.x;
  if(Math.abs(q.x-nose)<(o.kind==='truck'?100:64)&&o.h<q.y+400&&o.h>q.y-40&&(o.kind!=='truck'||q.y<330)){const ok=strike(o,p,q);if((o.kind==='truck'||o.name==='y_fish'||o.last)&&p.attack)p.attack.ok=ok;if(o.kind==='pchi'){emit(q.x,GROUND-90,o.color,16,300);if(o.last)addFx({kind:'bits',team:p.team,x:q.x,life:1.6})}else if(o.kind==='quake'){a_quake(q)}else if(o.kind==='cream'){emit(q.x-Math.sign(o.vx)*30,GROUND-o.h,'#ffffff',14,240);if(o.last&&ok){addFx({kind:'goo',team:p.team,x:q.x,life:2.8});sfx('boing')}}else if(o.last&&ok)addFx({kind:'pile',team:p.team,life:3})}
 }
 state.fx=state.fx.filter(o=>o.t<o.life&&(o.x===undefined||o.x>-700&&o.x<W+700));
}
function drawProp(id,name,x,y,size,rot=0,face=1,alpha=1){const a=animOf(id),F=a&&a.f[name];if(!F)return;const k=size/F[3];ctx.save();ctx.globalAlpha*=alpha;ctx.translate(x,y);ctx.rotate(rot);ctx.scale(face*k,k);ctx.drawImage(animImg[id],F[0],F[1],F[2],F[3],-F[2]/2,-F[3]/2,F[2],F[3]);ctx.restore()}
// Chihuahuas de plástico: o branquinho pintado de uma cor só, com as camadas da impressão
const PLASTICS=['#ff8a2b','#ff6fae','#4aa8ff','#ffd23f','#a77bff','#5fe0a0'],plasticCache={};
function plasticAtlas(color){if(plasticCache[color])return plasticCache[color];const im=animImg.chi,s=.42,c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);const g=c.getContext('2d');g.drawImage(im,0,0,c.width,c.height);g.globalCompositeOperation='lighten';g.fillStyle='#8d8d8d';g.fillRect(0,0,c.width,c.height);g.globalCompositeOperation='multiply';g.fillStyle=color;g.fillRect(0,0,c.width,c.height);g.globalCompositeOperation='source-over';g.fillStyle='#00000024';for(let y=0;y<c.height;y+=5)g.fillRect(0,y,c.width,2);g.globalCompositeOperation='destination-in';g.drawImage(im,0,0,c.width,c.height);return plasticCache[color]={c,s}}
function drawPlastic(name,color,x,y,height,face,show){const a=animOf('chi');if(!a)return;const {c,s}=plasticAtlas(color),F=a.f[name],k=height/a.H,cut=F[3]*(1-show),h=F[3]-cut;if(h<2)return;ctx.save();ctx.translate(x,y);ctx.scale(face*k,k);ctx.drawImage(c,F[0]*s,(F[1]+cut)*s,F[2]*s,h*s,-F[4],-h,F[2],h);ctx.restore()}
function drawFx2(front){
 if(front)for(const p of state.players){const R=p.attack&&p.attack.type==='derby'&&{y_cast:[[345,372],[400,415],[455,458]],y_pull:[[185,360],[225,435],[280,495],[337,526]]}[p.pose];if(!R)continue;const an=animOf(16),F=an.f[p.pose],k=397/an.H;ctx.save();ctx.lineCap=ctx.lineJoin='round';for(const [w,c] of [[5,'#1c2127'],[2.2,'#ffcf70']]){ctx.lineWidth=w;ctx.strokeStyle=c;ctx.beginPath();R.forEach(([x,y],i)=>{const X=p.x+p.face*(x-F[4])*k,Y=GROUND-p.y-y*k;i?ctx.lineTo(X,Y):ctx.moveTo(X,Y)});ctx.stroke()}ctx.restore()}
 if(front)for(const p of state.players){const a=p.attack;if(!a||a.type!=='derby'||!a.line)continue;const tip=rodTip(p,p.pose),x=a.hx+Math.sin(a.t*38)*(a.t>.62?7:0),y=GROUND-4;ctx.save();ctx.strokeStyle='#f4fbff';ctx.lineWidth=2.6;ctx.shadowColor='#000a';ctx.shadowBlur=4;ctx.beginPath();ctx.moveTo(tip.x,tip.y);if(a.t>.62)ctx.lineTo(x,y);else ctx.quadraticCurveTo((tip.x+x)/2,Math.min(tip.y,y)-50,x,y);ctx.stroke();ctx.restore()}
 for(const o of state.fx){
  if(o.kind==='truck'){if(!front){const f=Math.sign(o.vx),y=GROUND-196+Math.sin(o.t*46)*2;ctx.save();ctx.globalAlpha=.35;ctx.fillStyle='#10111a';ctx.beginPath();ctx.ellipse(o.x,GROUND+4,285,20,0,0,Math.PI*2);ctx.fill();ctx.restore();drawProp(15,'x_truck',o.x,y,392,0,f);
    const g=ctx.createLinearGradient(o.x+f*255,0,o.x+f*620,0);g.addColorStop(0,'#fff6c866');g.addColorStop(1,'#fff6c800');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(o.x+f*262,GROUND-92);ctx.lineTo(o.x+f*620,GROUND-190);ctx.lineTo(o.x+f*620,GROUND);ctx.closePath();ctx.fill()}continue}
  if(o.kind==='quake'){if(!front){const f=Math.sign(o.vx),z=clamp((o.life-o.t)*5,0,1);ctx.save();for(let i=0;i<7;i++){const x=o.x-f*i*44,h=(112-i*15)*z*(.75+.25*Math.sin(i*2.7+o.t*30));if(h<4)continue;ctx.globalAlpha=(1-i*.11)*z;ctx.fillStyle=i%2?'#d9698f':'#ff9aba';ctx.strokeStyle='#7a2f4b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x-30,GROUND+10);ctx.lineTo(x-14+f*8,GROUND-h*.62);ctx.lineTo(x+f*16,GROUND-h);ctx.lineTo(x+17+f*6,GROUND-h*.5);ctx.lineTo(x+32,GROUND+10);ctx.closePath();ctx.fill();ctx.stroke()}ctx.restore()}continue}
  if(o.kind==='goo'){if(!front){const u=clamp(o.t*5,0,1),z=clamp((o.life-o.t)*2,0,1);ctx.save();ctx.globalAlpha=z;for(const [c,k,dy] of [['#d9a9b8',1,5],['#fffaf6',.96,0]]){ctx.fillStyle=c;for(const [dx,w,h] of [[0,120,19],[-78,58,12],[82,64,13],[30,80,22]]){ctx.beginPath();ctx.ellipse(o.x+dx*u,GROUND+7+dy,w*u*k,h*u*k,0,0,Math.PI*2);ctx.fill()}}ctx.globalAlpha=z*.8;ctx.fillStyle='#ffd6e2';ctx.beginPath();ctx.ellipse(o.x-36,GROUND+3,34*u,4*u,0,0,Math.PI*2);ctx.fill();ctx.restore()}continue}
  if(o.kind==='cream'){const q=state.players[1-o.team];if(front&&!o.hit&&o.h>4&&!((o.x-q.x)*Math.sign(o.vx)>0&&(q.kd||q.y<130))){const f=Math.sign(o.vx),R=o.last?36:15+o.i%3*4;ctx.save();ctx.translate(o.x,GROUND-o.h);ctx.rotate(-f*Math.atan2(o.vh,Math.abs(o.vx)));for(const [c,k,dy] of [['#dba6b6',1,3],['#fffdfa',.93,0]]){ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(0,dy,R*1.35*k,R*k,0,0,Math.PI*2);ctx.ellipse(-f*R*1.5,dy,R*.8*k,R*.58*k,0,0,Math.PI*2);ctx.fill()}ctx.fillStyle='#ffd3e0';ctx.beginPath();ctx.ellipse(f*R*.3,-R*.35,R*.45,R*.2,0,0,Math.PI*2);ctx.fill();ctx.restore()}continue}
  if(o.kind==='printer'){if(!front){const u=o.u,h=250,dead=clamp((o.life-o.t)*5,0,1);ctx.save();ctx.globalAlpha=.3*dead;ctx.fillStyle='#10111a';ctx.beginPath();ctx.ellipse(o.x,GROUND+4,95,13,0,0,Math.PI*2);ctx.fill();ctx.restore();drawProp(20,'z_print',o.x,GROUND-h/2+3,h,0,1,dead);
    if(!o.done){ctx.save();ctx.globalAlpha=dead;const gy=GROUND-50,top=gy-92*u,sx=o.x+Math.sin(o.t*31)*38;drawPlastic('stand','#ff8a2b',o.x,gy,92,o.f,u);ctx.strokeStyle='#ffd9a8';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sx,top-26);ctx.lineTo(sx,top);ctx.stroke();ctx.fillStyle='#2b2f36';ctx.fillRect(sx-9,top-34,18,13);ctx.fillStyle='#ffbf66';ctx.beginPath();ctx.arc(sx,top,4,0,Math.PI*2);ctx.fill();
     const y=GROUND-h-34,pc=Math.min(100,Math.round(u*100));ctx.fillStyle='#0c1420e0';roundRect(ctx,o.x-92,y-19,184,38,10);ctx.fill();ctx.fillStyle='#263442';roundRect(ctx,o.x-82,y+4,164,9,4);ctx.fill();ctx.fillStyle='#60e5be';roundRect(ctx,o.x-82,y+4,Math.max(8,164*u),9,4);ctx.fill();ctx.fillStyle='#fff';ctx.font='900 15px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('IMPRIMINDO '+pc+'%',o.x,y-6);ctx.restore()}}continue}
  if(o.kind==='pchi'){if(front&&!o.hit){const up=o.t<.3?Math.sin(o.t/.3*Math.PI)*60+48*(1-o.t/.3):Math.abs(Math.sin((o.t-.3)*10))*40;drawPlastic(up>30?'jump':['run1','run2','run3'][Math.floor(o.t*17+o.i)%3],o.color,o.x,GROUND+4-up,o.last?150:88,Math.sign(o.vx),1)}continue}
  if(o.kind==='bits'){if(front)for(let i=0;i<14;i++){const u=Math.min(o.t,1),a=i*2.4;ctx.save();ctx.globalAlpha=clamp((o.life-o.t)*2,0,1);ctx.translate(o.x+Math.cos(a)*(40+i*7)*u*1.6,GROUND-6-Math.max(0,Math.sin(u*Math.PI)*(70+i*9)));ctx.rotate(a+o.t*8*(1-u));ctx.fillStyle=PLASTICS[i%6];ctx.fillRect(-8,-5,16,10);ctx.restore()}continue}
  if(o.kind==='nag'){if(front&&!o.hit){ctx.save();ctx.font='900 23px Arial, sans-serif';const w=ctx.measureText(o.say).width+30,y=GROUND-o.h+Math.sin(o.t*22)*5,k=Math.min(1,.5+o.t*4);ctx.translate(o.x,y);ctx.scale(k,k);ctx.rotate(Math.sin(o.t*17)*.05);ctx.fillStyle='#fff';ctx.strokeStyle='#d63a4a';ctx.lineWidth=4;roundRect(ctx,-w/2,-22,w,44,14);ctx.fill();ctx.stroke();ctx.fillStyle='#b3202f';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(o.say,0,1);ctx.restore()}continue}
  if(o.kind==='rcat'){if(front===(o.i%2===0)){const f=Math.sign(o.vx),up=Math.max(0,Math.sin(o.t*9+o.i*1.7))*(o.i%3?26:78);drawPose(ctx,o.id,up>40?'jump':['run1','run2','run3'][Math.floor(o.t*15+o.i)%3],o.x,GROUND+(o.i%2?-6:14)-up,o.i%4===3?78:98,f)}continue}
  if(o.kind==='pile'){const q=state.players[1-o.team];if(front&&q.kd&&!q.kd.air)drawProp(5,'t_pile',q.x,GROUND-112-Math.sin(o.t*4)*1.5,128,0,q.face,clamp(q.kd.t*3,0,1));continue}
  if(o.kind==='couch'){if(!front){ctx.save();ctx.globalAlpha=.32;ctx.fillStyle='#10111a';ctx.beginPath();ctx.ellipse(o.x,GROUND+4,190,17,0,0,Math.PI*2);ctx.fill();ctx.restore();drawProp(13,'p_couch',o.x,GROUND-98,205,0,o.f,clamp((o.life-o.t)*4,0,1))}continue}
  if(o.kind==='water'){if(!front){const u=clamp(o.t*5,0,1)*clamp((o.life-o.t)*3,0,1);ctx.save();ctx.globalAlpha=.8*u;const g=ctx.createRadialGradient(o.x,GROUND+4,8,o.x,GROUND+4,150);g.addColorStop(0,'#0d4f78');g.addColorStop(.75,'#2f9fd0');g.addColorStop(1,'#bdeeff');ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(o.x,GROUND+4,150*u,27*u,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#eafaff';ctx.lineWidth=2;for(let i=0;i<3;i++){const v=(o.t*1.3+i/3)%1;ctx.globalAlpha=.8*u*(1-v);ctx.beginPath();ctx.ellipse(o.x,GROUND+4,140*v,25*v,0,0,Math.PI*2);ctx.stroke()}ctx.restore()}continue}
  if(!front)continue;const q=state.players[1-o.team];
  if(o.kind==='prop')drawProp(o.id,o.name,o.x,GROUND-o.h,o.size,o.rot,Math.sign(o.vx)||1,clamp((o.life-o.t)*4,0,1));
  else if(o.kind==='stamp'){const u=clamp(o.t*7,0,1),k=2.4-1.4*u;ctx.save();ctx.globalAlpha=clamp((o.life-o.t)*3,0,1)*u;ctx.translate(q.x,GROUND-q.y-(q.kd?120:235));ctx.rotate(-.22);ctx.scale(k,k);ctx.font='900 46px Arial, sans-serif';const w=ctx.measureText('CULPADO!').width+34;ctx.fillStyle='#fff4e6d9';roundRect(ctx,-w/2,-34,w,68,8);ctx.fill();ctx.strokeStyle='#d3202c';ctx.lineWidth=6;ctx.stroke();ctx.fillStyle='#d3202c';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('CULPADO!',0,3);ctx.restore()}
  else if(o.kind==='frost'&&!q.kd){const small=q.data.id===12||q.data.id===7?-48:0,x=q.x+q.face*14,y=GROUND-q.y-352-small;ctx.save();ctx.globalAlpha=clamp((o.life-o.t)*2,0,1)*.95;ctx.translate(x,y);ctx.scale(q.face,1);
    const B=[[0,-6,22],[-19,3,15],[18,6,15],[4,-24,14],[-9,19,12],[14,21,9]];ctx.fillStyle=o.cream?'#d9b3bd':'#d9688c';for(const [a,b,c] of B){ctx.beginPath();ctx.arc(a,b+4,c,0,Math.PI*2);ctx.fill()}ctx.fillStyle=o.cream?'#fffdfa':'#ffa9c4';for(const [a,b,c] of B){ctx.beginPath();ctx.arc(a,b,c,0,Math.PI*2);ctx.fill()}ctx.fillStyle='#ffd9e5';for(const [a,b,c] of B){ctx.beginPath();ctx.arc(a-c*.25,b-c*.3,c*.35,0,Math.PI*2);ctx.fill()}
    if(!o.cream)['#5ac8ff','#ffe15a','#7be07b','#ff7a4d','#b98cff'].forEach((c,i)=>{ctx.save();ctx.fillStyle=c;ctx.translate(-16+i*9,-12+(i*13)%26);ctx.rotate(i*1.3);ctx.fillRect(-4,-1.5,8,3);ctx.restore()});
    const d=o.t*16;ctx.fillStyle=o.cream?'#fffdfa':'#ffa9c4';ctx.beginPath();ctx.ellipse(-10,26+d,4,9+d*.35,0,0,Math.PI*2);ctx.fill();ctx.restore()}
 }
}
// Movimento de cada poder, quadro a quadro
function updateOwn(p,q,a,dt){
 const t=a.t,f=p.face,far=Math.abs(q.x-p.x),free=!q.kd&&q.inv<=0&&q.hp>0,once=(k,at)=>t>=at&&!a[k]&&(a[k]=true);
 const blow=(d,type,txt)=>{const clean=!(q.block&&q.y<25)&&q.shield<=0,e=p.energy;hit(p,q,d,70,p.data.color,type);p.energy=Math.min(p.energy,e+6);if(clean&&txt)addText(txt,q.x,GROUND-q.y-410,p.data.color,34);return clean};
 const say=(...v)=>{if(a.sayT)state.texts=state.texts.filter(o=>o!==a.sayT);addText(...v);a.sayT=state.texts[state.texts.length-1]};
 if(a.type==='slipper'){a.pose=t<.17?'g_aim':'g_threw';if(once('x',.17))throwSlipper(p,false,false)}
 else if(a.type==='slippers'){
  if(once('w',.02))addText('OLHA O CHINELO!',p.x,GROUND-425,p.data.color,34);
  if(t<.32)a.pose='g_off';else{const n=Math.min(2,Math.floor((t-.32)/.32)),u=t-.32-n*.32;a.pose=u<.12?'g_aim':n===1?'g_low':'g_threw';if(u>=.12&&!(a.n>n)){a.n=n+1;throwSlipper(p,n===2,n===1)}}
 }else if(a.type==='cupcakes'){
  if(once('w',.02))addText('TÁ SERVIDO?',p.x,GROUND-425,p.data.color,34);
  const n=Math.min(2,Math.floor(t/.36)),u=t-n*.36;a.pose=u<.17?'c_aim':'c_throw';if(u>=.17&&!(a.n>n)){a.n=n+1;sfx('whoosh');addFx({kind:'prop',id:19,name:'c_cup',size:62,team:p.team,x:p.x+f*105,h:270,vx:f*760,vh:150-n*20,g:560,vr:f*7,dmg:n===2?11:8,type:n===2?'cupend':'cup',knock:45,color:'#ff9dbd',txt:pick1(['SPLASH!','GLACÊ NA CARA!','QUE DELÍCIA!']),frost:true,snd:'splat'})}
 }else if(a.type==='dent'){
  if(once('w',.02))addText('ABRE A BOCA!',p.x,GROUND-425,p.data.color,34);
  if(a.done){a.pose='d_tooth';return}
  if(a.got!==undefined){
   if(q.kd||q.hp<=0){a.done=true;a.total=t+.8;return}
   a.got+=dt;a.pose='d_pull';q.stun=Math.max(q.stun,.12);q.hurtT=.1;q.push=0;const goal=p.x+f*228+Math.sin(a.got*46)*9;q.x+=clamp(goal-q.x,-700*dt,700*dt);if(Math.random()<dt*14)emit(q.x-f*20,GROUND-335,'#fff',2,120);
   if(a.got>.35&&!a.creak){a.creak=true;addText('NHEEEC...',q.x,GROUND-430,'#e6f4ff',26);sfx('pop')}
   if(a.got>.85){a.done=true;a.total=t+1.0;addFx({kind:'prop',id:9,name:'d_molar',size:54,team:p.team,x:q.x-f*20,h:335,vx:-f*210,vh:560,g:1250,vr:-f*9,life:.85,hit:true});blow(15,'tooth','PLOC!');sfx('pop');addText('PRÓXIMO PACIENTE!',p.x,GROUND-425,'#fff',30)}
   return}
  if(t<.26)a.pose='d_show';
  else if(t<.60&&!a.miss){a.pose='d_grab';if(far>235)p.x+=f*640*dt;if(far<=275&&free&&q.y<70){if(q.block||q.shield>0){a.miss=true;blow(9,'hooked')}else{a.got=0;a.total=9;blow(5,'hooked')}}}
  else{a.pose='d_invite';if(once('m',.6))addText('VOLTE EM 6 MESES!',p.x,GROUND-425,'#cfe9ff',24)}
 }else if(a.type==='court'){
  if(once('w',.02))addText('ORDEM NO TRIBUNAL!',p.x,GROUND-425,p.data.color,32);
  a.pose=t<.46?'l_lift':'l_slam';if(t<.46&&t>.2&&far>230)p.x+=f*230*dt;
  if(once('x',.46)){sfx('gavel');state.shake=Math.max(state.shake,11);ring(p.x+f*205,GROUND-20,p.data.color,190);puff(p.x+f*205,12,230);
   if(free&&far<=335&&q.y<130){if(blow(24,'gavel'))addFx({kind:'stamp',team:p.team,life:1.7})}else addText('RECURSO NEGADO!',p.x+f*150,GROUND-300,'#e8e4ff',24)}
 }else if(a.type==='plank'){
  if(t<.78){const n=Math.floor(t/.26);a.pose=t%.26<.12?'r_hang':'r_pull';a.lift=26;if(!(a.n>n)&&t%.26>.12){a.n=n+1;addText(['1!','2!','3!'][n],p.x+f*95,GROUND-400,p.data.color,40);sfx('jump')}p.inv=Math.max(p.inv,.04)}
  else if(t<1.2){a.pose='r_torp';a.lift=150;if(once('x',.78))sfx('whoosh');p.x+=f*880*dt;if(!a.ok&&free&&far<=175&&q.y<230){a.ok=true;if(!blow(24,'torp','PRANCHA!'))a.t=1.2}}
  else{a.lift=0;a.pose='r_flex'}
 }else if(a.type==='lorry'){
  a.pose=t<1||!a.ok?'x_whistle':'x_idea';
  if(once('w',.02)){sfx('whistle');addText('PODE VIR, PODE VIR!',p.x,GROUND-425,p.data.color,30)}
  if(once('x',.30)){sfx('horn');addText('FOM FOM!',p.x-f*150,GROUND-300,'#ffb14d',44);addFx({kind:'truck',team:p.team,x:p.x-f*640,vx:f*1120,dmg:24,type:'truck',knock:100,color:'#ff9a3d',txt:'ANOTA A PLACA!',life:3})}
  if(a.ok&&once('m',1))addText('TUDO CALCULADO!',p.x,GROUND-425,'#fff',26);
 }else if(a.type==='cheer'){
  p.vy=0;
  if(once('w',.02))addText('ME DÁ UM B! UM I! UM A!',p.x,GROUND-425,p.data.color,28);
  if(t<.25){a.pose='b_crouch';p.y=0}
  else if(t<.58){if(once('j',.25)){sfx('jump');puff(p.x,12,220);ring(p.x,GROUND-10,'#ffd24d',150)}const u=(t-.25)/.33;a.pose='b_rocket';p.y=1+215*(1-(1-u)*(1-u))}
  else if(t<.86){const u=(t-.58)/.28;a.pose='b_tuck';a.rot=f*u*Math.PI*2;p.y=216}
  else if(t<1.14){if(a.x0===undefined){a.x0=p.x;a.x1=clamp(q.x-f*70,p.x-560,p.x+560);p.face=Math.sign(q.x-p.x)||f;sfx('whoosh')}const u=(t-.86)/.28;a.rot=0;a.pose='b_dive';p.x=a.x0+(a.x1-a.x0)*u;p.y=216-150*u*u;if(!a.ok&&u>.55&&free&&Math.abs(q.x-p.x)<190&&q.y<200){a.ok=true;blow(24,'toss','BIA! BIA! BIA!')}}
  else a.pose='b_pom';
 }else if(a.type==='print'){
  if(once('w',0)){addText('BORA IMPRIMIR!',p.x,GROUND-425,p.data.color,32);addFx({kind:'printer',team:p.team,x:clamp(p.x+f*175,110,W-110),f,u:0,life:.4});a.pr=state.fx[state.fx.length-1];sfx('print')}
  const o=a.pr;o.life=o.t+.3;
  if(t<1.12){a.pose='z_press';o.u=t<.72?t/.72*.99:.99;if(once('n',.76)){addText('99%... 99%...',p.x,GROUND-425,'#ffe5a2',26)}}
  else{
   if(once('x',1.12)){o.u=1;o.done=true;sfx('plim');addText('ATACAR, MATILHA 3D!',p.x,GROUND-425,'#fff',30);emit(o.x,GROUND-100,'#ff8a2b',18,260);
    if(!has('chi','run1'))blow(22,'toss')}
   for(let n=a.n||0;n<8&&t>=1.14+n*.095&&has('chi','run1');n++){const i=n;a.n=n+1;emit(o.x,GROUND-80,PLASTICS[i%6],4,170);addFx({kind:'pchi',i,team:p.team,x:o.x-f*10,h:5,vx:f*930,life:3,dmg:i===7?19:i===1||i===4?6:0,type:i===7?'toss':'bite',knock:12,color:PLASTICS[i%6],txt:i===7?'AU 3D!':'AU!',snd:'bark',last:i===7})}
   if(a.ok){a.pose='z_hold';if(once('m',1.2)){a.total=t+.9;addText(pick1(['100% PLÁSTICO!','GARANTIA DE 30 DIAS!','CABE NO PENDRIVE!']),p.x,GROUND-425,'#fff',28)}}
   else if(t>2.6){a.pose='z_fail';if(once('m',2.6))addText('VIROU MACARRÃO!',p.x,GROUND-425,'#ffb06a',30)}
   else a.pose='z_go'}
 }else if(a.type==='giant'){
  if(t<.42){a.pose='a_gasp';if(once('w',.02))say('QUE INDELICADEZA!',p.x,GROUND-425,p.data.color,32)}
  else if(t<.95){a.pose='a_rage';if(once('r',.42)){say('NÃO... ME... IRRITA!',p.x,GROUND-425,'#ff6b8f',34);sfx('engine')}state.shake=Math.max(state.shake,3+(t-.42)*9);if(Math.random()<dt*50)emit(p.x+(Math.random()-.5)*150,GROUND-20-Math.random()*340,'#ff9aba',2,170)}
  else{
   if(once('g',.95)){p.big=8.2;p.big0=state.elapsed;p.shield=Math.max(p.shield,.5);sfx('roar');state.flash=.18;state.shake=Math.max(state.shake,15);state.cam.kick=.07;ring(p.x,GROUND-200,p.data.color,290);emit(p.x,GROUND-220,p.data.color,46,460);puff(p.x,14,260);say('THATONA!',p.x,GROUND-215,'#fff',50)}
   a.pose=t<1.32?'u_roar':t<1.62?'u_up':t<2?'u_smash':'u_idle';
   if(once('c',1.32))say('COM LICENÇA...',p.x,GROUND-215,'#ffe1ea',34);
   if(once('x',1.62)){sfx('gavel');sfx('thud');say('VOU ESMAGAR!',p.x,GROUND-425,p.data.color,38);state.shake=Math.max(state.shake,17);puff(p.x+f*110,14,300);addFx({kind:'quake',team:p.team,x:p.x+f*120,h:5,vx:f*980,life:.72,dmg:15,type:'quake',knock:80,color:p.data.color,txt:'TREMEU TUDO!',last:true})}}
 }else if(a.type==='shy'){a.pose='a_shy';if(once('w',0)){addText('AI, QUE VERGONHA...',p.x,GROUND-425,'#ffe1ea',28);puff(p.x,10,190);sfx('pop')}
 }else if(a.type==='lotion'){
  if(t<.44){a.pose='e_dry';if(once('w',.02))say('MINHA PELE RESSECOU!',p.x,GROUND-425,p.data.color,32)}
  else if(t<1){a.pose=Math.floor((t-.44)/.14)%2?'e_dry':'e_fit';if(once('c',.44)){say('CHILIIIIQUE!',p.x,GROUND-430,'#ff6fae',44);sfx('scream')}state.shake=Math.max(state.shake,6);const k=Math.floor((t-.44)/.28);if(!(a.k>k)){a.k=k+1;puff(p.x+f*60,6,150)}}
  else{
   if(t<1.86)a.pose='e_pump';
   if(once('j',1))say('HIDRATAAAA!',p.x,GROUND-425,'#fff',36);
   for(let n=a.n||0;n<13&&t>=1.06+n*.055+(n===12?.09:0);n++){a.n=n+1;const l=n===12;if(n%2===0)sfx('pump');addFx({kind:'cream',i:n,team:p.team,x:p.x+f*138,h:p.y+334,vx:f*(960+(l?60:0)),vh:46+Math.sin(n*2.1)*26,g:430,life:1.3,dmg:l?17:n===1||n===5?6:0,type:l?'creamend':'cream',knock:14,color:'#ffd6e2',txt:l?'ESCORREGOU!':n===1?'TÁ GELADO!':'NA CARA NÃO!',frost:!l,cream:true,snd:'splat',last:l})}
   if(t>=1.86){if(a.ok){a.pose='e_bliss';if(once('m',1.86))say('AGORA SIM... MACIA!',p.x,GROUND-425,'#fff',30)}
    else if(t>2.1){a.pose='e_dry';if(once('m',2.1))say('MEU CREME CARO!',p.x,GROUND-425,'#ffe5a2',30)}else a.pose='e_pump'}}
 }else if(a.type==='sermon'){
  if(once('w',.02)){addText('CRI CRI CRI CRI!',p.x,GROUND-425,p.data.color,34);sfx('cri');a.say=[...NAGS].sort(()=>Math.random()-.5)}
  if(t<1.14){const n=Math.min(2,Math.floor(t/.38)),u=t-n*.38;a.pose=n===1?'n_list':'n_nag';
   if(u>=.14&&!(a.n>n)){a.n=n+1;sfx('cri');addFx({kind:'nag',say:a.say[n],team:p.team,x:p.x+f*150,h:285+n*22-(n===2?50:0),vx:f*690,life:1.6,dmg:5,type:'bite',knock:18,color:'#ff7a7a'})}}
  else if(t<1.78){a.pose='n_ram';if(once('x',1.14)){addText('MARRADA DE ÁRIES!',p.x,GROUND-425,'#ff9a3d',34);sfx('power')}p.x+=f*930*dt;if(Math.random()<dt*70)emit(p.x-f*50,GROUND-90-Math.random()*200,pick1(['#ff7a2d','#ffc24d','#ff4d3a']),3,190);
   if(!a.ok&&free&&far<=170&&q.y<230){a.ok=true;const c=blow(15,'toss','PÁ!');a.t=c?1.62:1.78}}
  else{a.pose='n_nag';if(once('m',1.78)){addText(a.ok?'EU AVISEI!':'VOLTA AQUI!',p.x,GROUND-425,'#fff',30);sfx('cri')}}
 }else if(a.type==='cats'){
  if(once('w',.02)){addText([3,11,20].includes(q.data.id)?'XÔ, CACHORRO!':'PSSS PSSS PSSS!',p.x,GROUND-425,p.data.color,34);sfx('meow')}
  if(t<.46)a.pose='t_shake';
  else{
   if(once('x',.46)){addText('ATACAR, MEUS BEBÊS!',p.x,GROUND-425,'#fff',30);const ids=['cat','cat2','cat3'].filter(c=>has(c,'run1'));
    if(ids.length)for(let i=0;i<9;i++)addFx({kind:'rcat',id:ids[i%ids.length],i,team:p.team,x:p.x-f*(150+i*66),h:5,vx:f*(980+(i%3)*22),life:3,dmg:i===8?15:i%3===0?5:0,type:i===8?'toss':'bite',knock:12,color:p.data.color,txt:i===8?'GATARIA!':'MIAU!',snd:'meow',last:i===8});
    else blow(20,'toss')}
   if(q.data.id===13&&once('v',.8))addText('ATÉ O MEU GATO?!',q.x,GROUND-440,'#f0d9ff',26);
   if(a.ok){a.pose='t_arms';if(a.nap===undefined){a.nap=0;a.total=t+1.9;addText('MEUS BEBÊS!',p.x,GROUND-425,'#fff',28)}
    if(q.kd&&!q.kd.air&&q.hp>0){a.nap+=dt;if(a.nap<.95)q.kd.g=Math.min(q.kd.g,.3);if(!a.zz){a.zz=true;addText('RONRON... ZZZ...',q.x,GROUND-215,'#ffe5a2',26)}}}
   else if(t>2.0){a.pose='t_hug';if(once('m',2))addText('EM MIM NÃO!',p.x,GROUND-425,'#fff',28)}
   else a.pose='t_point'}
 }else if(a.type==='therapy'){
  const say=(s,c)=>addText(s,p.x,GROUND-425,c||'#fff',28),cat=(p.pack||[])[0];
  if(once('w',0)){addText({16:'VAMOS FALAR DESSE PEIXE?',21:'VAMOS FALAR DESSE PEIXE?',17:'VAMOS FALAR DO CHINELO?',12:'CONTE TUDO, BATCHAN!'}[q.data.id]||'VAMOS CONVERSAR?',p.x,GROUND-425,p.data.color,32);addFx({kind:'couch',team:p.team,x:q.x+f*620,f,life:9});a.sofa=state.fx[state.fx.length-1]}
  if(a.got===undefined){
   a.pose='p_note';
   if(!a.gone){const u=clamp((t-.08)/.5,0,1);a.sofa.x=q.x+f*620*(1-u)*(1-u);if(Math.random()<dt*22)puff(a.sofa.x+f*150,1,60);
    if(u>=1){if(free&&q.y<60&&!q.block&&q.shield<=0){a.got=0;a.total=9;blow(5,'hooked');sfx('thud')}
     else{a.gone=true;a.sofa.life=a.sofa.t+.5;if(q.block&&free&&q.y<60)blow(8,'hooked');addText(q.data.id===16?'VOOOOOT!':q.block||q.shield>0?'NÃO QUERO FALAR DISSO!':'DEPOIS A GENTE REMARCA!',q.x,GROUND-430,'#ffe5a2',24)}}}
   return}
  if(a.end){a.pose='p_note';return}
  if(q.kd||q.hp<=0||cat&&cat.bit&&a.cat){a.end=true;a.total=t+.75;a.sofa.life=a.sofa.t+.45;say(q.hp<=0?'ALTA DADA!':'ATÉ SEMANA QUE VEM!');return}
  a.got+=dt;q.couch=state.elapsed+.06;q.stun=Math.max(q.stun,.12);q.hurtT=.1;q.push=0;q.block=false;q.y=0;q.move=0;q.face=-f;a.sofa.x=q.x;
  a.pose=a.cat?cat&&(cat.out>0||cat.bit)?'p_note':'p_point':'p_chair';
  if(a.got>.12&&!a.q1){a.q1=true;say('E COMO VOCÊ SE SENTE?')}
  if(a.got>.50&&!a.q2){a.q2=true;addText(q.data.id===16?'UIA... UIA... VOOOOOT...':pick1(['TUDO COMEÇOU NUM CHURRASCO...','NINGUÉM RIU DA MINHA PIADA...','PERDI ATÉ NO BARALHO...','ESQUECERAM MEU PUDIM...']),q.x,GROUND-300,'#ffe5a2',24)}
  if(a.got>1.25&&!a.cat){a.cat=true;say('ACABOU O TEMPO!');sfx('meow');if(cat){cat.go=.30;cat.bit=false}}
  if(a.got>2.7||a.cat&&!cat)blow(18,'toss','MIAU!');
 }else if(a.type==='derby'){
  if(once('w',.02)){addText('UIA!',p.x,GROUND-425,p.data.color,40);sfx('uia')}
  if(t<.36){a.pose='y_hat';if(t>.2)p.comp=true}
  else if(t<1.05){a.pose=t<.60?'y_cast':'y_pull';a.line=t>.44;
   if(once('x',.42)){a.hx=p.x+f*clamp(far*.6,215,340);sfx('whoosh');addFx({kind:'water',team:p.team,x:a.hx,life:1.25});emit(a.hx,GROUND-8,'#aee9ff',10,220)}
   if(once('g',.64)){addText('UIA! UIA! UIA!',p.x,GROUND-425,'#fff',32);sfx('uia')}
   if(t>.62){p.x-=f*24*dt;if(Math.random()<dt*30)emit(a.hx,GROUND-8,'#aee9ff',2,200)}}
  else{a.line=false;
   if(once('j',1.05)){sfx('splat');sfx('voot');addText('VOOOOOT!',p.x,GROUND-425,'#ffe16b',42);emit(a.hx,GROUND-14,'#aee9ff',30,460);state.shake=Math.max(state.shake,7);addFx({kind:'prop',id:16,name:'y_fish',size:128,team:p.team,x:a.hx,h:60,vx:f*clamp(Math.abs(q.x-a.hx)/.36,120,980),vh:640,g:1500,vr:f*1.6,rot:-f*.7,dmg:25,type:'tuna',knock:80,color:'#ffe16b',txt:null,snd:'splat',life:1.5})}
   a.pose=t<1.42?'y_pull':a.ok?'y_tape':'y_brag';
   if(once('m',1.42)){addText(a.ok?'UIA!':'UIA...',p.x,GROUND-425,'#fff',36);sfx('uia')}}
 }else if(a.type==='pack'){
  a.pose=t<.36?'i_whistle':'i_point';if(once('w',.02)){sfx('whistle');addText('FIUUU!',p.x,GROUND-425,p.data.color,32)}
  if(once('x',.36)){addText('PEGA, PEGA!',p.x,GROUND-425,p.data.color,34);(p.pack||[]).forEach((d,i)=>{d.go=.001+i*.24;d.bit=false})}
 }else if(a.type==='moto'){
  if(t<.42){a.pose=t<.22?'m_helmet':'m_rev';if(once('w',.02)){sfx('engine');addText('VRUM VRUM!',p.x,GROUND-425,p.data.color,34)}}
  else if(t<1.18){a.pose=t<.86?'m_wheelie':'m_ride';if(once('x',.42)){sfx('engine');addText('VRUUUUUM!',p.x,GROUND-430,'#fff',36)}const wall=p.x<=75||p.x>=W-75;p.x+=f*930*dt;if(Math.random()<dt*45)puff(p.x-f*120,1,70);
   if(!a.ok&&free&&(q.x-p.x)*f>-60&&far<=235&&q.y<200){a.ok=true;if(!blow(25,'bike','EMPINOU!'))a.t=1.18}if(wall&&t>.6)a.t=Math.max(a.t,1.18)}
  else a.pose='m_rev';
 }
}
// Isabella: pinscher e a cachorrinha
function updatePack(p,dt){
 const kitty=p.data.id===13||p.data.id===5;if(kitty?!has('cat','stand'):p.data.id===20?!has('chi','stand'):p.data.id!==3||!has('pin','stand'))return;const q=state.players[1-p.team];
 if(!p.pack&&p.data.id===5)p.pack=['cat','cat2','cat3'].filter(c=>has(c,'stand')&&!(c==='cat'&&q.data.id===13)).map((id,i)=>({id,x:p.x-p.face*(130+i*95),off:125+i*92,face:p.face,run:0,pose:'stand',bark:0}));
 if(!p.pack&&p.data.id===20)p.pack=[{id:'chi',x:p.x-p.face*130,off:125,face:p.face,run:0,pose:'stand',bark:0}];
 if(!p.pack&&kitty)p.pack=[{id:'cat',x:p.x-p.face*150,off:145,face:p.face,run:0,pose:'dance',bark:0}];
 if(!p.pack){p.pack=[{id:'pin',x:p.x-p.face*130,off:125,face:p.face,run:0,pose:'stand',bark:0}];if(q.data.id!==11&&has('dog','stand'))p.pack.push({id:'dog',x:p.x-p.face*230,off:225,face:p.face,run:0,pose:'stand',bark:0})}
 const won=(state.phase==='result'||state.phase==='ko')&&p.hp>0&&(state.lastWinner===p.team||state.phase==='ko');
 p.pack.forEach((d,i)=>{
  d.hide=d.id==='chi'&&(p.pose==='z_hold'||p.pose==='z_win')||d.id==='pin'&&['i_hold','i_aim','i_lift','i_hug'].includes(p.pose)||d.id==='dog'&&p.pose==='i_hug'||d.id==='cat'&&(p.pose==='p_hug'||p.pose==='p_point')||p.pose==='t_arms'||p.pose==='t_hug'||p.pose==='t_point'&&d.id==='cat2'||p.pose==='t_chair'&&d.id!=='cat2';d.bark=Math.max(0,d.bark-dt);d.jump=Math.max(0,(d.jump||0)-dt);
  if(d.go>0){d.go-=dt;if(d.go<=0){d.go=0;d.run=0;d.out=1.5;if(kitty)d.x=p.x;d.dir=Math.sign(q.x-d.x)||p.face}}
  if(d.out>0){d.out-=dt;d.face=d.dir;d.x+=d.dir*(kitty?1050:d.id==='pin'?900:780)*dt;d.run+=dt*17;d.pose=['run1','run2','run3'][Math.floor(d.run)%3];
   if(!d.bit&&state.phase==='fight'&&!q.kd&&q.inv<=0&&q.hp>0&&q.y<150&&Math.abs(q.x-d.x)<75){d.bit=true;d.jump=.35;const solo=p.pack.length<2,last=i===1||solo;strike({kind:'dog',dmg:solo?21:last?14:9,type:kitty?'toss':last?'biteend':'bite',knock:30,color:p.data.color,txt:kitty?'MIAAAU!':d.id==='pin'?'GRRR! NHAC!':'AU! AU!',snd:kitty?'meow':'bark'},p,q);d.bark=.8;d.out=Math.min(d.out,.28)}
   if(d.x<40||d.x>W-40||(d.x-q.x)*d.dir>170)d.out=0;if(kitty){d.pose='jump';d.jump=Math.max(d.jump,.1)}else if(d.jump>0)d.pose='jump';return}
  if(won&&kitty){d.pose='dance';return}
  if(won){d.pose=Math.floor(state.elapsed*(d.id==='pin'?4:3)+i)%2?'dance':'jump';return}
  const goal=clamp(p.x-p.face*d.off,50,W-50),gap=goal-d.x;
  if(Math.abs(gap)>(d.moving?8:42)){d.moving=true;d.face=Math.sign(gap);d.x+=Math.sign(gap)*Math.min(Math.abs(gap),(330+Math.abs(gap)*1.5)*dt);d.run+=dt*(d.id==='pin'?16:12);d.pose=['run1','run2','run3'][Math.floor(d.run)%3]}
  else{d.moving=false;d.face=p.face;d.pose=kitty?d.bark>0?'bark':p.kd||(state.elapsed+i*3.7)%10>6.8?'sit':(state.elapsed+i*3.7)%10>3.4?'dance':'stand':p.kd||d.bark>0||(d.id==='pin'||d.id==='chi')&&state.elapsed%5>3.9?'bark':state.elapsed%7>4.6?'sit':'stand'}
 });
}
function drawPack(p){if(!p.pack)return;for(const d of [...p.pack].reverse()){if(d.hide)continue;const h=d.id==='pin'||d.id==='chi'?84:/^cat/.test(d.id)?(d.pose==='dance'?72:d.pose==='sit'?112:98):122;ctx.save();ctx.globalAlpha=.3;ctx.fillStyle='#10111a';ctx.beginPath();ctx.ellipse(d.x,GROUND+5,h*.5,h*.09,0,0,Math.PI*2);ctx.fill();ctx.restore();drawPose(ctx,d.id,d.pose,d.x+(d.id==='chi'&&!d.moving?Math.sin(state.elapsed*75)*1.3:0),GROUND+4-(d.pose==='jump'?d.id==='cat'?185:d.jump>0?70:18:0),h,d.face)}}
function startAttack(p,type){
 if(p.attack||p.stun>0||p.freeze>0||p.kd)return;
 if(type==='punch'){p.chain=p.chainT>0?(p.chain+1)%3:0;type=['punch1','punch2','upper'][p.chain];p.chainT=.8}
 if(p.y>0&&['punch1','punch2','upper','kick','sweep','throw'].includes(type))type='flykick';
 if(p.data.id===17&&type==='throw'&&has(17,'g_off'))type='belly';
 const a=MOVES[type],sg=SIGN[p.data.id];p.attack={...a,type,t:0,hit:false,total:a.wind+a.active+a.recover};
 if(type==='upper'&&sg&&has(p.data.id,sg.poses[1]))Object.assign(p.attack,sg,{sig:true,range:a.range+34});
 if(p.data.id===19&&type==='throw'&&has(19,'c_pie'))Object.assign(p.attack,{poses:['c_pie','c_pie','c_throw'],txt:'TORTA NA CARA!',frost:true,snd:'splat'});
 if(p.big>0&&!p.attack.own){p.attack.range&&(p.attack.range+=34);p.attack.frost=false;p.attack.txt=type==='upper'?'ESMAGUEI! DESCULPA!':Math.random()<.5?pick1(SORRY):null;p.attack.snd=type==='upper'?'gavel':undefined}
 if(type==='punch1'&&raging(p))Object.assign(p.attack,{poses:['g_angry','g_slap','g_slap'],txt:'PLAFT!',snd:'slap'});
 if(type==='punch2'&&p.data.id===17&&has(17,'g_off'))p.attack.txt=Math.random()<.4?'SAÚDE!':null;p.block=false;sfx('whoosh');
}
// Derruba: voa, quica, fica no chão e levanta.
function knockDown(p,dir,vx,vy){p.big=0;p.attack=null;p.block=false;p.stun=0;p.push=0;p.move=0;p.flyNext=false;p.kd={t:0,air:true,vx:dir*vx,vy,g:0,bounced:false};p.y=Math.max(p.y,1)}
function updateDown(p,dt,rise=true){
 const k=p.kd;k.t+=dt;
 if(k.air){p.x=clamp(p.x+k.vx*dt,85,W-85);p.y+=k.vy*dt;k.vy-=1570*dt;
  if(p.y<=0&&k.vy<0){p.y=0;puff(p.x,10,210);sfx('thud');state.shake=Math.max(state.shake,7);if(!k.bounced){k.bounced=true;k.vy=165;k.vx*=.45;p.y=1}else{k.air=false;p.vy=0}}
 }else{k.g+=dt;if(rise&&p.hp>0&&k.g>.80){p.kd=null;p.inv=.55;p.land=.10}}
}
function hit(p,q,damage,knock,color,type){
 if(q.hp<=0||q.kd||q.inv>0)return;const mv=MOVES[type]||{},blocked=q.block&&q.y<25&&!mv.grab;const protectedHit=q.shield>0;
 let dmg=damage*.70*(.78+p.data.force/260)*(p.transformed>0?1.50:1)*(p.comp?1.12:1)*(p.big>0&&type!=='quake'?1.35:1);
 if(easySolo())dmg*=p.team===0?1.45:.45;
 if(blocked)dmg*=clamp(.52-q.data.guard*.004,.12,.36);
 if(protectedHit)dmg*=.28;
 q.hp=clamp(q.hp-dmg,0,100);
 const clean=!blocked&&!protectedHit,ko=q.hp<=0,dir=Math.sign(q.x-p.x)||p.face;
 let launch=mv.launch||(type==='power'?knock>90?[260,420]:null:null);
 if((q.transformed>0||q.big>0&&!p.big)&&!ko)launch=null;               // a cabeleira não cai
 if(ko&&!launch)launch=[270,480];
 q.flash=.13;q.hurtT=clean?.27:0;q.stun=clean?(easySolo()&&q.team===0?.09:.26):.075;q.attack=blocked?q.attack:null;q.flyNext=false;
 if((clean||ko)&&launch){if(mv.grab)q.face=p.face;knockDown(q,mv.grab?p.face:dir,launch[0],launch[1])}
 else q.push=dir*(knock||60)*7*(clean?1:.45);
 p.energy=clamp(p.energy+(blocked?6:scheme==='simple'&&(!p.team||mode==='duo')?18:11),0,100);q.energy=clamp(q.energy+9,0,100);
 if(clean){p.combo=p.comboTimer>0?p.combo+1:1;p.comboTimer=1.55;if(p.combo>1)addText(p.combo+' GOLPES!',p.x,GROUND-395,p.data.color,23+Math.min(p.combo,6)*2)}
 const big=!!(launch&&clean)||type==='power',hx=q.x-dir*38,hy=GROUND-q.y-(mv.at||250);
 if(q.comp&&clean&&!ko&&!p.attack?.own&&Math.random()<.25)addText(pick1(['UIA!','VOOOOOT!']),q.x,GROUND-q.y-440,'#fff',26);
 if(q.data.id===13&&has(13,'p_note')&&clean&&!ko&&!p.attack?.own&&Math.random()<.2)addText(pick1(['RESPIRA FUNDO!','VAMOS DIALOGAR?','ISSO É PROJEÇÃO!']),q.x,GROUND-q.y-440,'#f0d9ff',24);
 if(q.data.id===7&&has(7,'n_nag')&&clean&&!ko&&!p.attack?.own&&Math.random()<.22)addText(pick1(['QUE FALTA DE EDUCAÇÃO!','VOU CONTAR PRA SUA MÃE!','JÁ FALEI MIL VEZES!']),q.x,GROUND-q.y-440,'#ffd0ea',24);
 if(q.data.id===20&&has(20,'z_fail')&&clean&&!ko&&!p.attack?.own&&Math.random()<.22)addText(pick1(['DESCALIBROU!','ERRO NA CAMADA 7!','ACABOU O FILAMENTO!']),q.x,GROUND-q.y-440,'#b9f5e2',24);
 if(q.data.id===6&&has(6,'a_gasp')&&clean&&!ko&&!p.attack?.own&&Math.random()<(q.big>0?.4:.2))addText(pick1(q.big>0?['NEM SENTI!','FEZ CÓCEGAS!','QUE FOFO!']:['QUE GROSSERIA!','CUIDADO COM O LAÇO!','AI, MINHA UNHA!']),q.x-q.face*(q.big>0?150:0),GROUND-q.y-(q.big>0?395:440),'#ffe1ea',24);
 if(q.data.id===22&&has(22,'e_dry')&&clean&&!ko&&!p.attack?.own&&Math.random()<.22)addText(pick1(['VAI RESSECAR!','MEU CREME!','CUIDADO COM A PELE!']),q.x,GROUND-q.y-440,'#f7dcff',24);
 if(q.data.id===17&&has(17,'g_off')){emit(q.x-q.face*50,GROUND-q.y-240,'#fff6d6',9,230);if(clean&&!ko&&!p.attack?.own&&Math.random()<.22)addText('MEU CHOPP!',q.x,GROUND-q.y-440,'#fff2c0',26)}
 emit(hx,hy,protectedHit?'#ffe6ae':blocked?'#a6ddff':color,clean?big?30:18:9,big?380:270);
 spark(hx,hy,blocked?'#a6ddff':protectedHit?'#ffe6ae':color,big);ring(hx,hy,color,blocked?55:big?150:90);
 state.shake=blocked?3:big?13:6;state.hitstop=blocked?.035:big?.105:.055;state.cam.kick=blocked?0:big?.055:.02;
 if(ko){state.slow=.75;state.hitstop=.20}
 sfx(blocked||protectedHit?'block':ko?'ko':type==='throw'||type==='belly'?'throw':type==='upper'?'upper':isKick(type)||big?'kick':'hit',clamp((q.x-W/2)/(W/2),-.65,.65));
 addText(protectedHit?'PROTEGIDO':blocked?'DEFENDEU!':'−'+Math.ceil(dmg),q.x,GROUND-q.y-345,protectedHit?'#ffe493':blocked?'#9ce8ff':'#ffe5a2',big?32:24);
}
function ownAttack(p,type,total){p.attack={type,own:true,t:0,hit:false,wind:0,active:0,recover:total,total,poses:['idle','idle','idle']};p.block=false}
function special(p,q){
 if(p.energy<65||p.attack||p.stun||p.freeze||p.kd)return;
 const mine=OWN[p.data.id]&&has(p.data.id,OWN_NEED[p.data.id])?OWN[p.data.id]:null;if(mine&&p.y>0)return;
 p.energy-=65;let d=p.data;if(!mine)addText(d.power.toUpperCase(),p.team?W*.72:W*.28,240,d.color,24);const cue={transform:'power',dash:'dash',freeze:'freeze',projectile:'power',burst:'burst',dog:'bark',shield:'shield',hook:'hook'};sfx(cue[d.kind]||'power',clamp((p.x-W/2)/(W/2),-.65,.65));state.flash=.18;ring(p.x,GROUND-p.y-165,d.color,205);emit(p.x,GROUND-p.y-180,d.color,28,310);
 if(mine){ownAttack(p,mine.type,mine.total);return}
 if(d.kind==='transform'){p.transformed=8;p.shield=Math.max(p.shield,1.2);startAttack(p,'pose');state.cam.kick=.07;return}
 if(d.kind==='shield'){p.shield=7;p.hp=clamp(p.hp+8,0,100);startAttack(p,'pose');return}
 if(d.kind==='hook'&&animOf(21)){startAttack(p,'fish');return}
 if(d.id===14&&animOf(14)){startAttack(p,'kiai');addText('KIAI!',p.x-p.face*150,GROUND-300,d.color,46);return}
 if(d.kind==='dash'){startAttack(p,'dash');return}
 if(d.kind==='burst'){startAttack(p,'burst');return}
 if(d.kind==='dog'){if(!animOf('dog'))p.dogFx=1.6;else addText('PEGA, GAROTA!',p.x-p.face*130,GROUND-330,d.color,26)}
 const speed=d.projectileSpeed||(d.kind==='freeze'?560:d.kind==='dog'?690:630);
 state.projectiles.push({x:p.x+p.face*85,y:GROUND-p.y-210,vx:p.face*speed,t:1.6,owner:p.team,color:d.color,icon:d.icon,kind:d.kind,damage:d.kind==='freeze'?15:22,effectLabel:d.effectLabel});
 startAttack(p,'cast');if(p.attack)p.attack.hit=true;
}
function callGuardian(p){if(p.guardianUsed||p.hp<=0||p.kd)return;p.guardianUsed=true;p.guardianFx=4.0;p.hp=clamp(p.hp+(scheme==='simple'?25:18),0,100);p.shield=scheme==='simple'?7:6;addText('FORÇA DA FAMÍLIA',p.team?W*.73:W*.27,211,'#ffe2a0',24);ring(p.x,GROUND-170,'#ffe6a1',230);emit(p.x,GROUND-180,'#ffe4aa',36,210);sfx('heal')}
function tick(p,dt){for(const k of ['shield','transformed','big','freeze','stun','flash','comboTimer','guardianFx','chainT','inv','hurtT','land'])p[k]=Math.max(0,p[k]-dt);
 p.shownHP+=(p.hp-p.shownHP)*Math.min(1,dt*8);p.push*=Math.exp(-7*dt);if(Math.abs(p.push)>4)p.x=clamp(p.x+p.push*dt,85,W-85)}
// Ponta da vara na tela, para desenhar a linha
function rodTip(p,name){const an=animOf(p.data.id===16?16:21),F=an&&an.f[name];if(!F||F.length<7)return{x:p.x+p.face*200,y:GROUND-p.y-320};const k=397/an.H;return{x:p.x+p.face*(F[5]-F[4])*k,y:GROUND-p.y-(F[3]-F[6])*k}}
function updateFishing(p,q,a,dt){
 if(a.t<a.wind)return;
 const u=(a.t-a.wind)/a.active;
 if(!a.caught&&u<=1){a.reach=200+520*u;
  if(!a.miss&&Math.abs(q.x-p.x)<=a.reach+35&&!q.kd&&q.inv<=0&&q.y<170){
   if(q.block||q.shield>0){a.miss=true;hit(p,q,9,20,p.data.color,'hooked');a.end=a.reach}
   else{a.caught=true;hit(p,q,13,1,p.data.color,'hooked');q.push=0;if(q.data.id===16)addText('1 A 0 PRA MIM!',p.x,GROUND-425,'#fff',26);addText('FISGOU!',q.x,GROUND-q.y-385,p.data.color,34)}}
  return}
 if(!a.caught){if(!a.sardine){a.sardine=true;a.poses=['f_back','f_cast','f_sardine'];addText('SÓ UMA SARDINHA?!',p.x,GROUND-385,'#cfe9ff',26);sfx('pop')}return}
 if(q.kd||q.hp<=0)return;
 a.poses=['f_back','f_cast',Math.floor(a.t*7)%2?'f_pull':'f_reel'];
 const d=Math.abs(q.x-p.x);q.stun=Math.max(q.stun,.10);q.hurtT=.1;q.push=0;
 if(d>185){q.x-=Math.sign(q.x-p.x)*Math.min(d-185,820*dt);if(Math.random()<dt*24)puff(q.x,1,60)}
 else if(!a.landed){a.landed=true;q.inv=0;hit(p,q,8,60,p.data.color,'landed')}
}
function gravity(p,dt){if(p.y>0||p.vy>0){p.y+=p.vy*dt;p.vy-=1570*dt;if(p.y<=0){p.y=0;p.vy=0;p.land=.10;puff(p.x,6,150)}}}
function updateFighter(p,q,input,dt){
 tick(p,dt);
 if(!p.attack&&!p.kd)p.face=q.x>=p.x?1:-1;
 p.energy=clamp(p.energy+dt*(scheme==='simple'&&(!p.team||mode==='duo')?6:2.5),0,100);
 if(p.kd){updateDown(p,dt);return}
 gravity(p,dt);
 if(input.guardian)callGuardian(p);
 p.block=input.block&&!p.attack&&!p.freeze&&!p.stun&&p.y===0;
 p.move=0;
 if(p.freeze||p.stun)return;
 if(p.data.id===17){p.slipCd=Math.max(0,(p.slipCd||0)-dt);if(!p.rage&&p.hp>0&&(p.hp<40||p.hp<q.hp-32)&&has(17,'g_angry')){p.rage=true;addText('AGORA EU APELEI!',p.x,GROUND-430,'#ffca65',34);sfx('power')}}
 if(p.big>0)p.wasBig=true;else if(p.wasBig&&!p.attack&&p.y===0){p.wasBig=false;if(p.hp>0){ownAttack(p,'shy',.7);return}}
 if(input.slipper&&!p.attack&&p.y===0&&!p.block&&raging(p)&&p.slipCd<=0){p.slipCd=1.35;ownAttack(p,'slipper',.46);return}
 if(input.special)special(p,q);
 if(p.attack){const a=p.attack;a.t+=dt;
 const live=a.t>=a.wind&&a.t<=a.wind+a.active;if(a.type==='fish')updateFishing(p,q,a,dt);else if(a.own)updateOwn(p,q,a,dt);
 if(a.type==='dash'&&live)p.x+=p.face*(p.data.id===8?660:570)*dt;
 else if(a.air)p.x+=p.face*250*dt;
 else if(a.range&&a.t<a.wind+a.active*.5&&Math.abs(q.x-p.x)>158)p.x+=p.face*150*dt;
 if(!a.hit&&live&&a.range&&!q.kd&&q.inv<=0&&Math.abs(q.x-p.x)<=a.range&&Math.abs(q.y-p.y)<150&&!(a.type==='sweep'&&q.y>40)){a.hit=true;const clean=!(q.block&&q.y<25&&!a.grab)&&q.shield<=0;hit(p,q,a.damage,a.knock||0,p.data.color,a.type);if(clean){if(a.txt)addText(a.txt,q.x,GROUND-q.y-410,p.data.color,28);if(a.snd)sfx(a.snd);if(a.frost)addFx({kind:'frost',cream:a.cream,team:p.team,life:2.2})}}
 if(a.t>=a.total||(a.air&&p.y===0&&a.t>.08))p.attack=null;
 }else{
  if(input.combo&&p.y===0)startAttack(p,input.combo);
  if(input.jump&&p.y===0&&!p.block){p.vy=665;p.y=1;p.jumpDir=input.move;sfx('jump');puff(p.x,4,110)}
  if(input.punch&&!p.block)startAttack(p,'punch');else if(input.kick&&!p.block)startAttack(p,'kick');
  if(!p.attack&&!p.block){p.move=input.move;const before=Math.floor(p.walkT/2);p.walkT+=Math.abs(input.move)*dt*8.4;if(p.y===0&&Math.floor(p.walkT/2)!==before){puff(p.x-p.face*input.move*20,p.big>0?5:1,p.big>0?110:30);if(p.big>0){state.shake=Math.max(state.shake,4);sfx('thud')}}
   p.x+=input.move*(200+p.data.speed*1.1+(scheme==='simple'&&p.autoAttack>0?105:0))*(p.transformed>0?1.32:p.comp?1.18:1)*dt;}
 }
 p.x=clamp(p.x,72,W-72);
}
// Batchan nunca perde por nocaute: cai, tira um cochilo, medita flutuando e volta dançando.
const REVIVE_LONG={beam:.9,float:1.7,sit:3.0,nono:3.45,dance:4.5,taunt:5.9,end:6.45},REVIVE_SHORT={beam:.8,float:9,sit:1.45,nono:1.85,dance:2.7,taunt:3.7,end:4.15};
const REVIVE_LINES=['ACHOU QUE EU PERDI, NÉ?','EU SÓ TIREI UM COCHILO!','EU NÃO PERCO, NÃO!','JÁ ACABOU? NEM CANSEI!','QUER UM CHAZINHO, QUERIDO?'];
function startRevive(i){
 const p=state.players[i];p.revives++;state.phase='revive';state.projectiles=[];
 state.revive={i,t:0,k:p.revives===1?REVIVE_LONG:REVIVE_SHORT,hp:Math.max(35,75-p.revives*13),line:REVIVE_LINES[(p.revives-1)%REVIVE_LINES.length],step:''};
 if(!p.kd)knockDown(p,-p.face,200,380);playMusic(true);
}
function updateRevive(dt){
 const r=state.revive,k=r.k,p=state.players[r.i],q=state.players[1-r.i];r.t+=dt;
 for(const f of [p,q]){tick(f,dt);f.stun=f.freeze=f.hurtT=0;f.attack=null;f.block=false;f.move=0}
 if(q.kd)updateDown(q,dt);else gravity(q,dt);
 if(p.kd&&r.t<k.sit)updateDown(p,dt,false);
 const step=r.t<k.beam?'fall':r.t<k.float&&r.t<k.sit?'beam':r.t<k.sit?'float':r.t<k.nono?'sit':r.t<k.dance?'nono':r.t<k.taunt?'dance':'taunt';
 if(step!==r.step){r.step=step;
  if(step==='beam')sfx('angel');
  if(step==='sit'){p.kd=null;p.y=0;sfx('power');state.flash=.22;state.cam.kick=.06;ring(p.x,GROUND-150,'#ffe6a1',330);ring(p.x,GROUND-150,p.data.color,220);emit(p.x,GROUND-170,'#ffe4aa',44,380);puff(p.x,14,300);const away=Math.sign(q.x-p.x)||1;q.push=away*Math.max(0,360-Math.abs(q.x-p.x))*7}
  if(step==='nono')sfx('pop');if(step==='dance')sfx('win');
 }
 if(r.t>=k.sit)p.hp=Math.min(r.hp,p.hp+dt*r.hp/(k.taunt-k.sit)*1.1);
 if(step==='dance'&&Math.random()<dt*22)emit(p.x+rand(-120,120),GROUND-rand(120,400),['#ffca60','#ef99de','#9be8ff'][Math.floor(rand(0,3))],2,120);
 if(r.t>=k.end){p.hp=r.hp;p.inv=1;q.inv=.4;p.chain=p.chainT=0;state.phase='fight';state.revive=null;keys.clear();pressed.clear();playMusic()}
}
function updateKO(dt){
 state.ko-=dt;for(const p of state.players){tick(p,dt);p.attack=null;p.move=0;p.block=false;if(p.kd)updateDown(p,dt,p.hp>0);else gravity(p,dt)}
 if(state.ko<=0)finishRound();
}
function finishRound(){
 if(state.phase!=='fight'&&state.phase!=='ko')return;
 let a=state.players[0].hp,b=state.players[1].hp,win=a===b?-1:a>b?0:1;
 // Batchan sempre volta: quem a derrubou e resistiu até o fim do tempo leva o round.
 const comeback=state.players.findIndex(p=>p.revives>0);if(comeback>=0&&state.players[1-comeback].hp>0)win=1-comeback;
 state.phase='result';state.phaseTimer=2.7;state.lastWinner=win;if(win>=0)state.wins[win]++;state.players.forEach(p=>{p.attack=null;p.move=0;p.block=false});sfx('win');
 const matchOver=state.wins.some(x=>x>=2)||state.round>=5;
 const champion=state.wins[0]===state.wins[1]?-1:state.wins[0]>state.wins[1]?0:1;
 if(matchOver&&champion>=0){
  state.drama={winner:champion,loser:1-champion,t:0,hit:false,phrase:['NÃO ACREDITO!','FOI O CONTROLE!','PEÇO REVANCHE!','QUE DRAMA!','NA PRÓXIMA EU GANHO!'][state.players[1-champion].data.id%5]};
  if(LOSER[state.players[champion].data.id])state.drama.phrase=LOSER[state.players[champion].data.id];if(state.players[1-champion].data.id===16)state.drama.phrase='VOOOOOT!';
  if(state.players[1-champion].data.id===12)state.drama.phrase='EU DEIXEI GANHAR!';
  const championId=state.players[champion].data.id,loserId=state.players[1-champion].data.id;
  if(championId===12){
   // Only playable family fighters, never the special guardian or the winner/defeated player.
   const participants=roster.filter(f=>f.id!==championId&&f.id!==loserId);
   state.drama.batchan={ids:participants.map(f=>f.id),start:2.2,entry:.75,step:.82,cycles:5,lastKick:-1,musicStarted:false};
   const b=state.drama.batchan;state.phaseTimer=b.start+b.entry+b.step*b.cycles+1.8;
  }else if(championId===1&&loserId===8){
   state.drama.mom={called:false,punch:false,done:false};state.drama.phrase='MAMÃE!';state.phaseTimer=7.3;
  }else state.phaseTimer=championId===20?8.7:championId===7?9.2:5.5;
  if(championId===7&&has(7,'n_rich')&&!state.drama.mom)state.drama.phrase=loserId===16?'UIA?!':'QUAL É O SEU PODER?';state.projectiles=[];state.particles=[];state.texts=[];state.ripples=[];
  stopMusic();sfx('power');$('roundText').textContent='FINAL DRAMÁTICO';
 }
}
function finishMatch(winner){state.phase='finished';paused=true;stopMusic();$('pauseOverlay').classList.toggle('matheus-win',winner>=0&&state.players[winner].data.id===20);$('pauseOverlay').hidden=false;$('overlayTitle').textContent=winner<0?'Empate!':displayName(state.players[winner].data)+' venceu!';$('overlayMessage').textContent='Resultado: '+state.wins[0]+' × '+state.wins[1]+' · Revanche em família?';$('resumeBtn').hidden=true;$('pauseBtn').textContent='Fim da luta'}
function update(dt){
 const real=dt,who=state.players,x0=who.map(p=>p.x);state.elapsed+=dt;
 for(const l of [state.sparks,state.dust]){for(const p of l)p.t+=dt}state.sparks=state.sparks.filter(p=>p.t<p.max);state.dust=state.dust.filter(p=>p.t<p.max);for(const p of state.dust){p.x+=p.vx*dt;p.vx*=.94;p.y-=14*dt}
 updateCamera(dt);
 if(state.hitstop>0){state.hitstop-=real;state.shake=Math.max(0,state.shake-dt*20);return}   // pausa no impacto
 if(state.slow>0){state.slow-=real;dt*=.34}
 state.shake=Math.max(0,state.shake-dt*40);state.flash=Math.max(0,state.flash-dt);
 if(state.phase==='intro'){if((state.hold=(state.hold||0)+real)<5&&state.players.some(p=>ANIM[p.data.id]&&!animOf(p.data.id))){animateAll(dt);return}state.intro-=dt;if(state.intro<=0){state.phase='fight';playMusic();}animateAll(dt);return}
 if(state.phase==='revive')updateRevive(dt);
 else if(state.phase==='ko')updateKO(dt);
 if(state.phase==='fight'){
 state.time=Math.max(0,state.time-dt);const p=state.players[0],q=state.players[1];const a=playerInput(bind1,p,q,dt),b=mode==='solo'?cpuInput(q,p,dt):playerInput(bind2,q,p,dt);if(mode==='duo'&&Math.floor(state.elapsed*60)%2===1){updateFighter(q,p,b,dt);updateFighter(p,q,a,dt)}else{updateFighter(p,q,a,dt);updateFighter(q,p,b,dt)}updateSimpleStatus();
 const distance=q.x-p.x;if(Math.abs(distance)<150&&Math.abs(q.y-p.y)<100&&!p.kd&&!q.kd){const mid=(p.x+q.x)/2,sign=distance>=0?1:-1;p.x=clamp(mid-sign*75,72,W-72);q.x=clamp(mid+sign*75,72,W-72);}
 for(const ball of state.projectiles){ball.x+=ball.vx*dt;ball.t-=dt;const target=state.players[1-ball.owner],source=state.players[ball.owner];if(ball.t>0&&!target.kd&&target.inv<=0&&Math.abs(target.x-ball.x)<80&&Math.abs(GROUND-target.y-210-ball.y)<160){hit(source,target,ball.damage,ball.kind==='projectile'||ball.kind==='dog'?100:60,ball.color,'power');if(ball.kind==='freeze'&&target.hp>0&&!target.block&&target.shield<=0){target.freeze=1.2;addText(ball.effectLabel||'CONGELOU!',target.x,GROUND-target.y-373,ball.color,21)}if(ball.kind==='hook'&&target.hp>0&&!target.block&&target.shield<=0){target.x=clamp(target.x+Math.sign(source.x-target.x)*150,85,W-85);addText('FISGOU!',target.x,GROUND-target.y-373,ball.color,21)}ball.t=0;}}
 state.projectiles=state.projectiles.filter(x=>x.t>0&&x.x>-80&&x.x<W+80);
 updateFx(dt);
 const fallen=p.hp<=0?0:q.hp<=0?1:-1;
 if(fallen>=0){if(state.players[fallen].data.id===12)startRevive(fallen);else{state.phase='ko';state.ko=1.25;state.projectiles=[]}}
 else if(state.time<=0)finishRound();
 }else if(state.phase==='result'){state.phaseTimer-=dt;if(state.drama){const d=state.drama;d.t+=dt;if(d.mom){
  if(d.t>=.85&&!d.mom.called){d.mom.called=true;shoutMom();}
  if(d.t>=3.15&&!d.mom.punch){d.mom.punch=true;sfx('hit');}
  if(d.t>=5.35&&!d.mom.done){d.mom.done=true;sfx('win');}
 }else{if(d.t>=1.15&&!d.hit){d.hit=true;sfx('kick');}if(d.t>=3.6&&d.hit===true){d.hit='done';if(!d.batchan)sfx('win');}}
 if(d.batchan){const b=d.batchan;if(d.t>=b.start&&!b.musicStarted){b.musicStarted=true;playMusic(true);}const n=Math.floor((d.t-b.start-b.entry-.22)/b.step);if(n>=0&&n<b.cycles&&n!==b.lastKick){b.lastKick=n;sfx('kick');}if(d.t>=b.start+b.entry+b.cycles*b.step&&!b.done){b.done=true;sfx('win');}}}if(!state.drama)for(const p of state.players){tick(p,dt);if(p.kd)updateDown(p,dt,p.hp>0);else gravity(p,dt)}if(state.phaseTimer<=0){if(state.wins.some(x=>x>=2)||state.round>=5){finishMatch(state.wins[0]===state.wins[1]?-1:state.wins[0]>state.wins[1]?0:1)}else startRound(state.round+1,state.wins)}}
 for(const p of state.particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=330*dt;p.t-=dt}state.particles=state.particles.filter(p=>p.t>0);
 if(state.phase!=='fight')updateFx(dt);
 for(const r of state.ripples)r.t-=dt;state.ripples=state.ripples.filter(r=>r.t>0);
 for(const t of state.texts){t.y-=dt*36;t.t-=dt}state.texts=state.texts.filter(x=>x.t>0);keepInView(who,x0);animateAll(dt);pressed.clear();
}
// Comemoração de cada um; u = segundos desde a vitória
function winPose(id,u){
 const l=WINS[id];if(l&&has(id,l[0][0])){u%=l.reduce((n,x)=>n+x[1],0);for(const [n,d] of l){if(u<d)return n;u-=d}return l[0][0]}
 if(id===14)return u<.45?'k_chopup':u<1.15?'k_chop':u<1.9?'k_bow':'k_proud';
 if(id===21)return u<.45?'f_reel':u<.95?'f_sardine':Math.floor((u-.95)*1.6)%2?'f_lift':'f_fish';
 return 'win';
}
// Tábua que a Neusa quebra na comemoração
function drawBoard(x,ground,face,u,k=1){
 if(u<0||u>2.1)return;const broke=clamp((u-.47)/.30,0,1),y=ground-152*k,px=x+face*148*k;ctx.save();ctx.globalAlpha=Math.min(1,u*8,(2.1-u)*3);ctx.fillStyle='#8d8f98';
 for(const d of [-1,1]){ctx.fillRect(px+d*62*k-13*k,y+9*k,26*k,ground-y-9*k)}
 for(const d of [-1,1]){ctx.save();ctx.translate(px+d*2*k,y+broke*broke*118*k*(broke<1?1:1));ctx.rotate(d*-.0+d*broke*.62*-1);ctx.fillStyle='#d9a05b';ctx.strokeStyle='#8a5a2b';ctx.lineWidth=3*k;const X=d>0?0:-78*k;ctx.beginPath();ctx.rect(X,-9*k,78*k,17*k);ctx.fill();ctx.stroke();ctx.restore()}
 if(u>.45&&u<.75){ctx.globalAlpha=1-(u-.45)/.3;ctx.strokeStyle='#fff3c4';ctx.lineWidth=6*k;for(let i=0;i<10;i++){const a=i*Math.PI/5;ctx.beginPath();ctx.moveTo(px+Math.cos(a)*30*k,y+Math.sin(a)*30*k);ctx.lineTo(px+Math.cos(a)*(60+160*(u-.45))*k,y+Math.sin(a)*(60+160*(u-.45))*k);ctx.stroke()}}
 ctx.restore();if(u>.45&&u<1.3)fillText('KIAI!',px,y-255*k,48*k,'#ffe58a');
}
// A cachorrinha acompanha o Marquinho, corre no Superlatido e festeja com ele
function updateDog(p,dt){
 if(p.data.id!==11)return;
 const d=p.dog||(p.dog={x:p.x-p.face*150,face:p.face,run:0,pose:'stand',bark:0});
 const ball=state.projectiles.find(b=>b.kind==='dog'&&b.owner===p.team);d.bark=Math.max(0,d.bark-dt);
 if(ball){d.x=ball.x;d.face=Math.sign(ball.vx);d.run+=dt*15;d.pose=['run1','run2','run3'][Math.floor(d.run)%3];d.out=true;return}
 if(d.out){d.out=false;d.bark=.65;addText('AU! AU!',d.x,GROUND-190,p.data.color,32);sfx('bark')}
 if(d.bark>0){d.pose='bark';return}
 const won=(state.phase==='result'||state.phase==='ko')&&p.hp>0&&state.lastWinner===p.team;
 if(won){d.pose=Math.floor(state.elapsed*3)%2?'dance':'jump';return}
 const goal=clamp(p.x-p.face*(p.kd?95:155),50,W-50),gap=goal-d.x;
 if(Math.abs(gap)>(d.moving?8:42)){d.moving=true;d.face=Math.sign(gap);d.x+=Math.sign(gap)*Math.min(Math.abs(gap),(300+Math.abs(gap)*1.5)*dt);d.run+=dt*12;d.pose=['run1','run2','run3'][Math.floor(d.run)%3]}
 else{d.moving=false;d.face=p.face;d.pose=p.kd?'bark':state.elapsed%7>4.6?'sit':'stand'}
}
function drawDog(p){const d=p.dog;if(!d||!animOf('dog'))return;ctx.save();ctx.globalAlpha=.3;ctx.fillStyle='#10111a';ctx.beginPath();ctx.ellipse(d.x,GROUND+5,62,11,0,0,Math.PI*2);ctx.fill();ctx.restore();drawPose(ctx,'dog',d.pose,d.x,GROUND+4-(d.pose==='jump'?18:0),122,d.face)}
function drawFishing(p,q){
 const a=p.attack;if(!a||a.type!=='fish'||a.t<a.wind||a.sardine||a.landed||(a.caught&&q.kd))return;
 const tip=rodTip(p,p.pose),cx=a.caught?q.x-p.face*18:p.x+p.face*(a.reach||200),cy=a.caught?GROUND-q.y-235:GROUND-215;
 ctx.save();ctx.strokeStyle='#f4fbff';ctx.lineWidth=2.6;ctx.shadowColor='#000a';ctx.shadowBlur=4;ctx.beginPath();ctx.moveTo(tip.x,tip.y);ctx.quadraticCurveTo((tip.x+cx)/2,(a.caught?Math.min(tip.y,cy)+18:Math.min(tip.y,cy)-60),cx,cy);ctx.stroke();
 ctx.translate(cx,cy);ctx.scale(p.face,1);ctx.strokeStyle='#dfe6ee';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(0,15);ctx.arc(-10,15,10,0,Math.PI*.95);ctx.stroke();ctx.fillStyle='#ff5b4d';ctx.beginPath();ctx.arc(0,-9,8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,-9,8,Math.PI,0);ctx.fill();ctx.restore();
}
const WALK=['walk1','walk2','walk3','walk4'];
function choosePose(p,q){
 const r=state.revive;
 if(r){
  if(state.players[r.i]===p){const k=r.k,t=r.t;if(t<k.sit)return p.kd&&p.kd.air?'fall':t>k.float?'hidden':'down';if(t<k.nono)return 'sit';if(t<k.dance)return p.revives%3===2?'laugh':p.revives%3===0?'flex':'nono';if(t<k.taunt)return Math.floor(t*4.2)%2?'disco1':'disco2';return 'taunt'}
  if(!p.kd)return r.t<Math.min(r.k.sit,2.7)?(r.t>.7?'win':'idle'):r.t<r.k.taunt?'hurt':'idle';
 }
 if(p.kd)return p.kd.air?'fall':p.hp>0&&p.kd.g>.45?'getup':'down';
 if((state.phase==='result'||state.phase==='ko')&&p.hp>0)return p.y>0?'jump':state.phase==='ko'||state.lastWinner===p.team?(state.ko>.75?'idle':winPose(p.data.id,p.winT)):'idle';
 if(state.phase==='intro')return state.intro<1.1&&state.intro>.35?'power':state.intro>=1.1?({12:'taunt',14:state.intro>1.7?'k_belt':'k_bow',21:'f_stool',...(has(p.data.id,INTRO[p.data.id])?{[p.data.id]:INTRO[p.data.id]}:{})}[p.data.id]||'idle'):'idle';
 if(onCouch(p))return 'down';
 if(p.freeze>0)return 'hurt';
 if(p.attack){const a=p.attack;if(a.pose)return a.pose;return a.poses[a.t<a.wind?0:a.t<a.wind+a.active?1:2]}
 if(p.stun>0||p.hurtT>0)return p.block?'block':'hurt';
 if(p.y>0)return 'jump';
 if(p.block)return 'block';
 if(p.move&&raging(p))return Math.floor(p.walkT*.8)%2?'g_march':'g_angry';
 if(p.move){const n=Math.floor(p.walkT)%4;return WALK[Math.sign(p.move)===p.face?n:3-n]}
 if(p.land>0)return 'crouch';
 if(raging(p))return 'g_angry';
 if((p.data.id===6||p.data.id===22)&&!(p.big>0)&&has(p.data.id,INTRO[p.data.id])&&(state.elapsed+p.team*2.6)%7>5.5&&Math.abs(q.x-p.x)>260)return p.data.id===6?'a_flower':'e_bliss';
 if(p.data.id===17&&has(17,'g_drink')&&(state.elapsed+p.team*2.6)%6.5>5.3&&Math.abs(q.x-p.x)>240)return 'g_drink';
 if(p.data.id===7&&has(7,'n_watch')&&(state.elapsed+p.team*2.6)%7>5.6&&Math.abs(q.x-p.x)>240)return 'n_watch';
 if(p.data.id===13&&has(13,'p_salad')&&(state.elapsed+p.team*2.6)%7>5.7&&Math.abs(q.x-p.x)>260)return 'p_salad';
 return 'idle';
}
const isRush=a=>!!a&&(a.type==='dash'||a.pose==='r_torp'||a.pose==='n_ram'||a.pose==='b_dive');
function animate(p,q,dt){
 p.winT=(state.phase==='result'||(state.phase==='ko'&&state.ko<=.75))&&p.hp>0?(p.winT||0)+dt:0;updateDog(p,dt);updatePack(p,dt);
 const n=compPose(p,choosePose(p,q));if(n!==p.pose){p.prevPose=p.pose;p.pose=n;p.poseT=0}p.poseT+=dt;
 for(const g of p.trail)g.t-=dt;p.trail=p.trail.filter(g=>g.t>0);p.trailT-=dt;
 const a=p.attack,fast=a&&(isRush(a)||a.type==='kiai'||a.type==='dash'||a.type==='flykick'||a.type==='burst'||(a.t>=a.wind*.6&&a.t<a.wind+a.active))||p.transformed>0&&p.move;
 if(fast&&p.trailT<=0){p.trailT=.035;p.trail.push({pose:p.pose,x:p.x,y:p.y+(a?.lift||0),face:p.face,t:isRush(a)?.34:.13,max:isRush(a)?.34:.13})}
}
function animateAll(dt){for(const p of state.players)animate(p,state.players[1-p.team],dt)}
function updateCamera(dt){
 const c=state.cam,[p,q]=state.players,r=state.revive,d=Math.abs(p.x-q.x);
 let z=clamp(1.15-(d-170)*.00030,1,1.15),x=(p.x+q.x)/2;if(state.phase==='intro')z=1.02+.10*(1-state.intro/2.35);if(r){z=1.17;x=state.players[r.i].x}if(state.phase==='ko')z=1.17;if(VW<W)z=clamp(z,1,Math.max(1,VW/(d+250)));
 c.kick*=Math.exp(-9*dt);const e=1-Math.exp(-dt*(VW<W?(state.players.some(p=>p.attack&&p.attack.own)?17:7):4.2));c.z+=(z-c.z)*e;c.x+=(x-c.x)*e;
}
function viewRange(){const c=state.cam,z=c.z+c.kick,half=VW/2/z,x=clamp(c.x,half,W-half);return[x-half,x+half]}
function applyCamera(){const c=state.cam,z=c.z+c.kick,half=VW/2/z,x=clamp(c.x,half,W-half);ctx.translate(VW/2,VT+GROUND);ctx.scale(z,z);ctx.translate(-x,-GROUND)}
const glows={};
function glow(color,x,y,r,alpha){
 let g=glows[color];if(!g){g=glows[color]=document.createElement('canvas');g.width=g.height=128;const k=g.getContext('2d'),d=k.createRadialGradient(64,64,0,64,64,64);d.addColorStop(0,color);d.addColorStop(.35,color+'88');d.addColorStop(1,color+'00');k.fillStyle=d;k.fillRect(0,0,128,128)}
 ctx.globalAlpha=clamp(alpha,0,1);ctx.drawImage(g,x-r,y-r,r*2,r*2);
}
const LAMPS=[[32,50],[137,80],[251,100],[321,115],[428,130],[523,135],[654,137],[771,130],[966,158],[1025,142],[1164,118],[1272,92]];
function drawLiveArena(night){
 const t=state.elapsed;ctx.save();ctx.globalCompositeOperation='lighter';
 const f=.75+.16*Math.sin(t*11)+.10*Math.sin(t*23.7);glow('#ff7a22',243,300,120+16*f,f*(night?.75:.5));
 for(let i=0;i<7;i++){const u=(t*1.5+i*.37)%1,x=214+i*10+Math.sin(t*7+i)*3;glow(i%2?'#ffb13a':'#ff6a1a',x,312-u*32,13*(1-u)+3,(1-u)*.85)}
 for(let i=0;i<9;i++){const u=(t*.42+i*.21)%1;ctx.globalAlpha=(1-u);ctx.fillStyle='#ffb45c';ctx.fillRect(215+i*8+Math.sin(t*3+i*2)*9,300-u*95,2,2)}
 LAMPS.forEach(([x,y],i)=>glow('#ffcf7a',x,y,night?74:44,(night?.60:.34)+.10*Math.sin(t*2.2+i*1.7)));
 glow('#ffc766',718,333,night?95:60,(night?.6:.3)+.05*Math.sin(t*5));glow('#ffcf8a',1085,185,night?90:56,night?.55:.28);
 ctx.globalCompositeOperation='source-over';
 for(let i=0;i<7;i++){const u=(t*.16+i/7)%1;glow('#d9d2cc',238+Math.sin(u*5+i)*13+u*10,262-u*215,18+u*46,.17*Math.sin(u*Math.PI))}
 ctx.restore();
}
function drawPetals(front){
 const t=state.elapsed;ctx.save();
 for(let i=front?22:0;i<(front?28:22);i++){const sp=.05+(i*37%19)/260,u=(t*sp+i*.137)%1,x=((1120-i*83%760)-u*330+Math.sin(t*1.3+i)*34+W*2)%W,y=70+u*(front?640:560),r=front?8:3.4+(i%3);
  ctx.globalAlpha=(front?.55:.85)*Math.min(1,u*8,(1-u)*8);ctx.fillStyle=i%2?'#ffb7d5':'#ff9cc4';ctx.save();ctx.translate(x,y);ctx.rotate(t*1.4+i);ctx.scale(1,.35+.6*Math.abs(Math.sin(t*2.1+i*1.3)));ctx.beginPath();ctx.ellipse(0,0,r,r*.62,0,0,Math.PI*2);ctx.fill();ctx.restore()}
 ctx.restore();
}
function drawFx(){
 for(const p of state.dust){const u=p.t/p.max;ctx.save();ctx.globalAlpha=.34*(1-u);ctx.fillStyle='#e2c3a6';ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*(.6+u*1.5),p.r*(.35+u*.8),0,0,Math.PI*2);ctx.fill();ctx.restore()}
}
function drawSparks(){
 for(const p of state.sparks){const u=p.t/p.max;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.a);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=1-u*u;
  for(const [k,col] of [[1,p.color],[.55,'#ffffff']]){ctx.fillStyle=col;ctx.beginPath();for(let i=0;i<18;i++){const a=i*Math.PI/9,r=p.r*k*(i%2?.22:(i%4?.72:1))*(.45+.75*u);ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r)}ctx.fill()}ctx.restore()}
}
// Holofote, cochilo, meditação e balão da Batchan.
function drawReviveFx(front){
 const r=state.revive;if(!r)return;const p=state.players[r.i],k=r.k,t=r.t;
 if(!front){
  const a=clamp((t-k.beam)*2,0,1)*clamp((k.dance-t)*2,0,1);if(a<=0)return;
  ctx.save();ctx.globalCompositeOperation='lighter';const g=ctx.createLinearGradient(0,60,0,GROUND);g.addColorStop(0,'rgba(255,240,190,'+.55*a+')');g.addColorStop(1,'rgba(255,226,150,'+.12*a+')');ctx.fillStyle=g;
  ctx.beginPath();ctx.moveTo(p.x-70,-20);ctx.lineTo(p.x+70,-20);ctx.lineTo(p.x+190,GROUND+14);ctx.lineTo(p.x-190,GROUND+14);ctx.fill();
  glow('#ffe7a0',p.x,GROUND-60,230,.45*a);ctx.restore();return;
 }
 if(t>k.beam+.1&&t<Math.min(k.float+.2,k.sit))for(let i=0;i<3;i++){const u=((t*.8+i/3)%1);ctx.save();ctx.globalAlpha=Math.sin(u*Math.PI);fillText('Z',p.x-p.face*95+u*46,GROUND-85-u*105,18+u*22,'#dff1ff');ctx.restore()}
 if(t>k.float&&t<k.sit){
  const u=(t-k.float)/(k.sit-k.float),y=GROUND-120-90*Math.sin(Math.min(1,u*1.5)*Math.PI/2)+(u>.8?(u-.8)*5*150:0),a=Math.min(1,u*5);
  ctx.save();glow('#fff0b8',p.x,y-110,190,.5*a);ctx.restore();drawPose(ctx,12,'float',p.x,y+Math.sin(t*5)*5,300,1,{alpha:Math.min(1,u*9)});
  for(let i=0;i<6;i++){const w=t*2.4+i*Math.PI/3;fillText('✦',p.x+Math.cos(w)*120,y-120+Math.sin(w)*46,22,['#ffe58a','#ffb7d5','#9be8ff'][i%3])}
 }
 if(t>k.nono){
  const pop=Math.min(1,(t-k.nono)*7),[va,vb]=viewRange(),x=clamp(p.x,va+Math.min(300,(vb-va)/2),vb-Math.min(300,(vb-va)/2)),y=GROUND-405;ctx.save();ctx.translate(x,y);ctx.scale(pop,pop);ctx.font='900 25px Arial';const w=ctx.measureText(r.line).width+44;
  ctx.fillStyle='#fff6df';ctx.shadowColor='#0008';ctx.shadowBlur=12;roundRect(ctx,-w/2,-30,w,54,18);ctx.fill();ctx.beginPath();ctx.moveTo(p.x-x-10,22);ctx.lineTo(p.x-x+4,42);ctx.lineTo(p.x-x+20,22);ctx.fill();
  ctx.shadowColor='transparent';ctx.fillStyle='#5a2b62';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(r.line,0,-2);ctx.restore();
 }
 const q=state.players[1-r.i];if(t>k.sit&&t<k.taunt)fillText('!?',q.x,GROUND-425+Math.sin(t*14)*4,52,'#ffe273');
}
function roundRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
function fillText(txt,x,y,size,color='#fff',align='center',weight=900){ctx.save();ctx.font=weight+' '+size+'px Arial, sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.shadowColor='#000b';ctx.shadowBlur=9;ctx.fillText(txt,x,y);ctx.restore()}
// Texto de tela: encolhe se não couber na janela.
function bigText(txt,x,y,size,color,align,weight,max=VW-36){ctx.save();ctx.font=(weight||900)+' '+size+'px Arial, sans-serif';const w=ctx.measureText(txt).width;ctx.restore();fillText(txt,x,y,w>max?size*max/w:size,color,align,weight)}
function drawArena(){
 if(imageReady(stage)){const scale=Math.max(W/stage.naturalWidth,H/stage.naturalHeight),dw=stage.naturalWidth*scale,dh=stage.naturalHeight*scale;ctx.drawImage(stage,(W-dw)/2,(H-dh)/2,dw,dh)}
 else{const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#3f7585');g.addColorStop(.62,'#8b8c61');g.addColorStop(.63,'#b18b68');g.addColorStop(1,'#534936');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.fillStyle='#252d2a';ctx.fillRect(0,305,W,138);for(let i=0;i<7;i++){ctx.fillStyle='#587257';ctx.beginPath();ctx.arc(i*220,320,83,0,Math.PI*2);ctx.fill();}ctx.strokeStyle='#493f3466';ctx.lineWidth=3;for(let x=-400;x<1800;x+=160){ctx.beginPath();ctx.moveTo(640+(x-640)*.45,430);ctx.lineTo(x,720);ctx.stroke()}for(let y=465;y<720;y+=63){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}}
 const night=state.stage==='night';if(night){ctx.fillStyle='#10164a96';ctx.fillRect(0,0,W,H)}
 if(imageReady(stage))drawLiveArena(night);drawPetals(false);
 const vignette=ctx.createLinearGradient(0,0,0,H);vignette.addColorStop(0,'#080d17d1');vignette.addColorStop(.33,'#10172400');vignette.addColorStop(.82,'#0000');vignette.addColorStop(1,'#07091075');ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
}
function drawAura(p){
 if(p.kd||p.shield<=0&&p.transformed<=0&&!(p.big>0)&&p.freeze<=0)return;const big=p.big>0?1.24:1,color=p.freeze>0?'#82d8ff':p.shield>0?'#ffe4a9':p.data.color,x=p.x,y=GROUND-p.y-200*big;
 ctx.save();ctx.globalAlpha=(p.big>0?.3:.6)+Math.sin(state.elapsed*8)*.13;ctx.strokeStyle=color;ctx.lineWidth=p.shield>0?4:7;ctx.shadowColor=color;ctx.shadowBlur=25;ctx.beginPath();ctx.ellipse(x,y,111*big*(p.big>0?1.2:1),197*big,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=.1;ctx.fillStyle=color;ctx.fill();ctx.restore();
}
function drawGuardian(p){
 if(p.guardianFx<=0||!imageReady(guardian))return;
 ctx.save();ctx.globalAlpha=Math.min(1,p.guardianFx/.7,(4.05-p.guardianFx)/.25);const h=358,w=h*guardian.naturalWidth/guardian.naturalHeight;const x=clamp(p.x-p.face*145,115,W-115);const g=ctx.createRadialGradient(x,GROUND-150,20,x,GROUND-150,210);g.addColorStop(0,'#ffe6a970');g.addColorStop(1,'#ffe6a900');ctx.fillStyle=g;ctx.fillRect(x-210,GROUND-400,420,420);ctx.drawImage(guardian,x-w/2,GROUND-h-12,w,h);fillText('SETSUO',x,GROUND-h-27,21,'#fff0b8');ctx.restore();
}
function drawFighter(p,q){
 const a=p.attack,active=a&&a.t>=a.wind&&a.t<a.wind+a.active,anim=animOf(p.data.id);
 const baseHeight=p.data.id===12?345:p.data.id===7?347:397,lying=p.kd&&!p.kd.air&&p.pose!=='hidden';
 ctx.save();ctx.globalAlpha=.36;ctx.fillStyle='#10111a';ctx.beginPath();ctx.ellipse(p.x,GROUND+4,(lying?150:100)*(1-p.y/800),22*(1-p.y/1000),0,0,Math.PI*2);ctx.fill();ctx.restore();
 drawAura(p);
 const blink=p.inv>0&&!state.revive&&Math.floor(p.inv*18)%2?.55:1;
 if(anim){
  const hairOn=p.transformed>0&&!p.kd,y=GROUND-p.y-(a?.lift||0)-(onCouch(p)?92:0);
  for(const g of p.trail)drawPose(ctx,p.data.id,g.pose,g.x,GROUND-g.y,baseHeight,g.face,{hair:hairOn,alpha:(isRush(a)?.5:.24)*g.t/g.max});
  const o={hair:hairOn,alpha:blink};
  if(p.pose==='hidden')return;   // meditando: desenhada na cena do cochilo
  if(p.pose==='idle'||p.pose==='g_angry'||(p.winT>0||state.phase==='intro')&&!/^(r_p|b_r|jump)/.test(p.pose)||p.pose==='block'||p.pose==='power'||p.pose==='win'||p.pose==='down')o.breath=state.elapsed+p.team*1.3;
  // estica na largada do golpe e amassa ao pousar
  const pop=Math.max(0,1-p.poseT/.09);if(active){o.sx=1+.05*pop;o.sy=1-.025*pop}if(p.pose==='crouch'){o.sy=1-.05*pop;o.sx=1+.04*pop}
  if(p.pose==='fall')o.rot=-p.face*clamp(p.kd?-(p.kd.vy)/2600:0,-.22,.16);
  if(p.big>0&&!p.kd){const u=clamp((state.elapsed-p.big0)/.45,0,1),k=u<1?.8+.2*u+Math.sin(u*Math.PI*3)*.07*(1-u):1;o.sx=(o.sx||1)*k;o.sy=(o.sy||1)*k}
  if(a&&a.rot){o.rot=a.rot;o.pivot=170}
  let dx=0;if(p.pose==='hurt'&&p.hurtT>0)dx=Math.sin(state.elapsed*70)*4;
  const bob=p.move&&p.y===0&&!a?-Math.abs(Math.sin(p.walkT*Math.PI/2))*5:0;
  if(p.poseT<.06&&p.prevPose!==p.pose&&p.prevPose!=='hidden')drawPose(ctx,p.data.id,p.prevPose,p.x+dx,y+bob,baseHeight,p.face,{hair:hairOn,alpha:.5*(1-p.poseT/.06)*blink});
  drawPose(ctx,p.data.id,p.pose,p.x+dx,y+bob,baseHeight,p.face,o);
  if(p.flash>0)drawPose(ctx,p.data.id,p.pose,p.x+dx,y+bob,baseHeight,p.face,{...o,breath:undefined,alpha:.38,lighter:true});
  if(p.freeze>0)drawPose(ctx,p.data.id,p.pose,p.x,y,baseHeight,p.face,{...o,breath:undefined,alpha:.30,lighter:true});
 }else{
  // Lutadores ainda sem poses novas: três imagens, com queda por rotação.
  const kicking=a&&isKick(a.type),attackPose=!!a&&a.type!=='pose'&&(active||a.t>a.wind*.6),s=spriteOf(p.data,attackPose,p.transformed>0,attackPose&&kicking);
  if(imageReady(s.img)){
   const bob=p.y===0&&!p.kd?Math.sin(state.elapsed*(p.move?13:4)+p.team)*(p.move?6:2):0;
   let lean=a?(kicking?-.15:.06)*Math.sin(clamp(a.t/a.total,0,1)*Math.PI):p.move*p.face*.03;if(p.hurtT>0)lean-=.14;
   const ht=baseHeight*(p.block?.92:1),wt=ht*s.w/s.h;ctx.save();ctx.globalAlpha=blink;
   if(p.kd){const k=p.kd.air?clamp(p.kd.t*3.4,0,1):p.hp>0?1-clamp((p.kd.g-.5)/.3,0,1):1;ctx.translate(p.x,GROUND-p.y-ht*.5*(1-k)-62*k);ctx.scale(p.face,1);ctx.rotate(-1.5*k);ctx.drawImage(s.img,s.x,s.y,s.w,s.h,-wt/2,-ht/2,wt,ht)}
   else{ctx.translate(p.x,GROUND-p.y+bob);ctx.scale(p.face,1);ctx.rotate(lean);const paint=()=>ctx.drawImage(s.img,s.x,s.y,s.w,s.h,-wt*(attackPose?.40:.5),-ht,wt,ht);paint();if(p.flash>0||p.freeze>0){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=p.flash>0?.38:.3;paint()}}
   ctx.restore();
  }else{ctx.fillStyle=p.data.color;ctx.fillRect(p.x-30,GROUND-p.y-270,60,270)}
 }
 if(active&&a.at&&!a.grab&&a.type!=='burst'&&a.type!=='kiai'){
  // rastro do golpe
  const u=clamp((a.t-a.wind)/Math.min(a.active,.16),0,1),y=GROUND-p.y-a.at*(baseHeight/397),len=a.range*.92;ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.75*(1-u);ctx.translate(p.x,y);ctx.scale(p.face,1);
  const g=ctx.createLinearGradient(20,0,len,0);g.addColorStop(0,p.data.color+'00');g.addColorStop(1,p.data.color);ctx.fillStyle=g;ctx.beginPath();
  if(a.type==='upper'&&!a.sig){ctx.ellipse(66,-10,34,150,.12,0,Math.PI*2)}else{ctx.moveTo(20,-4);ctx.quadraticCurveTo(len*.6,isKick(a.type)?-46:-22,len,0);ctx.quadraticCurveTo(len*.6,isKick(a.type)?30:16,20,4)}
  ctx.fill();ctx.restore();
 }
 if(active&&(a.type==='burst'||a.type==='kiai')){ctx.save();ctx.strokeStyle=p.data.color;ctx.globalAlpha=.8;ctx.lineWidth=5;ctx.beginPath();ctx.arc(p.x,GROUND-p.y-180,120+80*(a.t-a.wind)/a.active,0,Math.PI*2);ctx.stroke();ctx.restore();}
}
function drawProjectile(p){if(p.kind==='dog'&&animOf('dog')){ctx.save();ctx.strokeStyle=p.color;ctx.lineWidth=5;for(let i=0;i<3;i++){const u=(state.elapsed*2.4+i/3)%1;ctx.globalAlpha=.75*(1-u);ctx.beginPath();ctx.arc(p.x+Math.sign(p.vx)*45,GROUND-88,25+u*85,p.vx>0?-.7:Math.PI-.7,p.vx>0?.7:Math.PI+.7);ctx.stroke()}ctx.restore();return}ctx.save();let dir=Math.sign(p.vx);ctx.globalAlpha=.75;const g=ctx.createLinearGradient(p.x-dir*130,p.y,p.x,p.y);g.addColorStop(0,p.color+'00');g.addColorStop(1,p.color);ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(p.x-dir*45,p.y,90,25,0,0,Math.PI*2);ctx.fill();ctx.shadowColor=p.color;ctx.shadowBlur=32;ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,30,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.globalAlpha=1;
 fillText(p.icon,p.x,p.y,36,'#fff');ctx.restore()}
function drawHud(){
 const [p,q]=state.players;const tall=VT>0,left=VW<1100?24:55,right=VW-left,bar=Math.min(440,VW/2-left-90),y=39,small=tall?17:VW<1100?15:13;
 if(tall){const g=ctx.createLinearGradient(0,VT-40,0,VT+50);g.addColorStop(0,'#0b0f18');g.addColorStop(1,'#0b0f1800');ctx.fillStyle='#0b0f18';ctx.fillRect(0,0,VW,VT-39);ctx.fillStyle=g;ctx.fillRect(0,VT-40,VW,90)}
 for(const [x,f,flip] of [[left,p,false],[right-bar,q,true]]){
 const color=flip?'#ff747c':'#7eecff';const gradient=ctx.createLinearGradient(x,0,x+bar,0);gradient.addColorStop(0,flip?'#ffa15f':'#48d197');gradient.addColorStop(1,flip?'#ff626d':'#e6ff79');
 ctx.fillStyle='#09101cdd';roundRect(ctx,x-4,y-4,bar+8,40,7);ctx.fill();ctx.fillStyle='#343242';roundRect(ctx,x,y,bar,32,5);ctx.fill();const bw=clamp(f.shownHP/100,0,1)*bar;ctx.fillStyle='#d28a3a';ctx.fillRect(flip?x+bar-bw:x,y,bw,32);const hp=f.hp/100*bar;ctx.fillStyle=gradient;ctx.fillRect(flip?x+bar-hp:x,y+1,hp,29);ctx.fillStyle='#ffffff20';ctx.fillRect(flip?x+bar-hp:x,y+2,hp,8);
 bigText(displayName(f.data)+(f.data.id===12?'  ∞':''),flip?x+bar:x,y+49,tall?28:25,'#fff',flip?'right':'left',900,bar-48);fillText(flip?(mode==='solo'?'CPU':'P2'):'P1',flip?x:x+bar,y+49,18,color,flip?'left':'right');
 const eW=bar*.72;ctx.fillStyle='#10131fdd';roundRect(ctx,flip?x+bar-eW:x,y+69,eW,13,4);ctx.fill();let e=eW*f.energy/100;ctx.fillStyle=f.energy>=65?'#ffd062':'#76bbff';ctx.fillRect(flip?x+bar-e:x,y+70,e,11);
 fillText(f.energy>=65?'ESPECIAL PRONTO':'PODER',flip?x+bar:x,y+97,small,f.energy>=65?'#ffd062':'#c8d8e9',flip?'right':'left');
 fillText(f.guardianUsed?'AJUDA • USADA':'AJUDA • DISPONÍVEL',flip?x+bar:x,y+(small>13?119:117),small-1,f.guardianUsed?'#a5a6ac':'#ffe0a2',flip?'right':'left');
 for(let i=0;i<2;i++){ctx.fillStyle=state.wins[f.team]>i?'#ffc04e':'#6b6f7d';ctx.beginPath();ctx.arc(flip?x-17-i*20:x+bar+17+i*20,y+18,7,0,Math.PI*2);ctx.fill();}
 }
 fillText(Math.ceil(state.time).toString().padStart(2,'0'),VW/2,57,63,'#fff');fillText('ROUND '+state.round,VW/2,108,tall?21:17,'#ffc052');
}
function drawMatheusVictory(t){
 ctx.save();ctx.clearRect(0,0,W,H);
 const bg=ctx.createRadialGradient(W/2,H*.43,80,W/2,H*.43,720);bg.addColorStop(0,'#283b42');bg.addColorStop(.55,'#10242d');bg.addColorStop(1,'#080b16');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
 // A close-up of the actual user-supplied photograph, not a generated replacement.
 const fade=clamp(t*4,0,1),zoom=1+.025*Math.min(t,3.5);
 ctx.save();ctx.globalAlpha=fade;ctx.translate(W/2,H*.47);ctx.scale(zoom,zoom);
 const ph=630,pw=480;
 ctx.shadowColor='#000e';ctx.shadowBlur=32;ctx.fillStyle='#14202b';roundRect(ctx,-pw/2-5,-ph/2-5,pw+10,ph+10,19);ctx.fill();ctx.shadowBlur=0;
 ctx.save();roundRect(ctx,-pw/2,-ph/2,pw,ph,14);ctx.clip();
 if(imageReady(matheusVictory)){
  const sw=matheusVictory.naturalWidth,sh=Math.min(matheusVictory.naturalHeight,sw*ph/pw);
  ctx.drawImage(matheusVictory,0,0,sw,sh,-pw/2,-ph/2,pw,ph);
 }else{const s=spriteOf(roster.find(f=>f.id===20));if(imageReady(s.img))ctx.drawImage(s.img,s.x,s.y,s.w,s.h,-pw/2,-ph/2,pw,ph)}
 const shade=ctx.createLinearGradient(0,100,0,ph/2);shade.addColorStop(0,'#0000');shade.addColorStop(1,'#061019cc');ctx.fillStyle=shade;ctx.fillRect(-pw/2,100,pw,ph/2);ctx.restore();
 ctx.strokeStyle='#b1e8da';ctx.lineWidth=3;roundRect(ctx,-pw/2,-ph/2,pw,ph,14);ctx.stroke();ctx.restore();
 // Huge text in the foreground: just the word, without flames.
 const pop=1+.10*Math.sin(Math.min(t,.5)*Math.PI*2);
 ctx.save();ctx.translate(W/2,548);ctx.scale(pop,pop);
 ctx.font='900 154px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.lineJoin='round';ctx.shadowColor='#000d';ctx.shadowBlur=15;ctx.lineWidth=14;ctx.strokeStyle='#071219';ctx.strokeText('CHAMA!',0,0,1050);
 ctx.shadowBlur=0;ctx.fillStyle='#ffffff';ctx.fillText('CHAMA!',0,0,1050);ctx.restore();
 fillText('MATHEUS VENCEU!',W/2,675,28,'#9ee6d6');
 ctx.restore();
}
// All 19 participants share the same entry and kick animation timing.
function batchanCrowdFrame(b,t){
 const time=t-b.entry,final=time>=b.step*b.cycles,cycle=Math.max(0,Math.floor(time/b.step)),u=time<0||final?0:time/b.step-cycle;
 const active=time>=0&&!final&&u>=.20&&u<.77,impact=active?Math.max(0,1-Math.abs(u-.38)*4.6):0;
 const entry=clamp(t/b.entry,0,1),slide=(1-entry)**2;
 const rows=[
  {xs:[190,340,490,640,790,940,1090],y:385,h:174},
  {xs:[170,325,480,800,955,1110],y:511,h:194},
  {xs:[180,325,470,810,955,1100],y:641,h:214}
 ];
 let k=0;
 const actors=rows.flatMap((row,r)=>row.xs.map((x,i)=>{
  const id=b.ids[k++],face=x<W/2?1:x>W/2?-1:1;
  const push=active?Math.sin(clamp((u-.20)/.57,0,1)*Math.PI)*39:0;
  return {id,x:x+face*(push-slide*(150+r*100)),y:row.y+slide*(50-r*24)-Math.abs(Math.sin(u*Math.PI))*7,h:row.h,face,kick:active,row:r};
 }).filter(p=>p.id!==undefined));
 return {actors,final,cycle,u,active,impact};
}
function drawBatchanVictory(d,t){
 const b=d.batchan,loser=state.players[d.loser],winner=state.players[d.winner],frame=batchanCrowdFrame(b,t);
 const {actors,final,cycle,u,active,impact}=frame;
 ctx.save();ctx.clearRect(0,0,W,H);drawArena();ctx.fillStyle='#0b102490';ctx.fillRect(0,0,W,H);
 const spot=ctx.createRadialGradient(W/2,415,50,W/2,415,610);spot.addColorStop(0,'#ffe29640');spot.addColorStop(1,'#ffe29600');ctx.fillStyle=spot;ctx.fillRect(0,84,W,636);
 const actor=(f,x,y,h,face,kick=false,rotation=0,alpha=1)=>{
  if(!f)return;const a=spriteOf(f,kick,false,kick);if(!imageReady(a.img))return;
  const w=h*a.w/a.h;ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y-h/2);ctx.rotate(rotation);ctx.scale(face,1);ctx.shadowColor='#050611c9';ctx.shadowBlur=10;
  ctx.drawImage(a.img,a.x,a.y,a.w,a.h,-w/2,-h/2,w,h);ctx.restore();
 };
 // Winner stands behind the entire crowd; no guardian appears in this scene.
 if(!drawPose(ctx,12,Math.floor(t*4.2)%2?'disco1':'disco2',W/2,342,165,1))actor(winner.data,W/2,258,162,1,false,0,1);
 fillText(displayName(winner.data),W/2,93,23,'#ffe8a7');
 const crowd=actors.map(p=>({...p,f:roster.find(f=>f.id===p.id)}));
 const paint=p=>actor(p.f,p.x,p.y,p.h,p.face,p.kick,p.kick?-p.face*.055:0);
 crowd.filter(p=>p.row<2).forEach(paint);
 // The defeated fighter stays visible in the middle, with exaggerated comic wobble.
 if(!drawPose(ctx,loser.data.id,'down',W/2+impact*Math.sin(t*44)*12,684,270,1))actor(loser.data,W/2+impact*Math.sin(t*44)*12,650,254,1,false,1.48+.10*Math.sin(t*15)*impact);
 crowd.filter(p=>p.row===2).forEach(paint);
 if(impact>0){
  ctx.save();ctx.globalAlpha=impact;ctx.strokeStyle='#ffe28b';ctx.shadowColor='#ffbb50';ctx.shadowBlur=18;ctx.lineWidth=7;
  for(let j=0;j<2;j++){ctx.beginPath();ctx.ellipse(W/2,535,56+100*(1-impact)+j*40,28+54*(1-impact)+j*15,0,0,Math.PI*2);ctx.stroke()}
  for(let i=0;i<12;i++){const a=i*Math.PI/6;fillText('★',W/2+Math.cos(a)*(82+86*(1-impact)),535+Math.sin(a)*(46+24*(1-impact)),24,'#ffe9a8');}
  ctx.restore();
 }
 if(!final){
  const phrases=loser.data.id===16?['UIA!','VOOOOOT!','UIA! UIA!','VOOOOOT!','UIA...']:['TODO MUNDO?!','AI, CHEGA!','EU ME RENDO!','PEÇO REVANCHE!','CALMA, FAMÍLIA!'];
  ctx.save();ctx.fillStyle='#fff1d4';roundRect(ctx,W/2-145,397,290,48,14);ctx.fill();ctx.beginPath();ctx.moveTo(W/2-12,445);ctx.lineTo(W/2+8,464);ctx.lineTo(W/2+26,445);ctx.fill();ctx.fillStyle='#402834';ctx.font='900 21px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(phrases[cycle%phrases.length],W/2,421);ctx.restore();
 }else{
  ctx.fillStyle='#09101dd9';roundRect(ctx,W/2-270,380,540,110,18);ctx.fill();
  fillText('BATCHAN VENCEU!',W/2,414,44,'#fff2bd');fillText('Toda a família entrou na brincadeira!',W/2,460,23,'#f4dfac');
  for(let i=0;i<36;i++){let x=(i*91+Math.sin(i*4)*31)%W,y=(t*93+i*37)%H;ctx.save();ctx.translate(x,y);ctx.rotate(i+t*2);ctx.fillStyle=['#ffca60','#ef99de','#e9f9ff'][i%3];ctx.fillRect(-3,-7,6,14);ctx.restore()}
 }
 ctx.fillStyle='#090b17';ctx.fillRect(0,0,W,75);ctx.fillRect(0,H-45,W,45);
 fillText('MUTIRÃO DA BATCHAN',W/2,39,45,'#ffdd87');
 fillText(final?'FINALIZADO!':('CHUTES EM FAMÍLIA  •  '+b.ids.length+' LUTADORES JUNTOS'),W/2,H-22,19,'#ffe9b7');
 ctx.restore();
}
// Exclusive encounter: Claudio's victory is interrupted by Lucila coming to Ryan's rescue.
function momSceneFrame(t){
 const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 const fall=ease((t-.25)/.9),arrival=ease((t-1.65)/1.17),punch=t>=2.91&&t<3.51;
 const lunge=Math.sin(Math.PI*clamp((t-2.83)/.78,0,1)),fly=ease((t-3.15)/.84);
 const impact=clamp(1-Math.abs(t-3.15)*4.7,0,1),final=t>=5.35;
 return {fall,arrival,punch,lunge,fly,impact,final,lucilaVisible:t>=1.65,calling:t>=.6&&t<2.44};
}
function drawMomVictory(d,t){
 const claudio=state.players[d.winner].data,ryan=state.players[d.loser].data,lucila=roster.find(f=>f.id===10),f=momSceneFrame(t);
 ctx.save();ctx.clearRect(0,0,W,H);drawArena();ctx.fillStyle='#080a1c90';ctx.fillRect(0,0,W,H);
 const light=ctx.createRadialGradient(650,380,50,650,380,590);light.addColorStop(0,'#ffdfab40');light.addColorStop(1,'#ffdfab00');ctx.fillStyle=light;ctx.fillRect(0,85,W,635);
 const actor=(data,x,y,h,face,attack=false,rotation=0)=>{
  const a=spriteOf(data,attack,false,false);if(!imageReady(a.img))return;const w=h*a.w/a.h;
  ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.scale(face,1);ctx.shadowColor='#000c';ctx.shadowBlur=18;
  ctx.drawImage(a.img,a.x,a.y,a.w,a.h,-w/2,-h/2,w,h);ctx.restore();
 };
 const cx=345-f.fly*140,cy=415+f.fly*111;
 const rx=930+34*f.fall,ry=425+122*f.fall;
 const cp=f.fly<=0?'win':f.fly<.75?'fall':'down',rp=f.fall<=0?'hurt':f.fall<.7?'fall':f.calling?'getup':'down';
 if(!drawPose(ctx,1,cp,cx,612-Math.sin(f.fly*Math.PI)*90,395,1,{breath:cp==='win'?t:undefined}))actor(claudio,cx,cy,395,1,false,-f.fly*1.42);
 if(!drawPose(ctx,8,t>3.4?'win':rp,rx,612-Math.sin(f.fall*Math.PI)*60,385,-1))actor(ryan,rx,ry,372,-1,false,1.30*f.fall);
 const mx=1370-(1370-595)*f.arrival-100*f.lunge;
 if(f.lucilaVisible&&!drawPose(ctx,10,f.punch?'punch1':f.arrival<1?['walk1','walk2','walk3','walk4'][Math.floor(t*8)%4]:t<2.95?'windup':t<5.35?'nono':'win',mx,618,400,-1))actor(lucila,mx,422,402,-1,f.punch,-.10*f.lunge);
 // Names/lines are outside the faces and work even on muted devices.
 if(f.calling){
  ctx.save();ctx.fillStyle='#fff1d4';roundRect(ctx,740,180,390,103,22);ctx.fill();ctx.beginPath();ctx.moveTo(950,282);ctx.lineTo(982,322);ctx.lineTo(1013,282);ctx.fill();
  ctx.fillStyle='#402834';ctx.font='900 56px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('MAMÃE!',935,232);ctx.restore();
 }else if(t>=1.65&&t<2.91){
  fillText('LUCILA ENTROU NA ARENA!',W/2,160,36,'#fff0bc');
 }
 if(f.impact>0){
  const x=421,y=344;ctx.save();ctx.globalAlpha=f.impact;ctx.strokeStyle='#ffd36b';ctx.lineWidth=8;ctx.shadowColor='#ffb058';ctx.shadowBlur=19;
  for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*35,y+Math.sin(a)*35);ctx.lineTo(x+Math.cos(a)*(90+90*(1-f.impact)),y+Math.sin(a)*(90+90*(1-f.impact)));ctx.stroke()}
  ctx.beginPath();ctx.arc(x,y,42+91*(1-f.impact),0,Math.PI*2);ctx.stroke();ctx.restore();
  fillText('POW!',452,160,77,'#ffcf6b');
 }
 if(t>=3.3&&t<5.35){
  for(let i=0;i<5;i++){const a=t*4+i*Math.PI*2/5;fillText('★',cx+Math.cos(a)*74,cy-90+Math.sin(a)*28,25,'#ffe273')}
  ctx.fillStyle='#fff1d4';roundRect(ctx,445,144,305,65,16);ctx.fill();fillText('COM O MEU FILHO, NÃO!',597,176,23,'#442b36');
 }
 if(f.final){
  ctx.fillStyle='#0b1021d9';roundRect(ctx,325,102,630,126,20);ctx.fill();
  fillText('MAMÃE RESOLVEU!',W/2,143,47,'#fff0b7');fillText('Claudio venceu a luta. Lucila venceu a discussão!',W/2,198,24,'#ffe2a8');
  for(let i=0;i<32;i++){const x=(i*101+Math.sin(i*4)*21)%W,y=((t-5.35)*122+i*32)%H;ctx.save();ctx.translate(x,y);ctx.rotate(i+t);ctx.fillStyle=['#ffca60','#ef99de','#e9f9ff'][i%3];ctx.fillRect(-3,-6,6,12);ctx.restore();}
 }
 ctx.fillStyle='#090b17';ctx.fillRect(0,0,W,79);ctx.fillRect(0,H-49,W,49);
 fillText('FINAL DE NOVELA',W/2,40,47,'#ffdd87');
 fillText(f.final?'CLAUDIO VENCEU • A REVANCHE FICA PARA DEPOIS':t<1.65?'RYAN PEDIU SOCORRO!':'A DEFESA DA MAMÃE',W/2,H-24,21,'#ffe6af');ctx.restore();
}
function drawRich(d,x,dir,t){
 if(t<4.5)return;const u=t-4.5;if(!d.rich){d.rich=true;sfx('cash')}
 const g=ctx.createRadialGradient(x,400,60,x,400,430);g.addColorStop(0,'#ffe08a24');g.addColorStop(1,'#ffe08a00');ctx.fillStyle=g;ctx.fillRect(0,92,W,H-142);
 drawProp(7,'n_pile',x-dir*150,548,150*Math.min(1,u*3),0,1,Math.min(1,u*4));
 ctx.save();ctx.globalAlpha=Math.min(1,u*1.5);
 for(let i=0;i<46;i++){const px=(i*97+Math.sin(u*2+i)*34+W)%W,py=92+((u*(120+i%5*26)+i*71)%(H-150));ctx.save();ctx.translate(px,py);ctx.rotate(Math.sin(u*3+i)*.9);
  if(i%3){ctx.scale(1,.55+.45*Math.cos(u*5+i));ctx.fillStyle='#7fae7a';ctx.fillRect(-19,-9,38,18);ctx.strokeStyle='#3f6b41';ctx.lineWidth=2;ctx.strokeRect(-16,-6.5,32,13);ctx.fillStyle='#3f6b41';ctx.beginPath();ctx.arc(0,0,4.5,0,Math.PI*2);ctx.fill()}
  else{ctx.scale(.35+.65*Math.abs(Math.cos(u*6+i)),1);ctx.fillStyle='#ffcf4d';ctx.beginPath();ctx.arc(0,0,10,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#b57a12';ctx.lineWidth=2.5;ctx.stroke()}ctx.restore()}
 ctx.restore();
 if(u>.55){const k=Math.min(1,(u-.55)*6),bx=clamp(x,280,W-280);ctx.save();ctx.translate(bx,150);ctx.scale(k,k);ctx.shadowColor='#000a';ctx.shadowBlur=16;ctx.fillStyle='#fff6d8';roundRect(ctx,-150,-40,300,76,20);ctx.fill();ctx.beginPath();ctx.moveTo(-18,34);ctx.lineTo(4,58);ctx.lineTo(24,34);ctx.fill();ctx.shadowColor='transparent';ctx.strokeStyle='#d9a21b';ctx.lineWidth=4;roundRect(ctx,-150,-40,300,76,20);ctx.stroke();ctx.fillStyle='#fff6d8';ctx.fillRect(-15,28,36,9);ctx.fillStyle='#3a2a10';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 36px Arial';ctx.fillText('EU SOU RICA.',0,-1);ctx.restore()}
}
function drawDrama(){
 const d=state.drama,t=d.t,w=state.players[d.winner],l=state.players[d.loser],dir=d.winner===0?1:-1,RICH=w.data.id===7&&!d.mom&&has(7,'n_rich');
 if(d.mom){drawMomVictory(d,t);return}
 if(d.batchan&&t>=d.batchan.start){drawBatchanVictory(d,t-d.batchan.start);return}
 if(w.data.id===20&&t>=5.1){drawMatheusVictory(t-5.1);return}
 const close=VT>0,wx=640-dir*(close?170:250),lx=640+dir*(close?100:210),action=clamp((t-.55)/.6,0,1),ret=clamp((t-1.4)/.55,0,1),lunge=(close?25:125)*(action-ret);
 const fall=clamp((t-1.18)/1.35,0,1),ease=fall*fall*(3-2*fall),impact=clamp(1-Math.abs(t-1.15)*3,0,1);
 ctx.save();ctx.clearRect(0,0,W,H);drawArena();ctx.fillStyle='rgba(9,8,21,.77)';ctx.fillRect(0,0,W,H);
 for(const [x,col] of [[wx,w.data.color],[lx,'#98b5e0']]){
  const g=ctx.createRadialGradient(x,440,40,x,440,360);g.addColorStop(0,col+'4d');g.addColorStop(1,col+'00');ctx.fillStyle=g;ctx.fillRect(x-360,80,720,640);
 }
 // Cinematic stage: the final move is a playful, non-damaging victory flourish.
 const drawSceneFighter=(f,x,face,attack,rotation,centerY,opacity=1)=>{
  const spr=spriteOf(f.data,attack,f.transformed>0,false);if(!imageReady(spr.img))return;
  const h=f.data.id===12?340:408,ww=h*spr.w/spr.h;ctx.save();ctx.globalAlpha=opacity;ctx.translate(x,centerY);ctx.rotate(rotation);ctx.scale(face,1);
  ctx.shadowColor='#000c';ctx.shadowBlur=22;ctx.drawImage(spr.img,spr.x,spr.y,spr.w,spr.h,-ww/2,-h/2,ww,h);ctx.restore();
 };
 const winnerY=414-Math.sin(Math.PI*action)*12;
 const hw=w.data.id===12?355:408,hl=l.data.id===12?355:408;
 if(!drawPose(ctx,w.data.id,t<.35?'idle':t<.66?'crouch':t<1.64?(w.data.id===14?'k_chop':SIGN[w.data.id]&&has(w.data.id,SIGN[w.data.id].poses[1])?SIGN[w.data.id].poses[1]:'upper'):t<2.2?'idle':RICH?(t<4.5?'n_watch':'n_rich'):compPose(w,winPose(w.data.id,t-2.2)),wx+dir*lunge,winnerY+204,hw,dir,{hair:w.transformed>0,breath:t<.35||t>1.64?t:undefined}))drawSceneFighter(w,wx+dir*lunge,dir,t>.66&&t<1.64,0,winnerY);
 const air=clamp((t-1.18)/.75,0,1),ask=RICH&&t>2.55&&l.data.id!==12,up=!RICH&&l.data.id===12&&t>3.1;
 const lp=t<1.18?'idle':air<1?'fall':up?(t<3.45?'sit':Math.floor(t*4.2)%2?'disco1':'disco2'):ask?'getup':'down';
 if(!drawPose(ctx,l.data.id,lp,lx+dir*air*70,618-Math.sin(air*Math.PI)*120,hl,-dir,lp==='idle'||lp==='down'?{breath:t}:{}))drawSceneFighter(l,lx+dir*ease*44,-dir,false,dir*ease*1.42,414+ease*140);
 if(impact>0){
  ctx.save();ctx.globalAlpha=impact*.9;ctx.strokeStyle=w.data.color;ctx.shadowColor=w.data.color;ctx.shadowBlur=25;ctx.lineWidth=12;
  for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(lx+Math.cos(a)*45,400+Math.sin(a)*45);ctx.lineTo(lx+Math.cos(a)*(75+120*(1-impact)),400+Math.sin(a)*(75+120*(1-impact)));ctx.stroke();}
  ctx.beginPath();ctx.arc(lx,400,65+150*(1-impact),0,Math.PI*2);ctx.stroke();ctx.restore();
 }
 if(RICH?t>2.7&&t<4.9:t>1.5&&t<4){
  ctx.save();ctx.globalAlpha=RICH?Math.min(1,(t-2.7)*4,(4.9-t)*4):Math.min(1,(t-1.5)*4,(4-t)*4);
  const bx=clamp(lx,250,W-250);ctx.fillStyle='#f9f0d9';roundRect(ctx,bx-205,195,410,71,18);ctx.fill();
  ctx.fillStyle='#f9f0d9';ctx.beginPath();ctx.moveTo(bx-25,264);ctx.lineTo(bx+12,286);ctx.lineTo(bx+28,264);ctx.fill();
  ctx.shadowColor='transparent';ctx.fillStyle='#352b36';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 26px Arial';ctx.fillText(d.phrase,bx,231);ctx.restore();
 }
 if(w.data.id===14&&t>2.2)drawBoard(wx,618,dir,t-2.2);
 if(animOf('dog')){if(w.data.id===11)drawPose(ctx,'dog',Math.floor(t*3)%2?'dance':'jump',wx-dir*165,620,132,dir);else if(l.data.id===11)drawPose(ctx,'dog',t<1.2?'stand':t<2.6?'bark':'sit',lx+dir*250,620,128,-dir)}
 if(t>2&&t<(RICH?2.6:4.3)&&!up){
  ctx.save();ctx.translate(lx+dir*60,530);for(let i=0;i<5;i++){const a=t*4+i*Math.PI*2/5;fillText('★',Math.cos(a)*75,Math.sin(a)*28,24,'#ffe273');}ctx.restore();
 }
 if(RICH)drawRich(d,wx,dir,t);
 if(t>(RICH?7.2:3.3)){
  ctx.save();ctx.globalAlpha=clamp((t-(RICH?7.2:3.3))*2,0,1);for(let i=0;i<(RICH?0:48);i++){let x=(i*83+Math.sin(i*4)*27)%W,y=((t-3.3)*130+i*39)%660;ctx.save();ctx.translate(x,y);ctx.rotate(i+t*3);ctx.fillStyle=[w.data.color,'#ffcd5d','#f3f0ff','#ef79ca'][i%4];ctx.fillRect(-4,-8,8,16);ctx.restore();}
  fillText(displayName(w.data)+' VENCEU!',W/2,628,47,'#fff3bd');ctx.restore();
 }else if(!RICH||t<2.3){
  fillText(t<1.2?'PREPARE-SE...':'GOLPE FINAL!',W/2,625,43,'#ffd270');
 }
 ctx.fillStyle='#070812';ctx.fillRect(0,0,W,92);ctx.fillRect(0,H-50,W,50);
 fillText('FINAL DE NOVELA',W/2,46,48,'#ffdc89');fillText(w.data.power.toUpperCase(),W/2,H-25,18,'#dccce0');
 ctx.restore();
}
function draw(){
 if(!state)return;ctx.setTransform(RK,0,0,RK,0,0);
 if(state.drama&&(state.phase==='result'||state.phase==='finished')){
  if(VW>=W){drawDrama();return}
  const d=state.drama,close=VT>0&&!d.mom&&!(d.batchan&&d.t>=d.batchan.start)&&!(state.players[d.winner].data.id===20&&d.t>=5.1);
  const k=Math.min(VH/H,VW/(close?830:1120));ctx.fillStyle='#070812';ctx.fillRect(0,0,VW,VH);ctx.save();ctx.translate(VW/2,VH/2);ctx.scale(k,k);ctx.translate(-W/2,-H/2);ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();drawDrama();ctx.restore();return}
 ctx.save();ctx.fillStyle='#0b0f18';ctx.fillRect(0,0,VW,VH);
 if(state.shake>0){const k=1+state.shake/420;ctx.translate(VW/2,VH/2);ctx.scale(k,k);ctx.translate(-VW/2,-VH/2);ctx.translate(rand(-state.shake,state.shake)*.8,rand(-state.shake,state.shake)*.35)}
 applyCamera();drawArena();drawFx();drawReviveFx(false);
 for(const p of state.players)drawGuardian(p);for(const p of state.players){drawDog(p);drawPack(p)}drawFx2(false);
 // quem ataca fica na frente; quem está caído, atrás
 for(const p of [...state.players].sort((a,b)=>(a.attack?1:0)-(a.kd?1:0)-(b.attack?1:0)+(b.kd?1:0))){if(p.dogFx>0){const d=data.dog.sprite;const s={img:atlas[d[0]],x:d[1],y:d[2],w:d[3],h:d[4]};ctx.save();ctx.globalAlpha=clamp(p.dogFx*2,0,1);fitSprite(ctx,s,clamp(p.x-p.face*163,10,W-100),GROUND-137,75,137,p.face<0);ctx.restore();}drawFighter(p,state.players[1-p.team]);}
 for(const p of state.players){drawFishing(p,state.players[1-p.team]);if(p.data.id===14&&p.pose.startsWith('k_')&&p.winT>0)drawBoard(p.x,GROUND,p.face,p.winT)}
 drawReviveFx(true);for(const p of state.projectiles)drawProjectile(p);drawFx2(true);drawSparks();
 for(const r of state.ripples){const prog=1-r.t/r.max;ctx.save();ctx.globalAlpha=(1-prog)*.8;ctx.strokeStyle=r.color;ctx.shadowColor=r.color;ctx.shadowBlur=12;ctx.lineWidth=4;ctx.beginPath();ctx.arc(r.x,r.y,Math.max(1,r.r*prog),0,Math.PI*2);ctx.stroke();ctx.restore()}
 for(const p of state.particles){ctx.save();ctx.globalAlpha=clamp(p.t/p.max,0,1);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);ctx.restore()}
 const [va,vb]=viewRange();for(const t of state.texts){ctx.save();ctx.globalAlpha=Math.min(1,t.t*3);fillText(t.text,clamp(t.x,va+190,vb-190),t.y,t.size,t.color);ctx.restore()}
 drawPetals(true);ctx.restore();drawHud();
 if(state.flash>0){ctx.fillStyle='rgba(255,230,176,'+(state.flash*.45)+')';ctx.fillRect(0,0,VW,VH)}
 const X=VW/2,Y=k=>VT+H*k,narrow=VW<W;
 if(state.phase==='ko'){const u=clamp((1.25-state.ko)*6,0,1);bigText('K.O.!',X,Y(.40),150*(1.8-.8*u),'#ffd062')}
 if(state.revive){const r=state.revive;if(r.t<r.k.beam+.5)bigText('K.O.?',X,Y(.32),96,'#ffd062');else if(r.t>r.k.sit)bigText('BATCHAN NÃO PERDE!',X,VT+678,52+4*Math.sin(r.t*9),'#ffe58a')}
 if(state.phase==='intro'){if(state.intro>1.1&&state.players.some(p=>p.data.id===12)){if(narrow){bigText('A BATCHAN NUNCA PERDE POR NOCAUTE:',X,Y(.66),27,'#ffe58a');bigText('DERRUBE-A E RESISTA ATÉ O TEMPO ACABAR',X,Y(.66)+34,27,'#ffe58a')}else bigText('A BATCHAN NUNCA PERDE POR NOCAUTE: DERRUBE-A E RESISTA ATÉ O TEMPO ACABAR',X,Y(.66),20,'#ffe58a')}bigText(state.intro>1.1?'ROUND '+state.round:'LUTEM!',X,Y(.46),78,'#ffc052');bigText(state.intro>1.1?displayName(state.players[0].data)+'  ×  '+displayName(state.players[1].data):scheme==='simple'?'TOQUE EM ATACAR':'',X,Y(.58),27,'#fff')}
 if(state.phase==='result'){bigText(state.lastWinner<0?'EMPATE!':'ROUND VENCIDO!',X,Y(.43),69,'#ffd270');if(state.lastWinner>=0)bigText(displayName(state.players[state.lastWinner].data),X,Y(.55),38,'#fff')}
}
function loop(t){if(!playing){raf=0;return}const dt=previous?clamp((t-previous)/1000,0,.045):0;previous=t;if(!paused)update(dt);draw();raf=requestAnimationFrame(loop)}
window.FF_TEST={getState:()=>state,getNames:()=>names,setSelected:(a,b)=>{selected=[a,b];updateSelection()},startMatch,backToSelect};
