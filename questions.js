const fs=require('fs'),path=require('path');
const list=[];
fs.readFileSync(path.join(__dirname,'questions.txt'),'utf8').replace(/^\uFEFF/,'').split(/\r?\n/).forEach((line,n)=>{
  line=line.trim();if(!line||line.startsWith('#'))return;
  const i=line.indexOf(':'),t=line.slice(0,i).trim(),a=line.slice(i+1).split(/[,،]/).map(x=>x.trim()).filter(Boolean);
  if(i<1||!t||a.length<2)return console.warn('سطر '+(n+1)+' في questions.txt ناقص، اتخطيته');
  list.push({t,a});
});
module.exports=list;

const file=path.join(__dirname,'Match.html');
if(fs.existsSync(file)){
  const m=fs.readFileSync(file,'utf8').match(/const QUESTIONS = (\[[\s\S]*?\n\s*\]);/);
  if(m)for(const x of require('vm').runInNewContext('('+m[1]+')',{},{timeout:1000})){
    const groups=[];let prev=[];
    for(const a of x.answers){ // يدمج "صلاح" و"محمد صلاح" في إجابة واحدة
      const w=a.split(' '),same=prev.length&&(w.every(v=>prev.includes(v))||prev.every(v=>w.includes(v)))||a==='ساحل العاج'&&prev.join(' ')==='كوت ديفوار';
      if(same)groups[groups.length-1]+='|'+a;else groups.push(a);prev=w}
    if(groups.length>=6)module.exports.push({t:x.prompt.replace(/^قول اسم /,''),c:x.category,a:groups});
  }
}
