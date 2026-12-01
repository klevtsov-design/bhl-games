'use strict';

const $ = id => document.getElementById(id);
const canvas = $('scene'), ctx = canvas.getContext('2d');
const lanes = [-1, 0, 1], reach = 128, jumpTime = .78, maxSpeed = 40;
let width, height, scenery, state = 'home', travel = 0, elapsed = 0;
let lane = 0, slide = 0, jump = 0, rows = [], nextRow = 40, safeLane = 0;
let gifts = 0, score = 0, best = 0, shield = false, magnet = 0, boost = 0;
let lastTime = 0, clock = 0, notice = '', noticeUntil = 0, tg, impact = '';
try { best = Math.max(0, Number(localStorage.getItem('toratau-runner-best')) || 0); } catch {}
const logo = $('logo');
logo.onload = () => { logo.hidden = false; $('league').hidden = true; };
logo.src = 'bhl-logo.png';

function setupTelegram() {
  tg = window.Telegram?.WebApp;
  if (!tg) return;
  tg.ready?.();
  tg.expand?.();
  tg.disableVerticalSwipes?.();
  tg.BackButton?.onClick?.(() => { if (state === 'pause') setState('run'); });
}
function renderScreen() {
  const running = state === 'run';
  $('screen').hidden = running;
  $('pause').hidden = !running;
  $('hud').hidden = !running;
  $('titleArt').hidden = state !== 'home';
  $('extra').textContent = '';
  const menu = {
    home: `<p>Предновогодний заезд у Торатау</p><div class="actions"><button class="primary" data-act="start">На лёд</button><button data-act="rules">Как играть</button></div><p>Рекорд · ${best.toLocaleString('ru-RU')} очков</p>`,
    rules: `<h2>Как играть</h2><p>Свайп влево или вправо меняет полосу. Свайп вверх — прыжок. На клавиатуре работают стрелки и пробел.</p><p>Фан-барьеры и соперников объезжай. Снежные валы и сумки можно перепрыгнуть. Подарок даёт 100 очков.</p><p>Ускорение даёт больше очков за дистанцию, магнит собирает подарки с соседних полос, щит выдерживает один удар.</p><div class="actions"><button data-act="home">Назад</button><button class="primary" data-act="start">На лёд</button></div>`,
    pause: `<h2>Пауза</h2><p>${Math.floor(travel)} м · ${gifts} подарков</p><div class="actions"><button data-act="home">В меню</button><button class="primary" data-act="resume">Продолжить</button></div>`,
    end: `<h2>Заезд окончен</h2><p>${impact}</p><p class="stats"><strong>${score} очков</strong><span>${Math.floor(travel)} м</span><span>🎁 ${gifts}</span></p><p>Рекорд · ${best.toLocaleString('ru-RU')}</p><input id="name" aria-label="Имя на открытке" placeholder="Имя для открытки" maxlength="24"><div class="actions"><button data-act="home">В меню</button><button class="primary" data-act="start">Ещё заезд</button><button class="wide" data-act="share">Поделиться открыткой</button><button class="wide" data-act="save">Скачать PNG</button></div><p id="shareStatus" role="status"></p>`
  };
  if (!running) {
    $('panel').innerHTML = menu[state];
    if (state === 'end' && tg?.initDataUnsafe?.user?.first_name) $('name').value = tg.initDataUnsafe.user.first_name.slice(0,24);
  }
  if (state === 'pause') tg?.BackButton?.show?.();
  else tg?.BackButton?.hide?.();
}
function setState(value) { state = value; renderScreen(); }
function start() {
  travel = elapsed = gifts = score = lane = slide = jump = magnet = boost = 0;
  shield = false; rows = []; nextRow = 40; safeLane = 0; notice = ''; noticeUntil = 0;
  fillRows(); setState('run');
}
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function generateRow(previous, distance) {
  const safe = pick(lanes.filter(candidate => Math.abs(candidate - previous) <= 1));
  const others = lanes.filter(candidate => candidate !== safe);
  const blocked = pick(others);
  const obstacles = distance < 140 ? ['barrier','snow','bag'] : ['barrier','snow','bag','rival'];
  const contents = [{lane:blocked, type:pick(obstacles), arrow:Math.sign(safe-blocked)}];
  const third = others.find(candidate => candidate !== blocked);
  if (distance > 110 && Math.random() < .47) contents.push({lane:third,type:pick(obstacles),arrow:Math.sign(safe-third)});
  contents.push({lane:safe,type:distance > 120 && Math.random() < .20 ? pick(['shield','magnet','boost']) : 'gift'});
  return {z:distance,safe,contents};
}
function fillRows() {
  while (nextRow < travel + reach) {
    const row = generateRow(safeLane,nextRow);
    safeLane = row.safe;
    rows.push(row);
    nextRow += Math.max(23, 36 - nextRow * .012);
  }
}
function move(direction) {
  if (state !== 'run') return;
  if (direction === 'up') { if (!jump) jump = .001; }
  else lane = Math.max(-1, Math.min(1, lane + (direction === 'left' ? -1 : 1)));
}
const air = () => jump ? Math.sin(Math.PI * jump / jumpTime) : 0;
const obstacleNames = {barrier:'Столкновение с фан-барьером',snow:'Столкновение со снежным валом',bag:'Столкновение с хоккейной сумкой',rival:'Столкновение с соперником'};
function flash(message) { notice = message; noticeUntil = elapsed + 1.65; }
function update(dt) {
  elapsed += dt;
  slide += Math.sign(lane-slide)*Math.min(Math.abs(lane-slide),dt*8);
  if (jump && (jump += dt) >= jumpTime) jump = 0;
  const before = travel;
  const speed = Math.min(maxSpeed, 16 + elapsed * .4 + (boost > elapsed ? 7 : 0));
  travel += dt * speed;
  score += dt * speed * (boost > elapsed ? 3 : 1);
  fillRows();
  for (const row of rows) {
    if (row.z <= before || row.z > travel) continue;
    for (const item of row.contents) {
      const offset = Math.abs(item.lane-slide);
      if (item.type in obstacleNames) {
        if (offset > .45 || (['snow','bag'].includes(item.type) && air() > .47)) continue;
        if (shield) { shield = false; item.hit = true; flash('Щит принял удар'); continue; }
        impact = obstacleNames[item.type]; score = Math.floor(score);
        if (score > best) {
          best = score;
          try { localStorage.setItem('toratau-runner-best',String(best)); } catch {}
        }
        try { tg?.HapticFeedback?.notificationOccurred('warning'); } catch {}
        setState('end'); return;
      }
      if (offset > (item.type === 'gift' && magnet > elapsed ? 1.46 : .47)) continue;
      item.hit = true;
      if (item.type === 'gift') { gifts++; score += 100; }
      if (item.type === 'shield') { shield = true; flash('Щит активен'); }
      if (item.type === 'magnet') { magnet = elapsed + 7; flash('Магнит · 7 сек'); }
      if (item.type === 'boost') { boost = elapsed + 5; flash('Ускорение · 5 сек'); }
    }
  }
  rows = rows.filter(row => row.z > travel-12);
  $('hud').textContent = `🎁 ${gifts}   ·   ${Math.floor(score).toLocaleString('ru-RU')} очк.`;
  $('extra').textContent = elapsed < noticeUntil ? notice : [`${Math.floor(travel)} м`,shield && 'Щит',magnet > elapsed && 'Магнит',boost > elapsed && 'Ускорение'].filter(Boolean).join(' · ');
}

function poly(points, fill, stroke, weight=1) {
  ctx.beginPath(); points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y)); ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill()} if(stroke){ctx.lineWidth=weight;ctx.strokeStyle=stroke;ctx.stroke()}
}
function line(points, stroke, weight=1) {
  ctx.beginPath(); points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y)); ctx.strokeStyle=stroke;ctx.lineWidth=weight;ctx.stroke();
}
function oval(x,y,rx,ry,fill) {
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
}
function rect(x,y,w,h,r,fill,stroke) {
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke()}
}
function glow(x,y,r,color) {
  const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');oval(x,y,r,r,g);
}
function vertical(y1,y2,colors) {
  const g=ctx.createLinearGradient(0,y1,0,y2);colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
}
function tree(x,y,s,light) {
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  rect(-3,-8,6,9,1,'#243444');
  for(let i=0;i<4;i++){ const top=-66+i*13, w=8+i*5;
    poly([[0,top],[-w,top+24],[w,top+24]],light?'#164757':'#284766');
    poly([[0,top],[-w*.78,top+19],[-w*.18,top+17],[0,top+13],[w*.66,top+17]],light?'#d4e5f1':'#7899b8');
  }
  ctx.restore();
}
function yurt(x,y,s) {
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);glow(0,-17,66,'#ffd18261');
  oval(0,0,53,10,'#b3cde2'); rect(-43,-34,86,35,7,'#eee0d5');
  poly([[-49,-31],[-30,-53],[-10,-60],[12,-60],[33,-51],[49,-31]],'#fbece3');
  line([[-45,-34],[-29,-49],[-12,-53],[15,-53],[34,-47],[46,-34]],'#d4d7eb',2);
  for(let i=-38;i<42;i+=10) poly([[i,-29],[i+4,-25],[i,-21],[i-4,-25]],null,'#3f7b76',1.8);
  for(const a of [-33,14]){rect(a,-18,19,15,2,'#674b52');rect(a+2,-16,15,11,1,'#ffd78b');line([[a+9,-16],[a+9,-5]],'#b77956');}
  rect(-8,-18,16,19,3,'#76534e');rect(-5,-15,10,16,2,'#ffc56e');ctx.restore();
}
function skyline() {
  const h=height,w=width;
  ctx.fillStyle=vertical(0,h*.53,['#101d37','#254b77','#a67991','#ffd4a2']);ctx.fillRect(0,0,w,h);
  glow(w*.22,h*.37,w*.43,'#ffb57982');
  oval(w*.77,h*.13,13,13,'#fff0c5');oval(w*.785,h*.122,12,12,'#233c60');
  for(let i=0;i<30;i++) oval(((i*97.31)%w),(i*47.41)%(h*.30),i%4===0?1.2:.55,i%4===0?1.2:.55,'#fff2d6');
  const mountain=[[0,.46],[.13,.415],[.31,.38],[.47,.344],[.59,.281],[.72,.263],[.84,.292],[1,.385],[1,.53],[0,.53]];
  const land=(p,c)=>poly(p.map(([x,y])=>[x*w,y*h]),c);
  land(mountain,'#a6c0dc');
  land([[.13,.415],[.31,.38],[.47,.344],[.59,.281],[.72,.263],[.84,.292],[.72,.281],[.64,.302],[.57,.304],[.52,.343],[.39,.388]],'#f9decf');
  land([[.72,.263],[.79,.325],[.86,.34],[1,.385],[1,.47],[.70,.397],[.64,.368],[.65,.321]],'#728fb6');
  land([[0,.45],[.22,.431],[.40,.444],[.61,.408],[.70,.423],[.87,.397],[1,.424],[1,.53],[0,.53]],'#547899');
  for(let i=0;i<42;i++) tree(w*i/41,h*(.45+(i%7)*.003),.25+(i%5)*.045,false);
  land([[0,.46],[.37,.472],[.59,.466],[1,.451],[1,1],[0,1]],'#bfd6e8');
  tree(w*.02,h*.60,w/208,true);tree(w*.90,h*.56,w/260,true);tree(w*1.01,h*.60,w/164,true);
  tree(w*.15,h*.49,w/420,true);yurt(w*.14,h*.555,w/560);
  line([[0,h*.44],[w*.09,h*.49],[w*.19,h*.503],[w*.28,h*.489]],'#41516c',1);
  for(let i=0;i<9;i++){ const t=i/8,x=w*.28*t,y=h*(.44+.195*t-.146*t*t);glow(x,y,10,'#ffb04e89');oval(x,y,1.8,2.4,'#ffe5a0'); }
}
function project(l,z) {
  const a=Math.max(0,1-z/reach), p=a*a;
  return {x:width/2+l*width*(.044+.257*p),y:height*(.456+.354*p),s:(.11+.89*p)*Math.min(width/400,height/660)};
}
function track(distance) {
  const w=width,h=height,far=project(1.5,reach);
  const near=project(1.5,0);
  const edge=far.x+(near.x-far.x)*(h-far.y)/(near.y-far.y);
  poly([[w-far.x,far.y],[far.x,far.y],[edge,h],[w-edge,h]],vertical(far.y,h,['#6d9fc7','#80b6d7','#417ba8']));
  for(const l of [-1.52,1.52]){
    const p=project(l,reach), q=project(l,0), end=w/2+(p.x-w/2)+(q.x-p.x)*(h-p.y)/(q.y-p.y);
    line([[p.x,p.y],[end,h]],'#5586af',9);line([[p.x,p.y-2],[end,h-9]],'#edf3f7',5);
  }
  for(const l of [-.5,.5]){
    const p=project(l,reach),q=project(l,0);
    line([[p.x,p.y],[w/2+(p.x-w/2)+(q.x-p.x)*(h-p.y)/(q.y-p.y),h]],'#d2f3ff7e',1.4);
  }
  for(let i=11;i>=0;i--){
    const z=i*11-distance%11;
    if(z<0)continue;
    const a=project(-1.54,z),b=project(1.54,z), s=a.s;
    for(const p of [a,b]){rect(p.x-3*s,p.y-20*s,6*s,21*s,1,'#345e7d');rect(p.x-2*s,p.y-19*s,4*s,7*s,1,'#ffe0a2');glow(p.x,p.y-16*s,10*s,'#ffc7689c')}
    const k=project(Math.sin(i*12.23)*1.3,z);
    line([[k.x,k.y],[k.x+Math.sin(i)*10*s,k.y+18*s]],'#d1f6ff6a',1);
  }
}
function gift() {
  glow(0,-13,36,'#ffcc6c94');
  poly([[-16,-26],[7,-29],[18,-25],[17,-6],[8,0],[-16,-4]],'#f8d68f','#fff2c7');
  poly([[8,-23],[18,-25],[17,-6],[8,0]],'#c9924c');
  poly([[-6,-26],[-1,-27],[-1,-2],[-6,-3]],'#266f60');
  ctx.beginPath();ctx.moveTo(-2,-27);ctx.bezierCurveTo(-28,-28,-14,-47,-2,-27);ctx.bezierCurveTo(10,-48,24,-29,-2,-27);ctx.strokeStyle='#4b9e71';ctx.lineWidth=3;ctx.stroke();
}
function drawItem(item,z) {
  if(item.hit || z < -8) return;
  const p=project(item.lane,z);
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.s,p.s);
  oval(0,1,25,5,'#164c715e');
  switch(item.type){
    case 'barrier':
      rect(-29,-41,58,42,8,vertical(-42,0,['#a0e3fa','#3d8dc2','#286393']),'#d7f6ff');
      poly([[-25,-5],[-5,-38],[9,-38],[-12,-5]],'#d0f4ff4d');poly([[9,-1],[24,-28],[27,-14],[17,-1]],'#8ee4f778');
      line([[-27,-34],[-22,-40],[21,-40],[27,-35]],'#f7fbff',3);
      for(const x of [-8,5])line([[x-4*item.arrow,-29],[x+5*item.arrow,-20],[x-4*item.arrow,-11]],'#fbffff',3);
      break;
    case 'snow':
      poly([[-26,0],[-22,-7],[-13,-11],[-7,-18],[5,-19],[14,-12],[21,-11],[29,0]],'#e4f2ff','#aecbe7');
      line([[-20,-1],[-8,-5],[2,-4],[12,-9],[22,-3]],'#a8c9e6',2);break;
    case 'bag':
      rect(-18,-16,36,16,6,'#a24e55','#ffe2d5');line([[-8,-15],[-7,-21],[7,-21],[9,-15]],'#47384a',3);line([[-15,-8],[15,-8]],'#f1ab8a',2);break;
    case 'rival': skater(0,0,.42,0,0,true);break;
    case 'gift': gift();break;
    default: {
      const colors={shield:'#79d9ff',magnet:'#ff9bbd',boost:'#b2f99a'};
      glow(0,-18,34,colors[item.type]+'99');
      poly([[0,-38],[19,-22],[0,-4],[-19,-22]],'#203e5c',colors[item.type],2);
      const glyph={shield:'◈',magnet:'∩',boost:'↑'}[item.type];
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 22px system-ui';ctx.fillStyle=colors[item.type];ctx.fillText(glyph,0,-22);
    }
  }
  ctx.restore();
}
function skater(x,y,s,stride,lean,rival=false) {
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.rotate(lean);
  ctx.lineJoin='round';ctx.lineCap='round';
  const blue=rival?'#783e64':'#15759b', dark=rival?'#492c50':'#123c65', green=rival?'#a9536e':'#399c70';
  for(const side of [-1,1]){
    const shift=stride*side;
    const footX=side*(20+shift*12),footY=-9+shift*12;
    line([[side*17,-66],[side*(23+shift*7),-38],[footX,footY]],'#142a48',23);
    line([[side*17,-65],[side*(23+shift*7),-39]],dark,19);
    line([[side*(23+shift*7),-38],[footX,footY-7]],'#d8edf2',15);
    line([[footX,footY-13],[footX,footY-11]],green,15);
    poly([[footX-7,footY-9],[footX+7,footY-10],[footX+9,footY+4],[footX-7,footY+7]],'#152d48','#6fabc6');
    line([[footX-7,footY+9],[footX+6,footY+5],[footX+9,footY+1]],'#e3f7ff',2.4);
  }
  poly([[-31,-82],[-29,-59],[-15,-54],[0,-60],[17,-54],[30,-62],[31,-82]],dark);
  for(const side of [-1,1]){
    line([[side*28,-118],[side*(43+stride*side*3),-98],[side*43,-81+stride*side*5]],dark,25);
    line([[side*30,-116],[side*(42+stride*side*3),-100]],blue,20);
    line([[side*43,-96],[side*43,-91]],'#dfedf1',19);
    oval(side*44,-81+stride*side*5,9,10,'#172e4b');
  }
  if(!rival) line([[44,-80+stride*5],[69,-20],[84,-20]],'#c28f5a',4);
  poly([[-37,-117],[-23,-128],[21,-128],[37,-116],[29,-78],[12,-73],[-26,-77]],blue,'#71baca',1.3);
  poly([[-33,-88],[-13,-84],[11,-84],[31,-89],[29,-79],[10,-74],[-27,-78]],green);
  line([[-32,-91],[-11,-88],[11,-88],[31,-93]],'#e3f2f4',3);
  oval(0,-128,13,10,'#b17960');
  poly([[-18,-132],[-18,-147],[-12,-155],[5,-157],[15,-152],[20,-143],[17,-131],[6,-128],[-12,-130]],green,'#92c695',1.4);
  line([[-14,-149],[-8,-152],[3,-153]],'#aadcab',2);
  poly([[-16,-137],[4,-136],[13,-140],[17,-136],[16,-131],[-11,-129]],'#22614d');
  ctx.font='italic 900 29px system-ui';ctx.textAlign='center';ctx.fillStyle='#f0f7f3';ctx.fillText(rival?'9':'27',0,-93);
  ctx.restore();
}
function resize() {
  const box=canvas.getBoundingClientRect(), dpr=Math.min(devicePixelRatio || 1,2);
  width=box.width; height=box.height;
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  scenery=document.createElement('canvas');scenery.width=canvas.width;scenery.height=canvas.height;
  skyline();
  scenery.getContext('2d').drawImage(canvas,0,0);
}
const preview = [
  {z:74, contents:[{type:'gift',lane:0}]},
  {z:53, contents:[{type:'barrier',lane:-1,arrow:1},{type:'snow',lane:1}]},
  {z:28, contents:[{type:'gift',lane:1}]}
];
function frame(now) {
  const dt=Math.min(.05,(now-(lastTime || now))/1000);
  lastTime=now;clock+=dt;
  if(state==='run')update(dt);
  const demo=state==='home'||state==='rules';
  ctx.drawImage(scenery,0,0,width,height);
  track(demo ? 0 : travel);
  const visible=(demo?preview:rows).flatMap(row=>row.contents.map(item=>({item,z:row.z-(demo?0:travel)})));
  const player=project(demo?-.35:slide,0);
  visible.filter(entry=>entry.z>=0).reverse().forEach(({item,z})=>drawItem(item,z));
  const lift=demo?0:air()*height*.135;
  oval(player.x,player.y+3,36*player.s,9*player.s,'#16456455');
  if(shield&&!demo)glow(player.x,player.y-lift-72*player.s,76*player.s,'#9bfff16b');
  skater(player.x,player.y-lift,player.s*(demo?1.12:1),demo?.65:Math.sin(travel*.54)*.82, demo?-.12:(lane-slide)*.23);
  visible.filter(entry=>entry.z<0).reverse().forEach(({item,z})=>drawItem(item,z));
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    for(let i=0;i<48;i++){
      const s=i%8===0?2.3:.85;
      const x=((i*93.21+clock*(8+i%7))%width),y=((i*53.75+clock*(11+i%13))%height);
      oval(x,y,s*.7,s,i%3===0?'#ffedd4b8':'#e5f6ff90');
    }
    if(state==='run'&&lift<5){
      for(let i=0;i<9;i++){
        const t=(clock*3+i*.133)%1;
        oval(player.x+Math.sin(i*2)*(9+37*t)*player.s,player.y+t*25*player.s,1.3,1.3,`rgba(236,251,255,${(1-t)*.75})`);
      }
    }
  }
  requestAnimationFrame(frame);
}

let finger;
canvas.addEventListener('pointerdown',event=>{
  if(state!=='run'||finger)return;
  finger={id:event.pointerId,x:event.clientX,y:event.clientY};
  canvas.setPointerCapture(event.pointerId);
});
function gesture(event){
  if(finger?.id!==event.pointerId)return;
  const dx=event.clientX-finger.x,dy=event.clientY-finger.y;
  if(Math.max(Math.abs(dx),Math.abs(dy))<23)return;
  finger=null;
  if(Math.abs(dx)>=Math.abs(dy))move(dx<0?'left':'right');
  else if(dy<0)move('up');
}
canvas.addEventListener('pointermove',gesture);
canvas.addEventListener('pointerup',event=>{gesture(event);if(finger?.id===event.pointerId)finger=null;});
canvas.addEventListener('pointercancel',event=>{if(finger?.id===event.pointerId)finger=null;});
addEventListener('keydown',event=>{
  if(event.target instanceof HTMLInputElement||event.repeat)return;
  if(event.key==='Escape'){
    if(state==='run')setState('pause');
    else if(state==='pause')setState('run');
    return;
  }
  const action={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',' ':'up'}[event.key];
  if(action&&state==='run'){event.preventDefault();move(action);}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='run')setState('pause');});
$('pause').addEventListener('click',()=>setState('pause'));

function makeCard() {
  const card=document.createElement('canvas');
  card.width=720;card.height=1000;
  const c=card.getContext('2d');
  c.fillStyle='#132843';c.fillRect(0,0,720,1000);
  const artHeight=690, sourceHeight=canvas.height*.88;
  const sourceWidth=Math.min(canvas.width,sourceHeight*720/artHeight);
  c.drawImage(scenery,(canvas.width-sourceWidth)/2,0,sourceWidth,sourceHeight,0,0,720,artHeight);
  ctx.save();
  // Render the same rink and athlete on an independent surface for the card.
  const scene=document.createElement('canvas');scene.width=canvas.width;scene.height=canvas.height;
  ctx.drawImage(scenery,0,0,width,height);
  track(travel);const p=project(-.28,0);
  skater(p.x,p.y,p.s*1.17,.75,-.14);
  const g=project(.75,27);ctx.save();ctx.translate(g.x,g.y);ctx.scale(g.s,g.s);gift();ctx.restore();
  scene.getContext('2d').drawImage(canvas,0,0);ctx.restore();
  c.drawImage(scene,(canvas.width-sourceWidth)/2,0,sourceWidth,sourceHeight,0,0,720,artHeight);
  const fade=c.createLinearGradient(0,480,0,730);fade.addColorStop(0,'#13284300');fade.addColorStop(1,'#132843');
  c.fillStyle=fade;c.fillRect(0,480,720,250);
  if(!logo.hidden){const ratio=Math.min(112/logo.naturalWidth,78/logo.naturalHeight);c.drawImage(logo,36,34,logo.naturalWidth*ratio,logo.naturalHeight*ratio)}
  c.textAlign='center';c.fillStyle='#ffe2a5';c.font='italic bold 52px Georgia';
  c.fillText('Новогодний прорыв',360,690,645);
  c.fillStyle='#f2f6ff';c.font='700 36px system-ui';c.fillText($('name').value.trim()||'Хоккеист БХЛ',360,756,610);
  c.font='700 58px system-ui';c.fillText(score.toLocaleString('ru-RU')+' очков',360,837);
  c.font='27px system-ui';c.fillText(`${Math.floor(travel)} м   ·   Подарков: ${gifts}`,360,888);
  c.fillStyle='#ffe2a5';c.font='italic 31px Georgia';c.fillText('С Новым годом!',360,953);
  const binary=atob(card.toDataURL('image/png').split(',')[1]);
  return new File([Uint8Array.from(binary,ch=>ch.charCodeAt(0))],'novogodniy-proryv.png',{type:'image/png'});
}
function download(file) {
  const url=URL.createObjectURL(file),link=document.createElement('a');
  link.href=url;link.download=file.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),12000);
}
$('panel').addEventListener('click',async event=>{
  const action=event.target.closest('button')?.dataset.act;
  if(action==='start')start();
  else if(action==='resume')setState('run');
  else if(['home','rules'].includes(action))setState(action);
  else if(action==='share'||action==='save'){
    const status=$('shareStatus');
    try{
      const file=makeCard();
      if(action==='share'&&navigator.canShare?.({files:[file]})){
        await navigator.share({files:[file],title:'Новогодний прорыв'});status.textContent='Открытка передана.';
      } else {
        download(file);
        status.textContent=action==='share'?'PNG скачан. Его можно прикрепить к сообщению в Telegram.':'Открытка скачана.';
      }
    }catch(error){if(error.name!=='AbortError')status.textContent='Поделиться не удалось. Попробуй скачать PNG.';}
  }
});
resize();new ResizeObserver(resize).observe(canvas);renderScreen();requestAnimationFrame(frame);
