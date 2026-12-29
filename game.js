'use strict';
const $ = id => document.getElementById(id);
const board = $('board');
const ctx = board.getContext('2d');
const W = board.width, H = board.height;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const toolButtons = [...document.querySelectorAll('[data-tool]')];
const tools = {
  hammer:{name:'고무망치',color:'#ffbc83',damage:15},
  wrench:{name:'렌치',color:'#d2d9ff',damage:10,bonus:'hinge'},
  spark:{name:'스파크 건',color:'#8aeaff',damage:10,bonus:'screen'},
  drop:{name:'추',color:'#f9a5c8',damage:11,bonus:'keys'}
};
const partNames = {screen:'화면',hinge:'힌지',keys:'키보드'};
const keycaps = Array.from({length:40},(_,i)=>{
  const row=Math.floor(i/10),col=i%10;
  return {x:258+col*(42+row*.7)-row*3.2,y:418+row*14,w:36+row*.58};
});
let game, sound = true, audioContext, lastFrame = 0;

function reset(focus=false){
  game={tool:game?.tool||'hammer',hp:100,hits:0,parts:{screen:0,hinge:0,keys:0},
    used:new Set(),cracks:[],lostKeys:new Set(),sparks:[],dents:[],aim:null,action:null,finishAt:0};
  $('finish').hidden=true;
  $('log').textContent='도구를 고르고 노트북을 타격하세요.';
  sync();
  if(focus)board.focus({preventScroll:true});
}
function sync(){
  $('health').textContent=game.hp+'%';
  $('durability').value=game.hp;
  $('hits').textContent=game.hits;
  $('toolsUsed').textContent=game.used.size;
  $('machine').textContent=game.hp===0?'전원 차단':game.hp<40?'심각한 손상':game.hits?'손상 감지':'대기 중';
  for(const button of toolButtons)button.setAttribute('aria-pressed',String(button.dataset.tool===game.tool));
}
function select(tool){
  if(!Object.hasOwn(tools,tool))return;
  game.tool=tool;
  sync();
  $('log').textContent=tools[tool].name+' 선택';
}
function zone(x,y){
  if(x>=242&&x<=698&&y>=106&&y<383)return 'screen';
  if(x>=235&&x<=705&&y>=383&&y<410)return 'hinge';
  if(y>=410&&y<=524&&Math.abs(x-470)<=239+(y-410)*.58)return 'keys';
  return null;
}
function position(event){
  const {left,top,width,height}=board.getBoundingClientRect();
  return {x:(event.clientX-left)*W/width,y:(event.clientY-top)*H/height};
}
function readyAudio(){
  if(!sound)return;
  try{
    audioContext??=new AudioContext();
    if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
  }catch{}
}
function impactAudio(tool){
  if(!sound||audioContext?.state!=='running')return;
  const a=audioContext, t=a.currentTime, duration=tool==='spark'?.19:.13;
  const buffer=a.createBuffer(1,Math.ceil(a.sampleRate*duration),a.sampleRate);
  const samples=buffer.getChannelData(0);
  let filtered=0;
  for(let i=0;i<samples.length;i++){
    const n=Math.random()*2-1, p=i/samples.length;
    filtered=.75*filtered+.25*n;
    samples[i]=(tool==='spark'?n:filtered)*Math.exp(-p*6)*(tool==='spark'&&i%37>12?.15:1)*.42;
  }
  const node=a.createBufferSource();node.buffer=buffer;node.connect(a.destination);node.start(t);
  if(tool==='spark')return;
  const oscillator=a.createOscillator(), volume=a.createGain();
  oscillator.type=tool==='wrench'?'triangle':'sine';
  oscillator.frequency.setValueAtTime(tool==='wrench'?620:105,t);
  oscillator.frequency.exponentialRampToValueAtTime(tool==='wrench'?174:42,t+duration);
  volume.gain.setValueAtTime(.16,t);volume.gain.exponentialRampToValueAtTime(.001,t+duration);
  oscillator.connect(volume).connect(a.destination);oscillator.start(t);oscillator.stop(t+duration);
}
function hit(point){
  if(!game.hp||game.action)return;
  const part=zone(point.x,point.y);
  if(!part){$('log').textContent='작업대 위 노트북의 화면, 힌지 또는 키보드를 눌러 보세요.';return;}
  readyAudio();
  const start=performance.now(), tool=game.tool;
  game.action={...point,part,tool,start,impactAt:tool==='drop'?135:94,done:false};
}
function impact(action, now){
  action.done=true;
  const {x,y,part,tool}=action, data=tools[tool];
  const removed=Math.min(game.hp,data.damage+(data.bonus===part?10:0));
  game.hp-=removed;game.parts[part]+=removed;game.hits++;game.used.add(tool);
  if(part==='screen'){
    game.cracks.push({x:Math.max(267,Math.min(672,x)),y:Math.max(125,Math.min(368,y)),seed:Math.random()*8,size:29+removed*1.8});
  }else if(part==='keys'){
    const near=keycaps.map((k,i)=>({i,d:Math.hypot(k.x+19-x,k.y+5-y)}))
      .filter(k=>!game.lostKeys.has(k.i)).sort((a,b)=>a.d-b.d);
    near.slice(0,tool==='drop'?6:3).forEach(k=>game.lostKeys.add(k.i));
    game.dents.push({x,y});
  }else game.dents.push({x,y:399});
  const count=game.hp===0?70:tool==='spark'?27:21;
  for(let i=0;i<count;i++){
    const angle=Math.random()*Math.PI*2, force=75+Math.random()*240;
    game.sparks.push({x,y,vx:Math.cos(angle)*force,vy:Math.sin(angle)*force-95,
      color:i%3?data.color:'#fff6ea',size:2+Math.random()*4,start:now,life:.26+Math.random()*.48});
  }
  if(!game.hp)game.finishAt=now+590;
  impactAudio(tool);
  $('log').textContent=data.name+' · '+partNames[part]+' 내구도 −'+removed+(removed>data.damage?' · 적중 보너스':'');
  sync();
}
function box(x,y,w,h,r,color){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=color;ctx.fill();
}
function polygon(points,color){
  ctx.beginPath();ctx.moveTo(...points[0]);
  for(const point of points.slice(1))ctx.lineTo(...point);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
}
function line(points,color,width=1){
  ctx.beginPath();ctx.moveTo(...points[0]);
  for(const p of points.slice(1))ctx.lineTo(...p);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function dot(x,y,r,color){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
}
function textAt(text,x,y,color,size=16){
  ctx.font='700 '+size+'px ui-monospace, monospace';ctx.fillStyle=color;ctx.fillText(text,x,y);
}
function workshop(){
  const light=ctx.createRadialGradient(440,280,20,440,280,560);
  light.addColorStop(0,'#675068');light.addColorStop(1,'#272537');
  ctx.fillStyle=light;ctx.fillRect(0,0,W,H);
  for(let y=28;y<360;y+=31)for(let x=27;x<W;x+=31)dot(x,y,1.8,'#27253770');
  polygon([[0,421],[940,421],[940,600],[0,600]],'#9a6765');
  polygon([[0,442],[940,442],[940,600],[0,600]],'#895963');
  for(let y=453;y<600;y+=23)line([[0,y],[940,y]],'#714b594f');
  for(let x=60;x<940;x+=70)line([[x,571],[x+27,571]],'#dfa39566',3);
  box(57,52,135,64,6,'#2a2839');box(63,58,123,50,4,'#493648');
  textAt('AFTER HOURS',75,78,'#ffce9e',14);textAt('REPAIR DESK',75,96,'#d5b7bc',12);
  box(737,52,151,8,4,'#343043');box(775,60,74,14,4,'#ffc999');
  polygon([[777,74],[848,74],[926,424],[696,424]],'#ffd0a911');
  ctx.save();ctx.translate(112,468);ctx.rotate(-.15);
  box(-58,-24,116,48,3,'#dabc94');line([[-43,-10],[45,-10]],'#a78f80',2);
  textAt('BENCH 01',-42,9,'#693e51',13);ctx.restore();
  box(801,453,68,51,8,'#493847');box(801,450,68,24,7,'#695066');
  dot(836,460,10,'#383043');dot(836,460,5,'#f5b482');
}
function display(now){
  box(242,106,456,286,16,'#b2a5c5');
  box(247,111,446,276,13,'#363145');
  box(264,124,412,248,7,game.hp===0?'#161624':'#172438');
  dot(470,116,2,'#e7bdcb');
  ctx.save();ctx.beginPath();ctx.roundRect(264,124,412,248,7);ctx.clip();
  if(game.hp>0){
    ctx.fillStyle='#7796bd15';
    for(let y=133;y<372;y+=6)ctx.fillRect(264,y,412,1);
    box(288,153,368,186,7,'#23344e');
    box(289,155,366,28,5,'#334963');
    for(let i=0;i<3;i++)dot(304+i*13,169,3,['#ff988f','#ffcc8b','#95dabc'][i]);
    textAt('SERVICE CONSOLE',304,220,'#bbd6f0',20);
    textAt(game.hits?'CHECKING HARDWARE …':'SYSTEM ONLINE',305,249,game.hits?'#ffb894':'#9bddbb',14);
    box(305,270,327,8,4,'#152338');box(305,270,327*(game.hp/100),8,4,'#8dd3d2');
    textAt('BENCH / 01',306,312,'#839bb8',11);
    if(game.parts.screen>14){
      for(let i=0;i<7;i++){
        const y=128+(i*42+Math.floor(now/105)*17)%235;
        box(264+(i*77)%150,y,195+(i*31)%135,2+i%3,0,i%2?'#a97ea160':'#7fd8df69');
      }
    }
  }
  for(const crack of game.cracks){
    for(let i=0;i<7;i++){
      const a=crack.seed+i*.91, size=crack.size*(.7+i%3*.31), {x,y}=crack;
      const bend=[x+Math.cos(a+.13)*size*.54,y+Math.sin(a+.13)*size*.54];
      const end=[x+Math.cos(a)*size,y+Math.sin(a)*size];
      line([[x,y],bend,end],game.hp?'#dbe9ffbf':'#a0a5c7ae',1.4);
      line([bend,[bend[0]+Math.cos(a+.44)*size*.28,bend[1]+Math.sin(a+.44)*size*.28]],'#c1cde885');
    }
    dot(crack.x,crack.y,2.8,'#edf8ff');
  }
  ctx.restore();
}
function laptop(now){
  const action=game.action, age=action&&now-action.start-action.impactAt;
  const shake=!reduceMotion.matches&&age>=0&&age<130?(1-age/130)*Math.sin(age*.1)*7:0;
  ctx.save();ctx.translate(shake,0);
  ctx.save();ctx.translate(470,386);ctx.rotate(game.parts.hinge>12?-.045:0);ctx.translate(-470,-386);
  display(now);ctx.restore();
  polygon([[246,388],[692,388],[774,504],[756,522],[184,522],[166,504]],'#353047');
  polygon([[246,389],[692,389],[774,504],[166,504]],'#a295b8');
  box(246,391,448,12,5,game.parts.hinge>12?'#614656':'#6e6284');
  line([[175,505],[766,505]],'#dad0e1',2);
  for(const k of keycaps){
    const lost=game.lostKeys.has(keycaps.indexOf(k));
    box(k.x,k.y,k.w,9,2,lost?'#594b68':'#443b55');
    if(!lost)box(k.x+3,k.y+2,6,1,0,'#aa9ab9');
  }
  box(421,478,98,14,3,'#877a9e');
  for(const d of game.dents){
    line([[d.x-11,d.y-2],[d.x-4,d.y+4],[d.x+1,d.y],[d.x+9,d.y+3]],'#684142',2);
  }
  ctx.restore();
}
function drawTool(a, now){
  const elapsed=now-a.start, swing=Math.max(0,1-elapsed/a.impactAt);
  const lift=elapsed<a.impactAt?swing*79:Math.min(105,(elapsed-a.impactAt)*.75);
  ctx.save();ctx.translate(a.x+24,a.y-lift);
  ctx.rotate(a.tool==='drop'?0:-.24-swing*.66);
  if(a.tool==='hammer'){
    box(-3,-8,10,79,4,'#d39372');box(-36,-20,70,28,6,'#554358');box(-30,-17,56,7,3,'#f7ab7f');
  }else if(a.tool==='wrench'){
    box(-4,-4,12,74,5,'#acb7d2');
    polygon([[-19,-24],[-7,-22],[-7,-10],[8,-9],[11,-21],[20,-24],[20,-7],[8,8],[-8,8],[-20,-6]],'#ced8e9');
  }else if(a.tool==='spark'){
    box(-15,-8,49,22,5,'#24839e');box(8,12,13,32,3,'#35486d');box(-25,-4,15,12,3,'#9dedf6');
    line([[-23,2],[-36,11],[-47,4],[-57,19]],'#b9f6ff',3);
  }else{
    polygon([[-22,-20],[21,-20],[34,5],[30,16],[-30,16],[-34,5]],'#c587ac');
    box(-8,-28,16,10,2,'#eac3db');line([[-22,-15],[21,-15]],'#ffd2e5',3);
  }
  ctx.restore();
}
function frame(now){
  if(!lastFrame||now-lastFrame>=15){
    lastFrame=now;
    const action=game.action;
    if(action&&!action.done&&now-action.start>=action.impactAt)impact(action,now);
    if(action&&now-action.start>320)game.action=null;
    workshop();laptop(now);
    if(game.aim&&game.hp&&!game.action&&zone(game.aim.x,game.aim.y)){
      const {x,y}=game.aim;
      line([[x-10,y],[x-4,y]],'#ffd6ad',2);line([[x+4,y],[x+10,y]],'#ffd6ad',2);
      line([[x,y-10],[x,y-4]],'#ffd6ad',2);line([[x,y+4],[x,y+10]],'#ffd6ad',2);
    }
    if(game.action)drawTool(game.action,now);
    game.sparks=game.sparks.filter(p=>(now-p.start)/1000<p.life);
    for(const p of game.sparks){
      if(reduceMotion.matches&&p.size<4)continue;
      const t=(now-p.start)/1000;
      ctx.globalAlpha=Math.max(0,1-t/p.life);
      box(p.x+p.vx*t,p.y+p.vy*t+220*t*t,p.size,p.size*.62,1,p.color);
    }
    ctx.globalAlpha=1;
    if(game.finishAt&&now>=game.finishAt){
      game.finishAt=0;$('finishText').textContent=game.hits+'번 타격 · 도구 '+game.used.size+'종 사용';
      $('finish').hidden=false;$('again').focus({preventScroll:true});
    }
  }
  requestAnimationFrame(frame);
}

for(const button of toolButtons)button.onclick=()=>select(button.dataset.tool);
board.onpointerdown=event=>{if(event.button===0)hit(position(event));};
board.onpointermove=event=>{game.aim=event.pointerType==='mouse'?position(event):null;};
board.onpointerleave=()=>{game.aim=null;};
$('sound').onclick=()=>{
  sound=!sound;$('sound').setAttribute('aria-pressed',String(sound));
  $('sound').textContent=sound?'소리 켜짐':'소리 꺼짐';
  if(sound)readyAudio();
};
$('reset').onclick=()=>reset(true);
$('again').onclick=()=>reset(true);
window.addEventListener('keydown',event=>{
  if(event.altKey||event.ctrlKey||event.metaKey||event.repeat)return;
  const index='1234'.indexOf(event.key);
  if(event.key.length===1&&index>=0){select(Object.keys(tools)[index]);return;}
  if(event.key.toLowerCase()==='r'){reset(true);return;}
  if(document.activeElement===board&&[' ','Enter'].includes(event.key)){
    event.preventDefault();
    const part=tools[game.tool].bonus||'screen';
    hit(part==='keys'?{x:470,y:448}:part==='hinge'?{x:470,y:396}:{x:470,y:234});
  }
});
reset();
requestAnimationFrame(frame);
