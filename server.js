const express=require('express'),http=require('http'),crypto=require('crypto');
const QUESTIONS=require('./questions');
const app=express(),server=http.createServer(app),io=require('socket.io')(server);
app.use(express.static('public'));
const rooms=new Map(), START=30000, STEP=2000, MIN=10000;
const norm=s=>String(s).slice(0,60).replace(/[\u064B-\u0652ـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').trim().split(/\s+/).map(w=>w.replace(/^ال/,'')).join('');
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=crypto.randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const alive=r=>r.players.filter(p=>p.hearts>0);
function send(r){io.to(r.code).emit('state',{code:r.code,phase:r.phase,host:r.host,turn:r.turn,q:r.q&&r.q.t,cat:r.q&&r.q.c,used:r.used,msg:r.msg,winner:r.winner,
  left:Math.max(0,(r.ends||0)-Date.now()),limit:r.limit,
  players:r.players.map(p=>({id:p.id,name:p.name,kit:p.kit,hearts:p.hearts,score:p.score,online:p.online}))})}
function finish(r,w){clearTimeout(r.timer);r.phase='end';r.winner=w&&w.id;send(r)}
function newQuestion(r){r.q=r.deck.pop();r.used=[];r.taken=new Set();r.limit=START;return !!r.q}
function nextTurn(r){
  const a=alive(r);if(a.length<2)return finish(r,a[0]);
  let i=r.players.findIndex(p=>p.id===r.turn);
  do i=(i+1)%r.players.length;while(!r.players[i].hearts);
  r.turn=r.players[i].id;clearTimeout(r.timer);r.ends=Date.now()+r.limit;
  r.timer=setTimeout(()=>fail(r,'الوقت خلص'),r.limit);send(r)}
function fail(r,why){
  const p=r.players.find(p=>p.id===r.turn);p.hearts--;r.msg=`${why}! ${p.name} خسر قلب`;
  if(alive(r).length<2)return finish(r,alive(r)[0]);
  // لو الأسئلة خلصت: أكتر قلوب ثم أكتر إجابات
  if(!newQuestion(r))return finish(r,alive(r).sort((a,b)=>b.hearts-a.hearts||b.score-a.score)[0]);
  nextTurn(r)}
io.on('connection',s=>{
  let r,me,last=0;
  s.on('join',(d,cb)=>{
    if(typeof cb!=='function')return;d=d||{};
    const code=String(d.code||'').toUpperCase();
    let room=code?rooms.get(code):null;
    if(code&&!room)return cb({error:'الأوضة دي مش موجودة'});
    let p=room&&room.players.find(p=>p.token===d.token);
    if(!p){
      const name=String(d.name||'').trim().slice(0,14);
      if(!name)return cb({error:'اكتب اسمك الأول'});
      if(room&&room.phase!=='wait')return cb({error:'الماتش بدأ خلاص'});
      if(room&&room.players.length>=6)return cb({error:'الأوضة كاملة'});
      p={id:crypto.randomUUID(),token:crypto.randomUUID(),name,kit:Math.min(5,Math.max(0,d.kit|0)),hearts:3,score:0};
      if(!room){const c=crypto.randomBytes(3).toString('hex').toUpperCase();room={code:c,players:[],phase:'wait',host:p.id,used:[]};rooms.set(c,room)}
      room.players.push(p)}
    r=room;me=p;p.online=true;p.sid=s.id;clearTimeout(r.gc);s.join(r.code);
    cb({id:p.id,token:p.token,code:r.code});send(r)});
  s.on('start',()=>{
    if(!r||r.host!==me.id||r.phase==='play')return;
    r.players=r.players.filter(p=>p.online);
    if(r.players.length<2)return send(r);
    r.players=shuffle(r.players);r.players.forEach(p=>{p.hearts=3;p.score=0});
    r.deck=shuffle(QUESTIONS);r.phase='play';r.msg='';r.turn=null;newQuestion(r);nextTurn(r)});
  const myTurn=()=>r&&r.phase==='play'&&r.turn===me.id&&Date.now()<r.ends;
  s.on('answer',text=>{
    if(!myTurn()||Date.now()-last<400)return;last=Date.now();
    const n=norm(text),i=r.q.a.findIndex(x=>x.split('|').some(v=>norm(v)===n));
    if(i<0)return s.emit('bad','مش في الإجابات، جرب تاني');
    if(r.taken.has(i))return s.emit('bad','اتقالت قبل كده');
    r.taken.add(i);r.used.push(r.q.a[i].split('|')[0]);me.score++;
    r.limit=Math.max(MIN,r.limit-STEP);r.msg=`${me.name}: صح!`;
    if(r.taken.size===r.q.a.length&&!newQuestion(r))return finish(r,alive(r).sort((a,b)=>b.score-a.score)[0]);
    nextTurn(r)});
  s.on('skip',()=>{if(myTurn())fail(r,'معرفش')});
  s.on('disconnect',()=>{
    if(!r||me.sid!==s.id)return;me.online=false;
    if(r.host===me.id){const h=r.players.find(p=>p.online);if(h)r.host=h.id}
    if(!r.players.some(p=>p.online))r.gc=setTimeout(()=>{clearTimeout(r.timer);rooms.delete(r.code)},600000);
    send(r)});
});
server.listen(process.env.PORT||3000,()=>console.log('http://localhost:'+(process.env.PORT||3000)));
