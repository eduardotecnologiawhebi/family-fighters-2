import { DurableObject } from "cloudflare:workers";
const IDS=Object.freeze([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,19,20,21,22]);
const ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_TTL=60*60*1000, SESSION_TTL=30*24*60*60*1000;
const MAX_ROOMS_DAY=12, MAX_ACTIVE=2;
const now=()=>Date.now();
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
async function hash(value){return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))))}
function randomCode(n){const bytes=crypto.getRandomValues(new Uint8Array(n));return Array.from(bytes,b=>ALPHABET[b%ALPHABET.length]).join('')}
function token(){return hex(crypto.getRandomValues(new Uint8Array(32)))}
const phoneOf=v=>{let p=String(v||'').replace(/\D/g,'');if((p.length===12||p.length===13)&&p.startsWith('55'))p=p.slice(2);return /^\d{10,11}$/.test(p)?p:null};
const codeOf=v=>String(v||'').trim().replace(/[\s-]/g,'').toUpperCase();
const cookieName='__Host-ff3';
const cookie=(v,age)=>`${cookieName}=${v}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}`;
const baseHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{...baseHeaders,'Content-Type':'application/json; charset=utf-8',...headers}});
const fail=(message,status=400)=>json({error:message},status);
const esc=v=>String(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const safeName=v=>String(v||'').trim().replace(/[\u0000-\u001f]/g,'').slice(0,32);
const keyFor=code=>hash('ff3-access:'+code);
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const get=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const all=async(db,sql,...args)=>(await db.prepare(sql).bind(...args).all()).results||[];
const run=(db,sql,...args)=>db.prepare(sql).bind(...args).run();
async function schema(db){
 await db.batch([
 db.prepare("CREATE TABLE IF NOT EXISTS family_settings (setting TEXT PRIMARY KEY,value TEXT NOT NULL)"),
 db.prepare("CREATE TABLE IF NOT EXISTS challenges (code TEXT PRIMARY KEY,host_id TEXT NOT NULL,guest_id TEXT NOT NULL,deadline INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'pending',joined_at INTEGER)"),
 db.prepare("CREATE INDEX IF NOT EXISTS challenges_pair ON challenges(host_id,guest_id,status,deadline)")
 ]);
}
async function body(req,limit=16384){
 const text=await req.text();if(text.length>limit)throw new Error('payload');
 return JSON.parse(text);
}
function sameOrigin(req,url){const origin=req.headers.get('Origin');return origin===url.origin}
async function auth(req,env){
 const raw=(req.headers.get('Cookie')||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);
 if(!raw||!(/^[a-f0-9]{64}$/).test(raw))return null;
 const token_hash=await hash(raw);
 const row=await get(env.DB,'SELECT p.id,p.name,p.admin,s.token_hash FROM sessions s JOIN players p ON p.id=s.player_id WHERE s.token_hash=? AND s.expires_at>? AND p.active=1',token_hash,now());
 return row||null;
}
const loginPage=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Family Fighters — Acesso</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 10%,#393026,#111722 54%,#090e16);color:#f8f3e6;font:16px system-ui,sans-serif;padding:24px}main{width:min(430px,100%);padding:32px;border:1px solid #5c4a30;border-radius:20px;background:#181e28;box-shadow:0 25px 100px #0007}h1{font-size:36px;letter-spacing:-1.5px;line-height:1;margin:6px 0 12px;font-weight:1000;font-style:italic}h1 span{color:#ffcc66}p{color:#b9c6d7;line-height:1.5}label{display:block;margin:18px 0 6px;font-size:13px;font-weight:700}input{width:100%;padding:14px;border:1px solid #4a5870;border-radius:8px;color:#fff;background:#0c1421;font:inherit}button{width:100%;padding:14px;border:0;border-radius:8px;background:#ffbe52;font-size:17px;font-weight:900;color:#251705;margin-top:22px;cursor:pointer}button:disabled{opacity:.5}.msg{min-height:1.5em;color:#ffb6b6;font-size:14px}small{display:block;color:#9daabc;font-size:12px} </style></head><body><main><small>ACESSO PRIVADO DA FAMÍLIA</small><h1>FAMILY <span>FIGHTERS</span></h1><p>Entre usando o celular cadastrado e a senha da família.</p><form id="login"><label for="phone">Celular com DDD</label><input id="phone" name="phone" autocomplete="tel" inputmode="tel" placeholder="(00) 00000-0000" required maxlength="20"><label for="code">Senha</label><input id="code" name="code" autocomplete="current-password" type="password" required maxlength="30"><button id="submit">ENTRAR</button><p class="msg" id="msg" role="status"></p></form><small>Sem cadastro público ou envio de SMS. Solicite a senha ao administrador.</small></main><script>
document.getElementById('login').addEventListener('submit',async e=>{e.preventDefault();let b=document.getElementById('submit'),m=document.getElementById('msg');b.disabled=true;m.textContent='Entrando…';try{let r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});let j=await r.json();if(!r.ok)throw Error(j.error||'Não foi possível entrar.');let room=new URL(location.href).searchParams.get('room');location.replace(room&&/^[A-Z2-9]{8}$/.test(room)?'/?room='+room:'/');}catch(x){m.textContent=x.message;b.disabled=false;}});
</script></body></html>`;
async function login(req,env){
 let data;try{data=await body(req,2048)}catch{return fail('Dados inválidos.')}
 const phone=phoneOf(data.phone),code=codeOf(data.code);
 if(!phone||!(/^[A-Z0-9]{8,30}$/).test(code))return fail('Celular ou código inválido.',401);
 const t=now(),slot=Math.floor(t/900000),key=await hash('ip:'+String(req.headers.get('CF-Connecting-IP')||'unknown')+':'+slot);
 const attempt=await get(env.DB,'INSERT INTO login_attempts(bucket,attempts,expires_at) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts',key,(slot+1)*900000);
 if(attempt.attempts>12)return fail('Muitas tentativas. Aguarde 15 minutos.',429);
 const p=await get(env.DB,'SELECT id,code_hash FROM players WHERE phone=? AND active=1',phone);
 const candidate=await keyFor(code);
 if(!p||p.code_hash!==candidate)return fail('Celular ou código inválido.',401);
 const session=token(),expires=t+SESSION_TTL;
 await env.DB.batch([
  env.DB.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(t),
  env.DB.prepare('DELETE FROM login_attempts WHERE expires_at<=?').bind(t),
  env.DB.prepare('INSERT INTO sessions(token_hash,player_id,expires_at) VALUES(?,?,?)').bind(await hash(session),p.id,expires)
 ]);
 return json({ok:true},200,{'Set-Cookie':cookie(session,SESSION_TTL/1000)});
}
function cleanCampaign(d,id){
 if(!d||d.version!==1||d.fighterId!==id||id===12||!IDS.includes(id)||!Array.isArray(d.order)||d.order.length!==20||d.order.at(-1)!==12||new Set(d.order).size!==20||d.order.some(i=>i===id||!IDS.includes(i)))return null;
 if(!int(d.cursor,0,20)||!int(d.score,0,d.cursor*150)||!int(d.losses,0,100000)||!int(d.draws,0,100000))return null;
 return {version:1,fighterId:id,order:d.order,cursor:d.cursor,score:d.score,losses:d.losses,draws:d.draws,completedAt:d.cursor===20?now():null};
}
function rowCampaign(row){try{return JSON.parse(row.data)}catch{return null}}
async function campaigns(req,env,p,path){
 if(req.method==='GET'&&path==='/api/campaign'){
   const rows=await all(env.DB,'SELECT data FROM campaigns WHERE player_id=?',p.id);
   return json({campaigns:rows.map(rowCampaign).filter(Boolean)});
 }
 const id=Number(path.split('/').at(-1));
 if(!IDS.includes(id)||id===12)return fail('Personagem inválido.');
 if(req.method==='DELETE'){
   await run(env.DB,'DELETE FROM campaigns WHERE player_id=? AND fighter_id=?',p.id,id);return json({ok:true});
 }
 if(req.method!=='PUT')return fail('Método não permitido.',405);
 let d;try{d=cleanCampaign(await body(req,4096),id)}catch{}
 if(!d)return fail('Progresso inválido.');
 const old=await get(env.DB,'SELECT data,cursor FROM campaigns WHERE player_id=? AND fighter_id=?',p.id,id);
 if(old&&old.cursor>d.cursor)return json({campaign:rowCampaign(old),saved:false});
 await run(env.DB,'INSERT INTO campaigns(player_id,fighter_id,data,cursor,score,completed,updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(player_id,fighter_id) DO UPDATE SET data=excluded.data,cursor=excluded.cursor,score=excluded.score,completed=excluded.completed,updated_at=excluded.updated_at WHERE excluded.cursor>=campaigns.cursor',p.id,id,JSON.stringify(d),d.cursor,d.score,Number(d.cursor===20),now());
 const after=await get(env.DB,'SELECT data FROM campaigns WHERE player_id=? AND fighter_id=?',p.id,id);
 return json({campaign:rowCampaign(after),saved:true});
}
async function ranking(env){
 await schema(env.DB);
 const online=await all(env.DB,`WITH results AS (
 SELECT id,host_id,guest_id,winner,0 AS wo FROM matches
 UNION ALL SELECT code,host_id,guest_id,0 AS winner,1 AS wo FROM challenges WHERE status='wo'
 ) SELECT p.id,p.name,COUNT(m.id) AS games,
 SUM(CASE WHEN m.wo=1 AND m.host_id=p.id THEN 1 ELSE 0 END) AS wo_wins,
 SUM(CASE WHEN m.wo=1 AND m.guest_id=p.id THEN 1 ELSE 0 END) AS wo_losses,
   SUM(CASE WHEN (m.winner=0 AND m.host_id=p.id) OR (m.winner=1 AND m.guest_id=p.id) THEN 1 ELSE 0 END) AS wins,
   SUM(CASE WHEN (m.winner=1 AND m.host_id=p.id) OR (m.winner=0 AND m.guest_id=p.id) THEN 1 ELSE 0 END) AS losses,
   SUM(CASE WHEN m.winner=-1 THEN 1 ELSE 0 END) AS draws
   FROM players p LEFT JOIN results m ON m.host_id=p.id OR m.guest_id=p.id WHERE p.active=1
   GROUP BY p.id ORDER BY wins DESC,losses ASC,p.name LIMIT 50`);
 const campaign=await all(env.DB,`SELECT p.name,MAX(c.cursor) as progress,MAX(c.score) as score,SUM(c.completed) as completed
    FROM players p JOIN campaigns c ON c.player_id=p.id WHERE p.active=1 GROUP BY p.id ORDER BY completed DESC,progress DESC,score DESC,p.name LIMIT 50`);
 return json({online,campaign,notice:'Ranking familiar: resultados de luta registrados automaticamente pelo anfitrião; W.O. por não comparecimento após 1 hora. A campanha é informada pelo dispositivo.'});
}
async function admin(req,env,p,path){
 if(!p.admin)return fail('Acesso reservado.',403);
 if(path==='/api/admin/family-password'){
  await schema(env.DB);
  if(req.method==='GET')return json({configured:!!(await get(env.DB,"SELECT value FROM family_settings WHERE setting='password_hash'"))});
  if(req.method!=='POST')return fail('Método não permitido.',405);
  const d=await body(req,2048),code=codeOf(d.code);
  if(!/^[A-Z0-9]{8,30}$/.test(code))return fail('Use de 8 a 30 letras ou números.');
  const h=await keyFor(code),a=await get(env.DB,'SELECT id FROM players WHERE admin=1 AND code_hash=?',h);
  if(a)return fail('A senha da família precisa ser diferente do código administrativo.');
  await env.DB.batch([
    env.DB.prepare("INSERT INTO family_settings(setting,value) VALUES('password_hash',?) ON CONFLICT(setting) DO UPDATE SET value=excluded.value").bind(h),
    env.DB.prepare('UPDATE players SET code_hash=? WHERE admin=0').bind(h),
    env.DB.prepare('DELETE FROM sessions WHERE player_id IN (SELECT id FROM players WHERE admin=0)')
  ]);
  return json({ok:true});
 }
 if(path==='/api/admin/players'&&req.method==='GET'){
  return json({players:await all(env.DB,'SELECT id,name,phone,admin,active,created_at FROM players ORDER BY admin DESC,name')});
 }
 if(path==='/api/admin/players'&&req.method==='POST'){
   const d=await body(req,2048),phone=phoneOf(d.phone),name=safeName(d.name);
   if(!phone||!name)return fail('Informe nome e celular com DDD.');
   if(await get(env.DB,'SELECT id FROM players WHERE phone=?',phone))return fail('Celular já cadastrado.',409);
   await schema(env.DB);
   const setting=await get(env.DB,"SELECT value FROM family_settings WHERE setting='password_hash'");
   if(!setting)return fail('Defina primeiro a senha da família.');
   const id=crypto.randomUUID();
   await run(env.DB,'INSERT INTO players(id,phone,name,code_hash,created_at) VALUES(?,?,?,?,?)',id,phone,name,setting.value,now());
   return json({id,name},201);
 }
 if(req.method==='PATCH'&&path.startsWith('/api/admin/players/')){
   const id=path.split('/').at(-1);if(id===p.id)return fail('Não é possível alterar o próprio administrador aqui.');
   const target=await get(env.DB,'SELECT id,admin FROM players WHERE id=?',id);if(!target||target.admin)return fail('Jogador não encontrado.',404);
   const d=await body(req,2048);let code;
   if(d.action==='rotate')return fail('Altere a senha da família no perfil administrativo.');
   else if(d.action==='block'||d.action==='activate')await run(env.DB,'UPDATE players SET active=? WHERE id=?',Number(d.action==='activate'),id);
   else return fail('Ação inválida.');
   if(d.action!=='activate'){
     await run(env.DB,'DELETE FROM sessions WHERE player_id=?',id);
     const rooms=await all(env.DB,'SELECT code FROM rooms WHERE status=? AND expires_at>? AND (host_id=? OR guest_id=?)','open',now(),id,id);
     for(const room of rooms)await env.ROOMS.get(env.ROOMS.idFromName(room.code)).fetch('https://internal/close',{method:'POST'});
   }
   return json({ok:true,...(code?{code}:{})});
 }
 return fail('Não encontrado.',404);
}
async function createRoom(req,env,p){
 const d=await body(req,2048);await schema(env.DB);
 if(!IDS.includes(d.fighter)||!['simple','classic'].includes(d.scheme)||!['patio','night'].includes(d.stage))return fail('Configuração de luta inválida.');
 const guest=await get(env.DB,'SELECT id FROM players WHERE id=? AND active=1 AND id<>?',String(d.target||''),p.id);
 if(!guest)return fail('Escolha um familiar cadastrado para desafiar.');
 const t=now(),day=new Date(t).toISOString().slice(0,10),code=randomCode(8),expires=t+ROOM_TTL;
 const result=await run(env.DB,`INSERT INTO rooms(code,host_id,guest_id,host_fighter,scheme,stage,created_at,created_day,expires_at)
  SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM rooms WHERE created_day=?)<? AND
  (SELECT COUNT(*) FROM rooms WHERE expires_at>? AND status='open')<? AND
  NOT EXISTS(SELECT 1 FROM rooms WHERE status='open' AND expires_at>? AND ((host_id=? AND guest_id=?) OR (host_id=? AND guest_id=?)))`,
  code,p.id,guest.id,d.fighter,d.scheme,d.stage,t,day,expires,day,MAX_ROOMS_DAY,t,MAX_ACTIVE,t,p.id,guest.id,guest.id,p.id);
 if(!result.meta?.changes)return fail('Já existe um desafio entre vocês ou o limite de salas foi atingido.',429);
 try{
  await run(env.DB,'INSERT INTO challenges(code,host_id,guest_id,deadline) VALUES(?,?,?,?)',code,p.id,guest.id,expires);
  const room=await get(env.DB,'SELECT * FROM rooms WHERE code=?',code);
  const init=await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch('https://internal/init',{method:'POST',body:JSON.stringify(room)});
  if(!init.ok)throw Error('init');
 }catch(e){
  await env.DB.batch([env.DB.prepare("UPDATE rooms SET status='closed' WHERE code=?").bind(code),env.DB.prepare("UPDATE challenges SET status='cancelled' WHERE code=?").bind(code)]);
  return fail('Não foi possível agendar o desafio.',503);
 }
 return json({code,expires},201);
}
async function connectRoom(req,env,p,code){
 const t=now();
 let row=await get(env.DB,'SELECT * FROM rooms WHERE code=? AND status=? AND expires_at>?',code,'open',t);
 if(!row)return fail('Sala inexistente ou expirada.',404);
 let role;
 if(row.host_id===p.id)role=0;
 else{
  if(!row.guest_id)await run(env.DB,'UPDATE rooms SET guest_id=? WHERE code=? AND guest_id IS NULL AND status=? AND expires_at>?',p.id,code,'open',t);
  row=await get(env.DB,'SELECT * FROM rooms WHERE code=? AND status=? AND expires_at>?',code,'open',t);
  if(!row||row.guest_id!==p.id)return fail('A sala já está ocupada.',409);
  role=1;
 }
 const headers=new Headers(req.headers);
 headers.set('X-FF-Role',String(role));headers.set('X-FF-Player',p.id);headers.set('X-FF-Name',encodeURIComponent(p.name));headers.set('X-FF-Room',JSON.stringify(row));
 return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request('https://internal/socket',{headers}));
}
export default {
 async fetch(req,env){
  const url=new URL(req.url),path=url.pathname;
  try {
   if(path==='/health')return json({ok:true,service:'family-fighters-v3'});
   if(path==='/login'&&req.method==='GET')return new Response(loginPage,{headers:{...baseHeaders,'Content-Type':'text/html; charset=utf-8'}});
   if(path==='/api/login'&&req.method==='POST'){
    if(!sameOrigin(req,url))return fail('Origem inválida.',403);return await login(req,env);
   }
   const p=await auth(req,env);
   if(!p){
    if(path.startsWith('/api/'))return fail('Entre no jogo primeiro.',401);
    if(path==='/'||path==='/index.html'){const room=url.searchParams.get('room');return Response.redirect(url.origin+'/login'+(room&&/^[A-Z2-9]{8}$/.test(room)?'?room='+room:''),302);}
    return new Response('Acesso restrito.',{status:401,headers:baseHeaders});
   }
   if(path.startsWith('/api/')){
    if(req.method!=='GET'||req.headers.get('Upgrade')?.toLowerCase()==='websocket'){if(!sameOrigin(req,url))return fail('Origem inválida.',403)}
    if(path==='/api/me')return json({id:p.id,name:p.name,admin:!!p.admin});
    if(path==='/api/logout'&&req.method==='POST'){await run(env.DB,'DELETE FROM sessions WHERE token_hash=?',p.token_hash);return json({ok:true},200,{'Set-Cookie':cookie('',0)})}
    if(path==='/api/ranking'&&req.method==='GET')return await ranking(env);
    if(path==='/api/campaign'||path.startsWith('/api/campaign/'))return await campaigns(req,env,p,path);
    if(path.startsWith('/api/admin/'))return await admin(req,env,p,path);
    if(path==='/api/players'&&req.method==='GET')return json({players:await all(env.DB,'SELECT id,name FROM players WHERE active=1 AND id<>? ORDER BY name',p.id)});
    if(path==='/api/challenges'&&req.method==='GET'){
     await schema(env.DB);
     return json({challenges:await all(env.DB,`SELECT c.code,c.deadline,c.status,r.expires_at as expires,h.name as host,g.name as guest,c.host_id FROM challenges c JOIN rooms r ON r.code=c.code JOIN players h ON h.id=c.host_id JOIN players g ON g.id=c.guest_id WHERE (c.host_id=? OR c.guest_id=?) AND r.status='open' AND r.expires_at>? AND c.status IN ('pending','accepted') ORDER BY c.deadline`,p.id,p.id,now())});
    }
    if(path==='/api/rooms'&&req.method==='POST')return await createRoom(req,env,p);
    const m=path.match(/^\/api\/room\/([A-Z2-9]{8})\/ws$/);
    if(m&&req.headers.get('Upgrade')?.toLowerCase()==='websocket')return await connectRoom(req,env,p,m[1]);
    const info=path.match(/^\/api\/room\/([A-Z2-9]{8})$/);
    if(info&&req.method==='GET'){
      const r=await get(env.DB,'SELECT host_fighter,host_id,guest_id,expires_at FROM rooms WHERE code=? AND status=? AND expires_at>?',info[1],'open',now());
      if(!r)return fail('Sala inexistente ou expirada.',404);
      if(r.guest_id&&r.guest_id!==p.id&&r.host_id!==p.id)return fail('Sala ocupada.',409);
      return json({hostFighter:r.host_fighter,expires:r.expires_at,host:r.host_id===p.id});
    }
    return fail('Não encontrado.',404);
   }
   const response=await env.ASSETS.fetch(req);
   const headers=new Headers(response.headers);
   headers.set('Cache-Control',path==='/'||path.endsWith('.html')?'private, no-store':'private, max-age=3600');
   headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','no-referrer');headers.set('X-Frame-Options','DENY');
   const privateResponse=new Response(response.body,{status:response.status,statusText:response.statusText,headers});
   if(headers.get('Content-Type')?.includes('text/html')){
    return new HTMLRewriter().on('head',{element(el){el.prepend('<meta name="ff-player-id" content="'+esc(p.id)+'">',{html:true})}}).transform(privateResponse);
   }
   return privateResponse;
  } catch(e){return fail('Serviço temporariamente indisponível. Tente novamente.',500)}
 }
};
export class FightRoom extends DurableObject {
 constructor(ctx,env){
  super(ctx,env);
  this.ctx=ctx;this.env=env;this.meta=null;this.rate=new Map();
  ctx.blockConcurrencyWhile(async()=>{this.meta=await ctx.storage.get('meta')||null});
 }
 async persist(){await this.ctx.storage.put('meta',this.meta)}
 attached(ws){try{return ws.deserializeAttachment()}catch{return null}}
 sockets(role){return this.ctx.getWebSockets().filter(s=>{const a=this.attached(s);return a&&a.role===role&&s.readyState===1})}
 send(ws,v){try{if(ws.readyState===1)ws.send(typeof v==='string'?v:JSON.stringify(v))}catch{}}
 broadcast(v){for(const s of this.ctx.getWebSockets())this.send(s,v)}
 lobby(){const m=this.meta;this.broadcast({type:'lobby',code:m.code,expires:m.expires,players:m.players.map((p,i)=>p?{name:p.name,fighter:p.fighter,connected:!!this.sockets(i).length}:null),phase:m.phase,scheme:m.scheme,stage:m.stage,deadline:m.deadline||m.expires})}
 async closeRoom(reason='Sala encerrada.'){
  if(!this.meta)return;
  this.meta.phase='closed';await this.persist();
  await schema(this.env.DB);
  await this.env.DB.batch([
  this.env.DB.prepare("UPDATE rooms SET status='closed' WHERE code=?").bind(this.meta.code),
  this.env.DB.prepare("UPDATE challenges SET status='cancelled' WHERE code=? AND status='pending'").bind(this.meta.code)]);
  await this.ctx.storage.deleteAlarm();
  this.broadcast({type:'closed',reason});for(const ws of this.ctx.getWebSockets())try{ws.close(1000,'closed')}catch{}
 }
 async fetch(req){
  const url=new URL(req.url);
  if(url.pathname==='/init'&&req.method==='POST'){
   const r=await req.json();if(this.meta)return fail('Já existe.',409);
   this.meta={code:r.code,expires:r.expires_at,deadline:r.expires_at,scheme:r.scheme,stage:r.stage,phase:'lobby',players:[null,null],match:null};
   await this.persist();await this.ctx.storage.setAlarm(r.expires_at);return json({ok:true});
  }
  if(url.pathname==='/close'){await this.closeRoom('Sala encerrada pelo administrador.');return json({ok:true})}
  if(req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return fail('WebSocket necessário.',426);
  const r=JSON.parse(req.headers.get('X-FF-Room')||'null'),role=Number(req.headers.get('X-FF-Role')),id=req.headers.get('X-FF-Player'),name=decodeURIComponent(req.headers.get('X-FF-Name')||'');
  if(!r||!id||![0,1].includes(role)||r.expires_at<=now())return fail('Sala expirada.',404);
  if(!this.meta){
   this.meta={code:r.code,expires:r.expires_at,scheme:r.scheme,stage:r.stage,phase:'lobby',players:[null,null],match:null};
   await this.ctx.storage.setAlarm(r.expires_at);
  }
  if(this.meta.phase==='closed')return fail('Sala encerrada.',410);
  const old=this.meta.players[role];
  if(role===1){
   await schema(this.env.DB);
   const c=await get(this.env.DB,'SELECT status,deadline FROM challenges WHERE code=?',r.code);
   if(c?.status==='pending'){
    if(c.deadline<=now())return fail('Prazo do desafio encerrado.',410);
    const accepted=await run(this.env.DB,"UPDATE challenges SET status='accepted',joined_at=? WHERE code=? AND status='pending' AND deadline>?",now(),r.code,now());
    if(!accepted.meta?.changes)return fail('Prazo do desafio encerrado.',410);
    this.meta.expires=Math.max(this.meta.expires,now()+20*60*1000);
    await run(this.env.DB,'UPDATE rooms SET expires_at=? WHERE code=?',this.meta.expires,r.code);
    await this.ctx.storage.setAlarm(this.meta.expires);
   }else if(c&&c.status!=='accepted')return fail('Desafio encerrado.',410);
  }
  if(old&&old.id!==id)return fail('Sala ocupada.',409);
  const pair=new WebSocketPair(),client=pair[0],server=pair[1];
  for(const s of this.sockets(role))try{s.close(4001,'replaced')}catch{}
  this.ctx.acceptWebSocket(server);server.serializeAttachment({role,id});
  this.meta.players[role]={id,name,fighter:old?.fighter|| (role===0?r.host_fighter:null)};
  // Se reconectar durante uma luta, a partida anterior é cancelada, sem registro.
  if(this.meta.phase==='playing'){this.meta.phase='lobby';this.meta.match=null;this.broadcast({type:'aborted',reason:'Conexão reconectada. Inicie outra luta.'})}
  await this.persist();this.send(server,{type:'welcome',role});this.lobby();
  return new Response(null,{status:101,webSocket:client});
 }
 async webSocketMessage(ws,message){
  const a=this.attached(ws),m=this.meta;
  if(!a||!m||m.phase==='closed')return;
  if(m.expires<=now()){await this.alarm();return}
  if(typeof message!=='string'||message.length>90000){try{ws.close(1009,'message too large')}catch{};return}
  const t=now(),old=this.rate.get(a.id)||{second:0,count:0};const second=Math.floor(t/1000);if(old.second!==second){old.second=second;old.count=0}old.count++;this.rate.set(a.id,old);
  if(old.count>45)return;
  let v;try{v=JSON.parse(message)}catch{return}
  if(v.type==='close'){await this.closeRoom('Sala encerrada pelo jogador.');return}
  if(v.type==='select'&&m.phase==='lobby'&&IDS.includes(v.fighter)){
   if(m.players[1-a.role]?.fighter===v.fighter){this.send(ws,{type:'error',message:'Escolha outro personagem.'});return}
   m.players[a.role].fighter=v.fighter;await this.persist();this.lobby();return;
  }
  if(v.type==='start'&&a.role===0&&m.phase==='lobby'&&m.players.every(p=>p&&IDS.includes(p.fighter))&&m.players[0].fighter!==m.players[1].fighter&&this.sockets(0).length&&this.sockets(1).length){
   m.match={id:crypto.randomUUID(),start:t,result:null};m.phase='playing';await this.persist();
   this.broadcast({type:'start',id:m.match.id,fighters:m.players.map(p=>p.fighter),scheme:m.scheme,stage:m.stage});return;
  }
  if(m.phase==='playing'&&v.type==='input'&&a.role===1&&['left','right','jump','block','punch','kick','special','guardian','attack'].includes(v.action)&&typeof v.down==='boolean'){
   for(const s of this.sockets(0))this.send(s,{type:'input',action:v.action,down:v.down});return;
  }
  if(m.phase==='playing'&&v.type==='snapshot'&&a.role===0&&v.state&&typeof v.state==='object'&&Array.isArray(v.state.players)&&v.state.players.length===2){
   if(v.state.players.some((p,i)=>!p||p.data?.id!==m.players[i].fighter||typeof p.hp!=='number'||p.hp<0||p.hp>100||typeof p.x!=='number'))return;
   for(const s of this.sockets(1))this.send(s,message);return;
  }
  if(m.phase==='playing'&&v.type==='result'&&a.role===0&&m.match&&v.id===m.match.id&&t-m.match.start>=4000&&[-1,0,1].includes(v.winner)&&Array.isArray(v.wins)&&v.wins.length===2&&v.wins.every(n=>int(n,0,5))){
   const winner=v.wins[0]===v.wins[1]?-1:v.wins[0]>v.wins[1]?0:1;if(winner!==v.winner)return;
   const id=m.match.id, result={winner,wins:v.wins};
   await run(this.env.DB,'INSERT OR IGNORE INTO matches(id,room_code,host_id,guest_id,host_fighter,guest_fighter,winner,rounds0,rounds1,finished_at) VALUES(?,?,?,?,?,?,?,?,?,?)',id,m.code,m.players[0].id,m.players[1].id,m.players[0].fighter,m.players[1].fighter,winner,v.wins[0],v.wins[1],now());
   m.phase='lobby';m.match=null;await this.persist();this.broadcast({type:'result',id,...result});this.broadcast({type:'recorded',saved:true,...result});this.lobby();return;
  }
 }
 async webSocketClose(ws){
  const a=this.attached(ws),m=this.meta;if(!a||!m||m.phase==='closed'||this.sockets(a.role).filter(s=>s!==ws).length)return;
  if(m.phase==='playing'||m.phase==='confirm'){m.phase='lobby';m.match=null;await this.persist();this.broadcast({type:'aborted',reason:'Um jogador se desconectou. Resultado não registrado.'})}
  this.lobby();
 }
 async webSocketError(ws){await this.webSocketClose(ws)}
 async alarm(){
  if(!this.meta||this.meta.phase==='closed')return;
  if(this.meta.expires>now()){await this.ctx.storage.setAlarm(this.meta.expires);return;}
  await schema(this.env.DB);
  const c=await get(this.env.DB,"SELECT status FROM challenges WHERE code=?",this.meta.code);
  if(c?.status==='pending'){
   const r=await run(this.env.DB,`UPDATE challenges SET status='wo' WHERE code=? AND status='pending' AND deadline<=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND status='open') AND EXISTS(SELECT 1 FROM players WHERE id=challenges.host_id AND active=1) AND EXISTS(SELECT 1 FROM players WHERE id=challenges.guest_id AND active=1)`,this.meta.code,now(),this.meta.code);
   if(r.meta?.changes){await this.closeRoom('Prazo encerrado: vitória por W.O. registrada.');return;}
  }
  await this.closeRoom('Tempo da sala encerrado.');
 }
}
