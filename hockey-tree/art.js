'use strict';

const IceArt = (() => {
  const spriteSize = {
    gift: [.32, 0],
    blueGift: [.30, 0],
    ornament: [.135, .018],
    barrier: [.48, 0],
    ice: [.285, 0],
    snow: [.25, .008],
    rival: [.266, 0],
    shield: [.128, .022],
    magnet: [.128, .022],
    boost: [.31, 0]
  };

  const legacyNames = [
    'greeting', 'fans', 'still', 'rival', 'ornament', 'title',
    'skate-left', 'skate-right', 'skate-cross', 'skate-jump'
  ];
  const assetFiles = {
    trackBranded: 'assets/track-branded-v4.svg',
    trackBase: 'assets/track-v4.webp',
    finishBranded: 'assets/finish-branded-v4.svg',
    finishBase: 'assets/finish-v4.webp',
    homeBranded: 'assets/home-branded-v4.svg',
    homeBase: 'assets/home-v4.webp',
    playerSheet: 'assets/player-sheet-v4.webp',
    giftsSheet: 'assets/gifts-sheet-v4.webp',
    obstaclesSheet: 'assets/obstacles-branded-v4.svg',
    obstaclesBase: 'assets/obstacles-sheet-v4.webp',
    winner: 'assets/winner-branded-v4.svg',
    winnerBase: 'assets/winner-front-v4.webp',
    lightGlow: 'assets/light-glow-v4.webp',
    boostArrows: 'assets/boost-arrows-v4.webp',
    logo: 'assets/BHL_Logo_Color_RU.svg'
  };

  const images = Object.create(null);
  const reflections = Object.create(null);
  const nativeReflections = new Set([
    'gift', 'blueGift', 'skate-left', 'skate-left-2', 'skate-cross',
    'skate-cross-2', 'skate-right', 'skate-right-2', 'skate-jump'
  ]);
  const snow = Array.from({length: 78}, (_, i) => ({
    x: Math.random(), y: Math.random(), depth: (i % 5 + 1) / 5,
    phase: Math.random() * Math.PI * 2
  }));
  const streaks = Array.from({length: 52}, (_, i) => ({
    lane: Math.sin(i * 83.44) * 1.94,
    depth: (i * 13.078) % 147,
    length: 3 + (i * 27.1) % 18
  }));
  const sparks = [];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let surface, c, width = 1, height = 1;
  let trackPlate, finishPlate, homePlate;
  const reach = 150;
  const rinkHorizon = .380, playerLine = .856;
  const nearLaneOffset = .416;
  const playerAnchorX = .5, playerAnchorY = .98;
  const poseSequence = [
    'skate-left', 'skate-left-2', 'skate-cross', 'skate-cross-2',
    'skate-right', 'skate-right-2', 'skate-cross-2', 'skate-cross'
  ];

  function loadImage(src, key) {
    return new Promise(resolve => {
      const file = new Image();
      file.decoding = 'async';
      file.onload = () => { images[key] = file; resolve(file); };
      file.onerror = () => resolve(null);
      file.src = src;
    });
  }

  function crop(source, x, y, w, h, key) {
    if (!source) return null;
    const layer = document.createElement('canvas');
    layer.width = Math.round(w);
    layer.height = Math.round(h);
    const context = layer.getContext('2d');
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, x, y, w, h, 0, 0, layer.width, layer.height);
    images[key] = layer;
    return layer;
  }

  function stampLogo(layer, x, y, w, tilt = 0, opacity = 1) {
    const logo = images.logo;
    if (!layer || !logo) return;
    const context = layer.getContext('2d');
    const h = w * logo.height / logo.width;
    context.save();
    context.translate(x, y);
    context.rotate(tilt);
    context.globalAlpha = opacity;
    context.drawImage(logo, -w / 2, -h / 2, w, h);
    context.restore();
  }

  function makePlayerFrames() {
    const source = images.playerSheet;
    if (!source) return;
    const cellW = source.width / 4;
    const cellH = source.height / 4;
    const frame = index => crop(source, (index % 4) * cellW, Math.floor(index / 4) * cellH,
      cellW, cellH, `player-${index}`);
    [0, 1, 4, 5, 8, 9, 12, 13].forEach(frame);
    images['skate-left'] = images['player-0'];
    images['skate-left-2'] = images['player-1'];
    images['skate-cross'] = images['player-4'];
    images['skate-cross-2'] = images['player-5'];
    images['skate-right'] = images['player-8'];
    images['skate-right-2'] = images['player-9'];
    images['skate-jump'] = images['player-12'];
  }

  function makeGiftAndObstacleSprites() {
    if (images.giftsSheet) {
      const s = images.giftsSheet.width / 1536;
      // These crops include the flat ice reflection drawn into the supplied pack.
      crop(images.giftsSheet, 45*s, 0, 345*s, 350*s, 'gift');
      crop(images.giftsSheet, 405*s, 0, 355*s, 350*s, 'blueGift');
    }
    if (images.obstaclesBase) {
      const s = images.obstaclesBase.width / 1536;
      const barrier = crop(images.obstaclesBase, 155*s, 0, 1220*s, 318*s, 'barrier');
      // Draw the exact BHL vector inside the barrier plate, not as a separate dark window.
      stampLogo(barrier, 615*s, 167*s, 300*s, 0, 1);
      crop(images.obstaclesBase, 810*s, 323*s, 545*s, 335*s, 'ice');
      crop(images.obstaclesBase, 532*s, 873*s, 485*s, 143*s, 'snow');
    }
  }

  async function load() {
    const jobs = Object.entries(assetFiles).map(([key, src]) => loadImage(src, key));
    for (const name of legacyNames) jobs.push(loadImage(`assets/${name}.webp`, `legacy-${name}`));
    await Promise.all(jobs);

    makePlayerFrames();
    makeGiftAndObstacleSprites();

    // Keep postcard rendering compatible with the original ten-card gallery.
    for (const name of ['greeting', 'fans', 'still']) {
      if (images[`legacy-${name}`]) images[name] = images[`legacy-${name}`];
    }
    if (images['legacy-title']) images.title = images['legacy-title'];
    if (!images.rival && images['legacy-rival']) images.rival = images['legacy-rival'];
    if (!images.ornament && images['legacy-ornament']) images.ornament = images['legacy-ornament'];

    // Canvas rendering uses the clean PNGs and places the exact vector logo on top.
    // This keeps nested SVG image references reliable in GitHub Pages and preserves
    // the same separate-layer structure for the handoff pack.
    images.track = images.trackBase || images.trackBranded || images['legacy-track'];
    images.finish = images.finishBase || images.finishBranded || images['legacy-finish'];
    images.home = images.homeBase || images.homeBranded || images.track;
    images.obstaclesSheet = images.obstaclesBase || images.obstaclesSheet;
    images.winner = images.winnerBase || images.winner;
    if (!images.rival) images.rival = images['legacy-rival'];
    if (!images.ornament) images.ornament = images['legacy-ornament'];

    return ['track', 'finish', 'home', 'winner', 'logo', 'skate-left', 'skate-right',
      'skate-jump', 'gift', 'barrier', 'ice'].every(key => images[key]);
  }

  function crest(context, x, y, w, tilt = 0, opacity = 1) {
    const logo = images.logo;
    if (!logo) return;
    const h = w * logo.height / logo.width;
    context.save();
    context.translate(x, y);
    context.rotate(tilt);
    context.globalAlpha *= opacity;
    context.drawImage(logo, -w / 2, -h / 2, w, h);
    context.restore();
  }

  function placeArt(context, image, targetWidth, targetHeight, cropBias = .5) {
    if (!image) return;
    const ratio = image.width / image.height;
    const ideal = targetWidth / targetHeight;
    if (ratio > ideal && image !== images.track && image !== images.home && image !== images.finish) {
      const sourceWidth = Math.min(image.width, image.height * ideal);
      context.drawImage(image, (image.width - sourceWidth) * cropBias, 0,
        sourceWidth, image.height, 0, 0, targetWidth, targetHeight);
    } else {
      context.drawImage(image, 0, 0, targetWidth, targetHeight);
    }
  }

  function plate(name, zoom) {
    const layer = document.createElement('canvas');
    layer.width = surface.width;
    layer.height = surface.height;
    const context = layer.getContext('2d', {alpha: false});
    context.scale(zoom, zoom);
    context.fillStyle = '#0a3052';
    context.fillRect(0, 0, width, height);
    placeArt(context, images[name], width, height);
    const source = images[name];
    const ratio = source ? source.width / source.height : 1;
    const ideal = width / height;
    const cropScale = 1;
    const px = v => (v - .5 + cropScale / 2) / cropScale * width;
    if (name === 'track') {
      for (const [x, y, w, tilt] of [
        [.119, .440, .078, -.23], [.881, .440, .078, .23],
        [.298, .406, .049, -.23], [.702, .406, .049, .23]
      ]) crest(context, px(x), height * y, width * w, tilt, .99);
    }
    if (name === 'finish') {
      for (const [x, y, w, angle] of finishMarks) crest(context, px(x), height * y, width * w, angle, .96);
    }
    if (name === 'home') {
      crest(context, px(.506), height * .506, width * .14, 0, .98);
      crest(context, px(.082), height * .394, width * .072, -.22, .97);
      crest(context, px(.918), height * .394, width * .072, .22, .97);
    }
    return layer;
  }

  const finishMarks = [
    [.072, .573, .14, 0], [.787, .573, .14, 0]
  ];

  function fit(canvas) {
    surface = canvas;
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    width = Math.max(1, box.width);
    height = Math.max(1, box.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    c = canvas.getContext('2d', {alpha: false});
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    trackPlate = plate('track', dpr);
    finishPlate = plate('finish', dpr);
    homePlate = plate('home', dpr);
  }

  function project(lane, z) {
    const u = Math.max(0, 1 - z / reach);
    const p = u * u;
    return {
      x: width * (.5 + lane * (.027 + (nearLaneOffset - .027) * Math.min(1, p))),
      y: height * (rinkHorizon + (playerLine - rinkHorizon) * p),
      scale: .035 + .965 * p
    };
  }

  function halo(x, y, r, center, opacity = 1, flatten = 1) {
    if (r < .6) return;
    c.save();
    c.translate(x, y);
    c.scale(1, flatten);
    c.globalAlpha *= opacity;
    const light = c.createRadialGradient(0, 0, 0, 0, 0, r);
    light.addColorStop(0, center);
    light.addColorStop(1, 'transparent');
    c.fillStyle = light;
    c.fillRect(-r, -r, r * 2, r * 2);
    c.restore();
  }

  function ellipse(x, y, rx, ry, color) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, Math.max(.15, rx), Math.max(.15, ry), 0, 0, Math.PI * 2);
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
    context.translate(0, mirror.height);
    context.scale(1, -1);
    context.drawImage(sprite, 0, 0);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = 'destination-in';
    const fade = context.createLinearGradient(0, 0, 0, mirror.height);
    fade.addColorStop(0, '#000c');
    fade.addColorStop(.52, '#0006');
    fade.addColorStop(1, '#0000');
    context.fillStyle = fade;
    context.fillRect(0, 0, mirror.width, mirror.height);
    reflections[key] = mirror;
    return mirror;
  }

  function mirroredSprite(key, x, y, w, h, anchor = .5, strength = .39) {
    const mirror = reflection(key);
    if (!mirror) return;
    c.save();
    c.globalAlpha *= strength;
    const mirroredHeight = h * .54;
    c.transform(1, 0, -.17, 1, x, y);
    c.drawImage(mirror, -w * anchor, 0, w, mirroredHeight);
    c.restore();
  }

  function line(a, b, color, weight) {
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.strokeStyle = color;
    c.lineWidth = weight;
    c.stroke();
  }

  function floor(distance, speed, alpha) {
    c.save();
    c.globalAlpha = alpha;
    const movement = reduce.matches ? distance * .5 : distance;
    c.lineCap = 'round';
    for (const k of streaks) {
      const z = (reach + (k.depth - movement * 1.17) % reach) % reach;
      const p = project(k.lane, z);
      const q = project(k.lane, z + k.length * (.6 + speed / 48));
      if (p.y < height * .519 || p.x < -18 || p.x > width + 18) continue;
      line(p, q, '#ccf7ff' + (k.length > 17 ? '42' : '1e'), Math.max(.29, p.scale * 1.2));
    }
    for (const lane of [-.5, .5]) {
      for (let i = 1; i <= 12; i++) {
        const z = i * 12 - (movement % 12) - 6;
        if (z < -16 || z > 111) continue;
        const p = project(lane, z), q = project(lane, z + 3.8);
        line(p, q, '#d7f6ff5e', p.scale * 1.65);
      }
    }
    c.restore();
  }

  function sceneDusk(progress, mix, kind, time) {
    const plateImage = kind === 'home' || kind === 'rules' ? homePlate : trackPlate;
    c.fillStyle = '#082a4d';
    c.fillRect(0, 0, width, height);
    const drift = kind === 'home' || kind === 'rules' ? Math.sin(time * .27) * width * .004 : 0;
    c.drawImage(plateImage, drift, 0, width, height);
    const night = .18 * Math.pow(progress, 1.65);
    if (night > 0) {
      c.fillStyle = `rgba(5,20,61,${night})`;
      c.fillRect(0, 0, width, height);
    }
    if (mix > 0) {
      c.globalAlpha = mix;
      c.drawImage(finishPlate, 0, 0, width, height);
      c.globalAlpha = 1;
    }
  }

  function ambientLights(time, kind, mix) {
    const pulse = .76 + Math.sin(time * 2.25) * .14;
    const warm = '#ffd56b70';
    const cool = '#83e7ff55';
    for (const x of [.082, .918]) halo(width * x, height * .145, width * .085, warm, pulse);
    for (const x of [.115, .885, .27, .73]) halo(width * x, height * (kind === 'home' ? .245 : .30), width * .032, warm, .72 + pulse * .18);
    if (kind === 'run') {
      halo(width * (.5 + Math.sin(time * 1.3) * .12), height * .79, width * .18,
        '#a9f6ff2c', .35 + pulse * .18, .24);
    }
    if (mix > .35) halo(width * .5, height * .45, width * .25, cool, .26 + pulse * .12);
  }

  function powder(x, y, phase, strength = 1) {
    if (reduce.matches) return;
    for (let i = 0; i < 16; i++) {
      const life = (phase * 1.8 + i * .027) % 1;
      const drift = Math.sin(i * 37.4);
      const dx = (drift * 15 + Math.cos(i * .8) * life * 32) * width / 390;
      const dy = (life * 33 + Math.sin(i * 1.7) * 3) * height / 820;
      ellipse(x + dx, y + dy, 1.4 - life, .75 + (1 - life) * .85,
        `rgba(225,252,255,${(1 - life) * .77 * strength})`);
    }
  }

  function athlete(key, p, lift, lean, time, alpha = 1, size = 1) {
    const sprite = images[key] || images['skate-left'];
    if (!sprite) return;
    const side = Math.min(1, Math.abs(p.x / width - .5) / nearLaneOffset);
    const w = Math.min(width * (.68 - side * .17), height * .38) * size;
    const h = w * sprite.height / sprite.width;
    const native = nativeReflections.has(key);
    c.save();
    c.globalAlpha *= alpha;
    halo(p.x + 8, p.y + 5, w * .48, '#051c51a6', .78, .25);
    if (!native) mirroredSprite(key, p.x, p.y + 2, w, h, playerAnchorX, Math.max(0, .27 - lift / height * 2));
    if (lift < 7 && alpha > .7) powder(p.x, p.y - 2, time);
    c.translate(p.x, p.y - lift);
    c.rotate(lean);
    c.drawImage(sprite, -w * playerAnchorX, -h * playerAnchorY, w, h);
    c.restore();
  }

  function edgeArrows(p, w, h, direction) {
    const x = p.x - w * .03, y = p.y - h * .46;
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const dx of [-.102, .031]) {
      const center = x + w * dx;
      const a = w * .047, b = h * .142;
      c.beginPath();
      c.moveTo(center - direction * a, y - b);
      c.lineTo(center + direction * a, y);
      c.lineTo(center - direction * a, y + b);
      c.lineWidth = Math.max(.65, w * .024);
      c.strokeStyle = '#f1ffff';
      c.shadowColor = '#0d3a6e';
      c.shadowBlur = 3;
      c.stroke();
    }
    c.restore();
  }

  function chevron(x, y, size, color, alpha) {
    c.save();
    c.globalAlpha *= alpha;
    c.lineWidth = Math.max(1.2, size * .09);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = color;
    c.shadowColor = color;
    c.shadowBlur = size * .24;
    c.beginPath();
    c.moveTo(x - size, y + size * .25);
    c.lineTo(x, y - size * .34);
    c.lineTo(x + size, y + size * .25);
    c.stroke();
    c.lineWidth *= .43;
    c.strokeStyle = '#faffca';
    c.stroke();
    c.restore();
  }

  function powerGlyph(type, p, w, time) {
    const colors = {shield: '#8de6ff', magnet: '#ffd0e1', boost: '#d3ffa2'};
    const color = colors[type] || '#d3ffa2';
    const y = p.y - w * .62 + Math.sin(time * 5) * w * .06;
    halo(p.x, y, w * .88, color + '88', .92);
    if (type === 'boost') {
      const phase = (time * 4) % 1;
      halo(p.x, p.y-w*.15, w*.72, '#adff6166', .8, .45);
      for (let i = 0; i < 3; i++) chevron(p.x, p.y - w*(.06+i*.22), w*(.44-i*.06), '#aaff45', .72 + ((i + phase) % 3) * .09);
      return;
    }
    const r = w * .5;
    c.save();
    c.translate(p.x, y);
    c.rotate(Math.PI / 4);
    c.fillStyle = '#143859';
    c.strokeStyle = color;
    c.lineWidth = Math.max(.7, w * .041);
    c.beginPath();
    c.roundRect(-r * .64, -r * .64, r * 1.28, r * 1.28, r * .15);
    c.fill();
    c.stroke();
    c.rotate(-Math.PI / 4);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `850 ${w * .62}px system-ui`;
    c.fillStyle = color;
    c.fillText(type === 'shield' ? '◇' : '∩', 0, 0);
    c.restore();
  }

  function drawItem(item, z, time) {
    const type = item.type;
    const corrected = type === 'rival' ? z * 1.32 : z;
    if (corrected > reach || z < -15 || item.hit) return;
    const p = project(item.lane, corrected);
    const [base, liftFactor] = spriteSize[type] || spriteSize.boost;
    const w = width * base * p.scale;
    if (w < 4) return;
    const key = type === 'gift' && item.blue ? 'blueGift' : type;
    const sprite = images[key];
    if (!sprite) {
      if (['shield', 'magnet', 'boost'].includes(type)) powerGlyph(type, p, w, time);
      return;
    }
    const h = w * sprite.height / sprite.width;
    const gift = type === 'gift', bauble = type === 'ornament', rival = type === 'rival';
    const phase = time * (rival ? 8 : 3.3) + item.lane * 1.54;
    const lift = liftFactor * height * p.scale * (1 + Math.sin(phase) * .34);
    const wiggle = rival ? Math.sin(phase) * w * .055 : 0;
    const x = p.x + wiggle, y = p.y;
    if (gift || bauble) {
      const pulse = .63 + Math.sin(phase) * .12;
      halo(x, y, w * .97, gift ? '#ffd475c8' : '#eaa4fd96', pulse, .34);
    } else halo(x, y, w * .77, '#0e305a9e', .70, .23);
    const native = nativeReflections.has(key);
    if (!native) mirroredSprite(key, x, y, w, h, .5, rival ? .26 : .35);
    if (rival && p.scale > .37) powder(x, y - 1, time + .46, .67);
    c.save();
    c.translate(x, y - lift);
    if (rival || bauble) c.rotate(Math.sin(phase) * (rival ? .06 : .12));
    c.drawImage(sprite, -w / 2, -h, w, h);
    c.restore();
    if (type === 'barrier') edgeArrows(p, w, h, item.arrow || 1);
    if (gift && !reduce.matches && p.scale > .3) {
      const size = w * .052 * (.8 + Math.sin(phase * 1.7) * .4);
      const starX = x + w * .24, starY = y - h * .82;
      line({x: starX - size, y: starY}, {x: starX + size, y: starY}, '#fff8d5c9', 1);
      line({x: starX, y: starY - size}, {x: starX, y: starY + size}, '#fff8d5c9', 1);
    }
  }

  function winnerFront(mix, time) {
    const sprite = images.winner;
    if (!sprite || mix <= 0) return;
    const appear = reduce.matches ? 1 : Math.min(1, mix * 1.25);
    const w = Math.min(width * .77, height * .36);
    const h = w * sprite.height / sprite.width;
    const x = width * .5 + Math.sin(time * .7) * width * .004;
    const y = height * .905;
    c.save();
    c.globalAlpha = appear;
    c.shadowColor = '#05152f80';
    c.shadowBlur = 18;
    const left = x - w / 2;
    const top = y - h * .94;
    c.drawImage(sprite, left, top, w, h);
    // The chest mark is drawn from the exact vector source over the separate hero layer.
    crest(c, left + w * (420 + 90) / 1024, top + h * (500 + 77.5) / 1536,
      w * 180 / 1024, 0, 1);
    c.restore();
  }

  function flakes(time, fast, mix) {
    if (reduce.matches) return;
    for (const k of snow) {
      const x = ((k.x * width - time * k.depth * (12 + fast * .41) + Math.sin(time * .7 + k.phase) * 17) % width + width) % width;
      const y = (k.y * height + time * (11 + k.depth * (36 + fast * .82))) % height;
      const light = (.25 + k.depth * .37) * (mix > .4 ? 1.12 : 1);
      c.save();
      c.translate(x, y);
      c.rotate(k.depth * .76);
      ellipse(0, 0, .42 + 1.5 * k.depth, .48 + 2.2 * k.depth, `rgba(235,249,255,${light})`);
      c.restore();
    }
  }

  function burst(lane, type, time) {
    if (reduce.matches) return;
    const p = project(lane, 0);
    for (let i = 0; i < 25; i++) {
      const a = Math.random() * Math.PI * 2;
      sparks.push({
        x: p.x, y: p.y - 22, vx: Math.cos(a) * (26 + Math.random() * 106),
        vy: Math.sin(a) * 67 - 49, time, life: .27 + Math.random() * .56,
        size: .6 + Math.random() * 2, color: type === 'ornament' ? '#ffbbb4' : '#ffe19b'
      });
    }
  }

  function effects(time) {
    c.save();
    c.globalCompositeOperation = 'screen';
    for (let i = sparks.length - 1; i >= 0; i--) {
      const k = sparks[i], age = time - k.time;
      if (age >= k.life) { sparks.splice(i, 1); continue; }
      if (age < 0) continue;
      c.globalAlpha = (1 - age / k.life) ** 1.5;
      const x = k.x + k.vx * age, y = k.y + k.vy * age + age * age * 42;
      ellipse(x, y, k.size, k.size * 1.3, k.color);
    }
    c.restore();
  }

  function paint(scene) {
    const {time, actionTime, stride, distance, speed, lane, target, jump, items,
      kind, mix, boost, shield, finishedMotion} = scene;
    sceneDusk(scene.progress, mix, kind, time);
    ambientLights(time, kind, mix);
    const demo = kind === 'home' || kind === 'rules';
    if (!demo) floor(distance, speed, .48 * (1 - mix));
    if (demo) {
      // Foreground gifts keep the home screen dimensional without covering the title art.
      drawItem({lane: -.74, type: 'gift', blue: false}, -2, time);
      drawItem({lane: .74, type: 'gift', blue: true}, -1, time + .7);
    } else {
      for (const entry of items) if (entry.z >= 0) drawItem(entry.item, entry.z, actionTime);
    }
    const pose = poseSequence[Math.floor(stride * 1.28) % poseSequence.length];
    const hero = demo ? 'skate-left' : jump > .02 ? 'skate-jump' : pose;
    const p = project(lane, 0);
    const cycling = demo || jump > .02 ? 0 : Math.sin(stride * Math.PI) * height * .0017;
    const lift = jump * height * .141 + cycling;
    if (demo) {
      p.x -= width * .06;
      p.y -= height * .035;
    }
    if (mix > 0) {
      p.x -= width * .13 * mix;
      p.y -= height * .118 * mix * finishedMotion;
    }
    if (shield && mix < .3) halo(p.x, p.y - lift - height * .12, width * .275, '#9bffdf96', .89);
    if (boost && mix < .3) halo(p.x, p.y, width * .44, '#caff8e80', .69, .34);
    const sway = demo || jump > .02 ? 0 : Math.cos(stride * Math.PI / 2) * .027;
    if (!demo) {
      const rearAlpha = Math.max(0, 1 - mix * finishedMotion);
      athlete(hero, p, lift, (target - lane) * .17 + sway, actionTime, rearAlpha, 1.04);
    }
    if (!demo) for (const entry of items) if (entry.z < 0) drawItem(entry.item, entry.z, actionTime);
    winnerFront(mix, time);
    effects(time);
    if (mix > .49) {
      const blink = .77 + Math.sin(time * 2.7) * .16;
      halo(width * .032, height * .321, width * .205, '#9ce4ff64', blink);
      halo(width * .963, height * .315, width * .212, '#93dfff63', 1.62 - blink);
      halo(width * .5, height * .310, width * .088, '#ffe59382', blink * .64);
    }
    flakes(time, speed, mix);
  }

  return {
    images,
    reach,
    load,
    fit,
    paint,
    burst,
    crest,
    clearEffects: () => { sparks.length = 0; }
  };
})();
