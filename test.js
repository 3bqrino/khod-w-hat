const test=require('node:test'),assert=require('assert'),{spawn}=require('child_process'),io=require('socket.io-client');
const PORT=3200,sleep=ms=>new Promise(r=>setTimeout(r,ms));
function client(){const s=io('http://localhost:'+PORT,{transports:['websocket']});s.on('state',v=>s.state=v);s.on('bad',v=>s.bad=v);
  s.join=d=>new Promise(res=>s.emit('join',d,r=>{s.me=r;res(r)}));return s}
test('أوضة وماتش وخروج ورجوع',async t=>{
  const srv=spawn('node',['server.js'],{env:{...process.env,PORT}});await sleep(800);
  const all=[];t.after(()=>{all.forEach(c=>c.close());srv.kill()});
  for(let i=0;i<7;i++)all.push(client());
  const {code}=await all[0].join({name:'p0'});
  for(let i=1;i<6;i++)await all[i].join({name:'p'+i,code});
  assert.ok((await all[6].join({name:'p6',code})).error,'اللاعب السابع مرفوض');
  all[1].emit('start');await sleep(200);assert.equal(all[0].state.phase,'wait','الهوست بس يبدأ');
  all[0].emit('start');await sleep(200);
  const by=id=>all.find(c=>c.me.id===id),QS=require('./questions');
  const s=all[0].state,q=QS.find(q=>q.t===s.q),answer=q.a[0].split('|')[0];
  by(s.turn).emit('answer',answer);await sleep(200);
  assert.equal(all[0].state.limit,28000,'الوقت بيقل');
  by(all[0].state.turn).emit('answer',answer);await sleep(200);
  assert.ok(by(all[0].state.turn).bad,'الإجابة المكررة مرفوضة');
  const me=all[0].me;all[0].close();await sleep(200);
  assert.notEqual(all[1].state.host,me.id,'الهوست اتنقل');
  const back=client();all.push(back);await back.join({code,token:me.token});await sleep(200);
  assert.equal(back.me.id,me.id);assert.equal(back.state.players.length,6,'من غير تكرار');
});
