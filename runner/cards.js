'use strict';

const Postcards = (() => {
  const size = [960,1280];
  const variants = [
    {name:'Команда БХЛ',art:'greeting',layout:'cover',font:'script',
      title:['С Новым годом!'],wish:'Пусть рядом всегда будут те, кто болеет за тебя.',
      ink:'#fff1d2',shade:'#061d3b',bias:.26},
    {name:'Ёлка на льду',art:'finish',layout:'cover',font:'sport',
      title:['Под огнями','Торатау'],wish:'Пусть зима будет щедра на тёплые встречи.',
      ink:'#ffe8a6',shade:'#081b39',bias:.30,left:true},
    {name:'Новогодний прорыв',art:'track',layout:'race',font:'sport',
      title:['В новый год','с разгона!'],wish:'Лёгкого льда, точных бросков и красивых побед!',
      ink:'#def6ff',shade:'#082248',bias:.32,left:true},
    {name:'Зимняя трибуна',art:'fans',layout:'frame',font:'sport',
      title:['Вместе теплее'],wish:'Пусть каждый матч собирает своих.',
      ink:'#f1ffda',shade:'#103b3b',edge:'#5da889',bias:.54},
    {name:'Золотые ленты',art:'still',layout:'cover',font:'script',
      title:['Зимнее чудо'],wish:'Пусть под ёлкой ждёт именно то, о чём мечтаешь.',
      ink:'#ffdfa0',shade:'#0d3439',bias:.50},
    {name:'Свет в окнах',art:'finish',layout:'frame',font:'script',
      title:['Светлого года!'],wish:'Пусть дома горят огни, а на катке ждут друзья.',
      ink:'#19334a',shade:'#ecf2e7',edge:'#718d9e',paper:true,bias:.45},
    {name:'Командный дух',art:'greeting',layout:'split',font:'sport',
      title:['В одной','команде'],wish:'Здоровья, удачи и друзей на любой площадке.',
      ink:'#e1fdc2',shade:'#16304d',edge:'#a0e3c4',bias:.51},
    {name:'Закат над Торатау',art:'track',layout:'frame',font:'script',
      title:['Зимний привет'],wish:'Пусть в новом году будет больше времени для любимого дела.',
      ink:'#ffe4b9',shade:'#142a49',edge:'#977e80',bias:.13},
    {name:'Голоса трибун',art:'fans',layout:'bottom',font:'sport',
      title:['Болей за мечту!'],wish:'Пусть будет повод кричать «ура!» почаще.',
      ink:'#d2f3ff',shade:'#0a3349',bias:.38},
    {name:'Подарки БХЛ',art:'still',layout:'split',font:'script',
      title:['Тепла в новый год'],wish:'Варежки потеплее, лёд поглаже и побольше радости!',
      ink:'#fff0c8',shade:'#2c3539',edge:'#cfb180',bias:.50}
  ];

  const artMarks = {
    greeting: [[.501,.568,.141,-.02],[.225,.391,.041,-.13],[.692,.355,.042,.08],
      [.867,.226,.103,-.24],[.359,.789,.051,-.08],[.671,.785,.051,.09]],
    fans: [[.197,.226,.084,.14],[.238,.352,.047,-.14],[.453,.363,.042,.17],
      [.777,.574,.055,-.23],[.520,.751,.079,0]],
    finish: [[.119,.632,.075,-.12],[.885,.630,.072,.10],[.145,.454,.058,.17],[.899,.427,.054,-.24]],
    track: [[.105,.355,.071,.09],[.689,.419,.049,-.05],[.156,.512,.028,-.08],[.823,.516,.030,.08]]
  };

  function art(context,config,box) {
    const image = IceArt.images[config.art] || IceArt.images.finish || IceArt.images.track;
    if (!image) return;
    const [x,y,w,h] = box;
    const scale = Math.max(w/image.width,h/image.height);
    const iw=image.width*scale, ih=image.height*scale;
    const left=x+(w-iw)*.5, top=y+(h-ih)*config.bias;
    context.save();
    context.beginPath();
    context.rect(x,y,w,h);
    context.clip();
    context.drawImage(image,left,top,iw,ih);
    for(const [a,b,logoWidth,angle] of artMarks[config.art] || []){
      IceArt.crest(context,left+iw*a,top+ih*b,logoWidth*iw,angle,.96);
    }
    context.restore();
  }

  function gradient(c,x1,y1,x2,y2,stops) {
    const g=c.createLinearGradient(x1,y1,x2,y2);
    for(const [where,color] of stops)g.addColorStop(where,color);
    return g;
  }

  function tracked(c,text,x,y,spacing = 4) {
    const letters = Array.from(text);
    const w=letters.reduce((total,char)=>total+c.measureText(char).width,0)+spacing*(letters.length-1);
    let at = c.textAlign === 'center' ? x-w/2 : x;
    c.save();c.textAlign='left';
    for (const char of letters){
      c.fillText(char,at,y);
      at += c.measureText(char).width+spacing;
    }
    c.restore();
  }

  function font(c,type,pixels) {
    c.font=type === 'script' ? `italic 700 ${pixels}px Georgia, serif` :
      `italic 900 ${pixels}px system-ui, sans-serif`;
  }

  function headline(c,variant,x,y,maxWidth,pixels) {
    font(c,variant.font,pixels);
    c.fillStyle=variant.ink;
    variant.title.forEach((text,i)=>c.fillText(text,x,y+i*pixels*.89,maxWidth));
  }

  function lines(c,copy,x,y,width,step) {
    const words=copy.split(' ');
    let line='';
    for(const word of words){
      const combined=line ? `${line} ${word}` : word;
      if(line && c.measureText(combined).width>width){
        c.fillText(line,x,y,width); y+=step; line=word;
      }else line=combined;
    }
    if(line)c.fillText(line,x,y,width);
    return y+step;
  }

  function signature(c,variant,name,x,y,w) {
    if(name){
      c.font='italic 500 24px Georgia, serif';
      c.fillStyle=variant.ink;
      c.fillText(`С теплом, ${name}`,x,y,w);
    }
  }

  function fibers(c,color) {
    c.save();
    const [w,h]=size;
    c.globalAlpha=.16;c.strokeStyle=color;c.lineWidth=1;
    for(let i=0;i<80;i++){
      const x=(i*173.7)%w,y=(i*127.3)%h;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+2+(i%6),y+1.6);c.stroke();
    }
    c.restore();
  }

  function snowflake(c,x,y,r,color) {
    c.save();
    c.translate(x,y);
    c.lineWidth=Math.max(1,r*.075);
    c.strokeStyle=color;
    c.lineCap='round';
    for(let i=0;i<6;i++){
      c.rotate(Math.PI/3);
      c.beginPath();
      c.moveTo(0,0);c.lineTo(0,-r);
      c.moveTo(-r*.25,-r*.60);c.lineTo(0,-r*.77);c.lineTo(r*.25,-r*.60);
      c.stroke();
    }
    c.restore();
  }

  function border(c,color,edge=28) {
    c.strokeStyle=color;
    c.lineWidth=1.5;
    c.strokeRect(edge,edge,size[0]-edge*2,size[1]-edge*2);
  }

  function cover(c,p,name) {
    const [w,h]=size;
    art(c,p,[0,0,w,h]);
    if(p.art==='finish' && IceArt.images.winner){
      const player=IceArt.images.winner;
      const pw=w*.50, ph=pw*player.height/player.width;
      const px=(w-pw)/2, py=550;
      c.drawImage(player,px,py,pw,ph);
      IceArt.crest(c,px+pw*(420+90)/1024,py+ph*(500+77.5)/1536,pw*180/1024,0,1);
    }
    if(p.layout==='race'){
      const player=IceArt.images['skate-left'];
      if(player){
        const pw=w*.51,ph=pw*player.height/player.width;
        c.fillStyle='#061d50a0';
        c.beginPath();c.ellipse(359,1043,182,32,-.34,0,Math.PI*2);c.fill();
        c.drawImage(player,w*.097,h*.455,pw,ph);
      }
    }
    const shade=p.shade;
    c.fillStyle=gradient(c,0,0,0,h,[[0,shade+'e7'],[.24,shade+'1a'],[.67,shade+'00'],[1,shade+'ff']]);
    c.fillRect(0,0,w,h);
    border(c,p.ink+'92');
    const topX=p.left?70:w/2, bottomX=p.left?76:w/2;
    const centeredKicker = p.name === 'Золотые ленты';
    IceArt.crest(c,p.left?800:w/2,centeredKicker?85:103,p.left?119:centeredKicker?88:108);
    c.textAlign=p.left?'left':'center';
    c.fillStyle=p.ink;
    if(p.name !== 'Команда БХЛ' && p.layout !== 'bottom'){
      c.font='700 21px system-ui';tracked(c,'С НОВЫМ ГОДОМ!',topX,centeredKicker?158:111,3);
    }
    if(p.layout==='bottom'){
      c.font='700 21px system-ui';tracked(c,'С НОВЫМ ГОДОМ!',w/2,963,4);
      headline(c,p,w/2,1063,800,87);
    }else{
      headline(c,p,topX,p.left?227:centeredKicker?256:238,p.left?700:812,p.left?96:98);
    }
    c.font='550 30px system-ui';
    c.fillStyle='#f0f8ff';
    lines(c,p.wish,bottomX,1136,820,38);
    signature(c,p,name,bottomX,1226,800);
  }

  function frame(c,p,name) {
    const [w,h]=size, paper=p.paper;
    c.fillStyle=gradient(c,0,0,w,h,[[0,p.shade],[1,paper?'#d7e5e2':'#071e32']]);
    c.fillRect(0,0,w,h);
    fibers(c,p.edge);
    border(c,p.edge);
    const picture=[57,161,846,719];
    art(c,p,picture);
    c.strokeStyle=p.edge;
    c.lineWidth=2;
    c.strokeRect(...picture);
    IceArt.crest(c,113,99,81);
    c.textAlign='left';
    c.font='800 24px system-ui';
    c.fillStyle=p.ink;
    tracked(c,'С НОВЫМ ГОДОМ!',175,107,3);
    snowflake(c,844,99,21,p.edge);
    c.textAlign='center';
    headline(c,p,w/2,1004,800,93);
    c.fillStyle=paper?'#274858':'#e3f3fb';
    c.font='550 29px system-ui';
    lines(c,p.wish,w/2,1085,738,38);
    signature(c,p,name,w/2,1202,780);
  }

  function split(c,p,name) {
    const [w,h]=size, still=p.art==='still';
    c.fillStyle=p.shade;c.fillRect(0,0,w,h);
    art(c,p,[0,0,w,still?785:747]);
    c.fillStyle=gradient(c,0,0,0,240,[[0,'#061b36d6'],[1,'#061b3600']]);
    c.fillRect(0,0,w,240);
    const start=still?743:713;
    c.fillStyle=gradient(c,0,start,w,h,[[0,p.shade],[1,still?'#203f3c':'#0a1e34']]);
    c.beginPath();c.moveTo(0,start+61);c.lineTo(w,start-20);c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.fill();
    c.strokeStyle=p.edge;c.lineWidth=4;
    c.beginPath();c.moveTo(0,start+61);c.lineTo(w,start-20);c.stroke();
    IceArt.crest(c,111,104,101);
    c.textAlign='right';
    c.font='800 22px system-ui';c.fillStyle=p.ink;
    c.fillText('С НОВЫМ ГОДОМ!',875,113);
    c.textAlign='left';
    headline(c,p,72,still?937:882,800,still?83:96);
    c.fillStyle='#f2f6ec';
    c.font='550 30px system-ui';
    lines(c,p.wish,77,1092,795,39);
    signature(c,p,name,77,1210,780);
    snowflake(c,821,1165,41,p.edge+'a0');
  }

  function render(index,byline='') {
    const variant=variants[index];
    const canvas=document.createElement('canvas');
    [canvas.width,canvas.height]=size;
    const c=canvas.getContext('2d',{alpha:false});
    c.imageSmoothingQuality='high';
    c.fillStyle=variant.shade;c.fillRect(0,0,size[0],size[1]);
    const name=byline.trim().replace(/\s+/gu,' ').slice(0,24);
    if(variant.layout==='frame')frame(c,variant,name);
    else if(variant.layout==='split')split(c,variant,name);
    else cover(c,variant,name);
    return canvas;
  }

  return {variants,render};
})();
