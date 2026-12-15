import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scrypt, scryptSync, timingSafeEqual, createHash, createHmac } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { isIP } from 'node:net';
process.umask(0o077);

const root=dirname(fileURLToPath(import.meta.url));
const dbPath=process.env.DB_PATH || join(root,'data','drocsid.sqlite');
mkdirSync(dirname(dbPath),{recursive:true});
const db=new DatabaseSync(dbPath);
db.function('fold',{deterministic:true},value=>String(value??'').toLocaleLowerCase('ru-RU'));
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
db.exec(
 'CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE COLLATE NOCASE NOT NULL, display_name TEXT NOT NULL, password TEXT NOT NULL, color TEXT NOT NULL, bio TEXT NOT NULL DEFAULT \'\');'+
 'CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);'+
 'CREATE TABLE IF NOT EXISTS servers(id INTEGER PRIMARY KEY, name TEXT NOT NULL, owner_id INTEGER NOT NULL REFERENCES users(id), invite TEXT UNIQUE NOT NULL, color TEXT NOT NULL);'+
 'CREATE TABLE IF NOT EXISTS members(server_id INTEGER REFERENCES servers(id) ON DELETE CASCADE, user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(server_id,user_id));'+
 'CREATE TABLE IF NOT EXISTS channels(id INTEGER PRIMARY KEY, server_id INTEGER REFERENCES servers(id) ON DELETE CASCADE, name TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN (\'text\',\'voice\',\'dm\')), dm_key TEXT UNIQUE, UNIQUE(server_id,name));'+
 'CREATE TABLE IF NOT EXISTS dm_members(channel_id INTEGER REFERENCES channels(id) ON DELETE CASCADE,user_id INTEGER REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(channel_id,user_id));'+
 'CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, channel_id INTEGER NOT NULL REFERENCES channels(id) ON DELETE CASCADE, author_id INTEGER NOT NULL REFERENCES users(id), body TEXT NOT NULL, created_at INTEGER NOT NULL, edited_at INTEGER);'+
 'CREATE TABLE IF NOT EXISTS reactions(message_id INTEGER REFERENCES messages(id) ON DELETE CASCADE,user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,emoji TEXT NOT NULL, PRIMARY KEY(message_id,user_id,emoji));'+
 'CREATE INDEX IF NOT EXISTS messages_channel ON messages(channel_id,id); CREATE INDEX IF NOT EXISTS members_user ON members(user_id); CREATE INDEX IF NOT EXISTS dm_user ON dm_members(user_id); CREATE INDEX IF NOT EXISTS sessions_expires ON sessions(expires); CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id); CREATE INDEX IF NOT EXISTS messages_author ON messages(author_id);'
);
db.exec("CREATE TABLE IF NOT EXISTS pins(message_id INTEGER PRIMARY KEY REFERENCES messages(id) ON DELETE CASCADE); CREATE TABLE IF NOT EXISTS bookmarks(user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,message_id INTEGER REFERENCES messages(id) ON DELETE CASCADE,PRIMARY KEY(user_id,message_id));");
db.exec("CREATE TABLE IF NOT EXISTS friends(sender INTEGER REFERENCES users(id) ON DELETE CASCADE, recipient INTEGER REFERENCES users(id) ON DELETE CASCADE, accepted INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(sender,recipient)); CREATE TABLE IF NOT EXISTS moderators(server_id INTEGER REFERENCES servers(id) ON DELETE CASCADE,user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,PRIMARY KEY(server_id,user_id)); CREATE TABLE IF NOT EXISTS replies(message_id INTEGER PRIMARY KEY REFERENCES messages(id) ON DELETE CASCADE,target_id INTEGER REFERENCES messages(id) ON DELETE SET NULL); CREATE TABLE IF NOT EXISTS attachments(message_id INTEGER PRIMARY KEY REFERENCES messages(id) ON DELETE CASCADE,name TEXT NOT NULL, data BLOB NOT NULL);");
db.exec("CREATE TABLE IF NOT EXISTS suspended(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE); CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, actor INTEGER NOT NULL, action TEXT NOT NULL, target INTEGER NOT NULL, created_at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS bans(server_id INTEGER REFERENCES servers(id) ON DELETE CASCADE,user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,PRIMARY KEY(server_id,user_id));");
const platformAdmin=u=>Boolean(u&&String(process.env.ADMIN_USERS||'').split(',').map(x=>x.trim().toLowerCase()).includes(u.username));
const cache=new Map();
function stmt(sql){if(!cache.has(sql)){if(cache.size>=128)cache.delete(cache.keys().next().value);cache.set(sql,db.prepare(sql));}return cache.get(sql);}
const get=(sql,...args)=>stmt(sql).get(...args);
const all=(sql,...args)=>stmt(sql).all(...args);
const run=(sql,...args)=>stmt(sql).run(...args);
const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}};
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const palette=['#7769e9','#2da6a0','#db8262','#b86bc2','#638bdc','#719f65','#d1a150'];
const color=()=>palette[randomBytes(1)[0]%palette.length];
const token=()=>randomBytes(32).toString('hex');
const digest=x=>createHash('sha256').update(x).digest('hex');
const publicOrigin=process.env.PUBLIC_ORIGIN||'';
if(publicOrigin&&(!/^https?:\/\//.test(publicOrigin)||new URL(publicOrigin).origin!==publicOrigin))throw Error('PUBLIC_ORIGIN must be an exact origin');
const secure=process.env.SECURE_COOKIE==='1'||publicOrigin.startsWith('https://');
if(process.env.TURN_SECRET&&(!process.env.TURN_URLS||process.env.TURN_SECRET.length<32))throw Error('TURN_SECRET requires >=32 characters and TURN_URLS');
const port=Number(process.env.PORT||3000);
const host=process.env.HOST||'127.0.0.1';
const ttl=30*24*3600*1000;
const streams=new Map(), presence=new Map(), voice=new Map(), limits=new Map();
const now=()=>Date.now();
function clientIP(req){const ip=req.headers['x-drocsid-client-ip'];return process.env.TRUST_PROXY==='1'&&typeof ip==='string'&&isIP(ip)?ip:req.socket.remoteAddress;}
function rate(key,max,windowMs){
 const t=now();let x=limits.get(key);
 if(!x||x.until<t){if(!x&&limits.size>=10000){for(const [k,v] of limits)if(v.until<t)limits.delete(k);if(limits.size>=10000)fail(503,'Сервер занят');}x={n:0,until:t+windowMs};limits.set(key,x);}
 if(++x.n>max)fail(429,'Слишком много запросов. Попробуй немного позже.');
}
const scryptAsync=promisify(scrypt);let kdfActive=0;
async function derive(password,salt){if(kdfActive>=4)fail(503,'Сервер занят, повтори позже');kdfActive++;try{return await scryptAsync(password,salt,64);}finally{kdfActive--;}}
async function hashPassword(password){const salt=randomBytes(16).toString('hex');return salt+':'+(await derive(password,salt)).toString('hex');}
async function verifyPassword(password,encoded){const [salt,hash]=encoded.split(':');if(!/^[a-f0-9]{32}$/.test(salt)||!/^[a-f0-9]{128}$/.test(hash))return false;return timingSafeEqual(Buffer.from(hash,'hex'),await derive(password,salt));}
function cookie(req){const match=(req.headers.cookie||'').match(/(?:^|;\s*)drocsid=([a-f0-9]{64})(?:;|$)/);return match?digest(match[1]):null;}
function auth(req){const key=cookie(req);const u=key&&get('SELECT users.* FROM users JOIN sessions ON sessions.user_id=users.id WHERE sessions.token=? AND sessions.expires>?',key,now());if(!u||get('SELECT 1 FROM suspended WHERE user_id=?',u.id))fail(401,'Войди в аккаунт');return u;}
function setSession(res,uid){for(const old of all('SELECT token FROM sessions WHERE user_id=? ORDER BY expires DESC,token LIMIT -1 OFFSET 9',uid)){run('DELETE FROM sessions WHERE token=?',old.token);for(const stream of streams.get(uid)||[])if(stream.key===old.token)stream.res.end();if(voice.get(uid)?.key===old.token)leaveVoice(uid);}const value=token();run('INSERT INTO sessions VALUES(?,?,?)',digest(value),uid,now()+ttl);res.setHeader('Set-Cookie','drocsid='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+Math.floor(ttl/1000)+(secure?'; Secure':''));}
function text(value,min,max,label){if(typeof value!=='string')fail(400,label+': неверный формат');const v=value.trim();if(v.length<min||v.length>max)fail(400,label+': от '+min+' до '+max+' символов');return v;}
function password(value){if(typeof value!=='string'||value.length<8||value.length>128)fail(400,'Пароль: от 8 до 128 символов');return value;}
function id(value){const n=Number(value);if(!Number.isSafeInteger(n)||n<1)fail(400,'Неверный ID');return n;}
function json(res,value,status=200){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
const parsedBodies=new WeakMap();
async function body(req,max=32768){if(parsedBodies.has(req))return parsedBodies.get(req);if(Number(req.headers['content-length']||0)>max)fail(413,'Запрос слишком большой');if(req.headers['content-type']&&!/^application\/json(?:;|$)/i.test(req.headers['content-type']))fail(415,'Требуется JSON');let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>max)fail(413,'Запрос слишком большой');chunks.push(chunk);}try{const v=JSON.parse(Buffer.concat(chunks).toString()||'{}');if(!v||typeof v!=='object'||Array.isArray(v))throw Error();parsedBodies.set(req,v);return v;}catch{fail(400,'Некорректный JSON');}}
function emit(ids,type,data={},onlyKey=null){const line='event: '+type+'\ndata: '+JSON.stringify(data)+'\n\n';for(const uid of new Set(ids)){for(const s of streams.get(uid)||[]){if((!onlyKey||s.key===onlyKey)&&!s.res.destroyed&&!s.res.writableEnded){if(s.res.writableLength>262144)s.res.destroy();else s.res.write(line);}}}}
function serverUsers(sid){return all('SELECT user_id FROM members WHERE server_id=?',sid).map(x=>x.user_id);}
function channelUsers(c){return c.server_id?serverUsers(c.server_id):all('SELECT user_id FROM dm_members WHERE channel_id=?',c.id).map(x=>x.user_id);}
function serverAccess(uid,sid,owner=false){const s=get('SELECT s.* FROM servers s JOIN members m ON m.server_id=s.id WHERE s.id=? AND m.user_id=?',sid,uid);if(!s)fail(404,'Сервер не найден');if(owner&&s.owner_id!==uid)fail(403,'Только владелец сервера');return s;}
function channelAccess(uid,cid){const c=get('SELECT * FROM channels WHERE id=?',cid);if(!c)fail(404,'Канал не найден');if(c.server_id)serverAccess(uid,c.server_id);else if(!get('SELECT 1 FROM dm_members WHERE channel_id=? AND user_id=?',cid,uid))fail(404,'Канал не найден');return c;}
function messageAccess(uid,mid){const m=get('SELECT * FROM messages WHERE id=?',mid);if(!m)fail(404,'Сообщение не найдено');return {m,c:channelAccess(uid,m.channel_id)};}
function publicProfile(u){return {id:u.id,username:u.username,display_name:u.display_name,color:u.color,bio:u.bio};}
function online(uid){return (presence.get(uid)||0)>now()-45000;}
function voiceUsers(cid){return [...voice.entries()].filter(([,v])=>v.cid===cid&&v.until>now()).map(([uid,v])=>({user_id:uid,muted:v.muted,sharing:Boolean(v.sharing)}));}
function leaveVoice(uid){const v=voice.get(uid);if(!v)return;voice.delete(uid);const c=get('SELECT * FROM channels WHERE id=?',v.cid);if(c)emit(channelUsers(c),'voice',{channel_id:v.cid});}
function state(u,key){
 presence.set(u.id,now());
 const servers=all('SELECT s.id,s.name,s.color,s.owner_id,s.invite FROM servers s JOIN members m ON m.server_id=s.id WHERE m.user_id=? ORDER BY s.id',u.id).map(s=>{
 const channels=all('SELECT id,name,kind FROM channels WHERE server_id=? ORDER BY id',s.id).map(c=>({...c,voice:c.kind==='voice'?voiceUsers(c.id):[]}));
 const members=all('SELECT u.id,u.username,u.display_name,u.color,u.bio FROM users u JOIN members m ON m.user_id=u.id WHERE m.server_id=? ORDER BY u.display_name',s.id).map(x=>({...x,online:online(x.id)}));
 return {...s,moderators:all('SELECT user_id FROM moderators WHERE server_id=?',s.id).map(x=>x.user_id),invite:s.owner_id===u.id?s.invite:null,channels,members};
 });
 const dms=all('SELECT c.id,u.id AS peer_id,u.username,u.display_name,u.color,u.bio FROM channels c JOIN dm_members mine ON mine.channel_id=c.id AND mine.user_id=? JOIN dm_members other ON other.channel_id=c.id AND other.user_id<>? JOIN users u ON u.id=other.user_id ORDER BY c.id DESC',u.id,u.id).map(x=>({...x,online:online(x.peer_id)}));
 return {me:{...publicProfile(u),platformAdmin:platformAdmin(u)},servers,dms,voice:voice.get(u.id)?.key===key?voice.get(u.id).cid:null,iceServers:iceServers(u.id)};
}
function iceServers(uid){let cfg=[{urls:'stun:stun.l.google.com:19302'}];try{const parsed=JSON.parse(process.env.ICE_SERVERS||'null');if(Array.isArray(parsed))cfg=parsed;}catch{}if(process.env.TURN_SECRET){const username=Math.floor(now()/1000+86400)+':'+uid;cfg=[...cfg,{urls:process.env.TURN_URLS.split(',').map(x=>x.trim()).filter(Boolean),username,credential:createHmac('sha1',process.env.TURN_SECRET).update(username).digest('base64')}];}return cfg;}
function rowsFor(c,uid,before,query){
 const params=[c.id];let where='m.channel_id=?';
 if(before){where+=' AND m.id<?';params.push(before);}
 if(query){where+=' AND instr(fold(m.body),fold(?))>0';params.push(query);}
 const rows=all('SELECT m.*,u.username,u.display_name,u.color FROM messages m JOIN users u ON u.id=m.author_id WHERE '+where+' ORDER BY m.id DESC LIMIT 50',...params).reverse();
 if(!rows.length)return [];
 const marks=rows.map(()=>'?').join(','), ids=rows.map(m=>m.id);
 const reactions=all('SELECT message_id,emoji,count(*) AS count,max(CASE WHEN user_id=? THEN 1 ELSE 0 END) AS mine FROM reactions WHERE message_id IN ('+marks+') GROUP BY message_id,emoji ORDER BY emoji',uid,...ids);
 const pins=new Set(all('SELECT message_id FROM pins WHERE message_id IN ('+marks+')',...ids).map(x=>x.message_id));
 const saved=new Set(all('SELECT message_id FROM bookmarks WHERE user_id=? AND message_id IN ('+marks+')',uid,...ids).map(x=>x.message_id));
 const grouped=new Map();for(const r of reactions){if(!grouped.has(r.message_id))grouped.set(r.message_id,[]);grouped.get(r.message_id).push(r);}
 const extras=new Map(all('SELECT m.id,r.target_id,t.body AS reply_body,u.display_name AS reply_name,a.name AS attachment FROM messages m LEFT JOIN replies r ON r.message_id=m.id LEFT JOIN messages t ON t.id=r.target_id LEFT JOIN users u ON u.id=t.author_id LEFT JOIN attachments a ON a.message_id=m.id WHERE m.id IN ('+marks+')',...ids).map(x=>[x.id,x]));
 return rows.map(m=>({...m,...extras.get(m.id),pinned:pins.has(m.id),saved:saved.has(m.id),reactions:grouped.get(m.id)||[]}));
}
const assets=new Map([['/',['index.html','text/html; charset=utf-8']],['/app.js',['app.js','text/javascript; charset=utf-8']],['/style.css',['style.css','text/css; charset=utf-8']],['/icon.svg',['icon.svg','image/svg+xml']]]);
const app=http.createServer({requestTimeout:30000,headersTimeout:10000,maxHeaderSize:16384},async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('X-Frame-Options','DENY');
 res.setHeader('Referrer-Policy','no-referrer');
 if(publicOrigin.startsWith('https://'))res.setHeader('Strict-Transport-Security','max-age=31536000');
 res.setHeader('Permissions-Policy','microphone=(self), camera=(), display-capture=(self)');
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 try{
 const url=new URL(req.url,'http://localhost'), p=url.pathname, method=req.method;
 if(method==='GET'&&assets.has(p)){const [name,mime]=assets.get(p);const file=readFileSync(join(root,'public',name)),etag='"'+digest(file)+'"';res.setHeader('ETag',etag);res.setHeader('Cache-Control','no-cache');if(req.headers['if-none-match']===etag){res.writeHead(304);return res.end();}res.writeHead(200,{'Content-Type':mime});return res.end(file);}
 if(method==='GET'&&p==='/health')return json(res,{ok:true});
 if(!p.startsWith('/api/'))fail(404,'Не найдено');
 if(!['GET','POST','PATCH','DELETE'].includes(method))fail(405,'Метод не поддерживается');
 if(method!=='GET'){
  if(req.headers['x-drocsid']!=='1')fail(403,'Недопустимый запрос');
  if(req.headers['sec-fetch-site']==='cross-site')fail(403,'Недопустимый источник');
  if(req.headers.origin){let origin;try{origin=new URL(req.headers.origin);}catch{fail(403,'Недопустимый источник');}if(publicOrigin?req.headers.origin!==publicOrigin:origin.host!==req.headers.host)fail(403,'Недопустимый источник');}
 }
 if(method==='POST'&&(p==='/api/register'||p==='/api/login')){
  rate('auth:'+clientIP(req),30,60000);
  const b=await body(req),username=text(b.username,3,24,'Логин').toLowerCase(),pass=password(b.password);
  rate('auth-user:'+username,8,60000);
  if(!/^[a-z0-9_]+$/.test(username))fail(400,'Логин: латиница, цифры и подчёркивание');
  let u=get('SELECT * FROM users WHERE username=?',username);
  if(p.endsWith('/register')){
   if(platformAdmin({username}))fail(403,'Административный логин зарезервирован');
   if(process.env.REGISTRATION==='closed')fail(403,'Регистрация закрыта');
   if(u)fail(409,'Логин уже занят');
   const name=text(b.display_name||username,1,32,'Имя');
   const hash=await hashPassword(pass);if(get('SELECT 1 FROM users WHERE username=?',username))fail(409,'Логин уже занят');if(get('SELECT count(*) AS n FROM users').n>=500)fail(403,'Лимит аккаунтов');
   const r=run('INSERT INTO users(username,display_name,password,color) VALUES(?,?,?,?)',username,name,hash,color());
   u=get('SELECT * FROM users WHERE id=?',Number(r.lastInsertRowid));
  }else{if(!await verifyPassword(pass,u?.password||dummyHash)||!u)fail(401,'Неверный логин или пароль');if(get('SELECT password FROM users WHERE id=?',u.id)?.password!==u.password)fail(401,'Повтори вход');}
  if(get('SELECT 1 FROM suspended WHERE user_id=?',u.id))fail(403,'Аккаунт заблокирован');setSession(res,u.id);return json(res,{me:publicProfile(u)});
 }
 const initial=auth(req);rate('api:'+initial.id,300,60000);
 if(method!=='GET'){const isUpload=method==='POST'&&/^\/api\/channels\/\d+\/messages$/.test(p);if(isUpload)rate('upload-request:'+initial.id,60,60000);await body(req,isUpload?2900000:32768);}
 const u=auth(req);const uid=u.id;
 if(p==='/api/events'&&method==='GET'){
  const group=streams.get(uid)||new Set();if(group.size>=5)fail(429,'Слишком много открытых вкладок');
  const s={res,key:cookie(req)};group.add(s);streams.set(uid,group);presence.set(uid,now());
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
  res.write('retry: 2000\nevent: ready\ndata: {}\n\n');
  const ping=setInterval(()=>{if(!get('SELECT 1 FROM sessions WHERE token=? AND expires>?',s.key,now())||get('SELECT 1 FROM suspended WHERE user_id=?',uid))return res.end();presence.set(uid,now());res.write(': heartbeat\n\n');},15000);
  res.on('close',()=>{clearInterval(ping);group.delete(s);if(!group.size)streams.delete(uid);});
  return;
 }
 if(method==='GET'&&p==='/api/state')return json(res,state(u,cookie(req)));
 if(method==='POST'&&p==='/api/logout'){
  const key=cookie(req);run('DELETE FROM sessions WHERE token=?',key);
  for(const s of streams.get(uid)||[])if(s.key===key)s.res.end();
  if(voice.get(uid)?.key===key)leaveVoice(uid);if(!streams.get(uid)?.size)presence.delete(uid);
  res.setHeader('Set-Cookie','drocsid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'+(secure?'; Secure':''));
  return json(res,{ok:true});
 }
 if(method==='PATCH'&&p==='/api/profile'){
  const b=await body(req);run('UPDATE users SET display_name=?,bio=? WHERE id=?',text(b.display_name,1,32,'Имя'),text(b.bio??'',0,160,'О себе'),uid);
  const related=all('SELECT DISTINCT m2.user_id FROM members m1 JOIN members m2 ON m1.server_id=m2.server_id WHERE m1.user_id=? UNION SELECT DISTINCT d2.user_id FROM dm_members d1 JOIN dm_members d2 ON d1.channel_id=d2.channel_id WHERE d1.user_id=?',uid,uid).map(x=>x.user_id);
  emit([uid,...related],'state');return json(res,{ok:true});
 }
 if(method==='POST'&&p==='/api/servers'){
  const b=await body(req),name=text(b.name,2,40,'Название');
  if(get('SELECT count(*) AS n FROM servers WHERE owner_id=?',uid).n>=30)fail(400,'Лимит серверов достигнут');
  const sid=tx(()=>{const s=Number(run('INSERT INTO servers(name,owner_id,invite,color) VALUES(?,?,?,?)',name,uid,randomBytes(12).toString('hex'),color()).lastInsertRowid);run('INSERT INTO members VALUES(?,?)',s,uid);run("INSERT INTO channels(server_id,name,kind) VALUES(?,?,'text'),(?,?,'voice')",s,'основной',s,'Гостиная');return s;});
  emit([uid],'state');return json(res,{id:sid},201);
 }
 if(method==='POST'&&p==='/api/join'){
  const b=await body(req),code=text(b.code,1,200,'Код').split(/[/?#]/).filter(Boolean).at(-1);
  const s=get('SELECT id FROM servers WHERE invite=?',code);if(!s)fail(404,'Приглашение не найдено');
  if(get('SELECT 1 FROM bans WHERE server_id=? AND user_id=?',s.id,uid))fail(403,'Доступ к серверу закрыт');if(!get('SELECT 1 FROM members WHERE server_id=? AND user_id=?',s.id,uid)&&(get('SELECT count(*) AS n FROM members WHERE server_id=?',s.id).n>=200||get('SELECT count(*) AS n FROM members WHERE user_id=?',uid).n>=100))fail(403,'Лимит участников или серверов');run('INSERT OR IGNORE INTO members VALUES(?,?)',s.id,uid);emit(serverUsers(s.id),'state');return json(res,{id:s.id});
 }
 let m;
 if(p.startsWith('/api/admin/')){
 if(!platformAdmin(u))fail(403,'Нет прав администратора платформы');
 if(method==='GET'&&p==='/api/admin/overview'){
 const q=(url.searchParams.get('q')||'').slice(0,100),offset=Math.max(0,Math.min(100000,Number(url.searchParams.get('offset'))||0))|0;
 return json(res,{counts:Object.fromEntries(['users','servers','channels','messages','attachments','sessions'].map(t=>[t,get('SELECT count(*) AS n FROM '+t).n])),online:[...presence.keys()].filter(online).length,voice:voice.size,users:all('SELECT u.id,u.username,u.display_name,EXISTS(SELECT 1 FROM suspended s WHERE s.user_id=u.id) AS suspended FROM users u WHERE instr(fold(u.username),fold(?))>0 OR instr(fold(u.display_name),fold(?))>0 ORDER BY u.id DESC LIMIT 50 OFFSET ?',q,q,offset).map(x=>({...x,protected:platformAdmin(x)})),servers:all('SELECT s.id,s.name,s.owner_id,(SELECT count(*) FROM members m WHERE m.server_id=s.id) AS members FROM servers s WHERE instr(fold(s.name),fold(?))>0 ORDER BY s.id DESC LIMIT 50 OFFSET ?',q,offset),audit:all('SELECT * FROM audit ORDER BY id DESC LIMIT 50 OFFSET ?',offset)});
 }
 if((m=p.match(/^\/api\/admin\/users\/(\d+)\/sessions$/))&&method==='DELETE'){
 const target=id(m[1]),other=get('SELECT * FROM users WHERE id=?',target);if(!other||platformAdmin(other))fail(400,'Недопустимый аккаунт');
 tx(()=>{run('DELETE FROM sessions WHERE user_id=?',target);run('INSERT INTO audit(actor,action,target,created_at) VALUES(?,?,?,?)',uid,'revoke_sessions',target,now());});leaveVoice(target);for(const stream of streams.get(target)||[])stream.res.end();return json(res,{ok:true});
 }
 if((m=p.match(/^\/api\/admin\/servers\/(\d+)$/))&&method==='DELETE'){
 const sid=id(m[1]),s=get('SELECT * FROM servers WHERE id=?',sid),b=await body(req);if(!s)fail(404,'Сервер не найден');if(b.confirm!==s.name)fail(400,'Название не совпадает');
 const members=serverUsers(sid);for(const [member,v] of voice)if(get('SELECT 1 FROM channels WHERE id=? AND server_id=?',v.cid,sid)){leaveVoice(member);emit([member],'voice-kicked');}
 tx(()=>{run('DELETE FROM servers WHERE id=?',sid);run('INSERT INTO audit(actor,action,target,created_at) VALUES(?,?,?,?)',uid,'delete_server',sid,now());});emit(members,'state');return json(res,{ok:true});
 }
 if((m=p.match(/^\/api\/admin\/users\/(\d+)$/))&&method==='PATCH'){
 const target=id(m[1]),other=get('SELECT * FROM users WHERE id=?',target),b=await body(req);
 if(!other||platformAdmin(other)||target===uid||typeof b.suspended!=='boolean')fail(400,'Недопустимое действие');
 tx(()=>{if(b.suspended){run('INSERT OR IGNORE INTO suspended VALUES(?)',target);run('DELETE FROM sessions WHERE user_id=?',target);}else run('DELETE FROM suspended WHERE user_id=?',target);run('INSERT INTO audit(actor,action,target,created_at) VALUES(?,?,?,?)',uid,b.suspended?'suspend':'restore',target,now());});
 if(b.suspended){leaveVoice(target);for(const stream of streams.get(target)||[])stream.res.end();presence.delete(target);}return json(res,{ok:true});
 }
 fail(404,'Не найдено');
 }
 if((m=p.match(/^\/api\/servers\/(\d+)\/bans(?:\/(\d+))?$/))){
 const s=serverAccess(uid,id(m[1]),true);
 if(method==='GET'&&!m[2])return json(res,all('SELECT u.id,u.username,u.display_name FROM bans b JOIN users u ON u.id=b.user_id WHERE b.server_id=?',s.id));
 if(!m[2])fail(400,'Нужен участник');const target=id(m[2]);if(target===uid)fail(400,'Нельзя заблокировать владельца');
 if(method==='POST'){if(!get('SELECT 1 FROM members WHERE server_id=? AND user_id=?',s.id,target))fail(404,'Участник не найден');const v=voice.get(target);if(v&&get('SELECT 1 FROM channels WHERE id=? AND server_id=?',v.cid,s.id)){leaveVoice(target);emit([target],'voice-kicked');}tx(()=>{run('INSERT OR IGNORE INTO bans VALUES(?,?)',s.id,target);run('DELETE FROM moderators WHERE server_id=? AND user_id=?',s.id,target);run('DELETE FROM members WHERE server_id=? AND user_id=?',s.id,target);});emit([target,...serverUsers(s.id)],'state');return json(res,{ok:true});}
 if(method==='DELETE'){run('DELETE FROM bans WHERE server_id=? AND user_id=?',s.id,target);return json(res,{ok:true});}
 }
 if(method==='GET'&&p==='/api/friends')return json(res,all('SELECT u.id,u.username,u.display_name,u.color,f.accepted,f.sender FROM friends f JOIN users u ON u.id=CASE WHEN f.sender=? THEN f.recipient ELSE f.sender END WHERE f.sender=? OR f.recipient=?',uid,uid,uid));
 if(method==='POST'&&p==='/api/friends'){
 const b=await body(req),other=get('SELECT id FROM users WHERE username=?',text(b.username,3,24,'Логин'));if(!other||other.id===uid||get('SELECT 1 FROM suspended WHERE user_id=?',other.id))fail(404,'Пользователь не найден');
 if(get('SELECT 1 FROM friends WHERE sender=? AND recipient=?',other.id,uid))run('UPDATE friends SET accepted=1 WHERE sender=? AND recipient=?',other.id,uid);
 else{if(get('SELECT count(*) AS n FROM friends WHERE sender=?',uid).n>=200)fail(403,'Лимит заявок');run('INSERT OR IGNORE INTO friends(sender,recipient) VALUES(?,?)',uid,other.id);}
 emit([uid,other.id],'state');return json(res,{ok:true});
 }
 if((m=p.match(/^\/api\/friends\/(\d+)$/))&&method==='DELETE'){const other=id(m[1]);run('DELETE FROM friends WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)',uid,other,other,uid);emit([uid,other],'state');return json(res,{ok:true});}
 if((m=p.match(/^\/api\/servers\/(\d+)\/members\/(\d+)$/))&&['PATCH','DELETE'].includes(method)){
 const s=serverAccess(uid,id(m[1]),true),target=id(m[2]);if(target===uid||!get('SELECT 1 FROM members WHERE server_id=? AND user_id=?',s.id,target))fail(400,'Недопустимый участник');
 if(method==='PATCH'){const b=await body(req);if(typeof b.moderator!=='boolean')fail(400,'Неверная роль');if(b.moderator)run('INSERT OR IGNORE INTO moderators VALUES(?,?)',s.id,target);else run('DELETE FROM moderators WHERE server_id=? AND user_id=?',s.id,target);}
 else{const v=voice.get(target);if(v&&get('SELECT 1 FROM channels WHERE id=? AND server_id=?',v.cid,s.id)){leaveVoice(target);emit([target],'voice-kicked');}tx(()=>{run('DELETE FROM moderators WHERE server_id=? AND user_id=?',s.id,target);run('DELETE FROM members WHERE server_id=? AND user_id=?',s.id,target);});}
 emit([target,...serverUsers(s.id)],'state');return json(res,{ok:true});
 }
 if((m=p.match(/^\/api\/messages\/(\d+)\/attachment$/))&&method==='GET'){
 const {m:msg}=messageAccess(uid,id(m[1])),a=get('SELECT * FROM attachments WHERE message_id=?',msg.id);if(!a)fail(404,'Файл не найден');
 res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(a.name).replace(/['()*]/g,x=>'%'+x.charCodeAt(0).toString(16)),'Cache-Control':'private, no-store'});return res.end(Buffer.from(a.data));
 }
 if(method==='POST'&&p==='/api/password'){
 rate('password:'+uid,5,60000);const b=await body(req);if(!await verifyPassword(password(b.old),u.password))fail(403,'Неверный пароль');const newHash=await hashPassword(password(b.next));if(auth(req).password!==u.password)fail(409,'Пароль уже изменён');
 tx(()=>{run('UPDATE users SET password=? WHERE id=?',newHash,uid);run('DELETE FROM sessions WHERE user_id=? AND token<>?',uid,cookie(req));});if(voice.get(uid)&&voice.get(uid).key!==cookie(req))leaveVoice(uid);for(const s of streams.get(uid)||[])if(s.key!==cookie(req))s.res.end();return json(res,{ok:true});
 }
 if((m=p.match(/^\/api\/servers\/(\d+)$/))&&method==='PATCH'){
 const s=serverAccess(uid,id(m[1]),true),b=await body(req);
 run('UPDATE servers SET name=? WHERE id=?',text(b.name,2,40,'Название'),s.id);emit(serverUsers(s.id),'state');return json(res,{ok:true});
 }
 if((m=p.match(/^\/api\/channels\/(\d+)$/))&&method==='PATCH'){
 const c=channelAccess(uid,id(m[1]));if(!c.server_id)fail(403,'Нет прав');serverAccess(uid,c.server_id,true);
 const b=await body(req);let name=text(b.name,1,40,'Название');if(c.kind==='text')name=name.toLowerCase().replace(/\s+/g,'-');
 if(get('SELECT 1 FROM channels WHERE server_id=? AND name=? AND id<>?',c.server_id,name,c.id))fail(409,'Канал уже существует');
 run('UPDATE channels SET name=? WHERE id=?',name,c.id);emit(serverUsers(c.server_id),'state');return json(res,{ok:true});
 }
 if((m=p.match(/^\/api\/messages\/(\d+)\/(pin|save)$/))&&method==='POST'){
 const {m:msg,c}=messageAccess(uid,id(m[1]));
 if(m[2]==='pin'){if(c.server_id)serverAccess(uid,c.server_id,true);if(get('SELECT 1 FROM pins WHERE message_id=?',msg.id))run('DELETE FROM pins WHERE message_id=?',msg.id);else run('INSERT INTO pins VALUES(?)',msg.id);emit(channelUsers(c),'message',{channel_id:c.id,id:msg.id});}
 else{if(get('SELECT 1 FROM bookmarks WHERE user_id=? AND message_id=?',uid,msg.id))run('DELETE FROM bookmarks WHERE user_id=? AND message_id=?',uid,msg.id);else run('INSERT INTO bookmarks VALUES(?,?)',uid,msg.id);}
 return json(res,{ok:true});
 }
 if((m=p.match(/^\/api\/channels\/(\d+)\/(pins|saved)$/))&&method==='GET'){
 const c=channelAccess(uid,id(m[1]));
 const sql=m[2]==='pins'?'SELECT m.id,m.body,u.display_name FROM messages m JOIN pins p ON p.message_id=m.id JOIN users u ON u.id=m.author_id WHERE m.channel_id=? ORDER BY m.id DESC LIMIT 100':'SELECT m.id,m.body,u.display_name FROM messages m JOIN bookmarks p ON p.message_id=m.id JOIN users u ON u.id=m.author_id WHERE m.channel_id=? AND p.user_id=? ORDER BY m.id DESC LIMIT 100';
 return json(res,m[2]==='pins'?all(sql,c.id):all(sql,c.id,uid));
 }
 if((m=p.match(/^\/api\/servers\/(\d+)\/channels$/))&&method==='POST'){
  const s=serverAccess(uid,id(m[1]),true),b=await body(req),kind=b.kind;
  if(!['text','voice'].includes(kind))fail(400,'Неверный тип канала');
  let name=text(b.name,1,40,'Название');if(kind==='text')name=name.toLowerCase().replace(/\s+/g,'-');
  if(get('SELECT count(*) AS n FROM channels WHERE server_id=?',s.id).n>=100)fail(400,'Лимит каналов достигнут');
  if(get('SELECT 1 FROM channels WHERE server_id=? AND name=?',s.id,name))fail(409,'Канал уже существует');
  const cid=Number(run('INSERT INTO channels(server_id,name,kind) VALUES(?,?,?)',s.id,name,kind).lastInsertRowid);
  emit(serverUsers(s.id),'state');return json(res,{id:cid},201);
 }
 if((m=p.match(/^\/api\/servers\/(\d+)\/invite$/))&&method==='POST'){
  const s=serverAccess(uid,id(m[1]),true),invite=randomBytes(12).toString('hex');run('UPDATE servers SET invite=? WHERE id=?',invite,s.id);emit([uid],'state');return json(res,{invite});
 }
 if((m=p.match(/^\/api\/servers\/(\d+)\/leave$/))&&method==='POST'){
  const s=serverAccess(uid,id(m[1]));if(s.owner_id===uid)fail(400,'Владелец не может покинуть сервер');
  const v=voice.get(uid);if(v&&get('SELECT 1 FROM channels WHERE id=? AND server_id=?',v.cid,s.id))leaveVoice(uid);
  tx(()=>{run('DELETE FROM moderators WHERE server_id=? AND user_id=?',s.id,uid);run('DELETE FROM members WHERE server_id=? AND user_id=?',s.id,uid);});emit([uid,...serverUsers(s.id)],'state');return json(res,{ok:true});
 }
 if((m=p.match(/^\/api\/channels\/(\d+)$/))&&method==='DELETE'){
  const c=channelAccess(uid,id(m[1]));if(!c.server_id)fail(403,'Личные сообщения нельзя удалить целиком');serverAccess(uid,c.server_id,true);
  for(const [member,v] of voice)if(v.cid===c.id){leaveVoice(member);emit([member],'voice-kicked');}
  run('DELETE FROM channels WHERE id=?',c.id);emit(serverUsers(c.server_id),'state');return json(res,{ok:true});
 }
 if(method==='POST'&&p==='/api/dms'){
  const b=await body(req),name=text(b.username,3,24,'Логин');
  const other=get('SELECT id FROM users WHERE username=?',name);if(!other||other.id===uid||get('SELECT 1 FROM suspended WHERE user_id=?',other.id))fail(404,'Друг не найден');
  const key=[uid,other.id].sort((a,b)=>a-b).join(':');
  let c=get('SELECT id FROM channels WHERE dm_key=?',key);
  if(!c&&get('SELECT count(*) AS n FROM dm_members WHERE user_id=?',uid).n>=200)fail(403,'Лимит диалогов');
  if(!c)c={id:tx(()=>{const cid=Number(run("INSERT INTO channels(name,kind,dm_key) VALUES('dm','dm',?)",key).lastInsertRowid);run('INSERT INTO dm_members VALUES(?,?),(?,?)',cid,uid,cid,other.id);return cid;})};
  emit([uid,other.id],'state');return json(res,c);
 }
 if((m=p.match(/^\/api\/channels\/(\d+)\/messages$/))){
  const c=channelAccess(uid,id(m[1]));if(c.kind==='voice')fail(400,'Это голосовой канал');
  if(method==='GET'){
   const before=url.searchParams.has('before')?id(url.searchParams.get('before')):null;
   const q=url.searchParams.get('q');return json(res,rowsFor(c,uid,before,q?text(q,1,100,'Поиск'):null));
  }
  if(method==='POST'){
   rate('message:'+uid,35,10000);
   const b=await body(req),message=text(b.body,1,4000,'Сообщение');
   const target=b.reply_to==null?null:id(b.reply_to);
 if(target&&!get('SELECT 1 FROM messages WHERE id=? AND channel_id=?',target,c.id))fail(400,'Ответ вне канала');
 let file=null;
 if(b.attachment){const name=text(b.attachment.name,1,180,'Имя файла'),raw=b.attachment.data;if(typeof raw!=='string'||raw.length>2796204||!/^[A-Za-z0-9+/]*={0,2}$/.test(raw))fail(400,'Некорректный файл');const bytes=Buffer.from(raw,'base64');if(!bytes.length||bytes.length>2097152)fail(400,'Лимит файла 2 МБ');rate('attachment:'+uid,10,60000);if(get('SELECT coalesce(sum(length(a.data)),0) AS n FROM attachments a JOIN messages m ON m.id=a.message_id WHERE m.author_id=?',uid).n+bytes.length>104857600)fail(413,'Лимит вложений аккаунта 100 МиБ');file={name,bytes};}
 const mid=tx(()=>{const mid=Number(run('INSERT INTO messages(channel_id,author_id,body,created_at) VALUES(?,?,?,?)',c.id,uid,message,now()).lastInsertRowid);if(target)run('INSERT INTO replies VALUES(?,?)',mid,target);if(file)run('INSERT INTO attachments VALUES(?,?,?)',mid,file.name,file.bytes);return mid;});
   emit(channelUsers(c),'message',{channel_id:c.id,id:mid,kind:'create',author_id:uid});return json(res,{id:mid},201);
  }
 }
 if((m=p.match(/^\/api\/messages\/(\d+)$/))&&['PATCH','DELETE'].includes(method)){
  const {m:msg,c}=messageAccess(uid,id(m[1]));
  const owner=c.server_id&&(get('SELECT owner_id FROM servers WHERE id=?',c.server_id).owner_id===uid||get('SELECT 1 FROM moderators WHERE server_id=? AND user_id=?',c.server_id,uid));
  if(msg.author_id!==uid&&!(method==='DELETE'&&owner))fail(403,'Нет прав на сообщение');
  if(method==='PATCH'){const b=await body(req);run('UPDATE messages SET body=?,edited_at=? WHERE id=?',text(b.body,1,4000,'Сообщение'),now(),msg.id);}
  else run('DELETE FROM messages WHERE id=?',msg.id);
  emit(channelUsers(c),'message',{channel_id:c.id,id:msg.id,kind:method==='DELETE'?'delete':'change'});return json(res,{ok:true});
 }
 if((m=p.match(/^\/api\/messages\/(\d+)\/reaction$/))&&method==='POST'){
  const {m:msg,c}=messageAccess(uid,id(m[1])),b=await body(req),emoji=b.emoji;
  if(!['👍','❤️','😂','🔥','💀','🎉'].includes(emoji))fail(400,'Неизвестная реакция');
  if(get('SELECT 1 FROM reactions WHERE message_id=? AND user_id=? AND emoji=?',msg.id,uid,emoji))run('DELETE FROM reactions WHERE message_id=? AND user_id=? AND emoji=?',msg.id,uid,emoji);
  else run('INSERT INTO reactions VALUES(?,?,?)',msg.id,uid,emoji);
  emit(channelUsers(c),'message',{channel_id:c.id,id:msg.id});return json(res,{ok:true});
 }
 if((m=p.match(/^\/api\/channels\/(\d+)\/typing$/))&&method==='POST'){
  const c=channelAccess(uid,id(m[1]));if(c.kind==='voice')fail(400,'Неверный канал');
  rate('typing:'+uid,15,10000);emit(channelUsers(c).filter(x=>x!==uid),'typing',{channel_id:c.id,user_id:uid,name:u.display_name});return json(res,{ok:true});
 }
 if(method==='POST'&&p==='/api/voice/join'){
  const b=await body(req),c=channelAccess(uid,id(b.channel_id));if(c.kind!=='voice')fail(400,'Это не голосовой канал');
  const peers=voiceUsers(c.id).filter(x=>x.user_id!==uid);if(peers.length>=7)fail(400,'Голосовой канал заполнен (8 участников)');
  if(voice.get(uid)&&voice.get(uid).key!==cookie(req)){emit([uid],'voice-kicked',{},voice.get(uid).key);}leaveVoice(uid);voice.set(uid,{cid:c.id,key:cookie(req),muted:false,sharing:false,until:now()+45000});emit(channelUsers(c),'voice',{channel_id:c.id});return json(res,{peers});
 }
 if(method==='POST'&&p==='/api/voice/leave'){if(voice.get(uid)?.key===cookie(req))leaveVoice(uid);return json(res,{ok:true});}
 if(method==='POST'&&p==='/api/voice/heartbeat'){
  const b=await body(req),v=voice.get(uid);if(!v||v.key!==cookie(req)||v.until<now()||v.cid!==id(b.channel_id))fail(409,'Голосовое соединение потеряно');
  const c=channelAccess(uid,v.cid);v.until=now()+45000;
  let changed=false;for(const k of ['muted','sharing'])if(typeof b[k]==='boolean'&&b[k]!==v[k]){v[k]=b[k];changed=true;}if(changed)emit(channelUsers(c),'voice',{channel_id:c.id});
  return json(res,{ok:true});
 }
 if(method==='POST'&&p==='/api/voice/signal'){
  const b=await body(req),target=id(b.to),v=voice.get(uid),other=voice.get(target);
  if(!v||v.key!==cookie(req)||!other||v.cid!==other.cid||v.until<now()||other.until<now()||uid===target)fail(403,'Нет общего голосового канала');
  channelAccess(uid,v.cid);channelAccess(target,v.cid);
  if(!['offer','answer','ice'].includes(b.type)||!b.signal||typeof b.signal!=='object')fail(400,'Неверный сигнал');
  if(JSON.stringify(b.signal).length>24576)fail(400,'Слишком большой сигнал');
  if(b.type==='ice'?typeof b.signal.candidate!=='string':b.signal.type!==b.type||typeof b.signal.sdp!=='string')fail(400,'Неверный формат сигнала');
  emit([target],'signal',{from:uid,channel_id:v.cid,type:b.type,signal:b.signal},other.key);return json(res,{ok:true});
 }
 fail(404,'Не найдено');
 }catch(e){if(!e.status)console.error(e);if(!res.headersSent)json(res,{error:e.status?e.message:'Внутренняя ошибка'},e.status||500);else res.end();}
});
const dummySalt=randomBytes(16).toString('hex');const dummyHash=dummySalt+':'+scryptSync('not-a-real-password',dummySalt,64).toString('hex');
setInterval(()=>{const t=now();for(const [uid,v] of voice)if(v.until<t)leaveVoice(uid);for(const [uid,last] of presence)if(last<t-90000)presence.delete(uid);for(const [key,v] of limits)if(v.until<t)limits.delete(key);run('DELETE FROM sessions WHERE expires<?',t);},15000).unref();
app.maxHeadersCount=100;
app.listen(port,host,()=>console.log('Drocsid: http://'+host+':'+app.address().port));
function shutdown(){for(const group of streams.values())for(const s of group)s.res.end();app.close(()=>{db.close();process.exit(0);});setTimeout(()=>process.exit(1),5000).unref();}
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
