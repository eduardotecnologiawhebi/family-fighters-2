'use strict';
// Family Fighters — campanha solo. Mantém o motor original para todos os modos.
(() => {
  const profile = document.querySelector('meta[name="ff-player-id"]')?.content;
  const KEY = profile ? 'ff-campaign-v3:'+profile : 'ff-campaign-v1', BOSS = 12;
  const fighters = new Map(roster.map((f, i) => [f.id, { ...f, index: i }]));
  const orderFor = id => roster.filter(f => f.id !== id && f.id !== BOSS)
    .sort((a,b) => a.force+a.speed+a.guard-b.force-b.speed-b.guard || a.id-b.id)
    .map(f => f.id).concat(BOSS);
  const fresh = id => ({ version:1, fighterId:id, order:orderFor(id), cursor:0,
    losses:0, draws:0, score:0, completedAt:null });
  const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
  const normalise = (raw,id) => {
    const base = fresh(id);
    if (!raw || raw.version !== 1 || raw.fighterId !== id ||
       !Array.isArray(raw.order) || raw.order.join(',') !== base.order.join(',')) return base;
    base.cursor = Math.min(count(raw.cursor), base.order.length);
    base.losses = count(raw.losses);
    base.draws = count(raw.draws);
    base.score = Math.min(count(raw.score), base.cursor*150);
    base.completedAt = base.cursor === base.order.length && Number.isFinite(raw.completedAt)
      ? raw.completedAt : null;
    return base;
  };
  let records = {}, canSave = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)||'{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      for (const f of roster) if (f.id !== BOSS && saved[f.id]) records[f.id] = normalise(saved[f.id],f.id);
    }
    localStorage.setItem(KEY,JSON.stringify(records));
  } catch { canSave = false; }
  const saveLocal = () => {
    try { localStorage.setItem(KEY,JSON.stringify(records)); canSave=true; }
    catch { canSave=false; }
  };
  let syncChain=Promise.resolve();
  const request = async (path,method='GET',data) => {
    const r=await fetch('/api/campaign'+path,{method,headers:{'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})});
    if(!r.ok)throw Error('Sincronização indisponível');
    return r.json();
  };
  const enqueue = fn => {syncChain=syncChain.catch(()=>{}).then(fn).catch(()=>{});return syncChain};
  const save = id => {
    saveLocal();
    if(profile&&records[id]){
      const copy=JSON.parse(JSON.stringify(records[id]));
      enqueue(async()=>{
        const result=await request('/'+id,'PUT',copy);
        if(records[id]&&result.campaign&&result.campaign.cursor>records[id].cursor){
          records[id]=normalise(result.campaign,id);saveLocal();if(!session?.recorded&&!state)updateSelection();
        }
      });
    }
  };
  const progress = id => records[id] || fresh(id);
  const name = id => displayName(roster[fighters.get(id).index]);
  const difficultyFor = run => run.cursor === run.order.length-1 || run.cursor >= Math.ceil(run.order.length*2/3) ? 'hard'
    : run.cursor >= Math.ceil(run.order.length/3) ? 'normal' : 'easy';
  const levelName = run => ({easy:'Fácil', normal:'Normal', hard:'Difícil'})[difficultyFor(run)];
  let active = false, session = null, savedSettings = null;
  const originals = {setMode,updateSelection,finishRound,finishMatch,backToSelect,pauseGame,startRound};
  const priorClick = $('startBtn').onclick;
  const priorRematch = $('rematchBtn').onclick;
  const oldCards = new WeakMap();
  const create = (tag,props={}) => Object.assign(document.createElement(tag),props);
  const campaignButton = create('button',{id:'campaignMode',type:'button',textContent:'Campanha'});
  const modePicker = create('nav',{className:'campaign-mode-picker'});
  modePicker.setAttribute('aria-label','Modos de jogo');
  const solo = $('soloMode'), duo = $('duoMode'), oldModeSetting=solo.closest('.match-setting');
  solo.textContent='Luta rápida'; duo.textContent='2 jogadores local';
  modePicker.append(solo,duo,campaignButton);
  $('selection').querySelector('.selection-head').after(modePicker);
  oldModeSetting.remove();
  $('selection').querySelector('.matchbar').classList.add('campaign-matchbar');
  const panel=create('section',{className:'campaign-status',hidden:true});
  panel.setAttribute('aria-label','Progresso da campanha');
  const heading=create('div',{className:'campaign-status-heading'});
  const title=create('strong'), badge=create('span',{className:'campaign-badge'});
  heading.append(title,badge);
  const bar=create('progress',{className:'campaign-progress',value:0,max:20});
  bar.setAttribute('aria-label','Adversários derrotados');
  const message=create('p',{className:'campaign-status-text'});
  const path=create('div',{className:'campaign-path'});
  path.setAttribute('aria-label','Sequência de adversários');
  const stats=create('div',{className:'campaign-stats'});
  const reset=create('button',{type:'button',className:'outline campaign-reset',textContent:'Reiniciar campanha',hidden:true});
  const actions=create('div',{className:'campaign-actions'}); actions.append(stats,reset);
  panel.append(heading,bar,message,path,actions);
  modePicker.after(panel);
  // Confirma apenas se realmente vai apagar um progresso local.
  const resetDialog=create('dialog',{id:'campaignResetDialog'});
  const resetHeading=create('h2',{textContent:'Reiniciar campanha?'});
  const resetText=create('p',{textContent:'As vitórias, a pontuação e o progresso deste lutador serão apagados deste perfil.'});
  const resetActions=create('div',{className:'dialog-actions'});
  const resetCancel=create('button',{type:'button',className:'outline',textContent:'Cancelar'});
  const resetConfirm=create('button',{type:'button',className:'fight-button',textContent:'Reiniciar'});
  resetActions.append(resetCancel,resetConfirm);resetDialog.append(resetHeading,resetText,resetActions);document.body.append(resetDialog);
  const next=create('button',{type:'button',className:'fight-button',id:'campaignNext',hidden:true,textContent:'Próxima luta →'});
  $('resumeBtn').after(next);
  const style = create('style',{textContent:`
    .campaign-mode-picker {display:flex; flex-wrap:wrap; gap:8px; margin:0 0 14px}
    .campaign-mode-picker button {flex:1 1 126px; min-height:44px; border:1px solid #3c475b; border-radius:8px; background:#151d29; padding:10px 12px; font-weight:800; font-size:13px}
    .campaign-mode-picker button.active {background:#334155; border-color:#83e5f7; color:#fff}
    .campaign-mode-picker #campaignMode.active {border-color:#ffc75c; background:linear-gradient(120deg,#453118,#2e2320); color:#ffdc91}
    .campaign-matchbar {grid-template-columns:.85fr 1fr 1fr 1fr}
    .campaign-status {border:1px solid #66512e;background:linear-gradient(120deg,#28251f,#191f29);border-radius:10px;padding:12px 15px;margin-bottom:14px;display:grid;gap:9px}
    .campaign-status[hidden] {display:none!important}
    .campaign-status-heading,.campaign-actions {display:flex; flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
    .campaign-status-heading strong {font-size:15px;color:#ffe2a2}
    .campaign-badge {font-size:12px;color:#ffd783;font-weight:800}
    .campaign-progress {width:100%;height:9px;appearance:none;border:0;border-radius:8px;background:#0d1320;overflow:hidden}
    .campaign-progress::-webkit-progress-bar {background:#0d1320;border-radius:8px}
    .campaign-progress::-webkit-progress-value {background:linear-gradient(90deg,#a27a2d,#ffd56e);border-radius:8px}
    .campaign-progress::-moz-progress-bar {background:#ffc75c}
    .campaign-status-text {margin:0;color:#d8dfeb;font-size:13px;line-height:1.45}
    .campaign-path {display:flex;gap:5px;flex-wrap:wrap}
    .campaign-node {display:flex;align-items:center;gap:4px;padding:5px 7px;border:1px solid #414b5b;border-radius:6px;font-size:11px;color:#bfc9d8;background:#141a25}
    .campaign-node.done {border-color:#4b9178;color:#b9f3da;background:#18332a}
    .campaign-node.current {border-color:#ffc75c;color:#ffe5a4;background:#443319;font-weight:800}
    .campaign-node.boss {border-width:2px}
    .campaign-stats {font-size:11px;color:#bcc7d6}
    .campaign-reset {font-size:11px;padding:6px 9px}
    .fighter-card:disabled {cursor:not-allowed;opacity:.5;filter:saturate(.55)}
    #startBtn:disabled {opacity:.55;cursor:not-allowed;transform:none}
    #campaignNext[hidden] {display:none!important}
    .overlay.matheus-win .dialog-card #campaignNext {font-size:12px;min-height:32px; padding:7px;gap:0}
    @media(max-width:760px){.campaign-matchbar {grid-template-columns:repeat(2,minmax(0,1fr))}.campaign-mode-picker button{flex-basis:90px;font-size:11px;padding:8px 4px}.campaign-node{font-size:10px;padding:4px 5px}.campaign-status{padding:10px}.campaign-status-heading strong{font-size:13px}.campaign-status-text{font-size:12px}.campaign-matchbar .fight-button{grid-column:1/-1}}
  `});document.head.append(style);
  function choose(id) {
    if (!fighters.has(id) || id===BOSS) return;
    selected[0]=fighters.get(id).index;pick=0;
    updateSelection();
  }
  function syncPreview() {
    if (roster[selected[0]].id===BOSS) selected[0]=roster.findIndex(f=>f.id!==BOSS);
    const id=roster[selected[0]].id,run=progress(id);
    selected[1]=fighters.get(run.order[Math.min(run.cursor,run.order.length-1)]).index;
    pick=0;
    $('difficulty').value=difficultyFor(run);
  }
  function updatePanel() {
    const id=roster[selected[0]].id,run=progress(id),done=run.cursor===run.order.length;
    const locked = run.order[run.cursor] === BOSS;
    title.textContent='Campanha de '+name(id);
    badge.textContent=done?'CAMPEÃO':run.cursor+' / '+run.order.length+' vitórias';
    bar.max=run.order.length;bar.value=run.cursor;
    message.textContent=done?'Campanha concluída! Você venceu a Batchan.'
      : (locked?'CHEFE FINAL · ':'Próxima luta · ')+name(run.order[run.cursor])+' · '+levelName(run)+' · Melhor de 3 rounds.';
    if (!canSave) message.textContent += ' Atenção: salvamento local indisponível.';
    path.replaceChildren(...run.order.map((foe,i)=>{
      const item=create('span',{className:'campaign-node'+(i<run.cursor?' done':i===run.cursor?' current':'')+(foe===BOSS?' boss':'')});
      item.textContent=(i<run.cursor?'✓ ':i===run.cursor?'▶ ':foe===BOSS?'★ ':'')+name(foe);
      if(i===run.cursor)item.setAttribute('aria-current','step');
      return item;
    }));
    stats.textContent='Pontuação: '+run.score+' · Derrotas: '+run.losses+' · Empates: '+run.draws;
    reset.hidden=!records[id];
    $('startBtn').disabled=done;
    $('startBtn').textContent=done?'CAMPANHA CONCLUÍDA':run.cursor?'CONTINUAR CAMPANHA →':'INICIAR CAMPANHA →';
  }
  function syncCards() {
    for (const card of $('roster').children) {
      if (!oldCards.has(card)) oldCards.set(card,card.onclick);
      const f=roster[Number(card.dataset.fighter)];
      if(active){
        card.disabled=f.id===BOSS;
        if(f.id===BOSS) card.title='Batchan é o chefe final da campanha';
        card.onclick=()=>{soundReady();sfx('select');choose(f.id)};
      } else {
        card.disabled=false;card.title=f.desc+' — '+f.power;
        card.onclick=oldCards.get(card);
      }
    }
  }
  updateSelection = function(){
    if(active)syncPreview();
    originals.updateSelection();
    syncCards();
    if(active){
      $('selectHint').textContent='Escolha seu lutador. Batchan aguarda no final.';
      $('opponentLabel').textContent=roster[selected[1]].id===BOSS?'CHEFE FINAL':'PRÓXIMO ADVERSÁRIO';
      updatePanel();
    }
  };
  function resetOverlay() {
    next.hidden=true;$('rematchBtn').hidden=false;$('rematchBtn').textContent='Revanche';
    $('chooseBtn').textContent='Escolher personagens';
  }
  function switchMode(kind){
    if(playing) return;
    if(kind==='campaign'){
      if(!active)savedSettings={difficulty:$('difficulty').value,opponent:selected[1]};
      active=true;
      originals.setMode('solo');
      solo.classList.remove('active');campaignButton.classList.add('active');
      $('switchPick').hidden=true;$('difficulty').disabled=true;
      $('difficultyBox').style.visibility='visible';panel.hidden=false;
      updateSelection();
    }else{
      if(active&&savedSettings){
        $('difficulty').value=savedSettings.difficulty;
        selected[1]=savedSettings.opponent===selected[0]?(selected[0]+1)%roster.length:savedSettings.opponent;
      }
      active=false;session=null;
      campaignButton.classList.remove('active');panel.hidden=true;
      $('switchPick').hidden=false;$('difficulty').disabled=false;
      $('startBtn').disabled=false;$('startBtn').innerHTML='LUTAR <span>→</span>';
      originals.setMode(kind);
    }
    [solo,duo,campaignButton].forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('active'))));
  }
  setMode = switchMode;
  campaignButton.onclick=()=>switchMode('campaign');
  function begin() {
    if(!active)return priorClick();
    syncPreview();
    const id=roster[selected[0]].id,run=progress(id);
    if(run.cursor>=run.order.length)return;
    if(!records[id]){records[id]=run;save(id);}
    session={fighter:id,opponent:run.order[run.cursor],cursor:run.cursor,recorded:false};
    resetOverlay();priorClick();
    $('roundText').textContent='LUTA '+(session.cursor+1)+'/'+run.order.length+' · ROUND 1';
  }
  $('startBtn').onclick=begin;
  function record(winner) {
    if(!active||!session||session.recorded)return;
    const run=progress(session.fighter);
    // Rejeita uma luta que não pertence à etapa ativa.
    if(run.cursor!==session.cursor||run.order[run.cursor]!==session.opponent)return;
    session.recorded=true;session.winner=winner;
    if(winner===0){
      run.cursor++;
      run.score+=100+Math.max(0,state.wins[0]-state.wins[1])*25;
      if(run.cursor===run.order.length)run.completedAt=Date.now();
    } else if(winner===1)run.losses++;
    else run.draws++;
    records[session.fighter]=run;save(session.fighter);
  }
  finishRound = function(){
    originals.finishRound();
    if(active && session && state.phase==='result' && (state.wins.some(x=>x>=2)||state.round>=5)){
      const winner=state.wins[0]===state.wins[1]?-1:state.wins[0]>state.wins[1]?0:1;
      record(winner);
    }
  };
  finishMatch = function(winner){
    originals.finishMatch(winner);
    if(!active||!session)return;
    record(winner);
    const run=progress(session.fighter),done=run.cursor===run.order.length;
    $('chooseBtn').textContent='Voltar à campanha';
    if(winner===0){
      $('overlayTitle').textContent=done?'CAMPEÃO DA FAMÍLIA!':'Adversário vencido!';
      $('overlayMessage').textContent=(done?'Você superou todos, inclusive a Batchan!':
        run.cursor+' de '+run.order.length+' adversários vencidos · Próximo: '+name(run.order[run.cursor]))+' · '+run.score+' pontos.'+(canSave?'':' Não foi possível salvar.');
      $('rematchBtn').hidden=true;
      next.hidden=done;
    } else {
      $('overlayTitle').textContent=winner<0?'Empate!':'Não foi dessa vez!';
      $('overlayMessage').textContent='Você pode tentar novamente. Suas vitórias anteriores foram preservadas.'+(canSave?'':' Não foi possível salvar.');
      $('rematchBtn').textContent='Tentar novamente';
      next.hidden=true;
    }
  };
  function nextFight(){
    if(!active||!session||!session.recorded||session.winner!==0||state.phase!=='finished')return;
    if(progress(session.fighter).cursor>=progress(session.fighter).order.length)return;
    originals.backToSelect();
    selected[0]=fighters.get(session.fighter).index;
    begin();fitScreen();
  }
  next.onclick=nextFight;
  $('rematchBtn').onclick=()=>{
    if(!active||!session)return priorRematch();
    if(session.recorded&&session.winner===0)return;
    if(session.recorded){session.recorded=false;delete session.winner;}
    resetOverlay();priorRematch();previous=0;
  };
  backToSelect = function(){
    resetOverlay();session=null;originals.backToSelect();
  };
  $('backBtn').onclick=$('chooseBtn').onclick=backToSelect;
  pauseGame = function(){
    if(active&&state&&state.phase!=='finished'){
      next.hidden=true;$('rematchBtn').hidden=!!session?.recorded;$('rematchBtn').textContent='Recomeçar luta';
      $('chooseBtn').textContent='Voltar à campanha';
    }
    originals.pauseGame();
  };
  $('pauseBtn').onclick=pauseGame;
  startRound = function(round,wins){
    originals.startRound(round,wins);
    if(active&&session)$('roundText').textContent='LUTA '+(session.cursor+1)+'/'+progress(session.fighter).order.length+' · ROUND '+round;
  };
  reset.onclick=()=>resetDialog.showModal();
  resetCancel.onclick=()=>resetDialog.close();
  resetConfirm.onclick=async()=>{
    const id=roster[selected[0]].id;
    resetConfirm.disabled=true;
    try{
      if(profile){await syncChain;await request('/'+id,'DELETE')}
      delete records[id];saveLocal();resetDialog.close();updateSelection();
    }catch{resetText.textContent='Não foi possível reiniciar no servidor. Tente novamente.'}
    finally{resetConfirm.disabled=false}
  };
  updateSelection();
  if(profile)enqueue(async()=>{
    const remote=await request('');
    for(const item of remote.campaigns||[]){
      const id=item.fighterId;if(id===BOSS||!fighters.has(id))continue;
      const local=records[id],server=normalise(item,id);
      if(!local||server.cursor>=local.cursor)records[id]=server;
    }
    saveLocal();
    if(!session)updateSelection();
    for(const id of Object.keys(records))if(!remote.campaigns.some(v=>v.fighterId===Number(id)&&v.cursor>=records[id].cursor)){
      try{await request('/'+id,'PUT',records[id])}catch{}
    }
  });
  for(const b of [solo,duo,campaignButton])b.setAttribute('aria-pressed',String(b.classList.contains('active')));
})();
