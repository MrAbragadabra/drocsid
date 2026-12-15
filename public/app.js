(function frontend(){
'use strict';
const $=s=>document.querySelector(s);
const painted=new WeakMap();
function paint(el,html){if(painted.get(el)===html)return false;el.innerHTML=html;painted.set(el,html);return true;}
function patchHistory(el,html){if(painted.get(el)===html)return false;const t=document.createElement('template');t.innerHTML=html;const key=n=>n.dataset.message?'m:'+n.dataset.message:n.className+':'+n.textContent;const prior=new Map([...el.children].map(n=>[key(n),n]));let cursor=el.firstElementChild;for(const next of [...t.content.children]){const k=key(next),old=prior.get(k),node=old&&old.isEqualNode(next)?old:next;if(old&&node!==old){if(cursor===old)cursor=old.nextElementSibling;old.remove();}prior.delete(k);if(node===cursor)cursor=cursor.nextElementSibling;else el.insertBefore(node,cursor);}for(const n of prior.values())n.remove();painted.set(el,html);return true;}
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
function animateIn(el){if(!reduceMotion.matches&&el?.animate)el.animate([{opacity:.55,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:170,easing:'cubic-bezier(.2,.8,.2,1)'});}
const prefs={get(k){try{return localStorage.getItem(k);}catch{return null;}},set(k,v){try{localStorage.setItem(k,v);}catch{}}};
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const icons={logo:'<path d="M5 5h10a5 5 0 0 1 5 5v4a5 5 0 0 1-5 5h-3l-5 3v-3H5a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z"/><path d="M8 12h.01M12 12h.01M16 12h.01" stroke-width="3"/>',plus:'<path d="M12 5v14M5 12h14"/>',hash:'<path d="M5 9h15M4 15h15M10 3 6 21M18 3l-4 18"/>',voice:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 0 1 0 6M19 5a9 9 0 0 1 0 14"/>',users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 4a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-4"/><circle cx="9" cy="8" r="4"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="m12 2 2 3 3 1 3-1 2 4-2 3v3l1 3-4 2-3-2h-3l-3 2-4-2 1-3v-3L2 9l2-4 3 1 3-1z"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',send:'<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>',chevron:'<path d="m6 9 6 6 6-6"/>',logout:'<path d="M10 17l5-5-5-5M15 12H3M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>',mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6"/>',micOff:'<path d="M3 3l18 18M9 9v3a3 3 0 0 0 5 2M9 5a3 3 0 0 1 6 0v5M5 10v2a7 7 0 0 0 12 5M19 10v2M12 19v3"/>',phone:'<path d="M3 15v-3c5-5 13-5 18 0v3l-5 1-1-3H9l-1 3z"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',edit:'<path d="m14 5 5 5M4 20l5-1L21 7l-4-4L5 15z"/>',trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',smile:'<circle cx="12" cy="12" r="9"/><path d="M8 14q4 5 8 0M9 9h.01M15 9h.01" />',link:'<path d="M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2M14 11a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2"/>',inbox:'<path d="M3 4h18l2 12v4H1v-4zM1 15h7l2 3h4l2-3h7"/>',headphones:'<path d="M3 14v-2a9 9 0 0 1 18 0v2M3 14h4v7H5a2 2 0 0 1-2-2zM21 14h-4v7h2a2 2 0 0 0 2-2z"/>',check:'<path d="m5 12 4 4L19 6"/>',arrow:'<path d="m9 18 6-6-6-6"/>'};
Object.assign(icons,{
send:'<path d="M12 19V5m-6 6 6-6 6 6" stroke-width="2.2"/>',
reply:'<path d="m9 6-6 6 6 6M3 12h10a7 7 0 0 1 7 7"/>',
pin:'<path d="m15 3 6 6-3 1-3 5v2l-8-8h2l5-3 1-3ZM11 13l-7 7"/>',
bookmark:'<path d="M6 4h12v17l-6-4-6 4z"/>',
saved:'<path d="M6 4h12v17l-6-4-6 4z" fill="currentColor" stroke="none"/>',
more:'<circle cx="5" cy="12" r="1.25" fill="currentColor"/><circle cx="12" cy="12" r="1.25" fill="currentColor"/><circle cx="19" cy="12" r="1.25" fill="currentColor"/>',
screen:'<rect x="3" y="4" width="18" height="13" rx="3"/><path d="M8 21h8m-4-4v4"/>',
stop:'<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
paperclip:'<path d="m8 13 6-6a2.8 2.8 0 0 1 4 4l-8 8a4.6 4.6 0 0 1-6.5-6.5l9-9"/>',
download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
crown:'<path d="m3 7 5 4 4-7 4 7 5-4-2 12H5z"/>',
grid:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
moon:'<path d="M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>'
});
const iconCache=new Map();
const ic=(name,size=20)=>{const key=name+":"+size;if(!iconCache.has(key))iconCache.set(key,`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||""}</svg>`);return iconCache.get(key);};
const av=(u,size='',dot=false)=>`<span class="avatar ${size}" style="--av:${/^#[0-9a-f]{6}$/i.test(u?.color||'')?u.color:'#7769e9'}">${esc((u?.display_name||u?.name||'?').slice(0,2).toUpperCase())}${dot?`<i class="presence ${u.online?'online':''}"></i>`:''}</span>`;
const button=(name,label,attrs='')=>`<button type="button" class="icon-btn" title="${esc(label)}" aria-label="${esc(label)}" ${attrs}>${ic(name)}</button>`;
let state=null, selectedServer=null, selectedChannel=null, messages=[], query='', loading=false, older=true, requestNo=0, events=null, authMode='login', muted=false, voiceId=null, localStream=null, peers=new Map(), earlyIce=new Map(), signalQueues=new Map(), voiceBusy=false, deferredSignals=[], lastTyping=0, typingTimer=null, refreshTimer=null, pollTimer=null, typingUsers=new Map(), lastStateRequest=0;
let messageRefresh=null, replyTo=null, screenStream=null, mixContext=null, mixTrack=null, screenBusy=false, adminTab='overview', adminQ='', adminOffset=0, adminRequest=0; const notifications=()=>prefs.get('drocsid-notify')==='1';
let historyRequest=null,localPreview=null,authEpoch=0;const sending=new Set();const drafts=new Map(), unread=new Set(), reactions=['👍','❤️','😂','🔥','💀','🎉'];
const me=()=>state?.me;
const server=()=>state?.servers.find(s=>s.id===selectedServer);
const current=()=>server()?.channels.find(c=>c.id===selectedChannel)||state?.dms.find(c=>c.id===selectedChannel&&!selectedServer);
const channelName=()=>current()?.display_name||current()?.name||'';
const timeFormat=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'}),dayFormat=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'});const when=t=>timeFormat.format(t),day=t=>dayFormat.format(t);
async function api(path,method='GET',data,signal){
 const res=await fetch('/api'+path,{method,headers:method==='GET'?{}:{'Content-Type':'application/json','X-Drocsid':'1'},body:data===undefined?undefined:JSON.stringify(data),credentials:'same-origin',signal});
 const payload=await res.json();
 if(!res.ok){const e=new Error(payload.error||'Ошибка запроса');e.status=res.status;throw e;}return payload;
}
function toast(message,error=false){const node=document.createElement('div');node.className='toast'+(error?' error':'');node.setAttribute('role',error?'alert':'status');node.innerHTML=ic(error?'close':'check',18)+'<span></span>';node.lastElementChild.textContent=message;const list=$('#toasts');while(list.children.length>=3)list.firstElementChild.remove();list.append(node);setTimeout(()=>node.remove(),4000);}
function guard(fn){return async(...args)=>{try{return await fn(...args);}catch(e){if(e.name==='AbortError')return;if(e.status===401&&state)showAuth();else toast(e.message||'Что-то пошло не так',true);}};}
function showAuth(){authEpoch++;historyRequest?.controller.abort();historyRequest=null;sending.clear();clearTimeout(messageRefresh);adminRequest++;$('#admin-page').hidden=true;if($('#dialog').open)$('#dialog').close();if(events){events.close();events=null;}clearInterval(pollTimer);clearTimeout(refreshTimer);stopVoiceLocal();lastStateRequest++;state=null;selectedServer=null;selectedChannel=null;messages=[];drafts.clear();unread.clear();$('#workspace').hidden=true;$('#auth').hidden=false;renderAuth();}
function renderAuth(){
 $('#auth-title').textContent=authMode==='login'?'С возвращением!':'Добро пожаловать.';
 $('#auth-sub').textContent=authMode==='login'?'Рады снова видеть тебя в Drocsid.':'Твой уголок интернета начинается здесь.';
 $('#display-field').hidden=authMode==='login';
 $('#auth-display').required=authMode!=='login';
 $('#auth-submit').textContent=authMode==='login'?'Войти':'Создать аккаунт';
 $('#auth-switch').textContent=authMode==='login'?'Создать аккаунт':'Уже есть аккаунт? Войти';
 $('#auth-pass').autocomplete=authMode==='login'?'current-password':'new-password';
 $('#auth-error').textContent='';
}
$('#auth-switch').onclick=()=>{authMode=authMode==='login'?'register':'login';renderAuth();};
$('#auth-form').onsubmit=async e=>{e.preventDefault();const btn=$('#auth-submit');btn.disabled=true;$('#auth-error').textContent='';
 try{await api('/'+authMode,'POST',{username:$('#auth-user').value,password:$('#auth-pass').value,display_name:$('#auth-display').value});$('#auth-pass').value='';await enter();}
 catch(e){$('#auth-error').textContent=e.message;}finally{btn.disabled=false;}};
async function enter(){const next=await api('/state');state=next;selectedServer=null;selectedChannel=null;$('#auth').hidden=true;$('#workspace').hidden=false;renderLayout();connectEvents();clearInterval(pollTimer);let pollTick=0;pollTimer=setInterval(guard(async()=>{await refreshState();if(selectedChannel&&!query&&(events?.readyState!==1||++pollTick%4===0))await loadMessages({quiet:true});}),15000);}
async function refreshState(){
 const stamp=++lastStateRequest;const next=await api('/state');if(stamp!==lastStateRequest||!state)return;state=next;
 if(voiceId&&state.voice!==voiceId){stopVoiceLocal();toast('Голосовое соединение завершено');}
 if(selectedServer&&!server()){select(null,null);return;}
 if(selectedChannel&&!current()){select(selectedServer,server()?.channels.find(c=>c.kind==='text')?.id||null);return;}
 if(voiceId){const actual=serverVoice(voiceId)?.voice||[];for(const uid of peers.keys())if(!actual.some(x=>x.user_id===uid))closePeer(uid);}
 renderLayout(false);if(!current())renderMain();
}
function connectEvents(){if(events)events.close();events=new EventSource('/api/events');
 events.onopen=()=>{$('#connection')?.classList.add('connected');};
 events.onerror=()=>{$('#connection')?.classList.remove('connected');};
 events.addEventListener('ready',guard(async()=>{await refreshState();if(selectedChannel)await loadMessages({quiet:true});}));
 const schedule=()=>{clearTimeout(refreshTimer);refreshTimer=setTimeout(guard(refreshState),120);};
 events.addEventListener('state',schedule);events.addEventListener('voice',schedule);
 events.addEventListener('message',e=>{const x=JSON.parse(e.data);if(x.channel_id===selectedChannel&&!query){if(x.kind==='delete'){messages=messages.filter(m=>m.id!==x.id);renderMessages();}clearTimeout(messageRefresh);messageRefresh=setTimeout(guard(()=>loadMessages({quiet:true})),90);}else if(x.channel_id!==selectedChannel&&x.kind==='create'&&x.author_id!==me()?.id){unread.add(x.channel_id);if(document.hidden&&notifications()&&window.Notification?.permission==='granted'){try{new Notification('Drocsid',{body:'Новое сообщение',tag:'channel-'+x.channel_id});}catch{}}renderSidebar();renderRail();}});
 events.addEventListener('typing',e=>{const x=JSON.parse(e.data);if(x.channel_id!==selectedChannel)return;typingUsers.set(x.user_id,{name:x.name,until:Date.now()+3500});renderTyping();});
 events.addEventListener('signal',e=>{const x=JSON.parse(e.data);if(voiceBusy&&!voiceId){deferredSignals.push(x);return;}queueSignal(x);});
 events.addEventListener('voice-kicked',()=>{stopVoiceLocal();renderLayout();});
}
function renderLayout(full=true){if(!state)return;renderRail();renderSidebar();renderHeader();renderMembers();renderVoiceBar();if(full&&current()?.kind!=='voice')renderMain();}
function renderRail(){
 paint($('#rail'),`<button class="server-icon home ${!selectedServer?'selected':''}" data-home title="Личные сообщения" aria-label="Личные сообщения">${ic('logo',26)}</button><div class="rail-line"></div><div class="rail-servers">${state.servers.map(s=>`<button class="server-icon ${s.id===selectedServer?'selected':''} ${s.channels.some(c=>unread.has(c.id))?'unread':''}" data-server="${s.id}" style="--server:${esc(s.color)}" title="${esc(s.name)}" aria-label="${esc(s.name)}">${esc(s.name.slice(0,2).toUpperCase())}</button>`).join('')}</div><button class="server-icon add" data-action="create-server" title="Создать сервер" aria-label="Создать сервер">${ic('plus',25)}</button><button class="server-icon add join" data-action="join-server" title="Присоединиться" aria-label="Присоединиться">${ic('link',22)}</button><div class="rail-foot">D.</div>`);
}
function renderSidebar(){
 const s=server(), own=s?.owner_id===me().id;
 paint($('#side-title'),s?`<button class="side-title-btn" data-action="server-menu"><strong>${esc(s.name)}</strong>${ic('chevron',17)}</button>`:`<span class="brand-small">${ic('logo',19)} Drocsid<span class="version">0.6</span></span>`);
 if(s){
 const item=c=>`<div class="channel-row ${c.id===selectedChannel?'active':''} ${unread.has(c.id)?'unread-channel':''}"><button data-channel="${c.id}" class="channel-btn">${ic(c.kind==='voice'?'voice':'hash',19)}<span>${esc(c.name)}</span>${c.kind==='voice'&&c.voice.length?`<small>${c.voice.length}/8</small>`:''}</button>${own?`<button class="mini-btn channel-delete" data-delete-channel="${c.id}" title="Удалить канал" aria-label="Удалить канал">${ic('trash',14)}</button>`:''}</div>`;
 const voiceList=c=>c.voice.map(v=>{const u=s.members.find(x=>x.id===v.user_id);return u?`<div class="voice-member">${av(u,'tiny')}<span>${esc(u.display_name)}</span>${v.muted?ic('micOff',14):''}</div>`:'';}).join('');
 paint($('#side-content'),`<div class="channel-section"><div class="section-label">ТЕКСТОВЫЕ КАНАЛЫ ${own?button('plus','Создать текстовый канал','data-create-channel="text"'):''}</div>${s.channels.filter(c=>c.kind==='text').map(item).join('')||'<p class="side-hint">Нет каналов</p>'}</div><div class="channel-section"><div class="section-label">ГОЛОСОВЫЕ КАНАЛЫ ${own?button('plus','Создать голосовой канал','data-create-channel="voice"'):''}</div>${s.channels.filter(c=>c.kind==='voice').map(c=>item(c)+voiceList(c)).join('')||'<p class="side-hint">Нет каналов</p>'}</div>`);
 }else{
 paint($('#side-content'),`<div class="channel-section"><button class="channel-btn home-link ${!selectedChannel?'active':''}" data-home>${ic('users')}<span>Друзья</span></button><button class="channel-btn" data-action="friends">${ic('users')}<span>Заявки и друзья</span></button><div class="section-label">ЛИЧНЫЕ СООБЩЕНИЯ ${button('plus','Начать диалог','data-action="new-dm"')}</div>${state.dms.map(c=>`<button class="channel-btn dm-row ${selectedChannel===c.id?'active':''} ${unread.has(c.id)?'unread-channel':''}" data-channel="${c.id}">${av(c,'small',true)}<span>${esc(c.display_name)}</span></button>`).join('')||'<p class="side-hint">Здесь появятся твои диалоги.</p>'}</div>`);
 }
 paint($('#account'),`${av({...me(),online:true},'small',true)}<button class="account-name" data-action="profile"><strong>${esc(me().display_name)}</strong><small>@${esc(me().username)}</small></button>${button('settings','Настройки профиля','data-action="profile"')}${button('logout','Выйти','data-action="logout"')}`);
}
function renderHeader(){const c=current();const old=$('#search-form input');const preserve=old&&document.activeElement===old;const oldValue=preserve?old.value:null;const start=preserve?old.selectionStart:0;const end=preserve?old.selectionEnd:0;
 const changed=paint($('#header'),`${button('menu','Каналы','data-action="toggle-nav"')}<span class="header-symbol">${ic(c?.kind==='voice'?'voice':c?.peer_id?'users':c?'hash':'users',23)}</span><strong>${esc(c?channelName():selectedServer?server()?.name:'Друзья')}</strong><span class="header-separator"></span><span class="header-description">${c?.kind==='voice'?'Голосовой канал':c?.peer_id?'Личная переписка':c?'Текстовый канал':'Твоё пространство'}</span><div class="header-right">${c&&c.kind!=='voice'?`${button('pin','Закреплённые','data-action="pins"')}${button('bookmark','Избранное','data-action="saved"')}`:''}${c?.kind&&server()?.owner_id===me().id?button('edit','Переименовать канал','data-action="rename-channel"'):''}${c&&c.kind!=='voice'?`<form id="search-form" class="search-box">${ic('search',16)}<input name="q" maxlength="100" placeholder="Поиск" aria-label="Поиск сообщений" value="${esc(query)}">${query?button('close','Сбросить поиск','data-action="clear-search"'):''}</form>`:''}${selectedServer?button('users','Участники','data-action="toggle-members"'):''}${c&&c.kind!=='voice'?button('search','Поиск','data-action="mobile-search"'):''}${button('more','Действия канала','data-action="channel-tools"')}<span id="connection" class="connection ${events?.readyState===1?'connected':''}" title="Соединение с сервером"></span></div>`);
 const f=$('#search-form');if(f){if(preserve&&changed){f.elements.q.value=oldValue;f.elements.q.focus();f.elements.q.setSelectionRange(start,end);}f.onsubmit=guard(async e=>{e.preventDefault();query=f.elements.q.value.trim();messages=[];renderHeader();await loadMessages();});}
}
function renderMembers(){const s=server();$('#members').hidden=!s;if(!s)return;
 const groups=[['В СЕТИ',s.members.filter(x=>x.online)],['НЕ В СЕТИ',s.members.filter(x=>!x.online)]];
 paint($('#members'),groups.map(([label,users])=>`<div class="member-group"><div class="section-label">${label} — ${users.length}</div>${users.map(u=>`<button class="member ${u.online?'':'offline'}" data-user="${u.id}">${av(u,'small',true)}<span><strong>${esc(u.display_name)}${u.id===s.owner_id?'<i class="owner-mark" title="Владелец">'+ic('crown',13)+'</i>':''}</strong><small>${u.bio?esc(u.bio):'@'+esc(u.username)}</small></span></button>`).join('')}</div>`).join(''));
}
function saveDraft(){if(selectedChannel&&$('#composer-input'))drafts.set(selectedChannel,$('#composer-input').value);}
function select(sid,cid){if(sid===selectedServer&&cid===selectedChannel){$('#workspace').classList.remove('nav-open','members-open');return;}historyRequest?.controller.abort();historyRequest=null;clearTimeout(messageRefresh);replyTo=null;saveDraft();selectedServer=sid;selectedChannel=cid;query='';messages=[];loading=false;older=true;requestNo++;typingUsers.clear();unread.delete(cid);$('#workspace').classList.remove('nav-open','members-open','search-open');renderLayout();animateIn($('#main'));if(cid&&current()?.kind!=='voice')guard(loadMessages)();}
function renderMain(){
 const c=current();
 if(!c){
 paint($('#main'),selectedServer?`<div class="home-empty"><div class="big-symbol">${ic('hash',44)}</div><h1>Пока тихо.</h1><p>Выбери канал слева, чтобы начать общение.</p></div>`:`<div class="friends-page"><div class="friends-top"><div><div class="eyebrow">ЛИЧНОЕ ПРОСТРАНСТВО</div><h1>Твои друзья</h1><p>Люди, с которыми приятно зависать.</p></div><button class="primary" data-action="new-dm">${ic('plus',18)} Начать диалог</button></div><div class="friend-list">${state.dms.map(d=>`<button data-channel="${d.id}" class="friend">${av(d,'large',true)}<span><strong>${esc(d.display_name)}</strong><small>@${esc(d.username)}</small></span><i>${ic('arrow')}</i></button>`).join('')||`<div class="empty-art"><div class="big-symbol">${ic('logo',54)}</div><h2>Здесь пока никого нет</h2><p>Создай свой сервер или начни диалог по логину друга.</p><div class="button-row"><button class="primary" data-action="create-server">Создать сервер</button><button class="secondary" data-action="join-server">Есть приглашение</button></div></div>`}</div></div>`);
 return;
 }
 if(c.kind==='voice'){renderVoiceMain();renderScreens();return;}
 painted.delete($('#main'));$('#main').innerHTML=`<div id="chat-scroll" class="chat-scroll"><div id="chat-history" class="chat-history"></div></div><div class="compose-area"><div id="typing" class="typing"></div><div id="reply-preview" class="reply-preview" hidden></div><form id="composer" class="composer"><button type="button" class="composer-plus attach-control" data-action="attach" title="Вложение" aria-label="Вложение">${ic('paperclip',21)}</button><input id="attachment" type="file" hidden><button type="button" class="composer-plus" data-action="insert-emoji" title="Эмодзи">${ic('smile',22)}</button><textarea id="composer-input" rows="1" maxlength="4000" placeholder="${esc('Написать '+(c.peer_id?c.display_name:'#'+c.name))}" aria-label="Сообщение"></textarea><button type="submit" class="send-btn" title="Отправить" aria-label="Отправить">${ic('send',21)}</button></form><div id="file-chip" class="file-chip" hidden></div><div class="compose-hint">Enter — отправить · Shift + Enter — новая строка</div></div>`;
 const input=$('#composer-input'),attachmentInput=$('#attachment'),send=$('.send-btn');input.value=drafts.get(c.id)||'';
 const updateFile=()=>{const file=attachmentInput.files[0],chip=$('#file-chip');chip.hidden=!file;if(file)chip.innerHTML=ic('paperclip',16)+'<span>'+esc(file.name)+' · '+Math.ceil(file.size/1024)+' КиБ</span>'+button('close','Убрать файл','data-action="clear-file"');};
 attachmentInput.onchange=updateFile;send.disabled=sending.has(c.id);
 let sizeFrame=0;const resize=()=>{cancelAnimationFrame(sizeFrame);sizeFrame=requestAnimationFrame(()=>{if(!input.isConnected)return;input.style.height='auto';input.style.height=Math.min(input.scrollHeight,140)+'px';});};resize();
 input.oninput=()=>{drafts.set(c.id,input.value);resize();if(Date.now()-lastTyping>2500&&input.value.trim()){lastTyping=Date.now();api('/channels/'+c.id+'/typing','POST',{}).catch(()=>{});}};
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!matchMedia('(pointer:coarse)').matches){e.preventDefault();$('#composer').requestSubmit();}};
 $('#composer').onsubmit=guard(async e=>{e.preventDefault();if(sending.has(c.id))return;const targetReply=replyTo,file=attachmentInput.files[0],raw=input.value,value=raw.trim()||(file?'Вложение':'');if(!value)return;if(file&&file.size>2097152)throw Error('Максимум 2 МБ');if(file&&!file.size)throw Error('Файл пустой');
 const uid=me().id,epoch=authEpoch;sending.add(c.id);send.disabled=true;send.classList.add('sending');send.setAttribute('aria-busy','true');
 try{const attachment=file?{name:file.name,data:await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('Не удалось прочитать файл'));reader.readAsDataURL(file);})}:undefined;
 if(me()?.id!==uid||authEpoch!==epoch)return;await api('/channels/'+c.id+'/messages','POST',{body:value,reply_to:targetReply,attachment});if(me()?.id!==uid||authEpoch!==epoch)return;
 if(drafts.get(c.id)===raw)drafts.delete(c.id);
 if(selectedChannel===c.id){const active=$('#composer-input');if(active?.value===raw){active.value='';active.style.height='auto';}if(replyTo===targetReply){replyTo=null;$('#reply-preview').hidden=true;}if($('#attachment')===attachmentInput&&attachmentInput.files[0]===file){attachmentInput.value='';updateFile();}if(query){query='';messages=[];renderHeader();}await loadMessages();}
 }finally{if(me()?.id===uid&&authEpoch===epoch){sending.delete(c.id);if(selectedChannel===c.id){const b=$('.send-btn');if(b){b.disabled=false;b.classList.remove('sending');b.removeAttribute('aria-busy');}}}}});
 renderMessages();
}
async function loadMessages({quiet=false,more=false}={}){
 const c=current();if(!c||c.kind==='voice'||!$('#chat-scroll'))return;
 const cid=c.id,q=query;if(more&&!older)return;if(historyRequest?.cid===cid&&historyRequest.q===q&&(quiet||more&&historyRequest.more)){if(quiet)historyRequest.dirty=true;return;}
 historyRequest?.controller.abort();const controller=new AbortController(),stamp=++requestNo;historyRequest={cid,q,controller,more,dirty:false};
 const params=new URLSearchParams();if(q)params.set('q',q);if(more&&messages.length)params.set('before',messages[0].id);
 if(!quiet&&!more&&!messages.length){loading=true;renderMessages();}
 try{
 const result=await api('/channels/'+cid+'/messages?'+params,'GET',undefined,controller.signal);
 if(stamp!==requestNo||selectedChannel!==cid||query!==q)return;
 const scroll=$('#chat-scroll');if(!scroll)return;const oldHeight=scroll.scrollHeight,oldTop=scroll.scrollTop,near=oldHeight-oldTop-scroll.clientHeight<100;
 if(more){const known=new Set(messages.map(x=>x.id));messages=[...result.filter(x=>!known.has(x.id)),...messages];older=result.length===50;}
 else if(quiet&&messages.length>50&&result.length){const oldest=result[0].id;messages=[...messages.filter(x=>x.id<oldest),...result];}
 else{messages=result;older=result.length===50;}
 loading=false;const changed=renderMessages();
 if(changed){if(more)scroll.scrollTop=oldTop+scroll.scrollHeight-oldHeight;else if(!quiet||near)scroll.scrollTop=scroll.scrollHeight;else scroll.scrollTop=oldTop;}
 }catch(e){if(stamp===requestNo){loading=false;renderMessages();}if(e.name!=='AbortError')throw e;}
 finally{if(historyRequest?.controller===controller){const dirty=historyRequest.dirty;historyRequest=null;if(dirty&&!controller.signal.aborted&&selectedChannel===cid&&query===q){clearTimeout(messageRefresh);messageRefresh=setTimeout(guard(()=>loadMessages({quiet:true})),120);}}}
}
function renderMessages(){const el=$('#chat-history'),c=current();if(!el||!c)return;
 if(loading&&!messages.length)return patchHistory(el,'<div class="loading skeleton" role="status" aria-label="Загрузка сообщений"><i></i><i></i><i></i></div>');
 let html=query?`<div class="search-result">Поиск: ${esc(query)} · ${messages.length} загружено</div>`:older&&messages.length?`<button class="load-more" data-action="load-more">Загрузить предыдущие сообщения</button>`:`<div class="chat-welcome"><div class="big-symbol">${c.peer_id?av(c,'large'):ic('hash',42)}</div><h1>${esc(c.peer_id?c.display_name:'#'+c.name)}</h1><p>${c.peer_id?'Это начало вашей переписки.':'Это начало канала. Здесь можно написать что-нибудь гениальное.'}</p></div>`;
 let lastDay='',lastAuthor=null,lastTime=0;
 for(const m of messages){
 const d=day(m.created_at);if(d!==lastDay){html+=`<div class="date-divider"><span>${esc(d)}</span></div>`;lastDay=d;lastAuthor=null;}
 const grouped=lastAuthor===m.author_id&&m.created_at-lastTime<300000;
 const own=m.author_id===me().id,mod=server()?.owner_id===me().id||server()?.moderators?.includes(me().id);
 html+=`<article class="message ${grouped?'grouped':''} ${own?'own-message':''}" data-message="${m.id}"><div class="message-avatar">${grouped?`<small>${when(m.created_at)}</small>`:av(m)}</div><div class="message-content">${grouped?'':`<div class="message-meta"><strong>${esc(m.display_name)}</strong><time>${when(m.created_at)}</time></div>`}<div class="message-body">${m.pinned?'<span class="pin-label">Закреплено</span>':''}${m.target_id?`<div class="reply-quote">${ic('reply',13)} ${esc(m.reply_name)}: ${esc((m.reply_body||'').slice(0,120))}</div>`:''}${esc(m.body)}${m.attachment?`<a class="attachment-link" href="/api/messages/${m.id}/attachment" download>${ic('download',19)}<span>${esc(m.attachment)}</span></a>`:''}${m.edited_at?'<small class="edited"> (изменено)</small>':''}</div>${m.reactions.length?`<div class="reactions">${m.reactions.map(r=>`<button class="reaction ${r.mine?'mine':''}" data-react="${m.id}" data-emoji="${esc(r.emoji)}">${esc(r.emoji)} ${r.count}</button>`).join('')}</div>`:''}</div><div class="message-tools"><span class="quick-tools">${button('reply','Ответить',`data-reply="${m.id}"`)}${button('smile','Реакция',`data-reaction-menu="${m.id}"`)}</span>${button('more','Действия сообщения',`data-message-menu="${m.id}"`)}</div></article>`;
 lastAuthor=m.author_id;lastTime=m.created_at;
 }
 if(query&&!messages.length)html+='<p class="side-hint">Ничего не найдено.</p>';
 if(query&&older)html+='<button class="load-more" data-action="load-more">Ещё результаты</button>';
 return patchHistory(el,html);
}
function renderTyping(){const el=$('#typing');if(!el)return;for(const [id,v] of typingUsers)if(v.until<Date.now())typingUsers.delete(id);const names=[...typingUsers.values()].map(x=>x.name);el.textContent=names.length?names.join(', ')+(names.length===1?' печатает…':' печатают…'):'';clearTimeout(typingTimer);if(names.length)typingTimer=setTimeout(renderTyping,1000);}
function serverVoice(cid){return state?.servers.flatMap(s=>s.channels).find(c=>c.id===cid);}
function renderVoiceMain(){const c=current();if(!c||c.kind!=='voice')return;const s=server();
 if($('#main').firstElementChild?.dataset.voiceChannel!==String(c.id)){painted.delete($('#main'));$('#main').innerHTML=`<div class="voice-page" data-voice-channel="${c.id}"><div class="voice-top"></div><div class="voice-grid"></div><div id="screen-grid" class="screen-grid"></div><div class="voice-controls"></div><p class="voice-note">Голос передаётся между браузерами. Для подключения может потребоваться TURN.</p></div>`;localPreview=null;}
 paint($('.voice-top'),`<div class="eyebrow">ГОЛОСОВОЕ ПРОСТРАНСТВО</div><h1>${esc(c.name)}</h1><p>${c.voice.length?c.voice.length+' в канале':'Сейчас здесь тихо. Заходи первым!'}</p>`);
 paint($('.voice-grid'),c.voice.map(v=>{const u=s.members.find(x=>x.id===v.user_id)||{};return `<div class="voice-tile">${av(u,'huge')}<strong>${esc(u.display_name)}</strong><span>${ic(v.muted?'micOff':'mic',17)} ${v.sharing?ic('screen',17):''}</span></div>`;}).join('')||`<div class="voice-placeholder">${ic('headphones',54)}</div>`);
 paint($('.voice-controls'),voiceId===c.id?`<button class="secondary" data-action="mute" aria-pressed="${muted}">${ic(muted?'micOff':'mic')} ${muted?'Включить микрофон':'Выключить микрофон'}</button><button class="secondary" data-action="screen" aria-pressed="${!!screenStream}">${ic(screenStream?'stop':'screen')} ${screenStream?'Остановить показ':'Показать экран'}</button>${screenStream?.getAudioTracks().length?`<button class="secondary" data-action="screen-audio">${ic('voice')} ${screenStream.getAudioTracks().some(t=>t.enabled)?'Выключить звук экрана':'Включить звук экрана'}</button>`:''}<button class="danger" data-action="leave-voice">${ic('phone')} Отключиться</button>`:`<button class="primary" data-join-voice="${c.id}">${ic('headphones')} Подключиться</button>`);
}
function renderScreens(){const el=$('#screen-grid');if(!el)return;const nodes=[];if(current()?.id===voiceId){if(screenStream){if(!localPreview||localPreview.srcObject!==screenStream){localPreview=document.createElement('video');localPreview.autoplay=true;localPreview.muted=true;localPreview.playsInline=true;localPreview.controls=true;localPreview.srcObject=screenStream;}nodes.push(localPreview);}else localPreview=null;const active=serverVoice(voiceId)?.voice||[];for(const [uid,p] of peers)if(p.video&&active.some(x=>x.user_id===uid&&x.sharing))nodes.push(p.video);}let cursor=el.firstElementChild;for(const n of nodes){if(n===cursor)cursor=cursor.nextElementSibling;else el.insertBefore(n,cursor);}for(const n of [...el.children])if(!nodes.includes(n))n.remove();}
const outgoingAudio=()=>mixTrack||localStream?.getAudioTracks()[0]||null;
async function syncTracks(){await Promise.allSettled([...peers.values()].flatMap(p=>[p.mic?.replaceTrack(outgoingAudio()),p.screen?.sender.replaceTrack(screenStream?.getVideoTracks()[0]||null)].filter(Boolean))).then(results=>{if(results.some(r=>r.status==='rejected'))toast('Часть медиапотоков не обновилась. Переподключись к голосу.',true);});}
function clearMix(){mixTrack?.stop();mixTrack=null;if(mixContext){mixContext.close().catch(()=>{});mixContext=null;}}
async function toggleScreen(){if(!voiceId||!localStream)throw Error('Сначала подключись к голосу');if(screenBusy)return;screenBusy=true;const cid=voiceId,mic=localStream;
 try{if(screenStream){const old=screenStream;screenStream=null;old.getTracks().forEach(t=>t.stop());clearMix();await syncTracks();}
 else{if(!navigator.mediaDevices?.getDisplayMedia)throw Error('Браузер не поддерживает показ экрана');const stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:30,max:60}},audio:true,systemAudio:'include',selfBrowserSurface:'exclude'});if(voiceId!==cid||localStream!==mic){stream.getTracks().forEach(t=>t.stop());return;}screenStream=stream;const audio=stream.getAudioTracks();
 if(audio.length){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error('AudioContext');mixContext=new AC();await mixContext.resume();if(screenStream!==stream||localStream!==mic)return;const dest=mixContext.createMediaStreamDestination();for(const source of [mic,new MediaStream(audio)]){const node=mixContext.createMediaStreamSource(source),gain=mixContext.createGain();gain.gain.value=0.7;node.connect(gain).connect(dest);}mixTrack=dest.stream.getAudioTracks()[0];toast('Экран и системный звук передаются');}catch{clearMix();toast('Системный звук недоступен, показываю экран без него',true);}}
 else toast('Браузер не предоставил системный звук');if(screenStream!==stream)return;if(stream.getVideoTracks()[0].readyState==='ended'){screenStream=null;clearMix();stream.getTracks().forEach(t=>t.stop());return;}stream.getVideoTracks()[0].onended=guard(async()=>{if(screenStream!==stream)return;screenStream=null;stream.getTracks().forEach(t=>t.stop());clearMix();await syncTracks();if(voiceId===cid)await api('/voice/heartbeat','POST',{channel_id:cid,muted,sharing:false});renderVoiceBar();});await syncTracks();}
 if(voiceId===cid)await api('/voice/heartbeat','POST',{channel_id:cid,muted,sharing:!!screenStream});
 }finally{screenBusy=false;renderVoiceBar();}}
function renderVoiceBar(){const bar=$('#voice-bar');bar.hidden=!voiceId;if(voiceId)paint(bar,`<div class="voice-info"><strong>● Голос подключён</strong><small>${esc(serverVoice(voiceId)?.name||'Голосовой канал')}</small></div>${button(muted?'micOff':'mic','Микрофон','data-action="mute"')}${button('phone','Отключиться','data-action="leave-voice"')}${button(screenStream?"stop":"screen","Показ экрана",'data-action="screen"')}`);if(current()?.kind==='voice'){renderVoiceMain();renderScreens();}}
function closePeer(uid){const p=peers.get(uid);if(p){p.pc.close();p.audio?.remove();p.video?.remove();peers.delete(uid);}earlyIce.delete(uid);}
function stopVoiceLocal(){localPreview=null;clearInterval(heartbeat);clearMix();screenStream?.getTracks().forEach(t=>t.stop());screenStream=null;for(const uid of [...peers.keys()])closePeer(uid);localStream?.getTracks().forEach(t=>t.stop());localStream=null;voiceId=null;muted=false;earlyIce.clear();signalQueues.clear();}
let heartbeat=null;
async function leaveVoice(){clearInterval(heartbeat);try{await api('/voice/leave','POST',{});}finally{stopVoiceLocal();renderVoiceBar();}}
function signal(to,type,signal){return api('/voice/signal','POST',{to,type,signal});}
function peer(uid,incoming=false){
 if(peers.has(uid))return peers.get(uid).pc;
 const pc=new RTCPeerConnection({iceServers:state.iceServers});const p={pc,audio:null};peers.set(uid,p);
 p.mic=pc.addTrack(outgoingAudio(),localStream);
 if(!incoming){p.screen=pc.addTransceiver('video',{direction:'sendrecv'});if(screenStream)p.screen.sender.replaceTrack(screenStream.getVideoTracks()[0]).catch(console.warn);}
 pc.onicecandidate=e=>{if(e.candidate)signal(uid,'ice',e.candidate.toJSON()).catch(()=>{});};
 pc.ontrack=e=>{if(e.track.kind==='video'){const video=document.createElement('video');video.autoplay=true;video.playsInline=true;video.controls=true;video.muted=true;video.srcObject=new MediaStream([e.track]);p.video?.remove();p.video=video;e.track.onmute=()=>{video.hidden=true;};e.track.onunmute=()=>{video.hidden=false;};video.hidden=e.track.muted;renderScreens();return;}if(!p.audio){p.audio=document.createElement('audio');p.audio.autoplay=true;$('#audio-sink').append(p.audio);}p.audio.srcObject=e.streams[0]||new MediaStream([e.track]);p.audio.play().catch(()=>toast('Нажми на страницу, чтобы разрешить звук'));};
 pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')toast('Не удалось установить голосовую связь. Проверь TURN.');};
 return pc;
}
async function drainIce(uid,pc){const items=earlyIce.get(uid)||[];earlyIce.delete(uid);for(const candidate of items)await pc.addIceCandidate(candidate).catch(()=>{});}
function queueSignal(x){
 if(x.channel_id!==voiceId||!localStream)return;
 const previous=signalQueues.get(x.from)||Promise.resolve();
 const next=previous.then(async()=>{if(x.channel_id!==voiceId||!localStream)return;const pc=peers.get(x.from)?.pc||(x.type==='offer'?peer(x.from,true):null);
 if(x.type==='ice'&&!pc){const list=earlyIce.get(x.from)||[];if(list.length<128)list.push(x.signal);earlyIce.set(x.from,list);return;}if(!pc)return;
 if(x.type==='ice'){if(pc.remoteDescription)await pc.addIceCandidate(x.signal).catch(()=>{});else{const list=earlyIce.get(x.from)||[];if(list.length<128)list.push(x.signal);earlyIce.set(x.from,list);}return;}
 if(x.type==='offer'){await pc.setRemoteDescription(x.signal);const p=peers.get(x.from);p.screen=pc.getTransceivers().find(t=>t.receiver.track.kind==='video');if(p.screen){p.screen.direction='sendrecv';if(screenStream)await p.screen.sender.replaceTrack(screenStream.getVideoTracks()[0]);}await drainIce(x.from,pc);await pc.setLocalDescription(await pc.createAnswer());await signal(x.from,'answer',pc.localDescription.toJSON());}
 else if(x.type==='answer'&&pc.signalingState==='have-local-offer'){await pc.setRemoteDescription(x.signal);await drainIce(x.from,pc);}
 }).catch(e=>console.warn('Voice signal',e));signalQueues.set(x.from,next);
}
async function joinVoice(cid){
 if(voiceBusy||voiceId===cid)return;voiceBusy=true;
 try{
 if(voiceId)await leaveVoice();
 if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection)throw Error('Для голоса нужен HTTPS или localhost и поддерживаемый браузер');
 if(events?.readyState!==1)throw Error('Нет соединения с сервером. Попробуй ещё раз.');
 const account=me()?.id,stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});if(me()?.id!==account){stream.getTracks().forEach(t=>t.stop());return;}localStream=stream;
 const result=await api('/voice/join','POST',{channel_id:cid});if(me()?.id!==account||localStream!==stream){stream.getTracks().forEach(t=>t.stop());return;}voiceId=cid;muted=false;const pending=deferredSignals;deferredSignals=[];for(const x of pending)queueSignal(x);
 for(const p of result.peers){try{const pc=peer(p.user_id);await pc.setLocalDescription(await pc.createOffer());await signal(p.user_id,'offer',pc.localDescription.toJSON());}catch(e){console.warn(e);}}
 clearInterval(heartbeat);heartbeat=setInterval(async()=>{if(!voiceId){clearInterval(heartbeat);return;}try{await api('/voice/heartbeat','POST',{channel_id:voiceId,muted,sharing:!!screenStream});}catch{stopVoiceLocal();renderVoiceBar();}},12000);
 await refreshState();toast('Ты в голосовом канале');
 }catch(e){if(voiceId)await api('/voice/leave','POST',{}).catch(()=>{});stopVoiceLocal();throw e;}finally{voiceBusy=false;deferredSignals=[];}
}
async function toggleMute(){if(!localStream)return;muted=!muted;for(const t of localStream.getAudioTracks())t.enabled=!muted;renderVoiceBar();await api('/voice/heartbeat','POST',{channel_id:voiceId,muted,sharing:!!screenStream});}
async function showCollection(kind,title){const c=current();if(!c)return;const items=await api('/channels/'+c.id+'/'+kind);modal(title,items.map(x=>'<div class="collection-item"><strong>'+esc(x.display_name)+'</strong><p>'+esc(x.body)+'</p></div>').join('')||'<p>Пока пусто.</p>',null);}
const themeChoices=[['system','Как на устройстве','screen'],['light','Светлая','sun'],['dark','Тёмная','moon'],['midnight','Midnight','moon']];
const systemTheme=matchMedia('(prefers-color-scheme: dark)');let sessionTheme=null;
function chosenTheme(){const saved=sessionTheme||prefs.get('drocsid-theme');return saved==='classic'?'dark':themeChoices.some(x=>x[0]===saved)?saved:'system';}
function applyTheme(){const selected=chosenTheme(),actual=selected==='system'?(systemTheme.matches?'dark':'light'):selected;document.documentElement.dataset.theme=actual;document.querySelector('meta[name=theme-color]').content=actual==='light'?'#f2f2f7':actual==='midnight'?'#10111a':'#151518';}
applyTheme();systemTheme.addEventListener?.('change',applyTheme);
function showTheme(){modal('Оформление','<div class="settings-list">'+themeChoices.map(([key,label,icon])=>'<button type="button" class="settings-row" data-theme-choice="'+key+'" aria-pressed="'+(chosenTheme()===key)+'">'+ic(icon)+'<span>'+label+'</span>'+(chosenTheme()===key?ic('check',19):'')+'</button>').join('')+'</div>',null);}
function actionRow(icon,label,attrs){return '<button type="button" class="settings-row" '+attrs+'>'+ic(icon)+'<span>'+esc(label)+'</span>'+ic('arrow',15)+'</button>';}
function messageMenu(m){const own=m.author_id===me().id,mod=server()?.owner_id===me().id||server()?.moderators?.includes(me().id);modal('Действия с сообщением','<div class="settings-list">'+actionRow('reply','Ответить','data-reply="'+m.id+'"')+actionRow('smile','Добавить реакцию','data-reaction-menu="'+m.id+'"')+actionRow(m.saved?'saved':'bookmark',m.saved?'Убрать из избранного':'В избранное','data-save="'+m.id+'"')+(server()?.owner_id===me().id||!selectedServer?actionRow('pin',m.pinned?'Открепить':'Закрепить','data-pin="'+m.id+'"'):'')+(own?actionRow('edit','Редактировать','data-edit="'+m.id+'"'):'')+(own||mod?actionRow('trash','Удалить','data-delete="'+m.id+'"'):'')+'</div>',null);}
function channelTools(){const c=current();modal('Канал','<div class="settings-list">'+(c&&c.kind!=='voice'?actionRow('search','Поиск сообщений','data-action="mobile-search"')+actionRow('pin','Закреплённые','data-action="pins"')+actionRow('bookmark','Избранное','data-action="saved"'):'')+(c?.kind&&server()?.owner_id===me().id?actionRow('edit','Переименовать','data-action="rename-channel"'):'')+(selectedServer?actionRow('users','Участники','data-action="toggle-members"'):'')+actionRow('settings','Мой профиль','data-action="profile"')+'</div>',null);}
function modal(title,content,onSubmit,submit='Готово'){
 const dlg=$('#dialog');$('#dialog-title').textContent=title;$('#dialog-content').innerHTML=content;$('#dialog-submit').textContent=submit;$('#dialog-error').textContent='';$('#dialog-submit').hidden=!onSubmit;
 $('#dialog-form').onsubmit=async e=>{e.preventDefault();if(!onSubmit)return;const btn=$('#dialog-submit');btn.disabled=true;try{await onSubmit(Object.fromEntries(new FormData(e.target)));dlg.close();}catch(e){$('#dialog-error').textContent=e.message;}finally{btn.disabled=false;}};
 if(!dlg.open)dlg.showModal();else animateIn($('#dialog-content'));
}
const field=(label,name,placeholder='',value='',max=40)=>`<label class="field">${esc(label)}<input name="${esc(name)}" placeholder="${esc(placeholder)}" value="${esc(value)}" maxlength="${max}" required></label>`;
const adminLabels={users:'Пользователи',servers:'Серверы',channels:'Каналы',messages:'Сообщения',attachments:'Вложения',sessions:'Сессии'};
async function renderAdmin(){const stamp=++adminRequest;const a=await api('/admin/overview?'+new URLSearchParams({q:adminQ,offset:String(adminOffset)}));if(stamp!==adminRequest||!me()?.platformAdmin)return;
 const page=$('#admin-page');if(page.hidden)return;const tabs=[['overview','Обзор'],['users','Пользователи'],['servers','Серверы'],['audit','Журнал']];const stats='<div class="admin-stats">'+Object.entries(a.counts).map(([k,v])=>'<div><small>'+esc(adminLabels[k]||k)+'</small><strong>'+v+'</strong></div>').join('')+'<div><small>В сети</small><strong>'+a.online+'</strong></div><div><small>В голосе</small><strong>'+a.voice+'</strong></div></div>';
 const userRows=a.users.map(x=>'<tr><td>'+esc(x.display_name)+'<small>@'+esc(x.username)+' · #'+x.id+'</small></td><td>'+ (x.protected?'Администратор':x.suspended?'Заблокирован':'Активен')+'</td><td>'+(x.protected?'—':'<button class="secondary" data-suspend="'+x.id+'" data-next="'+(!x.suspended)+'">'+(x.suspended?'Разблокировать':'Заблокировать')+'</button> <button class="secondary" data-revoke="'+x.id+'">Отозвать сессии</button>')+'</td></tr>').join('');
 const serverRows=a.servers.map(x=>'<tr><td>'+esc(x.name)+'<small>#'+x.id+' · владелец #'+x.owner_id+'</small></td><td>'+x.members+'</td><td><button class="danger" data-remove-server="'+x.id+'" data-server-name="'+esc(x.name)+'">Удалить</button></td></tr>').join('');
 const auditRows=a.audit.map(x=>'<tr><td>'+esc(new Date(x.created_at).toLocaleString('ru-RU'))+'</td><td>'+esc(x.action)+'</td><td>#'+x.actor+'</td><td>#'+x.target+'</td></tr>').join('');
 const table=(headers,rows)=>'<div class="admin-table-wrap"><table class="admin-table"><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+(rows||'<tr><td colspan="'+headers.length+'">Нет записей</td></tr>')+'</tbody></table></div>';
 const content=adminTab==='overview'?stats:adminTab==='users'?table(['Аккаунт','Статус','Действия'],userRows):adminTab==='servers'?table(['Сервер','Участники','Действия'],serverRows):table(['Дата','Действие','Администратор','Объект'],auditRows);
 const len=adminTab==='users'?a.users.length:adminTab==='servers'?a.servers.length:a.audit.length;
 page.innerHTML='<aside class="admin-nav"><div class="eyebrow">DROCSID / CONTROL</div><h2>Панель управления</h2>'+tabs.map(([k,t])=>'<button class="admin-tab '+(k===adminTab?'active':'')+'" data-admin-tab="'+k+'" aria-pressed="'+(k===adminTab)+'">'+ic(({overview:'grid',users:'users',servers:'logo',audit:'list'})[k])+'<span>'+t+'</span></button>').join('')+'<button class="secondary" data-action="admin-close">Вернуться в чат</button></aside><main class="admin-body"><header class="admin-heading"><div><div class="eyebrow">УПРАВЛЕНИЕ ПЛАТФОРМОЙ</div><h1>'+tabs.find(x=>x[0]===adminTab)[1]+'</h1></div><button class="secondary" data-action="admin-refresh">Обновить</button></header>'+(['users','servers'].includes(adminTab)?'<form id="admin-search" class="admin-search"><input name="q" maxlength="100" placeholder="Поиск..." value="'+esc(adminQ)+'"><button class="primary">Найти</button></form>':'')+content+(adminTab!=='overview'?'<div class="button-row"><button class="secondary" data-admin-page="-1" '+(adminOffset===0?'disabled':'')+'>Назад</button><span>Страница '+(Math.floor(adminOffset/50)+1)+'</span><button class="secondary" data-admin-page="1" '+(len<50?'disabled':'')+'>Далее</button></div>':'')+'</main>';
 const form=$('#admin-search');if(form)form.onsubmit=guard(async e=>{e.preventDefault();adminQ=form.elements.q.value.trim();adminOffset=0;await renderAdmin();});
}
const actions={
 'attach':()=>$('#attachment')?.click(),
 'clear-file':()=>{const input=$('#attachment');if(input){input.value='';input.onchange();}},
 'mobile-search':()=>{const fromDialog=$('#dialog').open;if(fromDialog)$('#dialog').close();const w=$('#workspace');if(!fromDialog&&w.classList.contains('search-open')&&matchMedia('(max-width:650px)').matches){w.classList.remove('search-open');$('#search-form input')?.blur();return;}w.classList.add('search-open');$('#search-form input')?.focus();},
 'channel-tools':channelTools,
 'screen':toggleScreen,
 'screen-audio':()=>{const tracks=screenStream?.getAudioTracks()||[];const enabled=!tracks.some(t=>t.enabled);for(const t of tracks)t.enabled=enabled;renderVoiceBar();},
 'platform-admin':async()=>{if(!me()?.platformAdmin)return;$('#dialog').close();const page=$('#admin-page');if(page.hidden){page.innerHTML='<div class="admin-body"><button class="secondary" data-action="admin-close">Назад</button><p>Загрузка панели…</p></div>';page.hidden=false;}await renderAdmin();},
 'admin-close':()=>{adminRequest++;$('#admin-page').hidden=true;},
 'admin-refresh':()=>renderAdmin(),
 'bans':async()=>{const s=server(),list=await api('/servers/'+s.id+'/bans');modal('Заблокированные участники',list.map(x=>'<div class="collection-item">'+esc(x.display_name)+' <button type="button" data-unban="'+x.id+'">Разблокировать</button></div>').join('')||'Нет блокировок',null);},

 'cancel-reply':()=>{replyTo=null;$('#reply-preview').hidden=true;},
 'friends':async()=>{const list=await api('/friends');modal('Друзья', '<button type="button" class="primary" data-action="add-friend">Добавить друга</button>'+list.map(x=>'<div class="collection-item">'+esc(x.display_name)+' · '+(x.accepted?'Друг':x.sender===me().id?'Отправлено':'Входящая заявка')+' <button type="button" data-friend="'+esc(x.username)+'">'+(x.accepted?'Написать':x.sender===me().id?'Ожидание':'Принять')+'</button> <button type="button" data-unfriend="'+x.id+'">Удалить</button></div>').join(''),null);},
 'add-friend':()=>modal('Добавить друга',field('Логин','username','','',24),async data=>{await api('/friends','POST',data);toast('Заявка отправлена или принята');}),
 'admin':()=>{const s=server();if(!s||s.owner_id!==me().id)return;modal('Управление участниками',s.members.filter(x=>x.id!==me().id).map(x=>'<div class="collection-item">'+esc(x.display_name)+' · '+(s.moderators.includes(x.id)?'Модератор':'Участник')+' <button type="button" data-role="'+x.id+'">'+(s.moderators.includes(x.id)?'Снять роль':'Модератор')+'</button> <button type="button" data-kick="'+x.id+'">Исключить</button> <button type="button" data-ban="'+x.id+'">Заблокировать</button></div>').join('')||'Нет других участников',null);},
 'password':()=>modal('Изменить пароль','<label class="field">Старый пароль<input name="old" type="password" required></label><label class="field">Новый пароль<input name="next" type="password" minlength="8" maxlength="128" required></label>',async data=>{await api('/password','POST',data);toast('Пароль изменён');}),
 'notify':async()=>{if(notifications()){(()=>{try{localStorage.removeItem('drocsid-notify');}catch{}})();toast('Уведомления выключены');return;}if(!window.Notification||await Notification.requestPermission()!=='granted')throw Error('Браузер не разрешил уведомления');prefs.set('drocsid-notify','1');toast('Уведомления включены');},

 'rename-server':()=>{const s=server();modal('Название сервера',field('Название','name','',s.name),async data=>{await api('/servers/'+s.id,'PATCH',data);await refreshState();},'Сохранить');},
 'rename-channel':()=>{const c=current();modal('Название канала',field('Название','name','',c.name),async data=>{await api('/channels/'+c.id,'PATCH',data);await refreshState();},'Сохранить');},
 'pins':()=>showCollection('pins','Закреплённые сообщения'),
 'saved':()=>showCollection('saved','Избранное'),
 'theme':()=>{showTheme();},

 'create-server':()=>modal('Создать сервер',`<p>Собери свою компанию в одном месте.</p>${field('Название сервера','name','Например, Подвал')}`,async data=>{const r=await api('/servers','POST',data);await refreshState();const s=state.servers.find(x=>x.id===r.id);select(r.id,s?.channels.find(c=>c.kind==='text')?.id||null);},'Создать сервер'),
 'join-server':()=>modal('Присоединиться к серверу',`<p>Попроси владельца сервера прислать код приглашения.</p>${field('Код приглашения','code','Вставь код', '',200)}`,async data=>{const r=await api('/join','POST',data);await refreshState();select(r.id,state.servers.find(x=>x.id===r.id)?.channels.find(c=>c.kind==='text')?.id||null);},'Присоединиться'),
 'new-dm':()=>modal('Начать диалог',`<p>Введи точный логин пользователя без @.</p>${field('Логин','username','username','',24)}`,async data=>{const r=await api('/dms','POST',data);await refreshState();select(null,r.id);},'Написать'),
 'profile':()=>modal('Мой профиль',`${me().platformAdmin?'<button type="button" class="secondary" data-action="platform-admin">Администрирование Drocsid</button>':''}<button type="button" class="secondary" data-action="password">Пароль</button><button type="button" class="secondary" data-action="notify">Уведомления</button><button type="button" class="secondary" data-action="theme">Переключить тему</button><div class="profile-preview">${av(me(),'huge')}<div><strong>${esc(me().display_name)}</strong><p>@${esc(me().username)}</p></div></div>${field('Имя','display_name','',me().display_name,32)}<label class="field">О себе<textarea name="bio" maxlength="160" placeholder="Пара слов о себе">${esc(me().bio)}</textarea></label>`,async data=>{await api('/profile','PATCH',data);await refreshState();},'Сохранить'),
 'server-menu':()=>{const s=server();if(!s)return;const own=s.owner_id===me().id;modal(s.name,own?`<button type="button" class="secondary" data-action="bans">Блокировки</button><button type="button" class="secondary" data-action="admin">Участники и роли</button><button type="button" class="secondary" data-action="rename-server">Переименовать сервер</button><p>Поделись кодом, чтобы пригласить друзей.</p><div class="invite-code">${esc(s.invite)}</div><div class="button-row"><button type="button" class="secondary" data-action="copy-invite">${ic('link')} Копировать</button><button type="button" class="secondary" data-action="rotate-invite">Обновить код</button></div>`:`<p>Ты участник этого сервера.</p><button type="button" class="danger" data-action="leave-server">Покинуть сервер</button>`,null);},
 'copy-invite':async()=>{try{await navigator.clipboard.writeText(server().invite);toast('Код скопирован');}catch{toast('Выдели и скопируй код вручную');}},
 'rotate-invite':async()=>{if(!confirm('Старое приглашение перестанет работать. Продолжить?'))return;await api('/servers/'+server().id+'/invite','POST',{});await refreshState();actions['server-menu']();},
 'leave-server':async()=>{if(!confirm('Покинуть сервер?'))return;const s=server();await api('/servers/'+s.id+'/leave','POST',{});$('#dialog').close();await refreshState();select(null,null);},
 'logout':async()=>{if(voiceId)await leaveVoice();await api('/logout','POST',{});showAuth();},
 'toggle-nav':()=>$('#workspace').classList.toggle('nav-open'),
 'toggle-members':()=>{if($('#dialog').open)$('#dialog').close();const w=$('#workspace');if(matchMedia('(max-width: 900px)').matches)w.classList.toggle('members-open');else w.classList.toggle('members-hidden');},
 'load-more':()=>loadMessages({more:true}),
 'clear-search':async()=>{$('#workspace').classList.remove('search-open');if($('#search-form input'))$('#search-form input').value='';query='';messages=[];renderHeader();await loadMessages();},
 'insert-emoji':()=>{const input=$('#composer-input');if(input){input.value+=' 🙂';input.dispatchEvent(new Event('input'));input.focus();}},
 'mute':toggleMute,'leave-voice':leaveVoice
};
document.addEventListener('click',guard(async e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.themeChoice){if(!themeChoices.some(x=>x[0]===d.themeChoice))return;sessionTheme=d.themeChoice;prefs.set('drocsid-theme',d.themeChoice);applyTheme();showTheme();return;}
 if(d.messageMenu){const m=messages.find(x=>x.id===Number(d.messageMenu));if(m)messageMenu(m);return;}
 if(d.adminTab){if(adminTab===d.adminTab)return;adminTab=d.adminTab;adminQ='';adminOffset=0;for(const tab of document.querySelectorAll('[data-admin-tab]')){tab.classList.toggle('active',tab===b);tab.setAttribute('aria-pressed',String(tab===b));}await renderAdmin();return;}
 if(d.adminPage){adminOffset=Math.max(0,adminOffset+Number(d.adminPage)*50);await renderAdmin();return;}
 if(d.revoke){if(confirm('Завершить все сессии аккаунта?')){await api('/admin/users/'+d.revoke+'/sessions','DELETE');await renderAdmin();}return;}
 if(d.removeServer){const name=prompt('Безвозвратное удаление сервера. Введи точное название: '+d.serverName);if(name!==d.serverName)return;await api('/admin/servers/'+d.removeServer,'DELETE',{confirm:name});await refreshState();await renderAdmin();return;}
 if(d.suspend){if(!confirm('Изменить статус аккаунта?'))return;await api('/admin/users/'+d.suspend,'PATCH',{suspended:d.next==='true'});await actions['platform-admin']();return;}
 if(d.ban||d.unban){if(d.ban&&!confirm('Заблокировать участника?'))return;await api('/servers/'+server().id+'/bans/'+(d.ban||d.unban),d.ban?'POST':'DELETE',d.ban?{}:undefined);await refreshState();await actions.bans();return;}
 if(d.friend){const list=await api('/friends'),x=list.find(x=>x.username===d.friend);if(x?.accepted){const r=await api('/dms','POST',{username:d.friend});await refreshState();$('#dialog').close();select(null,r.id);}else if(x&&x.sender!==me().id){await api('/friends','POST',{username:d.friend});await actions.friends();}return;}
 if(d.unfriend){await api('/friends/'+d.unfriend,'DELETE');await actions.friends();return;}
 if(d.role||d.kick){const s=server(),target=Number(d.role||d.kick);if(d.kick&&!confirm('Исключить участника?'))return;await api('/servers/'+s.id+'/members/'+target,d.kick?'DELETE':'PATCH',d.kick?undefined:{moderator:!s.moderators.includes(target)});await refreshState();actions.admin();return;}
 if(d.home!==undefined){select(null,null);return;}
 if(d.server){const s=state.servers.find(x=>x.id===Number(d.server));if(s)select(s.id,s.channels.find(c=>c.kind==='text')?.id||null);return;}
 if(d.channel){select(selectedServer,Number(d.channel));return;}
 if(d.action&&actions[d.action]){await actions[d.action]();return;}
 if(d.createChannel){const s=server();modal(d.createChannel==='text'?'Текстовый канал':'Голосовой канал',field('Название','name','Название'),async data=>{const r=await api('/servers/'+s.id+'/channels','POST',{...data,kind:d.createChannel});await refreshState();select(s.id,r.id);},'Создать');return;}
 if(d.deleteChannel){if(confirm('Удалить канал и все его сообщения?')){await api('/channels/'+d.deleteChannel,'DELETE');await refreshState();}return;}
 if(d.user){const u=server()?.members.find(x=>x.id===Number(d.user));if(!u)return;modal('Профиль',`<div class="profile-preview">${av(u,'huge')}<div><strong>${esc(u.display_name)}</strong><p>@${esc(u.username)}</p></div></div><p>${esc(u.bio||'Пока ничего о себе.')}</p>`,u.id===me().id?null:async()=>{const r=await api('/dms','POST',{username:u.username});await refreshState();select(null,r.id);},'Написать');return;}
 if(d.reply){if($('#dialog').open)$('#dialog').close();replyTo=Number(d.reply);const m=messages.find(x=>x.id===replyTo);const el=$('#reply-preview');el.hidden=false;el.innerHTML='Ответ: '+esc(m?.display_name)+' <button type="button" data-action="cancel-reply">×</button>';$('#composer-input').focus();return;}
 if(d.save||d.pin){if($('#dialog').open)$('#dialog').close();await api('/messages/'+(d.save||d.pin)+'/'+(d.save?'save':'pin'),'POST',{});await loadMessages({quiet:true});return;}
 if(d.edit){const m=messages.find(x=>x.id===Number(d.edit));if(m)modal('Редактировать сообщение',`<label class="field">Сообщение<textarea name="body" maxlength="4000" required>${esc(m.body)}</textarea></label>`,async data=>{await api('/messages/'+m.id,'PATCH',data);await loadMessages({quiet:true});},'Сохранить');return;}
 if(d.delete){if($('#dialog').open)$('#dialog').close();if(confirm('Удалить сообщение?')){await api('/messages/'+d.delete,'DELETE');await loadMessages({quiet:true});}return;}
 if(d.reactionMenu){modal('Выбрать реакцию',`<div class="emoji-grid">${reactions.map(r=>`<button type="button" data-react="${d.reactionMenu}" data-emoji="${esc(r)}">${r}</button>`).join('')}</div>`,null);return;}
 if(d.react){await api('/messages/'+d.react+'/reaction','POST',{emoji:d.emoji});if($('#dialog').open)$('#dialog').close();await loadMessages({quiet:true});return;}
 if(d.joinVoice)await joinVoice(Number(d.joinVoice));
}));
$('#dialog-close').innerHTML=ic('close',20);$('#dialog-close').onclick=()=>$('#dialog').close();
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('#workspace').classList.remove('nav-open','members-open','search-open');});
$('#nav-overlay').onclick=()=>$('#workspace').classList.remove('nav-open','members-open');
document.addEventListener('pointerdown',()=>{for(const p of peers.values())if(p.audio?.paused)p.audio.play().catch(()=>{});},{passive:true});
renderAuth();
enter().catch(e=>{if(e.status!==401)toast(e.message,true);showAuth();});
})();
