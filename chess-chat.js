/* Per-match Supabase chat. Only the match participants can read or send.
   Player chat follows the pair: messages from your recent games with the same person stay in the thread. */
(function familyChessChat() {
  'use strict';
  const db = window.chessSupabase;
  const list = document.getElementById('chatList');
  const input = document.getElementById('chatInput');
  const sendButton = document.getElementById('chatSend');
  if (!db || !list || !input || !sendButton) return;


  const css=document.createElement('style');
  css.textContent=
    '#chatList .fc-day{align-self:center;flex:none;color:#888993;font:500 11px -apple-system,sans-serif;margin:15px auto 12px}' +
    '#chatList .fc-row{display:flex;flex:none;flex-direction:column;align-items:flex-start;gap:3px;width:100%;padding:6px 12px;box-sizing:border-box}' +
    '#chatList .fc-row.own{align-items:flex-end}#chatList .fc-row.grouped{padding-top:0}' +
    '#chatList .fc-name{font:500 11px -apple-system,sans-serif;color:#b8b8c2;padding:0 7px}' +
    '#chatList .fc-row.own .fc-name{color:var(--accent-hi)}' +
    '#chatList .fc-bubble{box-sizing:border-box;display:inline-block;max-width:min(78%,560px);width:max-content;padding:10px 14px;' +
    'border-radius:17px 17px 17px 5px;background:#2c2c30;color:#f5f5f6;white-space:pre-wrap;overflow-wrap:anywhere;font:400 16px/1.36 -apple-system,sans-serif}' +
    '#chatList .fc-row.own .fc-bubble{background:var(--accent);color:var(--on-accent);border-radius:17px 17px 5px 17px}' +
    '#chatList .fc-row.pending .fc-bubble{opacity:.65}' +
    '#chatList .fc-time{display:block;font:400 10px -apple-system,sans-serif;color:#898993;padding:1px 7px 0}' +
    '#chatList .fc-error{font-size:13px;color:#ff9797;padding:14px 12px}';
  document.head.append(css);

  const state = {
    id: null, mode: null, view: null, messages: [], pending: [],
    loaded: false, error: '', generation: 0, channel: null, poll: null,
    sending: false, ids: new Set(), pairKey: '', readBusy: false, reread: false, seen: new Set(), names: {}, clearing:false, readAt:'1970-01-01T00:00:00Z', readReady:false, readLoading:false, unread:0, marking:false, markAgain:false, paintKey:''
  };

  const visible = () => {
    const panel = document.getElementById('panel');
    const history = document.getElementById('historyView');
    if (document.hidden || !panel || !history.hidden) return false;
    return window.innerWidth < 900 ? panel.classList.contains('open') : true;
  };
  const table=()=>state.mode==='watch'?'chess_spectator_messages':'chess_chat_messages';
  function canSend(v = state.view) {
    if (!v || !state.id || v.gameId !== state.id || !v.userId ||
        (state.mode==='watch' && v.status!=='active') || state.sending || state.clearing) return false;
    if(state.mode==='watch') return v.mySeat == null;
    if(state.mode==='play' && !['active','finished','over'].includes(v.status)) return false;
    return state.mode==='play' && (v.mySeat==='w'||v.mySeat==='b') &&
      (v.userId===v.whiteId||v.userId===v.blackId);
  }
  function updateInput() {
    const permitted = canSend();
    input.disabled = !permitted;
    sendButton.disabled = !permitted;
    input.placeholder = state.mode === 'watch'
      ? (permitted ? 'Message other spectators…' : 'Spectator chat is closed')
      : !state.id
        ? 'Open a family game to chat'
        : state.mode==='watch' && (state.view?.status === 'finished' || state.view?.status === 'over')
          ? 'This match has ended'
          : state.view?.status === 'waiting'
            ? 'Waiting for your opponent'
            : state.sending ? 'Sending…' : permitted ? 'Type a message…' : 'Chat unavailable';
  }
  function timeLabel(s) {
    const t = new Date(s);
    return Number.isNaN(t.getTime()) ? '' :
      t.toLocaleTimeString([], { hour:'numeric', minute:'2-digit' });
  }
  function note(title, description) {
    const wrapper = document.createElement('div');
    wrapper.className = 'note chat-empty-state';
    const head = document.createElement('strong');
    head.className = 'chat-empty-title';
    head.textContent = title;
    const p = document.createElement('p');
    p.className = 'chat-empty-description';
    p.textContent = description;
    wrapper.append(head,p);
    return wrapper;
  }

  function paint(forceBottom=false) {
    updateInput();
    const entries=[...new Map(state.messages.map(m=>[m.id,m])).values()]
      .sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at) || String(a.id).localeCompare(String(b.id)))
      .slice(-100);
    const pending=state.pending.filter(m=>!entries.some(x=>x.id===m.id))
      .sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at));
    entries.push(...pending);
    const sig=JSON.stringify({game:state.id,mode:state.mode,error:state.error,loaded:state.loaded,
      names:state.names, white:state.view?.whiteName,black:state.view?.blackName,
      entries:entries.map(m=>[m.id,m.sender_id,m.body,m.created_at,!!m.pending])});
    if(sig===state.paintKey){
      if(forceBottom)list.scrollTop=list.scrollHeight;
      return;
    }
    const nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<88;
    const priorScroll=list.scrollTop,priorHeight=list.scrollHeight;
    state.paintKey=sig;
    const frag=document.createDocumentFragment();
    if(!state.id)frag.append(note('Messages','Open an online match to chat.'));
    else if(state.mode==='play'&&state.view?.mySeat==null)
      frag.append(note('Private chat','Only the two players can see these messages.'));
    else if(!entries.length)frag.append(note(state.mode==='watch'?'Spectator chat':'Messages',
      state.loaded?'No messages yet. Say hello.':'Loading messages…'));
    let previous=null,lastDay='',lastGame=null;
    for(const m of entries){
      if(lastGame&&m.game_id&&m.game_id!==lastGame){const g=document.createElement('div');g.className='fc-day fc-game';g.textContent='New game';frag.append(g);previous=null;}
      if(m.game_id)lastGame=m.game_id;
      const date=new Date(m.created_at);
      const day=Number.isNaN(date.getTime())?'':date.toLocaleDateString([],{month:'short',day:'numeric'});
      if(day!==lastDay){
        const dayEl=document.createElement('div');dayEl.className='fc-day';
        dayEl.textContent=day;frag.append(dayEl);lastDay=day;previous=null;
      }
      const mine=m.sender_id===state.view?.userId;
      const grouped=previous?.sender_id===m.sender_id &&
        Date.parse(m.created_at)-Date.parse(previous.created_at)<180000;
      const row=document.createElement('div');
      row.className='fc-row '+(mine?'own':'other')+(grouped?' grouped':'')+(m.pending?' pending':'');
      if(!grouped){
        const label=document.createElement('div');label.className='fc-name';
        label.textContent=mine?'You':state.mode==='watch'
          ? state.names[m.sender_id]||'Spectator'
          : m.sender_id===state.view?.whiteId?(state.view?.whiteName||'White')
          : m.sender_id===state.view?.blackId?(state.view?.blackName||'Black'):'Player';
        row.append(label);
      }
      const bubble=document.createElement('div');bubble.className='fc-bubble';bubble.textContent=m.body;
      const time=document.createElement('time');time.className='fc-time';time.dateTime=m.created_at;
      time.textContent=m.pending?'Sending…':timeLabel(m.created_at);
      row.append(bubble,time);frag.append(row);
      previous=m;
    }
    if(state.error){
      const p=document.createElement('div');p.className='fc-error';p.textContent=state.error;frag.append(p);
    }
    list.replaceChildren(frag);
    if(forceBottom||nearBottom)list.scrollTop=list.scrollHeight;
    else list.scrollTop=Math.max(0,priorScroll+list.scrollHeight-priorHeight);
  }


  function showUnread() {
    const n=Math.max(0,Number(state.unread)||0);
    for(const id of ['unread','unreadFocus']){
      const badge=document.getElementById(id);
      if(!badge)continue;
      badge.hidden=n===0;
      badge.textContent=n>99?'99+':String(n);
    }
    const fab=document.getElementById('chatFab');
    if(fab)fab.setAttribute('aria-label',n?'Open chat, '+n+' unread message'+(n===1?'':'s'):'Open chat');
    try {
      /* the app-icon number is for when you're away; opening the app always resets it to 0 */
      if(n>0&&document.hidden)void navigator.setAppBadge?.(n)?.catch?.(()=>{});
      else if(!document.hidden)void navigator.clearAppBadge?.()?.catch?.(()=>{});
    }catch{}
  }
  async function loadReceipt(){
    if(state.readReady||state.readLoading||!state.id||!state.view?.userId)return;
    const id=state.id,uid=state.view.userId,mode=state.mode,epoch=state.generation;
    state.readLoading=true;
    try {
      const {data,error}=await db.from('chess_chat_read_state').select('read_at')
        .eq('game_id',id).eq('user_id',uid).eq('channel',mode).maybeSingle();
      if(error)throw error;
      if(epoch!==state.generation||state.id!==id)return;
      state.readAt=data?.read_at||'1970-01-01T00:00:00Z';
      state.readReady=true;
      if(visible())void markRead();
      else void updateUnread();
    } catch(e){console.warn('Could not load chess unread status',e?.message||'unknown');}
    finally{if(epoch===state.generation)state.readLoading=false;}
  }
  async function updateUnread(){
    if(!state.id||!state.view?.userId||!state.readReady)return;
    if(visible()){
      if(state.unread>0)void markRead();
      return;
    }
    const id=state.id,uid=state.view.userId,epoch=state.generation;
    const {count,error}=await db.from(table())
      .select('id',{count:'exact',head:true})
      .eq('game_id',id).neq('sender_id',uid)
      .gt('created_at',state.readAt);
    if(error||epoch!==state.generation||state.id!==id)return;
    state.unread=count||0;showUnread();
  }
  async function markRead(){
    if(!state.id||!state.view?.userId||!state.loaded||!state.readReady||!visible())return;
    if(state.marking){state.markAgain=true;return;}
    state.marking=true;
    const id=state.id,epoch=state.generation,mode=state.mode;
    try {
      const {data,error}=await db.rpc('chess_mark_chat_read',{p_game_id:id,p_channel:mode});
      if(error)throw error;
      if(epoch!==state.generation||state.id!==id)return;
      state.readAt=data;
      state.unread=0;showUnread();
    }catch(e){console.warn('Could not mark chess messages read',e?.message||'unknown');}
    finally{
      if(epoch===state.generation){
        state.marking=false;
        if(state.markAgain){state.markAgain=false;void markRead();}
      }
    }
  }
  function accept(rows,forceBottom=false,replace=false){
    if(!state.id)return;
    const latest=new Map((replace?[]:state.messages).map(m=>[m.id,m]));
    for(const row of rows||[]){
      if(!row||(row.game_id!==state.id&&!state.ids.has(row.game_id))||typeof row.body!=='string')continue;
      latest.set(row.id,row);
      state.pending=state.pending.filter(m=>m.id!==row.id);
    }
    state.messages=[...latest.values()]
      .sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||String(a.id).localeCompare(String(b.id)))
      .slice(-100);
    state.loaded=true;
    paint(forceBottom);
    if(state.readReady){
      if(visible())void markRead();
      else void updateUnread();
    }
  }

  async function refresh() {
    if (!state.id || !['play','watch'].includes(state.mode)) return;
    if (state.readBusy) {state.reread=true;return;}
    state.readBusy=true;
    const id=state.id,generation=state.generation;
    try {
      /* players: this game plus recent games with the same opponent, so the conversation carries on */
      let ids=[id];
      const v=state.view;
      if(state.mode==='play'&&v?.whiteId&&v?.blackId){
        const a=v.whiteId,b=v.blackId;
        const {data:games}=await db.from('chess_games').select('id')
          .in('white_player_id',[a,b]).in('black_player_id',[a,b])
          .order('created_at',{ascending:false}).limit(15);
        if(id!==state.id||generation!==state.generation) return;
        ids=[...new Set([id,...(games||[]).map(g=>g.id)])];
      }
      state.ids=new Set(ids);
      const {data,error}=await db.from(table())
        .select('id,game_id,sender_id,body,created_at')
        .in('game_id',ids)
        .order('created_at',{ascending:false})
        .limit(100);
      if (id!==state.id||generation!==state.generation) return;
      if (error) {state.error='Messages couldn’t load: '+error.message;paint();return;}
      state.error='';
      if(state.mode==='watch'&&data?.length){
        const ids=[...new Set(data.map(m=>m.sender_id))];
        const {data:players}=await db.from('chess_profiles')
          .select('id,display_name').in('id',ids);
        if(generation!==state.generation||id!==state.id)return;
        state.names=Object.fromEntries((players||[]).map(p=>[p.id,p.display_name]));
      }
      accept((data||[]).reverse(),false,true);
    } catch(e) {
      if (id===state.id&&generation===state.generation) {
        state.error='Messages couldn’t load: '+(e?.message||'Check your connection.');
        paint();
      }
    } finally {
      if (generation===state.generation) {
        state.readBusy=false;
        if(state.reread) {state.reread=false;void refresh();}
      }
    }
  }
  function stop() {
    state.generation++;
    if(state.poll){clearInterval(state.poll);state.poll=null;}
    if(state.channel){void db.removeChannel(state.channel);state.channel=null;}
    state.id=null;state.mode=null;state.view=null;state.messages=[];state.pending=[];
    state.loaded=false;state.error='';state.sending=false;state.readBusy=false;
    state.clearing=false;state.names={};
    state.readAt='1970-01-01T00:00:00Z';state.readReady=false;state.readLoading=false;
    state.unread=0;state.marking=false;state.markAgain=false;state.paintKey='';
    state.reread=false;state.seen.clear();state.ids=new Set();state.pairKey='';
    showUnread();updateInput();
  }
  function begin(id,mode) {
    stop();
    if(!id)return;
    state.id=id;state.mode=mode;
    if(mode!=='play'&&mode!=='watch'){paint();return;}
    void refresh();
    state.channel=db.channel('family-chess-chat-'+mode+'-'+id)
      .on('postgres_changes',{
        event:'INSERT',schema:'public',table:table(),
        filter:'game_id=eq.'+id
      },({new:message})=>{
        if(id!==state.id)return;
        accept([message], false);
        if(state.mode==='watch'&&!state.names[message.sender_id])void refresh();
      })
      .on('postgres_changes',{
        event:'DELETE',schema:'public',table:table()
      },()=>{if(id===state.id)void refresh();})
      .subscribe();
    state.poll=setInterval(()=>{if(state.id===id){void refresh();void updateUnread();}},12000);
  }
  async function send(raw) {
    const text=String(raw||'').replace(/\s+/g,' ').trim().slice(0,400);
    if(!text)return;
    if(!canSend()) {
      if(!input.value)input.value=text;
      state.error='Open an active game to send messages.';
      paint();return;
    }
    const id=state.id,generation=state.generation,userId=state.view.userId;
    const messageId=crypto.randomUUID();
    const optimistic={
      id:messageId,game_id:id,sender_id:userId,body:text,
      created_at:new Date().toISOString(),pending:true
    };
    state.pending.push(optimistic);
    state.sending=true;state.error='';
    paint(true);
    try {
      const {data,error}=await db.from(table())
        .insert({id:messageId,game_id:id,sender_id:userId,body:text})
        .select('id,game_id,sender_id,body,created_at')
        .single();
      if (error) throw error;
      if(generation!==state.generation || id!==state.id)return;
      state.pending=state.pending.filter(m=>m.id!==messageId);
      accept([data],true);
    } catch(e) {
      if(generation!==state.generation||id!==state.id)return;
      state.pending=state.pending.filter(m=>m.id!==messageId);
      if(!input.value)input.value=text;
      state.error='Message not sent: '+(e?.message||'Try again.');
      paint();
    } finally {
      if(generation===state.generation){
        state.sending=false;updateInput();
      }
    }
  }
  async function clear() {
    if(!state.id||!state.view?.userId)throw new Error('Open a game first.');
    const id=state.id,mode=state.mode,generation=state.generation,uid=state.view.userId;
    if(mode!=='play'&&mode!=='watch')throw new Error('No online chat selected.');
    if(state.clearing) return;
    state.clearing=true;updateInput();
    try {
      let q=db.from(table()).delete().eq('game_id',id);
      if(mode==='watch')q=q.eq('sender_id',uid);
      const {error}=await q;
      if(error)throw error;
      if(generation!==state.generation)return;
      state.pending=[];
      state.error='';
      await refresh();
    }finally{
      if(generation===state.generation){state.clearing=false;updateInput();}
    }
  }

  function render(view,forceBottom=false){
    state.view=view;
    /* first time we know both players (or they changed): reload so the older games' messages join in */
    const pk=state.mode==='play'&&view?.whiteId&&view?.blackId?[view.whiteId,view.blackId].sort().join(':'):'';
    if(pk&&pk!==state.pairKey){state.pairKey=pk;void refresh();}
    const title=document.querySelector('#panel .chat-title');
    if(title)title.textContent=state.mode==='watch'?'Spectators':'Chat';
    paint(forceBottom);
    if(!state.readReady)void loadReceipt();
    if(visible()&&state.loaded&&state.readReady&&state.unread>0)void markRead();
  }
  function opened(){
    if(visible()){paint(true);void markRead();}
    else void updateUnread();
  }
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)opened();
  });
  window.familyChessChat={ render, canSend, send, clear, opened, mode:()=>state.mode };
  window.addEventListener('familyChessMatchChanged',event=>{
    const detail=event.detail||{};
    if(detail.id&&detail.mode){begin(detail.id,detail.mode);}
    else stop();
  });
  db.auth.onAuthStateChange((_event,session)=>{
    if(!session?.user) setTimeout(stop,0);
  });
})();
