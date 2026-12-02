'use strict';

const IceArt = (() => {
  const spriteSize = {
    gift: [.219, 0],
    blueGift: [.210, 0],
    ornament: [.142, .023],
    barrier: [.290, 0],
    ice: [.277, 0],
    snow: [.244, 0],
    rival: [.266, 0],
    shield: [.128, .022],
    magnet: [.128, .022],
    boost: [.153, .014]
  };
  const names = ['track', 'finish', 'greeting', 'fans', 'still', 'skate-left', 'skate-right',
    'skate-cross', 'skate-jump', 'rival', 'gift', 'blueGift', 'ornament', 'barrier', 'ice', 'snow', 'title'];
  const images = Object.create(null);
  const reflections = Object.create(null);
  const snow = Array.from({length: 71}, (_, i) => ({
    x: Math.random(), y: Math.random(), depth: (i % 5 + 1) / 5,
    phase: Math.random() * Math.PI * 2
  }));
  const streaks = Array.from({length: 50}, (_, i) => ({
    lane: Math.sin(i * 83.44) * 1.94,
    depth: (i * 13.078) % 147,
    length: 3 + (i * 27.1) % 18
  }));
  const sparks = [];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let surface, c, width = 1, height = 1, trackPlate, finishPlate;
  const reach = 150;
  const rinkHorizon = .488, playerLine = .888;
  const playerAnchorX = .48, playerAnchorY = .955;

  async function load() {
    await Promise.all([...names, 'logo'].map(name => new Promise(resolve => {
      const file = new Image();
      file.onload = () => { images[name] = file; resolve(); };
      file.onerror = resolve;
      file.src = name === 'logo' ? 'bhl-logo.png' : `assets/${name}.webp`;
    })));
    return ['track','finish','skate-left','skate-right','skate-jump','rival',
      'gift','ornament','barrier','ice','logo'].every(key => images[key]);
  }

  function crest(context, x, y, w, tilt = 0, opacity = 1) {
    const logo = images.logo;
    if (!logo) return;
    const h = w * logo.height / logo.width;
    context.save();
    context.translate(x,y);
    context.rotate(tilt);
    context.globalAlpha *= opacity;
    context.drawImage(logo,-w/2,-h/2,w,h);
    context.restore();
  }

  function placeArt(context, image, targetWidth, targetHeight, crop = .5) {
    const ratio = image.width / image.height;
    const ideal = targetWidth / targetHeight;
    if (ratio > ideal) {
      // Preserve the sides of each rink illustration on taller phones.
      const sourceWidth = Math.min(image.width, image.height * Math.max(ideal,.609));
      context.drawImage(image,(image.width-sourceWidth)*crop,0,sourceWidth,image.height,0,0,targetWidth,targetHeight);
    } else {
      context.drawImage(image,0,0,targetWidth,targetHeight);
    }
  }

  function plate(name, zoom) {
    const layer = document.createElement('canvas');
    layer.width = surface.width;
    layer.height = surface.height;
    const context = layer.getContext('2d',{alpha:false});
    context.scale(zoom,zoom);
    context.fillStyle = '#0a3052';
    context.fillRect(0,0,width,height);
    if (images[name]) placeArt(context,images[name],width,height);
    const pixels = images[name];
    const crop = pixels ? Math.min(1,Math.max(width/height,.609)/(pixels.width/pixels.height)) : 1;
    const px = v => (v - .5 + crop / 2) / crop * width;
    if (name === 'track') {
      crest(context,px(.106),height*.355,width*.075,.09,.96);
      crest(context,px(.315),height*.432,width*.029,.11,.95);
      crest(context,px(.689),height*.419,width*.047,-.05,.96);
      crest(context,px(.168),height*.529,width*.030,-.08,.88);
      crest(context,px(.823),height*.516,width*.030,.08,.82);
    } else if (name === 'finish') {
      for (const [x,y,w,angle] of finishMarks) crest(context,px(x),height*y,width*w,angle,.96);
    }
    return layer;
  }

  const finishMarks = [
    [.119,.632,.072,-.12], [.885,.630,.069,.10],
    [.145,.454,.054,.17], [.899,.427,.051,-.24]
  ];

  function fit(canvas) {
    surface = canvas;
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1,2);
    width = Math.max(1,box.width);
    height = Math.max(1,box.height);
    canvas.width = Math.round(width*dpr);
    canvas.height = Math.round(height*dpr);
    c = canvas.getContext('2d',{alpha:false});
    c.setTransform(dpr,0,0,dpr,0,0);
    trackPlate = plate('track',dpr);
    finishPlate = plate('finish',dpr);
  }

  function project(lane, z) {
    const u = Math.max(0,1-z/reach);
    const p = u*u;
    return {
      x: width*(.5 + lane*.297*p),
      y: height*(rinkHorizon + (playerLine-rinkHorizon)*p),
      scale: .032 + .968*p
    };
  }

  function halo(x,y,r,center,opacity = 1,flatten = 1) {
    if(r < .6) return;
    c.save();
    c.translate(x,y);
    c.scale(1,flatten);
    c.globalAlpha *= opacity;
    const light = c.createRadialGradient(0,0,0,0,0,r);
    light.addColorStop(0,center);
    light.addColorStop(1,'transparent');
    c.fillStyle = light;
    c.fillRect(-r,-r,r*2,r*2);
    c.restore();
  }

  function ellipse(x,y,rx,ry,color) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x,y,Math.max(.15,rx),Math.max(.15,ry),0,0,Math.PI*2);
    c.fill();
  }

  function reflection(key) {
    if (reflections[key]) return reflections[key];
    const sprite = images[key];
    if (!sprite) return null;
    const mirror = document.createElement('canvas');
    mirror.width = sprite.width;
    mirror.height = sprite.height;
    const context = mirror.getContext('2d');
    context.translate(0,mirror.height);
    context.scale(1,-1);
    context.drawImage(sprite,0,0);
    context.setTransform(1,0,0,1,0,0);
    context.globalCompositeOperation = 'destination-in';
    const fade = context.createLinearGradient(0,0,0,mirror.height);
    fade.addColorStop(0,'#000c');
    fade.addColorStop(.52,'#0006');
    fade.addColorStop(1,'#0000');
    context.fillStyle = fade;
    context.fillRect(0,0,mirror.width,mirror.height);
    reflections[key] = mirror;
    return mirror;
  }

  function mirroredSprite(key,x,y,w,h,anchor=.5,strength=.39) {
    const mirror = reflection(key);
    if (!mirror) return;
    c.save();
    c.globalAlpha *= strength;
    const mirroredHeight = h*.54;
    c.transform(1,0,-.17,1,x,y);
    c.drawImage(mirror,-w*anchor,0,w,mirroredHeight);
    c.restore();
  }

  function line(a,b,color,weight) {
    c.beginPath();
    c.moveTo(a.x,a.y);
    c.lineTo(b.x,b.y);
    c.strokeStyle = color;
    c.lineWidth = weight;
    c.stroke();
  }

  function floor(distance, speed, alpha) {
    c.save();
    c.globalAlpha = alpha;
    const movement = reduce.matches ? distance*.5 : distance;
    c.lineCap = 'round';
    for (const k of streaks) {
      const z = (reach + (k.depth - movement*1.17)%reach)%reach;
      const p = project(k.lane,z);
      const q = project(k.lane,z + k.length*(.6+speed/48));
      if (p.y < height*.519 || p.x < -18 || p.x > width + 18) continue;
      line(p,q,'#ccf7ff'+(k.length>17?'54':'24'),Math.max(.29,p.scale*1.2));
    }
    // The thin broken inlays are aligned to the two lane boundaries.
    for (const lane of [-.5,.5]) {
      for (let i=1;i<=12;i++) {
        const z = i * 12 - (movement % 12) - 6;
        if (z < -16 || z > 111) continue;
        const p = project(lane,z), q = project(lane,z + 3.8);
        line(p,q,'#d7f6ff6f',p.scale*1.65);
      }
    }
    c.restore();
  }

  function sceneDusk(progress, mix) {
    c.drawImage(trackPlate,0,0,width,height);
    const night = .26*Math.pow(progress,1.8);
    if (night > 0) {
      c.fillStyle = `rgba(5,20,61,${night})`;
      c.fillRect(0,0,width,height);
    }
    if (mix > 0) {
      c.globalAlpha = mix;
      c.drawImage(finishPlate,0,0,width,height);
      c.globalAlpha = 1;
    }
  }

  function powder(x,y,phase,strength = 1) {
    if(reduce.matches) return;
    for(let i=0;i<20;i++) {
      const life = (phase*1.8 + i*.027)%1;
      const drift = Math.sin(i*37.4);
      const dx = (drift * 15 + Math.cos(i*.8)*life*32)*width/390;
      const dy = (life*33 + Math.sin(i*1.7)*3)*height/820;
      ellipse(x+dx,y+dy,1.4-life,.75+(1-life)*.85,`rgba(225,252,255,${(1-life)*.77*strength})`);
    }
  }

  function athlete(key,p,lift,lean,time,alpha = 1, size = 1) {
    const sprite = images[key] || images['skate-left'];
    if (!sprite) return;
    const w = Math.min(width*.51,height*.277) * size;
    const h = w*sprite.height/sprite.width;
    const shadowWidth = w*.31*(1+lift/height*2);
    c.save();
    c.globalAlpha *= alpha;
    halo(p.x+8,p.y+5,shadowWidth*1.8,'#051c51a6',.81,.31);
    mirroredSprite(key,p.x,p.y+2,w,h,playerAnchorX,Math.max(0,.27-lift/height*2));
    if (lift < 7 && alpha > .7) powder(p.x,p.y-2,time);
    c.translate(p.x,p.y-lift);
    c.rotate(lean);
    c.drawImage(sprite,-w*playerAnchorX,-h*playerAnchorY,w,h);
    c.restore();
  }

  function edgeArrows(p,w,h,direction) {
    const x = p.x - w*.03, y = p.y-h*.46;
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const dx of [-.102,.031]) {
      const center = x+w*dx;
      const a = w*.047, b=h*.142;
      c.beginPath();
      c.moveTo(center-direction*a,y-b);
      c.lineTo(center+direction*a,y);
      c.lineTo(center-direction*a,y+b);
      c.lineWidth = Math.max(.65,w*.024);
      c.strokeStyle = '#f1ffff';
      c.shadowColor = '#0d3a6e';
      c.shadowBlur = 3;
      c.stroke();
    }
    c.restore();
  }

  function powerGlyph(type,p,w,time) {
    const color = {shield:'#8de6ff',magnet:'#ffd0e1',boost:'#d3ffa2'}[type];
    const r = w*.5;
    const y = p.y-w*.62+Math.sin(time*5)*w*.06;
    halo(p.x,p.y,w*.91,color+'86',1,.29);
    halo(p.x,y,w*.77,color+'90');
    c.save();
    c.translate(p.x,y);
    c.rotate(Math.PI/4);
    c.fillStyle = '#143859';
    c.strokeStyle = color;
    c.lineWidth = Math.max(.7,w*.041);
    c.beginPath();
    c.roundRect(-r*.64,-r*.64,r*1.28,r*1.28,r*.15);
    c.fill();c.stroke();
    c.rotate(-Math.PI/4);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `850 ${w*.62}px system-ui`;
    c.fillStyle = color;
    c.fillText({shield:'◇',magnet:'∩',boost:'↑'}[type],0,0);
    c.restore();
  }

  function drawItem(item,z,time) {
    const type = item.type;
    const corrected = type === 'rival' ? z*1.32 : z;
    if (corrected > reach || z < -15 || item.hit) return;
    const p = project(item.lane,corrected);
    const [base,liftFactor] = spriteSize[type];
    const w = width*base*p.scale;
    if (w < 4) return;
    const key = type === 'gift' && item.blue ? 'blueGift' : type;
    const sprite = images[key];
    if (!sprite) {
      if (['shield','magnet','boost'].includes(type)) powerGlyph(type,p,w,time);
      return;
    }
    const h = w*sprite.height/sprite.width;
    const gift = type==='gift', bauble=type==='ornament', rival=type==='rival';
    const phase = time*(rival?8:3.3) + item.lane*1.54;
    const lift = liftFactor*height*p.scale*(1+Math.sin(phase)*.34);
    const wiggle = rival ? Math.sin(phase)*w*.055 : 0;
    const x = p.x + wiggle, y=p.y;
    if (gift || bauble) {
      const pulse = .63 + Math.sin(phase)*.12;
      halo(x,y,w*.97,gift?'#ffd475c8':'#eaa4fd96',pulse,.34);
    } else {
      halo(x,y,w*.77,'#0e305a9e',.70,.23);
    }
    mirroredSprite(key,x,y,w,h,.5,rival?.26:.48);
    if(rival && p.scale > .37) powder(x,y-1,time+.46,.67);
    if (rival || bauble) {
      c.save();
      c.translate(x,y-lift);
      c.rotate(Math.sin(phase)*(rival?.06:.12));
      c.drawImage(sprite,-w/2,-h,w,h);
      c.restore();
    } else {
      c.drawImage(sprite,x-w/2,y-h,w,h);
    }
    if(type==='barrier') edgeArrows(p,w,h,item.arrow);
    if(gift && !reduce.matches && p.scale > .3){
      const size = w*.052*(.8+Math.sin(phase*1.7)*.4);
      const starX = x+w*.24, starY = y-h*.82;
      line({x:starX-size,y:starY},{x:starX+size,y:starY},'#fff8d5c9',1);
      line({x:starX,y:starY-size},{x:starX,y:starY+size},'#fff8d5c9',1);
    }
  }

  function flakes(time, fast, mix) {
    if (reduce.matches) return;
    for (const k of snow) {
      const x = ((k.x*width-time*k.depth*(12+fast*.41)+Math.sin(time*.7+k.phase)*17)%width+width)%width;
      const y = (k.y*height+time*(11+k.depth*(36+fast*.82)))%height;
      const light = (.25+k.depth*.37)*(mix>.4?1.12:1);
      c.save();
      c.translate(x,y);
      c.rotate(k.depth*.76);
      ellipse(0,0,.42+1.5*k.depth,.48+2.2*k.depth,`rgba(235,249,255,${light})`);
      c.restore();
    }
  }

  function burst(lane,type,time) {
    if (reduce.matches) return;
    const p=project(lane,0);
    for(let i=0;i<25;i++){
      const a=Math.random()*Math.PI*2;
      sparks.push({
        x:p.x,y:p.y-22,vx:Math.cos(a)*(26+Math.random()*106),
        vy:Math.sin(a)*67-49,time,life:.27+Math.random()*.56,
        size:.6+Math.random()*2, color:type==='ornament'?'#ffbbb4':'#ffe19b'
      });
    }
  }

  function effects(time) {
    c.save();
    c.globalCompositeOperation='screen';
    for(let i=sparks.length-1;i>=0;i--){
      const k=sparks[i], age=time-k.time;
      if(age >= k.life){sparks.splice(i,1);continue;}
      if(age < 0)continue;
      c.globalAlpha=(1-age/k.life)**1.5;
      const x=k.x+k.vx*age,y=k.y+k.vy*age+age*age*42;
      ellipse(x,y,k.size,k.size*1.3,k.color);
    }
    c.restore();
  }

  function paint(scene) {
    const {time,actionTime,stride,distance,speed,lane,target,jump,items,kind,mix,boost,shield,finishedMotion}=scene;
    sceneDusk(scene.progress,mix);
    floor(distance,speed,1-mix);
    for(const entry of items) if(entry.z>=0) drawItem(entry.item,entry.z,actionTime);
    const demo = kind==='home' || kind==='rules';
    const pose=['skate-left','skate-cross','skate-right','skate-cross'][Math.floor(stride)%4];
    const hero = demo ? 'skate-left' : jump > .02 ? 'skate-jump' : pose;
    const p=project(lane,0);
    const cycling = demo || jump>.02 ? 0 : Math.sin(stride*Math.PI)*height*.0017;
    const lift=jump*height*.141 + cycling;
    if (demo) {
      p.x -= width*.06;
      p.y -= height*.035;
    }
    if (mix > 0) {
      p.x -= width*.13*mix;
      p.y -= height*.118*mix*finishedMotion;
    }
    if (shield && mix < .3) halo(p.x,p.y-lift-height*.12,width*.275,'#9bffdf96',.89);
    if (boost && mix < .3) halo(p.x,p.y,width*.44,'#caff8e80',.69,.34);
    const sway = demo || jump > .02 ? 0 : Math.cos(stride*Math.PI/2)*.027;
    athlete(hero,p,lift,(target-lane)*.17+sway,actionTime,1-.94*mix*finishedMotion,
      (demo?1.12:1)*(1-.33*mix*finishedMotion));
    for(const entry of items) if(entry.z<0) drawItem(entry.item,entry.z,actionTime);
    effects(time);
    if (mix > .49) {
      const blink = .77+Math.sin(time*2.7)*.16;
      halo(width*.032,height*.321,width*.205,'#9ce4ff64',blink);
      halo(width*.963,height*.315,width*.212,'#93dfff63',1.62-blink);
      halo(width*.5,height*.310,width*.088,'#ffe59382',blink*.64);
      halo(width*.445,height*.484,width*.039,'#ffd56d70',blink);
      halo(width*.568,height*.521,width*.055,'#ffe08269',1.6-blink);
    }
    flakes(time,speed,mix);
  }

  return {images,reach,load,fit,paint,burst,crest,clearEffects:()=>{sparks.length=0;}};
})();
