'use strict';

const $ = id => document.getElementById(id);
const app = $('game');
const canvas = $('scene');
const lanes = [-1,0,1];
const finishDistance = 900;
const jumpDuration = .74;
const maxSpeed = 41;
let lateralSpeed = 0;
const storageKey = 'toratau-runner-best';
const number = new Intl.NumberFormat('ru-RU');
const buttons = [...app.querySelectorAll('button')];
const screens = [...app.querySelectorAll('.screen')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const hazardNames = {
  barrier:'На пути оказался фан-барьер.',
  ice:'Столкновение с ледяным заграждением.',
  snow:'Под коньками оказался снежный вал.'
};

let state = 'home', travel = 0, elapsed = 0, speed = 0, stride = 0, points = 0;
let lane = 0, slide = 0, jump = 0, safeLane = 0, nextRow = 44, rows = [];
let gifts = 0, ornaments = 0, shield = false, magnet = 0, boost = 0;
let clock = 0, lastFrame = 0, finishTime = 0, lastScoreUpdate = -1;
let completed = false, resultNote = '', best = 0, moved = false, ready = false;
let cardIndex = 0, cardCanvas, finger, tg;
const entry = [
  {z:84,contents:[{lane:0,type:'gift',blue:true}]},
  {z:64,contents:[{lane:1,type:'ice'},{lane:0,type:'ornament'}]},
  {z:44,contents:[{lane:-1,type:'barrier',arrow:1}]},
  {z:21,contents:[{lane:1,type:'gift'}]}
];

try {
  best = Math.max(0,Number(localStorage.getItem(storageKey)) || 0);
} catch {}

function setupTelegram() {
  const instance = window.Telegram?.WebApp;
  if (!instance || tg === instance) return;
  tg = instance;
  tg.ready?.();
  tg.expand?.();
  tg.disableVerticalSwipes?.();
  tg.BackButton?.onClick?.(() => {
    if (state==='paused') setState('run');
    else if (state==='cards') setState('result');
    else if (state==='rules' || state==='result') setState('home');
  });
  const name = tg.initDataUnsafe?.user?.first_name;
  if (typeof name === 'string' && !$('name').value) $('name').value = name.slice(0,24);
  if (state === 'cards') updateCard();
  updateTelegramBack();
}

function updateTelegramBack() {
  if (['paused','cards','rules','result'].includes(state)) tg?.BackButton?.show?.();
  else tg?.BackButton?.hide?.();
}

function setState(value) {
  state = value;
  app.dataset.screen = state;
  screens.forEach(screen => { screen.hidden = screen.id !== state; });
  const running = state === 'run';
  $('hud').hidden = !running;
  $('hint').hidden = !running || elapsed > 4.7 || moved;
  if (state === 'home') {
    $('home-record').hidden = best === 0;
    $('best').textContent = number.format(best);
    finger = undefined;
  }
  if (state === 'paused') {
    $('pause-distance').textContent = `${Math.ceil(finishDistance-travel)} м до ёлки`;
    finger = undefined;
  }
  if (state === 'result') {
    $('result').classList.toggle('completed', completed);
    $('result-title').textContent = completed ? 'Финиш!' : 'Заезд окончен';
    $('result-note').textContent = resultNote;
    $('result-score').textContent = number.format(Math.floor(points));
    $('result-gifts').textContent = number.format(gifts);
    $('result-ornaments').textContent = number.format(ornaments);
    $('result-best').textContent = number.format(best);
  }
  if (state === 'cards') updateCard();
  if (running) updateHud();
  updateTelegramBack();
}

function start() {
  if (!ready) return;
  travel = elapsed = stride = points = gifts = ornaments = lane = slide = jump = magnet = boost = safeLane = 0;
  completed = shield = moved = false;
  nextRow = 44;
  rows = [];
  finishTime = 0;
  speed = 18;
  lateralSpeed = 0;
  lastScoreUpdate = -1;
  finger = undefined;
  IceArt.clearEffects();
  fillRows();
  setState('run');
}

const choose = values => values[Math.floor(Math.random()*values.length)];

function generateRow(previous, z) {
  if (z === 44) {
    return {z,safe:0,contents:[{lane:-1,type:'gift'},{lane:0,type:'boost'},{lane:1,type:'barrier',arrow:-1}]};
  }

  const safe = choose(lanes.filter(candidate => Math.abs(candidate-previous)<=1));
  const others = lanes.filter(candidate => candidate !== safe);
  const hazards = ['barrier','ice','snow'];
  const blocked = choose(others);
  const contents = [{lane:blocked,type:choose(hazards),arrow:Math.sign(safe-blocked)}];
  const third = others.find(candidate => candidate !== blocked);
  if (z > 130 && Math.random() < .54) {
    contents.push({lane:third,type:choose(hazards),arrow:Math.sign(safe-third)});
  } else if (z > 83 && Math.random() < .47) {
    contents.push({lane:third,type:'ornament'});
  }
  const pickup = z > 125 && Math.random()<.19 ? choose(['shield','magnet','boost']) :
    (Math.random()<.28?'ornament':'gift');
  contents.push({lane:safe,type:pickup,blue:Math.random()<.45});
  return {z,safe,contents};
}

function fillRows() {
  while (nextRow < travel+IceArt.reach && nextRow < finishDistance-35) {
    const row = generateRow(safeLane,nextRow);
    safeLane = row.safe;
    rows.push(row);
    nextRow += Math.max(23,36-nextRow*.018);
  }
}

function move(direction) {
  if (state !== 'run') return;
  if (direction === 'up') {
    if (jump === 0) jump=.001;
  } else {
    lane = Math.max(-1,Math.min(1,lane+(direction==='left'?-1:1)));
  }
  moved = true;
}

const jumpAir = () => jump === 0 ? 0 : Math.sin(Math.PI * jump / jumpDuration);

function buzz(effect) {
  try {
    if (effect === 'collect') tg?.HapticFeedback?.impactOccurred('light');
    else tg?.HapticFeedback?.notificationOccurred(effect);
  } catch {}
}

function resolveItem(item) {
  const offset = Math.abs(item.lane-slide);
  const kind = item.type;
  if (kind in hazardNames) {
    if (offset > .455 || (kind==='snow' && jumpAir()>.43)) return true;
    if (shield) {
      shield = false;
      item.hit = true;
      IceArt.burst(item.lane,'ornament',clock);
      return true;
    }
    item.hit = true;
    speed *= .48;
    lateralSpeed += slide <= item.lane ? -1.6 : 1.6;
    points = Math.max(0, points - 35);
    IceArt.burst(item.lane, 'ornament', clock);
    buzz('warning');
    return true;
  }
  const collectable = kind==='gift'||kind==='ornament';
  if (offset > (collectable && magnet>elapsed ? 1.48 : .50)) return true;
  item.hit = true;
  if (kind==='gift') {
    gifts++;
    points+=100;
  } else if (kind==='ornament') {
    ornaments++;
    points+=50;
  } else if (kind==='shield') {
    shield=true;
  } else if (kind==='magnet') {
    magnet=elapsed+7;
  } else {
    boost=elapsed+5;
  }
  IceArt.burst(item.lane,kind,clock);
  if (collectable) buzz('collect');
  return true;
}

function endRun(won,note) {
  completed = won;
  finishTime = clock;
  resultNote = note;
  const total = Math.floor(points);
  if (total > best) {
    best = total;
    resultNote = `${resultNote} Новый рекорд!`;
    try { localStorage.setItem(storageKey,String(best)); } catch {}
  }
  if (won) {
    buzz('success');
    for (const l of lanes) IceArt.burst(l,'gift',clock);
    setState('finish');
  } else {
    buzz('warning');
    setState('result');
  }
}

function updateRun(dt) {
  elapsed += dt;
  lateralSpeed += ((lane - slide) * 90 - lateralSpeed * 15) * dt;
  slide = Math.max(-1.04, Math.min(1.04, slide + lateralSpeed * dt));
  if (jump && (jump+=dt)>=jumpDuration) jump=0;
  const before = travel;
  const targetSpeed = Math.min(maxSpeed,18+elapsed*.67+(boost>elapsed?7:0));
  speed += (targetSpeed-speed)*Math.min(1,dt*1.6);
  stride += dt*(5.2+(speed-18)*.14);
  travel = Math.min(finishDistance,travel+dt*speed);
  points += (travel-before)*(boost>elapsed?3:1);
  fillRows();
  for (const row of rows) {
    if (row.z <= before || row.z > travel) continue;
    for (const item of row.contents) if (!resolveItem(item)) return;
  }
  rows = rows.filter(row => row.z>travel-15);
  if (travel>=finishDistance) {
    endRun(true,'Подарки доставлены к ёлке.');
    return;
  }
  if (elapsed-lastScoreUpdate>.08) updateHud();
}

function updateHud() {
  lastScoreUpdate = elapsed;
  $('gifts').textContent = number.format(gifts);
  $('ornaments').textContent = number.format(ornaments);
  $('score').textContent = number.format(Math.floor(points));
  $('remaining').textContent = `${Math.ceil(finishDistance-travel)} м`;
  const fraction = Math.min(1,travel/finishDistance);
  $('progress').style.transform = `scaleX(${fraction})`;
  $('progress').parentElement.setAttribute('aria-valuenow',String(Math.floor(100*fraction)));
  const power = $('power');
  power.textContent = [shield&&'Щит',magnet>elapsed&&'Магнит',boost>elapsed&&'Ускорение'].filter(Boolean).join(' · ');
  power.hidden = !power.textContent;
  $('hint').hidden = moved || elapsed>4.7;
}

function frame(now) {
  const dt = lastFrame ? Math.min(.045,(now-lastFrame)/1000) : 0;
  lastFrame = now;
  clock += dt;
  if (state==='run') updateRun(dt);
  const demo = ['home','rules'].includes(state);
  const celebration = completed && ['finish','result','cards'].includes(state);
  const finishElapsed = clock-finishTime;
  const reveal = reduced.matches ? 1 : Math.min(1,finishElapsed/1.26);
  if (state==='finish' && finishElapsed>1.78) setState('result');
  const iterator = demo ? entry : rows;
  const items = iterator.flatMap(row=>row.contents.map(item=>({item,z:row.z-(demo?0:travel)})));
  items.sort((a,b) => b.z - a.z);
  const moving = state==='run';
  const smooth = reveal*reveal*(3-2*reveal);
  IceArt.paint({
    time:clock, actionTime:demo?clock:elapsed, stride, distance:demo?0:travel,
    speed:moving?speed:0, lane:demo?-.08:slide, target:demo?-.08:lane,
    jump:demo?0:jumpAir(), items, kind:state, mix:celebration?smooth:0,
    progress:demo?0:travel/finishDistance, boost:!demo&&boost>elapsed,
    shield:!demo&&shield, finishedMotion:reveal
  });
  requestAnimationFrame(frame);
}

canvas.addEventListener('pointerdown',event=>{
  if (state!=='run' || finger || (event.pointerType==='mouse' && event.button!==0)) return;
  finger = {id:event.pointerId,x:event.clientX,y:event.clientY};
  canvas.setPointerCapture(event.pointerId);
});

function gesture(event) {
  if (finger?.id!==event.pointerId) return;
  const dx=event.clientX-finger.x,dy=event.clientY-finger.y;
  if (Math.max(Math.abs(dx),Math.abs(dy))<21) return;
  if (Math.abs(dx)>=Math.abs(dy)) {
    const step = Math.max(34, canvas.clientWidth * .16);
    if (finger.horizontal && Math.abs(dx)<step) return;
    const direction = dx<0 ? 'left' : 'right';
    const count = Math.max(1, Math.floor(Math.abs(dx)/step));
    for (let i=0; i<Math.min(2,count); i++) move(direction);
    finger.x = event.clientX;
    finger.y = event.clientY;
    finger.horizontal = true;
  } else if (dy<0 && !finger.horizontal) {
    finger=undefined;
    move('up');
  }
}

canvas.addEventListener('pointermove',gesture);
canvas.addEventListener('pointerup',event=>{
  gesture(event);
  if (finger?.id!==event.pointerId) return;
  const box = canvas.getBoundingClientRect();
  const relativeX = (event.clientX-box.left)/box.width;
  if (!finger.horizontal && Math.hypot(event.clientX-finger.x,event.clientY-finger.y)<15) {
    lane = relativeX < 1/3 ? -1 : relativeX > 2/3 ? 1 : 0;
    moved = true;
  }
  finger=undefined;
});
for (const eventName of ['pointercancel','lostpointercapture']) {
  canvas.addEventListener(eventName,event=>{ if (finger?.id===event.pointerId) finger=undefined; });
}
addEventListener('keydown',event=>{
  if (event.target instanceof HTMLInputElement || event.repeat) return;
  if (event.key==='Escape') {
    if (state==='run') setState('paused');
    else if (state==='paused') setState('run');
    else if (state==='cards') setState('result');
    else if (['rules','result'].includes(state)) setState('home');
    return;
  }
  const command = {ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',' ':'up'}[event.key];
  if (command && state==='run') {
    event.preventDefault();
    move(command);
  }
});
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && state==='run') setState('paused');
});

function updateCard() {
  const variant = Postcards.variants[cardIndex];
  $('share-status').textContent = '';
  cardCanvas=Postcards.render(cardIndex,$('name').value);
  const preview = $('card-preview');
  preview.src=cardCanvas.toDataURL('image/jpeg',.91);
  preview.alt=`Открытка «${variant.name}»`;
  $('card-name').textContent=variant.name;
  $('card-count').textContent=`${cardIndex+1} / ${Postcards.variants.length}`;
}

function cardFile() {
  const base64 = cardCanvas.toDataURL('image/png').split(',')[1];
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary,char=>char.charCodeAt(0));
  return new File([bytes],`bhl-new-year-${String(cardIndex+1).padStart(2,'0')}.png`,{type:'image/png'});
}

function download(file) {
  const src = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = src;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(src),20000);
}

async function shareOrSave(action) {
  const status = $('share-status');
  try {
    const file = cardFile();
    if (action==='share' && navigator.canShare?.({files:[file]})) {
      try {
        await navigator.share({files:[file],title:'С Новым годом от БХЛ!'});
        status.textContent='Открытка готова к отправке.';
        return;
      } catch(error) {
        if (error.name==='AbortError') return;
      }
    }
    download(file);
    status.textContent = action==='share'
      ? 'PNG скачан. Прикрепи его к сообщению в Telegram.'
      : 'Открытка сохранена в PNG.';
  } catch {
    status.textContent='Удерживай изображение открытки, чтобы сохранить его.';
  }
}

app.addEventListener('click',event=>{
  const action = event.target.closest('button')?.dataset.act;
  if (action==='start') start();
  else if (action==='pause') setState('paused');
  else if (action==='resume') setState('run');
  else if (['home','rules','cards','result'].includes(action)) setState(action);
  else if (action==='card-prev' || action==='card-next') {
    const count = Postcards.variants.length;
    cardIndex=(cardIndex+count+(action==='card-prev'?-1:1))%count;
    updateCard();
  } else if (action==='save' || action==='share') shareOrSave(action);
});
$('name').addEventListener('input',updateCard);
$('card-form').addEventListener('submit',event=>event.preventDefault());

async function boot() {
  $('loading').hidden = false;
  buttons.filter(button=>button.dataset.act==='start').forEach(button=>{button.disabled=true;});
  ready = await IceArt.load();
  const refresh = () => IceArt.fit(canvas);
  refresh();
  new ResizeObserver(refresh).observe(canvas);
  if (!ready) {
    $('loading').textContent = 'Не удалось загрузить каток. Обнови страницу или открой index.html из распакованной папки.';
  } else {
    $('loading').hidden = true;
    buttons.filter(button=>button.dataset.act==='start').forEach(button=>{button.disabled=false;});
  }
  setState('home');
  requestAnimationFrame(frame);
}

boot();
