'use strict';
(() => {
  const profile=document.querySelector('meta[name="ff-player-id"]')?.content;
  const make=(tag,props={})=>Object.assign(document.createElement(tag),props);
  const api=async(path,method='GET',data)=>{
    const res=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})});
    let j;try{j=await res.json()}catch{throw Error('Servidor indisponível.')}
    if(!res.ok)throw Error(j.error||'Operação indisponível.');return j;
  };
  const lobbyDialog=make('dialog',{id:'ffOnline'});
  const rankingDialog=make('dialog',{id:'ffRanking'});
  const accountDialog=make('dialog',{id:'ffAccount'});
  const modal=(dialog,title)=>{
    const hdr=make('div',{className:'dialog-header'}),h=make('h2',{textContent:title}),close=make('button',{className:'close',type:'button',textContent:'×'});
    close.setAttribute('aria-label','Fechar');close.onclick=()=>dialog.close();hdr.append(h,close);dialog.append(hdr);document.body.append(dialog);
    const body=make('div',{className:'ff-online-content'});dialog.append(body);return body;
  };
  const lobbyBody=modal(lobbyDialog,'Luta online');
  const rankingBody=modal(rankingDialog,'Ranking da família');
  const accountBody=modal(accountDialog,'Meu perfil');
  const picker=document.querySelector('.campaign-mode-picker');
  const onlineBtn=make('button',{type:'button',id:'onlineMode',textContent:'Luta online'});
  const rankingBtn=make('button',{type:'button',id:'rankingMode',textContent:'Ranking'});
  const accountBtn=make('button',{type:'button',id:'accountMode',textContent:'Meu perfil'});
  picker.append(onlineBtn,rankingBtn,accountBtn);
  const style=make('style',{textContent:`
   .ff-online-content{display:grid;gap:12px;margin-top:13px}
   .ff-online-content p{margin:0;line-height:1.5}
   .ff-online-content input,.ff-online-content select{width:100%;min-height:44px;padding:10px;color:#fff;background:#101722;border:1px solid #48566d;border-radius:7px;font:inherit}
   .ff-online-content label{font-size:12px;color:#c5d2e4;font-weight:700;display:grid;gap:5px}
   .ff-online-content h3{margin:5px 0;color:#ffda8c;font-size:16px}
   .ff-online-content .outline,.ff-online-content .fight-button{min-height:40px;white-space:normal;padding:8px 12px;font-size:13px;letter-spacing:0;gap:4px}
   .ff-online-content .ff-code{font-size:25px;font-weight:900;letter-spacing:.15em;text-align:center;background:#0e1520;border:1px solid #645330;border-radius:8px;padding:12px;color:#ffe19a}
   .ff-online-content .ff-status{font-size:13px;color:#ffe2a4;min-height:1.4em}
   .ff-online-content .ff-error{color:#ff9a9a}
   .ff-online-content .ff-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
   .ff-online-content .ff-row>*{flex:1;min-width:80px}
   .ff-online-content table{width:100%;font-size:12px;border-collapse:collapse}
   .ff-online-content td,.ff-online-content th{padding:9px 4px;border-bottom:1px solid #354155;text-align:left}
   .ff-online-content table td:not(:first-child),.ff-online-content table th:not(:first-child){text-align:right}
   .ff-admin-player{border:1px solid #3b475a;border-radius:8px;padding:10px;display:grid;gap:5px}
   .ff-admin-player strong{color:#fff}.ff-admin-player small{color:#a6b5ca}
   #ffConfirm,#ffReject{min-height:38px;font-size:12px}
   #onlineStatus{position:absolute;top:4px;left:50%;transform:translateX(-50%);z-index:4;background:#172237e6;color:#d2e8ff;font-size:10px;border:1px solid #5d7791;padding:3px 8px;border-radius:12px;pointer-events:none;white-space:nowrap}
   @media(max-width:760px){.campaign-mode-picker button{flex-basis:92px}.ff-online-content table{font-size:11px}}
  `});document.head.append(style);
  const tag=make('div',{id:'onlineStatus',hidden:true,textContent:'ONLINE'});$('gameCanvas').parentElement.append(tag);
  const confirm=make('button',{id:'ffConfirm',className:'fight-button',type:'button',hidden:true,textContent:'Confirmar resultado'});
  const reject=make('button',{id:'ffReject',className:'outline',type:'button',hidden:true,textContent:'Não confirmar'});
  $('resumeBtn').after(confirm,reject);
  const loginNotice=()=>make('p',{textContent:'Este recurso está disponível na versão privada da Cloudflare.'});
  let me=null,ws=null,role=null,room=null,lobby=null,matchId=null,onlinePlaying=false,
    autoStartedRoom=null,awaiting=null,lastSend=0,cues=[],lastSnapshot=0,lastPhase='',lastRound=0,peerResult=null,leaving=false,guestTarget=null;
  const base={down,up,sfx,update,finishMatch,backToSelect,pauseGame,keepInView,updateSimpleStatus,loop};
  const originalRematch=$('rematchBtn').onclick;
  const originalChoose=$('chooseBtn').onclick;
  const P1=Object.fromEntries(Object.entries(bind1).map(([action,key])=>[key,action]));
  const P2=new Set(Object.values(bind2));
  const send=obj=>{if(ws?.readyState===WebSocket.OPEN&&ws.bufferedAmount<160000){ws.send(JSON.stringify(obj));return true}return false};
  const status=(text,error=false)=>{const e=lobbyBody.querySelector('.ff-status');if(e){e.textContent=text;e.classList.toggle('ff-error',error)}};
  const addButton=(container,text,fn,cls='outline')=>{const btn=make('button',{type:'button',className:cls,textContent:text});btn.onclick=fn;container.append(btn);return btn};
  const field=(container,label,input)=>{const e=make('label',{textContent:label});e.append(input);container.append(e);return input};
  const fighterSelect=(value,excluded)=>{
    const select=make('select');
    for(const f of roster){const o=make('option',{value:String(f.id),textContent:displayName(f),disabled:f.id===excluded});select.append(o)}
    if(value&&value!==excluded)select.value=String(value);
    return select;
  };
  const normalName=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const playerAliases={eduardo:17,eduardosato:17,gordinho:17,yumi:3,claudia:19,machie:12,machiekoga:12,priscila:13,priscilai:13,luciana:9,lucianasato:9,yoshito:16,thais:6,thaisk:6,claudiolucila:1,lucilakoga:10,xandeoi:15,neusakoga:14};
  const preferredFighter=(excluded=null)=>{
    const n=normalName(me?.name),id=playerAliases[n]||roster.find(f=>normalName(f.name)===n)?.id||roster[selected[0]].id;
    return id===excluded?roster.find(f=>f.id!==excluded).id:id;
  };
  const profileReady=profile?api('me').then(p=>{me=p;accountBtn.textContent=p.name;return p}).catch(()=>null):Promise.resolve(null);
  async function openLobby(){
    await profileReady;
    if(lobbyDialog.open)return;
    renderLobby();lobbyDialog.showModal();
  }
  function renderLobby(){
    lobbyBody.replaceChildren();
    if(!profile){lobbyBody.append(loginNotice());return}
    const message=make('p',{className:'ff-status',role:'status'});
    if(!ws||ws.readyState===WebSocket.CLOSED){
      const createF=field(lobbyBody,'Seu lutador',fighterSelect(preferredFighter()));
      const target=field(lobbyBody,'Desafiar familiar',make('select'));
      target.append(make('option',{value:'',textContent:'Carregando familiares…'}));
      const codeField=field(lobbyBody,'Código da sala para entrar',make('input',{placeholder:'Ex.: AB23CD45',maxLength:8,autocomplete:'off',value:new URL(location.href).searchParams.get('room')||''}));
      const row=make('div',{className:'ff-row'});
      const create=addButton(row,'Criar sala',async()=>{
        if(!target.value){status('Escolha um familiar cadastrado.',true);return}
        soundReady();create.disabled=join.disabled=true;
        try{const r=await api('rooms','POST',{target:target.value,fighter:Number(createF.value),scheme:$('controlMode').value,stage:$('arenaSelect').value});connect(r.code,Number(createF.value))}catch(e){status(e.message,true);create.disabled=join.disabled=false}
      },'fight-button');
      const join=addButton(row,'Entrar na sala',async()=>{
        soundReady();const code=codeField.value.trim().toUpperCase();if(!/^[A-Z2-9]{8}$/.test(code)){status('Digite um código válido de 8 caracteres.',true);return}
        create.disabled=join.disabled=true;
        try{const info=await api('room/'+code);const f=Number(createF.value);connect(code,info.host?info.hostFighter:f===info.hostFighter?roster.find(x=>x.id!==f).id:f)}catch(e){status(e.message,true);create.disabled=join.disabled=false}
      });
      const pending=make('div',{className:'ff-online-content'});
      lobbyBody.append(row,make('p',{textContent:'Envie o convite ao familiar escolhido. Ele terá 1 hora para entrar; depois, será registrado W.O. Não precisa ficar com o jogo aberto.'}),pending,message);
      api('players').then(({players})=>{
        target.replaceChildren(make('option',{value:'',textContent:players.length?'Escolha o familiar':'Nenhum outro jogador cadastrado'}));
        for(const p of players)target.append(make('option',{value:p.id,textContent:p.name}));
      }).catch(e=>{target.replaceChildren(make('option',{value:'',textContent:'Não foi possível carregar'}));status(e.message,true)});
      api('challenges').then(({challenges})=>{
        if(!challenges.length)return;
        pending.append(make('h3',{textContent:'Desafios pendentes'}));
        for(const c of challenges){
          const box=make('div',{className:'ff-admin-player'});
          box.append(make('strong',{textContent:c.host+' × '+c.guest}),make('small',{textContent:c.status==='pending'?'Aceitar até '+new Date(c.deadline).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'Desafio aceito'}));
          addButton(box,'Entrar',()=>joinInvite(c.code));pending.append(box);
        }
      }).catch(()=>{});
      return;
    }
    if(!lobby){lobbyBody.append(make('p',{textContent:'Conectando à sala…'}),message);return}
    const code=make('div',{className:'ff-code',textContent:lobby.code});
    lobbyBody.append(code);
    const shareRow=make('div',{className:'ff-row'});
    addButton(shareRow,'Compartilhar convite',async()=>{const u=new URL(location.origin+'/');u.searchParams.set('room',lobby.code);try{
      if(navigator.share){await navigator.share({title:'Family Fighters',text:'Você foi desafiado! Entre em até 1 hora:',url:u.href});status('Convite compartilhado.')}
      else{await navigator.clipboard.writeText(u.href);status('Link copiado. Envie pelo WhatsApp.')}
    }catch(e){if(e.name==='AbortError')return;try{await navigator.clipboard.writeText(u.href);status('Link copiado.')}catch{status(u.href)}}});
    addButton(shareRow,'Encerrar sala',()=>{send({type:'close'});disconnect('Sala encerrada.')});
    lobbyBody.append(shareRow);
    if(!lobby.players[1]){
      const countdown=make('p',{className:'ff-status',id:'ffCountdown'});
      lobbyBody.append(countdown);updateCountdown();
    }
    const other=lobby.players[1-role],own=lobby.players[role];
    lobbyBody.append(make('p',{textContent:'Você: '+(own?.name||me?.name||'Jogador')+' · '+(role===0?'Anfitrião':'Convidado')}),
      make('p',{textContent:other?(other.name+' · '+(other.connected?'conectado':'desconectado')):'Aguardando outro familiar…'}));
    if(lobby.phase==='lobby'){
      const select=field(lobbyBody,'Escolha seu lutador',fighterSelect(own?.fighter||preferredFighter(other?.fighter),other?.fighter));
      select.onchange=()=>send({type:'select',fighter:Number(select.value)});
      if(!own?.fighter)send({type:'select',fighter:Number(select.value)});
      if(role===0){
        const start=addButton(lobbyBody,'Iniciar luta',()=>{soundReady();send({type:'start'})},'fight-button');
        start.disabled=!other?.connected||!other?.fighter||!own?.fighter||own.fighter===other.fighter;
        if(!start.disabled&&autoStartedRoom!==lobby.code){
          const code=lobby.code;autoStartedRoom=code;
          setTimeout(()=>{if(lobby?.code===code&&lobby.phase==='lobby'&&lobby.players.every(p=>p?.connected&&p?.fighter)&&lobby.players[0].fighter!==lobby.players[1].fighter)send({type:'start'});else if(autoStartedRoom===code)autoStartedRoom=null},800);
        }
      }else lobbyBody.append(make('p',{textContent:'A luta começa automaticamente quando os dois estiverem conectados.'}));
    }else if(lobby.phase==='playing')lobbyBody.append(make('p',{textContent:'Partida em andamento.'}));
    else if(lobby.phase==='confirm')lobbyBody.append(make('p',{textContent:'Aguardando confirmação do resultado.'}));
    lobbyBody.append(message);
  }
  function updateCountdown(){
    const el=lobbyBody.querySelector('#ffCountdown');if(!el||!lobby)return;
    const seconds=Math.max(0,Math.ceil(((lobby.deadline||lobby.expires)-Date.now())/1000));
    el.textContent='Prazo para entrar: '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  }
  setInterval(updateCountdown,1000);
  async function joinInvite(code){
    if(ws&&ws.readyState<2)return;
    await openLobby();if(!/^[A-Z2-9]{8}$/.test(code)){status('Convite inválido.',true);return}
    try{
      const info=await api('room/'+code),f=preferredFighter(info.host?null:info.hostFighter);
      connect(code,info.host?info.hostFighter:f===info.hostFighter?roster.find(x=>x.id!==f).id:f);
    }catch(e){status(e.message,true)}
  }
  function connect(code,fighter){
    leaving=false;role=null;lobby=null;room=code;matchId=null;status('Conectando…');
    const u=new URL('/api/room/'+code+'/ws',location.href);u.protocol=location.protocol==='https:'?'wss:':'ws:';
    ws=new WebSocket(u);
    const connection=ws;
    connection.onopen=()=>{send({type:'select',fighter});renderLobby()};
    connection.onmessage=e=>{if(connection!==ws)return;let v;try{v=JSON.parse(e.data)}catch{return}handle(v,fighter)};
    connection.onerror=()=>status('Falha na conexão. Verifique sua internet.',true);
    connection.onclose=()=>{if(connection!==ws)return;disconnect(leaving?'Sala encerrada.':'Conexão encerrada. Entre novamente.');};
    renderLobby();
  }
  function handle(v,fighter){
    if(v.type==='welcome'){role=v.role}
    else if(v.type==='lobby'){
      lobby=v;renderLobby();
      if(role===1&&!lobby.players[role]?.fighter&&fighter)send({type:'select',fighter:fighter===lobby.players[0]?.fighter?roster.find(f=>f.id!==fighter).id:fighter});
    }else if(v.type==='start'){startOnline(v)}
    else if(v.type==='input'&&onlinePlaying&&role===0){const k=bind2[v.action];if(k)(v.down?base.down:base.up)(k)}
    else if(v.type==='snapshot'&&onlinePlaying&&role===1){receiveSnapshot(v)}
    else if(v.type==='result'&&onlinePlaying){
      awaiting=null;peerResult=v;
      showResult(v.winner===-1?'Empate!':displayName(state.players[v.winner].data)+' venceu!','Placar '+v.wins.join(' × ')+' · Registrando automaticamente…');
    }else if(v.type==='recorded'&&onlinePlaying){
      awaiting=null;showResult(v.winner===-1?'Empate!':displayName(state.players[v.winner].data)+' venceu!','Placar '+v.wins.join(' × ')+' · Resultado registrado no ranking.');
      $('rematchBtn').hidden=false;$('rematchBtn').textContent='Voltar à sala';
    }else if(v.type==='aborted'){
      endBattle();openLobby();status(v.reason,true);
    }else if(v.type==='closed'){leaving=true;disconnect(v.reason)}
    else if(v.type==='error')status(v.message,true);
  }
  function startOnline(v){
    if(!v.fighters?.every(id=>roster.some(f=>f.id===id))||v.fighters[0]===v.fighters[1])return;
    lobbyDialog.close();
    setMode('duo'); // desativa a campanha sem alterar o motor original
    selected=v.fighters.map(id=>roster.findIndex(f=>f.id===id));pick=0;
    $('controlMode').value=v.scheme;$('arenaSelect').value=v.stage;
    onlinePlaying=true;matchId=v.id;awaiting=null;peerResult=null;lastSend=0;lastSnapshot=Date.now();lastPhase='';lastRound=0;cues=[];guestTarget=null;
    confirm.hidden=reject.hidden=true;
    keys.clear();pressed.clear();
    startMatch();
    // Cada celular apresenta somente o seu conjunto de controles.
    $('p2Touch').hidden=true;$('simpleP2').hidden=true;document.body.classList.remove('duo-battle');
    $('simpleName1').textContent='VOCÊ · '+displayName(roster[selected[role]]);
    $('pauseBtn').hidden=true;
    $('rematchBtn').hidden=true;
    $('chooseBtn').textContent='Sair da luta';
    tag.hidden=false;tag.textContent='ONLINE · '+(role===0?'P1':'P2');
    if(role===1){paused=false;playMusic();paused=true}
    fitScreen();
  }
  down=function(k){
    if(onlinePlaying&&role===1){const action=P1[k];if(action&&!keys.has(k))send({type:'input',action,down:true});if(action)base.down(k);return}
    if(onlinePlaying&&role===0&&P2.has(k))return;
    base.down(k);
  };
  up=function(k){
    if(onlinePlaying&&role===1){const action=P1[k];if(action&&keys.has(k))send({type:'input',action,down:false});if(action)base.up(k);return}
    if(onlinePlaying&&role===0&&P2.has(k))return;
    base.up(k);
  };
  const releaseGuest=()=>{if(onlinePlaying&&role===1){for(const action of Object.values(P1))send({type:'input',action,down:false});keys.clear();pressed.clear()}};
  window.addEventListener('blur',releaseGuest,true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseGuest()});
  sfx=function(kind,pan=0){if(onlinePlaying&&role===0&&cues.length<16)cues.push([kind,pan]);base.sfx(kind,pan)};
  keepInView=function(players,x0){
    base.keepInView(players,x0);
    if(onlinePlaying&&role===0&&players===state.players){
      const [p,q]=players,d=Math.abs(q.x-p.x);if(d>420){const mid=(p.x+q.x)/2,s=Math.sign(q.x-p.x);p.x=mid-210*s;q.x=mid+210*s}
    }
  };
  // Snapshots preserve the original game's moves, effects and cinematic states.
  function snapshot(){
    if(!state||!onlinePlaying||role!==0)return;
    const visual={...state,particles:state.particles.slice(-48),dust:state.dust.slice(-30),sparks:state.sparks.slice(-24),ripples:state.ripples.slice(-16),texts:state.texts.slice(-12)};
    let payload;try{payload=JSON.stringify({type:'snapshot',state:visual,cues},(k,v)=>typeof v==='number'&&Number.isFinite(v)?Math.round(v*100)/100:v)}catch{return}
    cues=[];
    if(payload.length<88000&&ws?.readyState===WebSocket.OPEN&&ws.bufferedAmount<160000)ws.send(payload);
  }
  update=function(dt){
    // Only the host advances the original simulation.
    if(onlinePlaying&&role===1)return;
    base.update(dt);
    if(onlinePlaying&&role===0&&performance.now()-lastSend>=67){lastSend=performance.now();snapshot()}
  };
  function receiveSnapshot(v){
    const s=v.state;if(!s||!Array.isArray(s.players)||s.players.length!==2||!Array.isArray(s.wins))return;
    lastSnapshot=Date.now();tag.textContent='ONLINE · P2';
    const previousState=state,phase=s.phase,round=s.round;
    state=s;
    if(previousState&&previousState.phase===phase&&phase==='fight'&&previousState.players.length===2){
      guestTarget=s.players.map(p=>({x:p.x,y:p.y}));
      for(let i=0;i<2;i++){
        if(Math.abs(previousState.players[i].x-s.players[i].x)<100)
          s.players[i].x=previousState.players[i].x;
        if(Math.abs(previousState.players[i].y-s.players[i].y)<80)
          s.players[i].y=previousState.players[i].y;
      }
    }else guestTarget=null;
    if(phase!==lastPhase||round!==lastRound){lastPhase=phase;lastRound=round;paused=false;playMusic();paused=true}
    for(const c of Array.isArray(v.cues)?v.cues.slice(0,16):[]){if(typeof c[0]==='string')base.sfx(c[0],Number(c[1])||0)}
    updateSimpleStatus();
  }
  // Guest visual interpolation (does not change collision/hit outcomes).
  loop=function(t){
    if(onlinePlaying&&role===1){
      if(!playing){raf=0;return}
      if(guestTarget&&state?.players){for(let i=0;i<2;i++){const p=state.players[i],q=guestTarget[i];p.x+=(q.x-p.x)*.42;p.y+=(q.y-p.y)*.42}}
      if(Date.now()-lastSnapshot>2500)tag.textContent='ONLINE · Conexão instável';
      draw();raf=requestAnimationFrame(loop);return;
    }
    base.loop(t);
  };
  updateSimpleStatus=function(){
    base.updateSimpleStatus();
    if(onlinePlaying&&role===1&&state&&scheme==='simple'){
      const f=state.players[1],ready=f.energy>=65;
      $('powerLabel1').textContent='L · '+(ready?'Pronto!':Math.floor(f.energy/65*100)+'%');
      $('powerButton1').classList.toggle('ready',ready);
      $('guardianLabel1').textContent='I · '+(f.guardianUsed?'Usado':'Surpresa');
      $('guardianButton1').classList.toggle('used',f.guardianUsed);
    }
  };
  pauseGame=function(){if(!onlinePlaying)base.pauseGame()};
  $('pauseBtn').onclick=pauseGame;
  finishMatch=function(winner){
    base.finishMatch(winner);
    if(onlinePlaying&&role===0){
      snapshot();send({type:'result',id:matchId,winner,wins:state.wins});
      showResult(winner<0?'Empate!':displayName(state.players[winner].data)+' venceu!','Registrando resultado automaticamente…');
    }
  };
  function showResult(title,message){
    paused=true;stopMusic();$('pauseOverlay').hidden=false;
    $('overlayTitle').textContent=title;$('overlayMessage').textContent=message;
    $('resumeBtn').hidden=true;$('pauseBtn').hidden=true;$('rematchBtn').hidden=true;
    $('chooseBtn').textContent='Sair da sala';
    confirm.hidden=reject.hidden=true;
  }
  confirm.onclick=()=>{send({type:'confirm',id:awaiting,accept:true});confirm.hidden=reject.hidden=true;$('overlayMessage').textContent='Registrando…'};
  reject.onclick=()=>{send({type:'confirm',id:awaiting,accept:false});confirm.hidden=reject.hidden=true};
  function endBattle(){
    const was=onlinePlaying;onlinePlaying=false;matchId=null;awaiting=null;peerResult=null;guestTarget=null;
    tag.hidden=true;confirm.hidden=reject.hidden=true;$('pauseBtn').hidden=false;$('rematchBtn').hidden=false;
    if(was){base.backToSelect();setMode('solo')}
  }
  function disconnect(reason){
    const old=ws;ws=null;role=null;room=null;lobby=null;leaving=true;
    if(old&&old.readyState<2)try{old.close()}catch{}
    endBattle();renderLobby();if(!lobbyDialog.open)lobbyDialog.showModal();status(reason, true);
  }
  const exit=()=>{
    if(onlinePlaying){send({type:'close'});disconnect('Você saiu da sala.');return}
    base.backToSelect();
  };
  $('backBtn').onclick=$('chooseBtn').onclick=exit;
  $('rematchBtn').onclick=()=>{
    if(onlinePlaying){endBattle();openLobby();return}
    originalRematch();
  };
  // Ranking information is rendered as text, never as untrusted HTML.
  function table(parent,headers,rows){
    const t=make('table'),thead=make('thead'),tr=make('tr');
    for(const h of headers)tr.append(make('th',{textContent:h}));thead.append(tr);t.append(thead);
    const tb=make('tbody');rows.forEach(row=>{const tr=make('tr');row.forEach(v=>tr.append(make('td',{textContent:String(v)})));tb.append(tr)});t.append(tb);parent.append(t);
  }
  async function openRanking(){
    rankingBody.replaceChildren(make('p',{textContent:'Carregando ranking…'}));rankingDialog.showModal();
    if(!profile){rankingBody.replaceChildren(loginNotice());return}
    try{
      const d=await api('ranking');rankingBody.replaceChildren();
      rankingBody.append(make('h3',{textContent:'Multijogador online'}));table(rankingBody,['Jogador','V','D','E','V WO','D WO'],d.online.map(p=>[p.name,p.wins,p.losses,p.draws,p.wo_wins||0,p.wo_losses||0]));
      rankingBody.append(make('h3',{textContent:'Campanha'}));
      if(d.campaign.length)table(rankingBody,['Jogador','Progresso','Pontos','Concluídas'],d.campaign.map(p=>[p.name,p.progress+'/20',p.score,p.completed]));
      else rankingBody.append(make('p',{textContent:'Ainda não há campanhas registradas.'}));
      rankingBody.append(make('p',{textContent:d.notice}));
    }catch(e){rankingBody.replaceChildren(make('p',{textContent:e.message}));}
  }
  async function openAccount(){
    accountBody.replaceChildren(make('p',{textContent:'Carregando perfil…'}));accountDialog.showModal();
    if(!profile){accountBody.replaceChildren(loginNotice());return}
    try{me=await api('me');accountBody.replaceChildren(make('h3',{textContent:me.name}),make('p',{textContent:'Acesso autorizado da família.'}));
      addButton(accountBody,'Sair da conta',async()=>{if(ws)send({type:'close'});await api('logout','POST');location.replace('/login')});
      if(me.admin){accountBody.append(make('h3',{textContent:'Administrar jogadores'}));await renderAdmin()}
    }catch(e){accountBody.replaceChildren(make('p',{textContent:e.message}))}
  }
  async function renderAdmin(){
    const area=make('div',{className:'ff-online-content',id:'ffAdminPlayers'});accountBody.querySelector('#ffAdminPlayers')?.remove();accountBody.append(area);
    const cfg=await api('admin/family-password');
    const pass=field(area,cfg.configured?'Alterar senha da família':'Definir senha da família',make('input',{type:'password',maxLength:30,autocomplete:'new-password'}));
    const msg=make('p',{className:'ff-status'});
    addButton(area,'Salvar senha da família',async()=>{try{await api('admin/family-password','POST',{code:pass.value});await renderAdmin();}catch(e){msg.textContent=e.message}},'fight-button');
    area.append(make('p',{textContent:cfg.configured?'Senha familiar configurada. A senha administrativa permanece separada.':'Defina a senha antes de cadastrar jogadores.'}));
    const name=field(area,'Nome do familiar',make('input',{maxLength:32}));
    const phone=field(area,'Celular com DDD',make('input',{inputMode:'tel',maxLength:20}));
    const register=addButton(area,'Cadastrar familiar',async()=>{try{await api('admin/players','POST',{name:name.value,phone:phone.value});await renderAdmin()}catch(e){msg.textContent=e.message}},'fight-button');
    register.disabled=!cfg.configured;area.append(msg);
    const {players}=await api('admin/players');
    for(const p of players){
      const box=make('div',{className:'ff-admin-player'});
      box.append(make('strong',{textContent:p.name+(p.admin?' · Administrador':'')}),make('small',{textContent:p.phone+' · '+(p.active?'Ativo':'Bloqueado')}));
      if(!p.admin){
        const row=make('div',{className:'ff-row'});
        addButton(row,p.active?'Bloquear':'Ativar',async()=>{try{await api('admin/players/'+p.id,'PATCH',{action:p.active?'block':'activate'});await renderAdmin()}catch(e){msg.textContent=e.message}});
        box.append(row);
      }
      area.append(box);
    }
  }
  onlineBtn.onclick=openLobby;rankingBtn.onclick=openRanking;accountBtn.onclick=openAccount;
  if(profile){const roomCode=new URL(location.href).searchParams.get('room');if(roomCode)joinInvite(roomCode)}
})();
