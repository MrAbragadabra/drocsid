import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';

test('registration, access control, messages, reactions, DMs and voice', {timeout:30000}, async t=>{
 const dir=await mkdtemp(join(tmpdir(),'drocsid-test-'));
 const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'0',HOST:'127.0.0.1',DB_PATH:join(dir,'test.sqlite'),SECURE_COOKIE:'0',PUBLIC_ORIGIN:'',REGISTRATION:'open'},stdio:['ignore','pipe','pipe']});
 let output='';
 child.stderr.on('data',x=>output+=x);
 t.after(async()=>{if(child.exitCode===null&&child.signalCode===null){const done=once(child,'exit');child.kill();await done;}await rm(dir,{recursive:true,force:true});});
 const base=await new Promise((resolve,reject)=>{
  let buffer='';const timer=setTimeout(()=>reject(Error('Startup timeout: '+output)),7000);
  child.stdout.on('data',chunk=>{buffer+=chunk;const match=buffer.match(/Drocsid: (http:\/\/127\.0\.0\.1:\d+)/);if(match){clearTimeout(timer);resolve(match[1]);}});
  child.once('error',e=>{clearTimeout(timer);reject(e);});child.once('exit',code=>{clearTimeout(timer);reject(Error('Server exited: '+code+' '+output));});
 });
 async function req(path,{method='GET',cookie,body,headers={}}={}){
  const res=await fetch(base+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(method==='GET'?{}:{'X-Drocsid':'1','Content-Type':'application/json'}),...headers},body:body===undefined?undefined:JSON.stringify(body)});
  return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};
 }
 async function post(path,body,cookie){return req('/api'+path,{method:'POST',body,cookie});}
 assert.equal((await req('/health')).status,200);
 assert.equal((await req('/api/state')).status,401);
 const bad=await req('/api/register',{method:'POST',headers:{Origin:'https://evil.example'},body:{username:'bad',password:'password123'}});
 assert.equal(bad.status,403);
 const alice=await post('/register',{username:'alice',password:'password123',display_name:'Алиса'});
 const bob=await post('/register',{username:'bob',password:'password123',display_name:'Боб'});
 const mallory=await post('/register',{username:'mallory',password:'password123'});
 assert.equal(alice.status,200);assert.equal(bob.status,200);assert.ok(alice.cookie);
 assert.equal((await post('/login',{username:'alice',password:'wrong-password'})).status,401);
 assert.equal((await post('/register',{username:'alice',password:'password123'})).status,409);
 const server=await post('/servers',{name:'Тестовый сервер'},alice.cookie);assert.equal(server.status,201);
 const astate=(await req('/api/state',{cookie:alice.cookie})).data;
 const s=astate.servers.find(x=>x.id===server.data.id);
 assert.ok(s.invite);
 const text=s.channels.find(x=>x.kind==='text'),voice=s.channels.find(x=>x.kind==='voice');
 assert.equal((await req('/api/channels/'+text.id+'/messages',{cookie:bob.cookie})).status,404);
 assert.equal((await post('/join',{code:s.invite},bob.cookie)).status,200);
 const bs=(await req('/api/state',{cookie:bob.cookie})).data;assert.equal(bs.servers[0].invite,null);
 assert.equal((await post('/servers/'+s.id+'/channels',{name:'private',kind:'text'},bob.cookie)).status,403);
 const made=await post('/servers/'+s.id+'/channels',{name:'extra',kind:'text'},alice.cookie);assert.equal(made.status,201);
 const ac=new AbortController();t.after(()=>ac.abort());
 const events=await fetch(base+'/api/events',{headers:{Cookie:bob.cookie},signal:ac.signal});
 assert.equal(events.status,200);
 const reader=events.body.getReader(),decoder=new TextDecoder();
 let eventText=decoder.decode((await reader.read()).value);
 assert.ok(eventText.includes('event: ready'));
 const message=await post('/channels/'+text.id+'/messages',{body:'ПРИВЕТ <script>alert(1)</script>'},alice.cookie);assert.equal(message.status,201);
 while(!eventText.includes('event: message')){const chunk=await reader.read();assert.equal(chunk.done,false);eventText+=decoder.decode(chunk.value);}
 await reader.cancel();
 const mid=message.data.id;
 const history=await req('/api/channels/'+text.id+'/messages?q='+encodeURIComponent('привет'),{cookie:bob.cookie});
 assert.equal(history.data.length,1);assert.equal(history.data[0].body,'ПРИВЕТ <script>alert(1)</script>');
 assert.equal((await req('/api/messages/'+mid,{method:'PATCH',cookie:bob.cookie,body:{body:'hack'}})).status,403);
 assert.equal((await req('/api/messages/'+mid,{method:'PATCH',cookie:alice.cookie,body:{body:'Изменено'}})).status,200);
 assert.equal((await post('/messages/'+mid+'/reaction',{emoji:'👍'},bob.cookie)).status,200);
 const reacted=(await req('/api/channels/'+text.id+'/messages',{cookie:bob.cookie})).data[0];
 assert.equal(reacted.body,'Изменено');assert.ok(reacted.edited_at);assert.equal(reacted.reactions[0].mine,1);
 assert.equal((await post('/messages/'+mid+'/reaction',{emoji:'👍'},bob.cookie)).status,200);
 assert.equal((await req('/api/channels/'+text.id+'/messages',{cookie:mallory.cookie})).status,404);
 const dm=await post('/dms',{username:'bob'},alice.cookie);assert.equal(dm.status,200);
 assert.equal((await post('/channels/'+dm.data.id+'/messages',{body:'secret'},alice.cookie)).status,201);
 assert.equal((await req('/api/channels/'+dm.data.id+'/messages',{cookie:bob.cookie})).data[0].body,'secret');
 assert.equal((await req('/api/channels/'+dm.data.id+'/messages',{cookie:mallory.cookie})).status,404);
 assert.equal((await post('/voice/join',{channel_id:voice.id},mallory.cookie)).status,404);
 assert.equal((await post('/voice/join',{channel_id:voice.id},alice.cookie)).status,200);
 const v=await post('/voice/join',{channel_id:voice.id},bob.cookie);assert.equal(v.data.peers[0].user_id,alice.data.me.id);
 assert.equal((await post('/voice/signal',{to:mallory.data.me.id,type:'offer',signal:{sdp:'test'}},alice.cookie)).status,403);
 assert.equal((await post('/voice/heartbeat',{channel_id:voice.id,muted:true},bob.cookie)).status,200);
 assert.equal((await post('/voice/leave',{},bob.cookie)).status,200);
 assert.equal((await req('/api/messages/'+mid,{method:'DELETE',cookie:alice.cookie})).status,200);
 assert.equal((await post('/logout',{},alice.cookie)).status,200);
 assert.equal((await req('/api/state',{cookie:alice.cookie})).status,401);
});
