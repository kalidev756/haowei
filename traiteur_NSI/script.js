

(function(){
  const canvas = document.getElementById('inkCanvas');
  const ctx    = canvas.getContext('2d');

  function resize(){
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize, {passive:true});
  resize();
  const MAX_DROPS = 60;
  const drops = [];
  let lastSpawn = 0, _px = -1, _py = -1;


  const INK_COLORS = [
    'hsla(38,55%,32%,',  
    'hsla(28,45%,28%,', 
    'hsla(45,60%,38%,', 
    'hsla(22,50%,24%,',  
  ];

  function spawnDrop(x, y, vx, vy){
    if(drops.length >= MAX_DROPS) return;
    const speed = Math.sqrt(vx*vx + vy*vy);
    const col = INK_COLORS[Math.floor(Math.random()*INK_COLORS.length)];
    drops.push({
      x, y,
      vx: vx * 0.05 + (Math.random()-.5) * speed * 0.08,
      vy: vy * 0.05 + (Math.random()-.5) * speed * 0.08 + 0.3,
      r:  3 + Math.random() * (speed * 0.05 + 4),
      life: 1,
      decay: 0.022 + Math.random() * 0.018, 
      spread: 0,
      spreadSpd: 0.4 + Math.random() * 0.4,
      col,

      tentacles: Array.from({length: 1 + Math.floor(Math.random()*2)}, () => ({
        angle: Math.random() * Math.PI * 2,
        len: 0,
        maxLen: 4 + Math.random() * 10,
        spd: 0.5 + Math.random() * 0.6,
        w: 0.5 + Math.random() * 0.8,
      })),
    });
  }

  function drawDrop(d){
    const a = d.life * 0.75;
    if(a < 0.03) return;
    const r = d.r + d.spread;


    const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, r);
    g.addColorStop(0,   d.col + (a * 0.95) + ')');
    g.addColorStop(0.5, d.col + (a * 0.45) + ')');
    g.addColorStop(1,   'transparent');

    ctx.save();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(d.x, d.y, r, 0, Math.PI*2);
    ctx.fillStyle = g;
    ctx.fill();


    d.tentacles.forEach(t => {
      if(t.len < 0.5) return;
      const ta = a * (t.len / t.maxLen) * 0.55;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      const cx1 = d.x + Math.cos(t.angle + .4) * t.len * .5;
      const cy1 = d.y + Math.sin(t.angle + .4) * t.len * .5;
      ctx.quadraticCurveTo(cx1, cy1,
        d.x + Math.cos(t.angle)*t.len,
        d.y + Math.sin(t.angle)*t.len);
      ctx.strokeStyle = d.col + ta + ')';
      ctx.lineWidth = t.w * (1 - t.len/t.maxLen) + 0.2;
      ctx.lineCap = 'round';
      ctx.stroke();
    });
    ctx.restore();
  }

  function tick(){

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for(let i = drops.length - 1; i >= 0; i--){
      const d = drops[i];
      d.x += d.vx;  d.y += d.vy;
      d.vx *= 0.90; d.vy *= 0.90;
      d.life  -= d.decay;
      d.spread += d.spreadSpd;
      d.spreadSpd *= 0.95;
      d.tentacles.forEach(t => {
        if(t.len < t.maxLen){ t.len += t.spd; t.spd *= 0.96; }
      });
      drawDrop(d);
      if(d.life <= 0) drops.splice(i, 1);
    }
    requestAnimationFrame(tick);
  }
  tick();

  document.addEventListener('mousemove', e => {
    if(_px < 0){ _px = e.clientX; _py = e.clientY; return; }
    const vx = e.clientX - _px, vy = e.clientY - _py;
    const speed = Math.sqrt(vx*vx + vy*vy);
    const now = Date.now();

    if(speed > 3 && now - lastSpawn > Math.max(20, 65 - speed)){
      spawnDrop(e.clientX, e.clientY, vx, vy);
      lastSpawn = now;
    }
    _px = e.clientX; _py = e.clientY;
  }, {passive:true});
})();


const USE_MP3   = true;     
const USE_MP3_FILE = 'ambiance.mp3';
const MP3_VOLUME   = 0.65;      

let audioCtx = null;
let ambianceNodes = [];
let mp3AudioEl = null;

function initAmbiance(){
  if(USE_MP3){
    if(mp3AudioEl) return;
    mp3AudioEl = new Audio(USE_MP3_FILE);
    mp3AudioEl.loop   = true;
    mp3AudioEl.volume = MP3_VOLUME;
    mp3AudioEl.play().catch(e => {
      console.warn('MP3 non chargé :', e.message, '— vérifiez le chemin :', USE_MP3_FILE);

      startGenerativeAmbiance();
    });
  } else {
    startGenerativeAmbiance();
  }
}

function startGenerativeAmbiance(){
  if(audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  playAmbiance();
}

function playAmbiance(){
  if(!audioCtx) return;
  const ctx = audioCtx;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, ctx.currentTime);
  master.gain.linearRampToValueAtTime(0.28, ctx.currentTime + 3);
  master.connect(ctx.destination);
  ambianceNodes.push(master);


  function makeOscDrone(freq, detune, gainVal, type='sine'){
    const osc = ctx.createOscillator();
    const g   = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = detune;
    g.gain.value = gainVal;
    osc.connect(g);
    g.connect(master);
    osc.start();
    ambianceNodes.push(osc, g);
    return osc;
  }

  makeOscDrone(55,   0,   0.22, 'sine');  
  makeOscDrone(110,  3,   0.10, 'sine');
  makeOscDrone(165,  -2,  0.06, 'sine'); 
  makeOscDrone(220,  5,   0.04, 'triangle');


  const fluteFreqs = [440, 392, 349, 329, 293];
  fluteFreqs.forEach((f, i) => {
    const osc = ctx.createOscillator();
    const g   = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.value = f;
    lfo.type = 'sine';
    lfo.frequency.value = 0.12 + i * 0.04;
    lfoG.gain.value = 4;

    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);


    g.gain.setValueAtTime(0, ctx.currentTime);
    const startT = ctx.currentTime + 2 + i * 3.2;
    g.gain.linearRampToValueAtTime(0.04, startT + 1.5);
    g.gain.linearRampToValueAtTime(0.01, startT + 6);
    g.gain.linearRampToValueAtTime(0.035, startT + 9);
    g.gain.linearRampToValueAtTime(0, startT + 14);

    osc.connect(g);
    g.connect(master);
    osc.start(); lfo.start();
    ambianceNodes.push(osc, g, lfo, lfoG);
  });

  const bufSize = ctx.sampleRate * 3;
  const noiseBuffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for(let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

  const noise  = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const windG  = ctx.createGain();
  noise.buffer = noiseBuffer;
  noise.loop   = true;
  filter.type  = 'bandpass';
  filter.frequency.value = 800;
  filter.Q.value = 0.4;
  windG.gain.value = 0.018;
  noise.connect(filter);
  filter.connect(windG);
  windG.connect(master);
  noise.start();
  ambianceNodes.push(noise, filter, windG);


  function gong(time){
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g    = ctx.createGain();

    osc1.type = 'sine'; osc1.frequency.value = 80;
    osc2.type = 'sine'; osc2.frequency.value = 160.4;

    g.gain.setValueAtTime(0.35, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 8);

    osc1.connect(g); osc2.connect(g);
    g.connect(master);
    osc1.start(time); osc2.start(time);
    osc1.stop(time + 9);  osc2.stop(time + 9);
  }


  const gongTimes = [0.5, 14, 30, 48, 68];
  gongTimes.forEach(t => gong(ctx.currentTime + t));


  function scheduleGongLoop(){
    const loopInterval = 75;
    let offset = loopInterval;
    function loop(){
      gongTimes.forEach(t => gong(ctx.currentTime + offset + t));
      offset += loopInterval;
      setTimeout(loop, (loopInterval - 5) * 1000);
    }
    setTimeout(loop, (loopInterval - 5) * 1000);
  }
  scheduleGongLoop();
}


(function(){
  const canvas = document.getElementById('introCanvas');
  const ctx    = canvas.getContext('2d');
  let W, H, cx, cy;

  function resize(){
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
    cx = W/2; cy = H/2;
  }
  window.addEventListener('resize', resize, {passive:true});
  resize();

  const CHARS = ['好','味','食','福','禄','寿','無','限'];

 
  const lants = Array.from({length: 26}, () => ({
    x: (Math.random() - .5) * W * 1.1,    
    y: -.15 * H + Math.random() * H * .55, 
    baseY: 0,                              
    sz: 22 + Math.random() * 52,        
    sway: Math.random() * Math.PI * 2,
    swaySpd: .008 + Math.random() * .016,
    swayAmp: 6 + Math.random() * 14,
    bob: Math.random() * Math.PI * 2,
    bobSpd: .006 + Math.random() * .010,
    bobAmp: 4 + Math.random() * 9,
    char: CHARS[Math.floor(Math.random() * CHARS.length)],
    hue: Math.random() < .72 ? 'red' : 'gold',
    alpha: .55 + Math.random() * .45,
    vy: 0,               
    falling: false,
    fallDelay: 60 + Math.random() * 180,
    age: 0,
  }));
  lants.forEach(l => { l.baseY = l.y; });

  let doorsOpen = false, t = 0;

  function drawLantern(l){
    const r = l.sz;
    const sx = cx + l.x + Math.sin(l.sway) * l.swayAmp;
    const sy = l.y     + Math.sin(l.bob)   * l.bobAmp;
    const a  = l.alpha;


    const gc = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3.2);
    gc.addColorStop(0, l.hue==='red' ? `rgba(220,70,20,${a*.22})` : `rgba(200,160,60,${a*.18})`);
    gc.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.beginPath(); ctx.arc(sx, sy, r*3.2, 0, Math.PI*2);
    ctx.fillStyle = gc; ctx.fill();

    ctx.save(); ctx.translate(sx, sy);


    ctx.fillStyle = `rgba(200,164,74,${a*.95})`;
    ctx.fillRect(-r*.55, -r*1.05, r*1.1, r*.22);

   
    const bg = ctx.createRadialGradient(-r*.18, -r*.2, 0, 0, 0, r*1.05);
    if(l.hue === 'red'){
      bg.addColorStop(0, `rgba(255,190,90,${a*.95})`);
      bg.addColorStop(.45, `rgba(210,50,18,${a})`);
      bg.addColorStop(1, `rgba(90,12,4,${a*.6})`);
    } else {
      bg.addColorStop(0, `rgba(255,240,160,${a*.95})`);
      bg.addColorStop(.45, `rgba(195,155,55,${a})`);
      bg.addColorStop(1, `rgba(80,55,10,${a*.6})`);
    }
    ctx.beginPath(); ctx.ellipse(0, 0, r, r*1.38, 0, 0, Math.PI*2);
    ctx.fillStyle = bg; ctx.fill();


    ctx.strokeStyle = `rgba(0,0,0,${a*.22})`; ctx.lineWidth = .7;
    [-1,0,1].forEach(ni => {
      ctx.beginPath(); ctx.moveTo(ni*r*.42, -r*1.38); ctx.lineTo(ni*r*.52, r*1.38); ctx.stroke();
    });


    ctx.fillStyle = `rgba(255,238,200,${a*.92})`;
    ctx.font = `${r*1.05}px 'Noto Serif SC',serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(l.char, 0, r*.06);


    ctx.fillStyle = `rgba(200,164,74,${a*.95})`;
    ctx.fillRect(-r*.55, r*.88, r*1.1, r*.22);


    ctx.beginPath(); ctx.moveTo(0, r*1.1); ctx.lineTo(0, r*1.85);
    ctx.strokeStyle = `rgba(200,164,74,${a*.55})`; ctx.lineWidth = .9; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, r*2.1, r*.2, 0, Math.PI*2);
    ctx.fillStyle = `rgba(200,164,74,${a*.75})`; ctx.fill();

    ctx.restore();
  }

  function render(){
    t++;
    ctx.clearRect(0, 0, W, H);

    lants.forEach(l => {
      l.sway += l.swaySpd;
      l.bob  += l.bobSpd;
      l.age++;

      if(doorsOpen){
        if(l.age > l.fallDelay){
          l.falling = true;
        }
        if(l.falling){
          l.vy += .012;        
          l.y  += l.vy;
          l.alpha = Math.max(0, l.alpha - .003);
        }
    
        if(l.y > H + 100){
          l.y = -80; l.x = (Math.random()-.5)*W*1.1;
          l.vy = 0; l.falling = false; l.alpha = .55+Math.random()*.4;
          l.sz = 22+Math.random()*52;
          l.char = CHARS[Math.floor(Math.random()*CHARS.length)];
        }
      }

      if(l.alpha > .02) drawLantern(l);
    });

    requestAnimationFrame(render);
  }
  render();

  window._doorsOpenFn = () => { doorsOpen = true; };
})();


window.enterSite = function(){

  initAmbiance();

  const intro = document.getElementById('intro');
  intro.classList.add('opening');
  window._doorsOpenFn();
  document.getElementById('doorSeam').style.opacity = '0';

  setTimeout(()=>{
    setTimeout(()=>{
      document.getElementById('introFlash').classList.add('fire');
      setTimeout(()=>{
        intro.classList.add('gone');
        document.getElementById('site').classList.add('visible');
        initBoatParallax();
      }, 320);
    }, 500);
  }, 1200);
};


function initBoatParallax(){
  const layerDefs = [
    ['bp0',0.00,0.00],['bp1',0.02,0.01],['bp2',0.05,0.02],
    ['bp3',0.08,0.03],['bp4',0.12,0.04],['bp5',0.18,0.06],
    ['bp6',0.25,0.08],['bp7',0.42,0.12],
  ];
  const els = layerDefs.map(([id]) => document.getElementById(id));
  let tX=0, tY=0, cX=0, cY=0;
  const strength = 50;

  function lerp(a,b,t){ return a+(b-a)*t; }

  document.addEventListener('mousemove', e => {
    tX = (e.clientX - window.innerWidth/2)  / (window.innerWidth/2);
    tY = (e.clientY - window.innerHeight/2) / (window.innerHeight/2);
  }, {passive:true});

  function tick(){
    cX = lerp(cX, tX, .06);
    cY = lerp(cY, tY, .06);
    layerDefs.forEach(([id,fx,fy],i)=>{
      if(els[i]) els[i].style.transform=`translate(${-cX*strength*fx}px,${-cY*strength*fy}px)`;
    });
    requestAnimationFrame(tick);
  }
  tick();
}



function revealPanelCards(panel){
  const hdr = panel.querySelector('.sec-hdr');
  if(hdr){ hdr.classList.remove('revealed'); void hdr.offsetWidth; requestAnimationFrame(()=>hdr.classList.add('revealed')); }
  panel.querySelectorAll('.item-card,.sel-card').forEach((c,i)=>{
    c.classList.remove('revealed'); c.style.transitionDelay=`${60+i*50}ms`;
    void c.offsetWidth; requestAnimationFrame(()=>c.classList.add('revealed'));
  });
}
function showPanel(id,el){
  document.querySelectorAll('.panel.active').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t=>t.classList.remove('active'));
  el.classList.add('active');
  const next=document.getElementById('p-'+id);
  if(next){ next.classList.add('active'); revealPanelCards(next); }
}


const BRUSH_CHARS={
  '好':{paths:[{d:'M22,18 C20,30 18,42 20,55 C21,62 25,68 28,72',len:80,sw:4.5},{d:'M14,38 C20,36 30,35 38,36',len:40,sw:4},{d:'M50,12 L50,78',len:66,sw:4.5},{d:'M44,28 C50,26 62,25 70,27 C74,28 76,32 75,38 C74,46 66,50 56,50 C62,55 68,62 72,72',len:95,sw:4},{d:'M44,50 L74,50',len:30,sw:3.5}]},
  '味':{paths:[{d:'M22,15 L22,80',len:65,sw:4.5},{d:'M14,42 C22,40 50,38 72,40',len:60,sw:4},{d:'M50,10 L50,80',len:70,sw:4.5},{d:'M44,25 C50,23 65,22 74,25 C76,28 75,35 72,40 C68,45 58,48 50,47',len:80,sw:4},{d:'M44,55 L74,55',len:30,sw:3.5},{d:'M50,55 C46,62 44,68 46,74',len:30,sw:3.5},{d:'M62,55 C66,62 68,68 66,74',len:28,sw:3.5}]},
  '食':{paths:[{d:'M50,10 C46,16 42,20 36,22',len:30,sw:4},{d:'M50,10 C54,16 58,20 64,22',len:30,sw:4},{d:'M28,30 L72,30',len:44,sw:4.5},{d:'M50,30 L50,42',len:12,sw:4},{d:'M34,42 C40,40 60,40 66,42 C68,46 66,52 62,55 C56,58 44,58 38,55 C34,52 34,46 34,42 Z',len:90,sw:4},{d:'M38,62 C40,68 40,74 38,80',len:30,sw:4},{d:'M62,62 C60,68 60,74 62,80',len:30,sw:4},{d:'M34,72 L66,72',len:32,sw:3.5}]},
  '福':{paths:[{d:'M20,30 C18,45 18,60 20,72',len:50,sw:4.5},{d:'M14,50 C20,48 28,47 34,48',len:28,sw:3.5},{d:'M50,10 L50,25',len:15,sw:4.5},{d:'M40,25 L60,25',len:20,sw:4},{d:'M44,25 L44,80',len:55,sw:4},{d:'M56,25 L56,80',len:55,sw:4},{d:'M40,42 L60,42',len:20,sw:3.5},{d:'M40,56 L60,56',len:20,sw:3.5},{d:'M40,68 L60,68',len:20,sw:3.5},{d:'M40,80 L60,80',len:20,sw:3.5}]},
  '禄':{paths:[{d:'M20,20 C18,35 18,55 20,72',len:55,sw:4.5},{d:'M14,44 C22,42 32,41 38,42',len:28,sw:3.5},{d:'M48,14 C52,20 58,24 66,25',len:35,sw:4},{d:'M48,14 C44,20 42,26 42,34',len:28,sw:4},{d:'M42,34 L70,34',len:28,sw:4},{d:'M56,34 L56,48',len:14,sw:4},{d:'M44,48 C50,46 62,46 68,48 C70,54 68,62 64,66 C58,70 48,70 44,66 C42,62 42,54 44,48 Z',len:80,sw:4},{d:'M50,70 C48,74 46,78 48,82',len:22,sw:3.5},{d:'M62,70 C64,74 66,78 64,82',len:22,sw:3.5}]},
  '寿':{paths:[{d:'M36,12 C44,10 56,10 64,14',len:32,sw:4},{d:'M50,10 L50,24',len:14,sw:4.5},{d:'M30,24 L70,24',len:40,sw:4},{d:'M38,24 C36,34 36,42 38,50',len:30,sw:4},{d:'M62,24 C64,34 64,42 62,50',len:30,sw:4},{d:'M34,38 L66,38',len:32,sw:3.5},{d:'M28,50 L72,50',len:44,sw:4},{d:'M50,50 L50,82',len:32,sw:4.5},{d:'M36,66 C42,64 58,64 64,66',len:30,sw:3.5},{d:'M36,80 L64,80',len:28,sw:3.5}]},
};
const LOADER_CYCLE=['好','味','食','福','禄','寿'];

function createInkLoader(container,startChar){
  const ns='http://www.w3.org/2000/svg';
  const loader=document.createElement('div'); loader.className='ink-loader';
  const svgA=document.createElementNS(ns,'svg'), svgB=document.createElementNS(ns,'svg');
  [svgA,svgB].forEach(s=>{
    s.setAttribute('viewBox','0 0 100 100'); s.classList.add('brush-char-svg');
    s.style.position='absolute'; s.style.transition='opacity 0.7s ease';
    loader.appendChild(s);
  });
  container.appendChild(loader);
  let ci=LOADER_CYCLE.indexOf(startChar); if(ci<0)ci=0;
  let active=svgA,waiting=svgB;
  svgA.style.opacity='1'; svgB.style.opacity='0';
  const DRAW=2.8,HOLD=.5,CYCLE=(DRAW+HOLD)*1000;
  function injectChar(svg,char){
    svg.innerHTML='';
    const def=BRUSH_CHARS[char]||BRUSH_CHARS['好'],n=def.paths.length;
    def.paths.forEach((p,i)=>{
      const path=document.createElementNS(ns,'path');
      path.setAttribute('d',p.d); path.setAttribute('stroke-width',p.sw||4);
      path.classList.add('brush-stroke');
      const df=i/n,delay=df*DRAW*.75,dur=DRAW*(1-df*.5);
      path.style.setProperty('--len',p.len);
      path.style.cssText+=`stroke-dasharray:${p.len};stroke-dashoffset:${p.len};animation:drawStroke ${dur}s ${delay}s cubic-bezier(.4,0,.2,1) forwards;`;
      svg.appendChild(path);
    });
  }
  injectChar(active,LOADER_CYCLE[ci]);
  let timer,alive=true;
  function cycle(){
    if(!alive) return;
    ci=(ci+1)%LOADER_CYCLE.length;
    injectChar(waiting,LOADER_CYCLE[ci]);
    waiting.style.opacity='1'; active.style.opacity='0';
    const tmp=active; active=waiting; waiting=tmp;
    timer=setTimeout(cycle,CYCLE);
  }
  timer=setTimeout(cycle,CYCLE);
  loader._stop=()=>{ alive=false; clearTimeout(timer); };
  return loader;
}


const DATA={
  entrees:[
    {n:'Sushi vapeur porc & ciboulette',zh:'蒸饺',p:8,d:'Pâte fine maison, sauce soja vieillie. 6 pièces.',v:'https://www.pexels.com/fr-fr/download/video/4253340/'},
    {n:'Rouleaux printaniers légumes',zh:'春卷',p:7,d:'Vermicelles de riz, shiitakés, carottes. 4 pièces.',v:'https://www.pexels.com/fr-fr/download/video/5020681/'},
    {n:'Bao vapeur truffe & foie gras',zh:'松露鵝肝包',p:14,d:'Alliance franco-chinoise, beurre de truffe, fleur de sel.',v:'https://www.pexels.com/fr-fr/download/video/3119595/'},
    {n:'Ailes de poulet laquées au miel',zh:'蜜汁雞翅',p:10,d:'Marinade 24h, sésame torréfié, piment doux. 6 pièces.',v:'https://www.pexels.com/fr-fr/download/video/1745532/'},
    {n:'Bouchées vapeur crevette & gingembre',zh:'虾饺',p:11,d:'Pâte translucide, crevettes entières, huile de sésame.',v:'https://www.pexels.com/fr-fr/download/video/8354426/'},
    {n:'Salade de méduse marinée',zh:'凉拌海蜇',p:9,d:'Méduse cristalline, concombre, vinaigre de riz, sésame.',v:'https://www.pexels.com/fr-fr/download/video/10432039/'},
    {n:'Œufs de siècle sur tofu soyeux',zh:'皮蛋豆腐',p:8,d:'Tofu froid, œuf de mille ans, sauce pimentée maison.',v:'https://www.pexels.com/fr-fr/download/video/6645765/'},
    {n:'Nems au crabe & basilic thaï',zh:'海蟹春卷',p:13,d:'Farce crabe fraîche, pousses de bambou, basilic thaï.',v:'https://www.pexels.com/fr-fr/download/video/31498358/'},
  ],
  plats:[
    {n:'Canard laqué de Pékin',zh:'北京烤鴨',p:26,d:'Peau croustillante, crêpes maison, sauce hoisin.',v:'https://www.pexels.com/fr-fr/download/video/27917163/'},
    {n:'Mapo tofu épicé du Sichuan',zh:'麻婆豆腐',p:18,d:'Tofu soyeux, porc haché, huile de chili, poivre floral.',v:'https://www.pexels.com/fr-fr/download/video/6645700/'},
    {n:'Bœuf Wagyu A5 wok-flambé',zh:'和牛炒',p:38,d:'Sauce xo maison, légumes croquants, riz soufflé.',v:'https://www.pexels.com/fr-fr/download/video/3191290/'},
    {n:'Poitrine de porc confite 6h',zh:'紅燒肉',p:22,d:'Badiane, caramel de canne, légumes de saison.',v:'https://www.pexels.com/fr-fr/download/video/2922553/'},
    {n:'Crevettes sautées à la citronnelle',zh:'柠檬草炒虾',p:21,d:'Gambas royales, galanga, piment vert, riz jasmin.',v:'https://www.pexels.com/fr-fr/download/video/27675563/'},
    {n:'Poisson entier vapeur au gingembre',zh:'清蒸鱼',p:29,d:'Bar de ligne, sauce soja vieillie, gingembre, ciboulette.',v:'https://www.pexels.com/fr-fr/download/video/5861676/'},
    {n:'Homard sauté au gingembre frais',zh:'姜葱龙虾',p:46,d:'Demi-homard breton, sauce pimentée au gingembre.',v:'https://www.pexels.com/fr-fr/download/video/6510684/'},
    {n:'Riz frit impérial aux trois garnitures',zh:'扬州炒饭',p:16,d:'Œuf, crevette, jambon fumé, légumes, wok à la flamme.',v:'https://www.pexels.com/fr-fr/download/video/5789853/'},
  ],
  desserts:[
    {n:'Macaron à la framboise X5',zh:'黑芝麻糊',p:6,d:'Goût somptueux, framboise, légèrement sucrée.',v:'https://www.pexels.com/fr-fr/download/video/4109927/'},
    {n:'Fondant au chocolat',zh:'巧克力湯圓',p:8,d:'Chocolat français, cœur 72%, bouillon de fleur de lotus.',v:'https://www.pexels.com/fr-fr/download/video/3768807/'},
    {n:'Mochi mangue & yuzu X2',zh:'芒果柚子麻糬',p:9,d:'Sorbet maison, zeste de yuzu, pétales de rose.',v:'https://pixabay.com/fr/videos/download/video-252951_medium.mp4'},
    {n:'Gâteau mille crêpes à la fraise',zh:'抹茶千層',p:10,d:'Crème légère fraise, azuki rouges confits.',v:'https://www.pexels.com/fr-fr/download/video/25857307/'},
    {n:'Tofu soyeux caramel beurre salé',zh:'焦糖豆腐',p:7,d:'Tofu froid, caramel brûlé, fleur de sel de Guérande.',v:'https://www.pexels.com/fr-fr/download/video/5337013/'},
    {n:'Mangue gluante à la noix de coco',zh:'芒果糯米',p:8,d:'Mangue fraîche, riz gluant, lait de coco épais.',v:'https://www.pexels.com/fr-fr/download/video/6890309/'},
  ],
  boissons:[
    {n:'Thé au jasmin grand cru',zh:'茉莉花茶',p:4,d:'Théière en fonte, feuilles entières, service à table.',v:'https://www.pexels.com/fr-fr/download/video/8507797/'},
    {n:'Limonade artisanale kumquat',zh:'金橘柠檬水',p:5,d:'Kumquat frais, gingembre, menthe, eau pétillante.',v:'https://www.pexels.com/fr-fr/download/video/3402496/'},
    {n:'Bubble tea litchi & rose',zh:'荔枝珍珠',p:7,d:"Tapioca, lait d'amande, litchi frais, eau de rose.",v:'https://www.pexels.com/fr-fr/download/video/6540432/'},
    {n:'Bière Tsingtao & cacahuètes',zh:'青島啤酒',p:6,d:'Bière premium de Qingdao, cacahuètes pimentées maison.',v:'https://www.pexels.com/fr-fr/download/video/5660674/'},
    {n:'Vin de prune Umeshu',zh:'梅酒',p:8,d:'Vin de prune japonais, servi frais sur glace pilée.',v:'https://www.pexels.com/fr-fr/download/video/5963845/'},
    {n:'Eau de chrysanthème froide',zh:'菊花茶',p:4,d:"Infusion de chrysanthème, miel d'acacia, glace pilée.",v:'https://www.pexels.com/fr-fr/download/video/2345459/'},
    {n:"Lait d'amande au gingembre chaud",zh:'杏仁姜乳',p:5,d:'Douceur réconfortante, gingembre râpé, miel de montagne.',v:'https://www.pexels.com/fr-fr/download/video/4110201/'},
  ],
};
const ICHARS=['好','味','食','福','禄','寿','無','限'];
function renderList(cid,cat,items){
  const c=document.getElementById(cid); c.innerHTML='';
  items.forEach((item,i)=>{
    const card=document.createElement('div'); card.className='item-card';
    card.style.setProperty('--card-delay',`${60+i*50}ms`);
    card.innerHTML=`<div class="item-num"><span>0${i+1}</span></div><div class="item-center"><div class="item-top"><div class="item-tag">${cat} · À la carte</div><div class="item-name">${item.n}<span class="item-name-zh">${item.zh}</span></div><div class="item-desc">${item.d}</div></div><div class="item-foot"><div class="item-price">${item.p} €</div><div style="display:flex;align-items:center;gap:12px"><div class="qty-ctrl"><button class="qty-btn" onclick="changeQty(this,-1)">−</button><div class="qty-val">1</div><button class="qty-btn" onclick="changeQty(this,1)">+</button></div><button class="btn-add" onclick="addCart('${item.n.replace(/'/g,"\\'")}','${cat}',${item.p},this)"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 5v14M5 12h14"/></svg>Ajouter</button></div></div></div><div class="item-right"></div>`;
    c.appendChild(card);
    const vr=card.querySelector('.item-right');
    const ldr=createInkLoader(vr,ICHARS[i%ICHARS.length]);
    const vid=document.createElement('video'); vid.autoplay=true; vid.muted=true; vid.loop=true; vid.playsInline=true;
    const src=document.createElement('source'); src.src=item.v; src.type='video/mp4';
    vid.appendChild(src); vr.appendChild(vid);
    vid.addEventListener('canplay',()=>{ vid.classList.add('loaded'); ldr.classList.add('hidden'); if(ldr._stop)ldr._stop(); },{once:true});
  });
}
renderList('list-entrees','Entrée',DATA.entrees);
renderList('list-plats','Plat',DATA.plats);
renderList('list-desserts','Dessert',DATA.desserts);
renderList('list-boissons','Boisson',DATA.boissons);
document.querySelectorAll('#p-menus .sel-card').forEach((c,i)=>c.style.setProperty('--card-delay',`${100+i*80}ms`));
revealPanelCards(document.getElementById('p-menus'));


function changeQty(btn,delta){
  const d=btn.closest('.qty-ctrl').querySelector('.qty-val');
  let n=parseInt(d.textContent)+delta; if(n<1)n=1; if(n>99)n=99; d.textContent=n;
}
function getQty(btn){
  const row=btn.closest('.sel-card,.item-card');
  const d=row?row.querySelector('.qty-val'):null;
  return d?parseInt(d.textContent):1;
}
let cart=[];
function addCart(name,category,price,btn){ const qty=getQty(btn); const ex=cart.find(i=>i.name===name); if(ex)ex.qty+=qty; else cart.push({name,category,price,qty}); updateCart(); showToast(`${qty}× ${name}`); }
function removeCart(idx){ cart.splice(idx,1); updateCart(); }
function cartQty(idx,delta){ cart[idx].qty=Math.max(1,cart[idx].qty+delta); updateCart(); }
function updateCart(){
  const total=cart.reduce((s,i)=>s+i.price*i.qty,0), count=cart.reduce((s,i)=>s+i.qty,0);
  document.getElementById('cartTotal').textContent=total+' €';
  const b=document.getElementById('cartBadge'); b.textContent=count; b.classList.toggle('show',count>0);
  const chars=['好','食','味','福','禄','寿'];
  document.getElementById('lanternChar').textContent=chars[Math.min(count,chars.length-1)];
  const ci=document.getElementById('cartItems'), empty=document.getElementById('cartEmpty');
  ci.querySelectorAll('.cart-item').forEach(e=>e.remove());
  if(!cart.length){ empty.style.display='flex'; return; }
  empty.style.display='none';
  cart.forEach((item,idx)=>{
    const div=document.createElement('div'); div.className='cart-item';
    div.innerHTML=`<div class="ci-info"><div class="ci-tag">${item.category}</div><div class="ci-name">${item.name}</div><div class="ci-price">${item.price} € × ${item.qty} = ${item.price*item.qty} €</div></div><div class="ci-right"><div class="qty-ctrl"><button class="qty-btn" onclick="cartQty(${idx},-1)">−</button><div class="qty-val">${item.qty}</div><button class="qty-btn" onclick="cartQty(${idx},1)">+</button></div><button class="ci-rm" onclick="removeCart(${idx})">Retirer</button></div>`;
    ci.appendChild(div);
  });
}
function openCart(){ document.getElementById('cartDrawer').classList.add('open'); document.getElementById('cartBg').classList.add('show'); document.getElementById('boat-panel').classList.add('open'); }
function closeCart(){ document.getElementById('cartDrawer').classList.remove('open'); document.getElementById('cartBg').classList.remove('show'); document.getElementById('boat-panel').classList.remove('open'); }
function confirmOrder(){ showToast('Commande enregistrée — à très vite !'); cart=[]; updateCart(); closeCart(); }
function showToast(msg){ const t=document.getElementById('toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._timer); t._timer=setTimeout(()=>t.classList.remove('show'),2800); }