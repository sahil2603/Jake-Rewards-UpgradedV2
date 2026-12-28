/* =====================================================================
   JakeRewards — hero storm v2 (home page only)
   - Rain in 3 depth layers with wind gusts, streak tails and ground splashes
   - Drifting storm clouds that light up from inside when lightning strikes
   - Branching lightning (glow + core), multi-flicker restrikes, sheet lightning
   - Strikes can hit the "REWARDING" headline, which flashes when struck
   - Tap / click the sky to call down your own strike
   - Falling J-cards and casino chips that flutter like real cards, tumble in 3D,
     catch the lightning light, and get blown aside by the mouse
   Runs only while the hero is on screen and the tab is visible.
===================================================================== */
(function(){
  var hero = document.querySelector('.hero');
  if(!hero) return;
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FINE = window.matchMedia && matchMedia('(pointer: fine)').matches;
  var MOBILE = window.innerWidth < 700;
  window.JM_STORM = true;
  hero.classList.add('jm-storm');

  var bg = hero.querySelector('.hero-bg') || hero;
  var cv = document.createElement('canvas'); cv.className = 'jm-storm-cv'; cv.setAttribute('aria-hidden', 'true');
  bg.appendChild(cv);
  var ctx = cv.getContext('2d');
  var W = 0, H = 0, DPR = Math.min(window.devicePixelRatio || 1, MOBILE ? 1.5 : 1.25);
  var rnd = function(a, b){ return a + Math.random() * (b - a); };

  /* ---------------- clouds (pre-rendered, dark + lit versions) ---------------- */
  var cloudDark = document.createElement('canvas'), cloudLit = document.createElement('canvas');
  function paintClouds(c, lit){
    var w = c.width = Math.ceil(W * 1.5 * CS), h = c.height = Math.ceil(H * 0.7 * CS), g = c.getContext('2d');
    g.clearRect(0, 0, w, h);
    var n = MOBILE ? 26 : 46;
    var seed = 7;
    function sr(){ seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    for(var i = 0; i < n; i++){
      var x = sr() * w, y = Math.pow(sr(), 1.8) * h * 0.5, r = (0.08 + sr() * 0.14) * Math.max(w, 900 * CS);
      var gr = g.createRadialGradient(x, y, 0, x, y, r);
      if(lit){ gr.addColorStop(0, 'rgba(219,193,255,0.30)'); gr.addColorStop(0.5, 'rgba(183,145,240,0.1)'); gr.addColorStop(1, 'rgba(156,109,226,0)'); }
      else   { gr.addColorStop(0, 'rgba(34,38,58,0.55)');  gr.addColorStop(0.55, 'rgba(22,26,42,0.25)'); gr.addColorStop(1, 'rgba(14,16,28,0)'); }
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
    }
    /* fade the bottom out so there is never a hard edge */
    g.globalCompositeOperation = 'destination-in';
    var fade = g.createLinearGradient(0, 0, 0, h); fade.addColorStop(0, '#000'); fade.addColorStop(0.45, 'rgba(0,0,0,.85)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  }
  var cloudX = 0, CS = 0.5; /* clouds are soft, so they're rendered at half size and scaled up */

  /* ---------------- rain ---------------- */
  /* depth: 0 = far and faint ... 3 = a few big, soft drops right in front of the lens */
  var LAYERS = MOBILE
    ? [{ n: 60, len: [16, 26], sp: [9, 12], w: 1.4, a: .28, gy: [.80, .88] }, { n: 34, len: [34, 54], sp: [15, 19], w: 2, a: .44, gy: [.87, .96] }, { n: 9, len: [70, 110], sp: [24, 30], w: 2.6, a: .42, gy: [.96, 1.06] }]
    : [{ n: 190, len: [16, 28], sp: [10, 13], w: 1.4, a: .28, gy: [.78, .86] }, { n: 100, len: [38, 62], sp: [17, 22], w: 2.1, a: .46, gy: [.86, .95] }, { n: 30, len: [80, 130], sp: [27, 34], w: 3, a: .6, gy: [.95, 1.05] }, { n: 5, len: [190, 280], sp: [44, 54], w: 7, a: .13, gy: [1.2, 1.3] }];
  /* one streak: transparent tail, bright head. Drawn once, then stamped for every drop */
  var streak = document.createElement('canvas'); streak.width = 8; streak.height = 128;
  (function(){ var g = streak.getContext('2d'), v = g.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, 'rgba(190,170,255,0)'); v.addColorStop(.6, 'rgba(200,190,255,.45)'); v.addColorStop(.95, 'rgba(240,238,255,1)'); v.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = v; g.beginPath(); g.moveTo(4, 0); g.lineTo(6.6, 118); g.quadraticCurveTo(4, 130, 1.4, 118); g.closePath(); g.fill(); })();
  var drops = [], splashes = [], rings = [];
  function mkDrop(L, anywhere){
    return { x: rnd(-W * 0.25, W * 1.1), y: anywhere ? rnd(-H * .3, H) : rnd(-H * 0.35, -20), len: rnd(L.len[0], L.len[1]), sp: rnd(L.sp[0], L.sp[1]), ground: rnd(H * L.gy[0], H * L.gy[1]) };
  }
  function seedRain(){ drops = []; splashes = []; rings = []; LAYERS.forEach(function(L, i){ for(var k = 0; k < L.n; k++){ var d = mkDrop(L, true); d.li = i; drops.push(d); } }); }
  var wind = 1.6, windT = 1.6, windNext = 0;

  /* ---------------- lightning ---------------- */
  var bolts = [], flash = 0, flashX = 0.5, sheet = 0, sheetX = 0.5, nextStrike = performance.now() + rnd(1200, 2600);
  function path(x0, y0, x1, y1, disp, out){
    if(disp < 3){ out.push([x1, y1]); return; }
    var mx = (x0 + x1) / 2 + rnd(-disp, disp), my = (y0 + y1) / 2 + rnd(-disp * 0.25, disp * 0.25);
    path(x0, y0, mx, my, disp / 2, out); path(mx, my, x1, y1, disp / 2, out);
  }
  function makeBolt(x0, y0, x1, y1, depth){
    var pts = [[x0, y0]]; path(x0, y0, x1, y1, Math.hypot(x1 - x0, y1 - y0) * 0.22, pts);
    var b = { pts: pts, kids: [], w: depth ? 0.55 : 1 };
    if(depth < 2){
      var nk = depth ? 1 : (2 + (Math.random() * 3 | 0));
      for(var k = 0; k < nk; k++){
        var p = pts[(pts.length * rnd(0.2, 0.75)) | 0], ang = Math.atan2(y1 - y0, x1 - x0) + rnd(-0.9, 0.9), L = Math.hypot(x1 - x0, y1 - y0) * rnd(0.18, 0.4) / (depth + 1);
        b.kids.push(makeBolt(p[0], p[1], p[0] + Math.cos(ang) * L, p[1] + Math.sin(ang) * L, depth + 1));
      }
    }
    return b;
  }
  var FLICK = [1, 0.35, 0.95, 0.25, 0.8, 0.55, 0.3, 0.15, 0.06, 0];
  var accent = hero.querySelector('.hero-accent');
  function strike(tx, ty, byUser){
    var x0 = tx + rnd(-W * 0.12, W * 0.12), b = makeBolt(x0, -10, tx, ty, 0);
    b.t0 = performance.now(); b.hitTitle = false;
    bolts.push(b); flashX = x0 / W; flash = 1;
    if(accent){
      var r = accent.getBoundingClientRect(), hr = hero.getBoundingClientRect();
      if(tx > r.left - hr.left - 20 && tx < r.right - hr.left + 20 && ty > r.top - hr.top - 30 && ty < r.bottom - hr.top + 30){
        setTimeout(function(){ accent.classList.remove('jm-zap'); void accent.offsetWidth; accent.classList.add('jm-zap'); }, 60);
      }
    }
    
  }
  function autoStrike(now){
    if(Math.random() < 0.28){ sheet = 1; sheetX = rnd(0.15, 0.85); nextStrike = now + rnd(1800, 4200); return; }
    var tx, ty;
    if(accent && Math.random() < 0.3){
      var r = accent.getBoundingClientRect(), hr = hero.getBoundingClientRect();
      tx = rnd(r.left, r.right) - hr.left; ty = r.top - hr.top + 6;
    }else{
      tx = Math.random() < 0.5 ? rnd(W * 0.04, W * 0.3) : rnd(W * 0.7, W * 0.96); ty = rnd(H * 0.45, H * 0.95);
    }
    strike(tx, ty, false);
    nextStrike = now + rnd(3200, 7500);
  }
  function drawBolt(b, k){
    function line(bb, lw, col){ ctx.lineWidth = lw * bb.w; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(bb.pts[0][0], bb.pts[0][1]); for(var i = 1; i < bb.pts.length; i++) ctx.lineTo(bb.pts[i][0], bb.pts[i][1]); ctx.stroke(); bb.kids.forEach(function(c){ line(c, lw, col); }); }
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(198,157,255,0.95)'; ctx.shadowBlur = 30 * k;
    line(b, 12, 'rgba(169,102,255,' + (0.24 * k) + ')');
    ctx.shadowBlur = 18 * k;
    line(b, 4, 'rgba(213,181,255,' + (0.8 * k) + ')');
    ctx.shadowBlur = 6 * k;
    line(b, 1.7, 'rgba(252,249,255,' + (0.97 * k) + ')');
    ctx.restore();
  }

  /* ---------------- falling cards + chips (DOM, 3D) ---------------- */
  var layer = document.createElement('div'); layer.className = 'jm-cards'; layer.setAttribute('aria-hidden', 'true');
  bg.appendChild(layer);
  /* Jacks painted once at high resolution: black lacquer, foil border, glowing suit; violet guilloche on the back */
  var SUITS = [['♥', '#ff6a8a', '#c2123f'], ['♠', '#f1e6ff', '#a266ff'], ['♦', '#ffe08a', '#e79a00'], ['♣', '#a8f3ff', '#1fa8d8']];
  var pieces = [], TEX = [], BACK = '';
  function paintTex(i){
    var w = 300, h = 420, c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'), s = i < 0 ? null : SUITS[i], r;
    g.beginPath(); g.roundRect(0, 0, w, h, 26); g.clip();
    r = g.createLinearGradient(0, 0, w, h); if(s){ r.addColorStop(0, '#2b2340'); r.addColorStop(.5, '#130e20'); r.addColorStop(1, '#221a36'); } else { r.addColorStop(0, '#7a3df0'); r.addColorStop(.5, '#3b1590'); r.addColorStop(1, '#6a2fe0'); }
    g.fillStyle = r; g.fillRect(0, 0, w, h);
    var foil = g.createLinearGradient(0, 0, w, h); ['#8a6410', '#ffe9a8', '#e0a80f', '#fff4cf', '#a97a12', '#ffe08a'].forEach(function(x, k){ foil.addColorStop(k / 5, x); });
    if(!s){ g.strokeStyle = 'rgba(255,255,255,.20)'; g.lineWidth = 1.5; for(var k = 0; k < 36; k++){ g.save(); g.translate(w / 2, h / 2); g.rotate(k * Math.PI / 36); g.beginPath(); g.ellipse(0, 0, 190, 62, 0, 0, 7); g.stroke(); g.restore(); }
      g.fillStyle = '#1b0b42'; g.beginPath(); g.arc(w / 2, h / 2, 66, 0, 7); g.fill(); g.strokeStyle = foil; g.lineWidth = 6; g.stroke();
      g.fillStyle = foil; g.font = '700 74px "Bebas Neue",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('J', w / 2, h / 2 + 5); }
    else{
      var gl = g.createRadialGradient(w / 2, h / 2, 5, w / 2, h / 2, 175); gl.addColorStop(0, s[2] + '88'); gl.addColorStop(1, s[2] + '00'); g.fillStyle = gl; g.fillRect(0, 0, w, h);
      var sg = g.createLinearGradient(0, h * .3, 0, h * .7); sg.addColorStop(0, s[1]); sg.addColorStop(1, s[2]);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = sg; g.shadowColor = s[2]; g.shadowBlur = 34; g.font = '190px Georgia,"DejaVu Sans",serif'; g.fillText(s[0] + '\uFE0E', w / 2, h / 2 + 4); g.shadowBlur = 0;
      for(var t = 0; t < 2; t++){ g.save(); if(t){ g.translate(w, h); g.rotate(Math.PI); } g.fillStyle = '#fff'; g.font = '700 70px "Bebas Neue",sans-serif'; g.fillText('J', 50, 60); g.fillStyle = s[1]; g.font = '44px Georgia,"DejaVu Sans",serif'; g.fillText(s[0] + '\uFE0E', 50, 112); g.restore(); }
    }
    g.strokeStyle = foil; g.lineWidth = 7; g.beginPath(); g.roundRect(11, 11, w - 22, h - 22, 18); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.roundRect(21, 21, w - 42, h - 42, 12); g.stroke();
    return 'url(' + c.toDataURL('image/webp', .92) + ')';
  }
  function dress(){ TEX = SUITS.map(function(_, i){ return paintTex(i); }); BACK = paintTex(-1); pieces.forEach(function(p, i){ p.f1.style.backgroundImage = TEX[i % 4]; p.f2.style.backgroundImage = BACK; }); }
  function spawnPiece(p, initial){
    /* three depths: far cards may pass behind the headline, big ones keep to the sides so the text stays readable */
    var d = p.i % 3; p.z = d === 0 ? rnd(.42, .55) : d === 1 ? rnd(.75, .95) : rnd(1.15, 1.4); if(MOBILE) p.z *= .62;
    var side = Math.random() < .5 ? rnd(.02, d === 2 ? .13 : .2) : rnd(d === 2 ? .87 : .8, .98);
    p.x0 = (d === 0 ? rnd(.05, .95) : side) * W; p.y = initial ? rnd(-H * .15, H) : rnd(-320, -130);
    p.vy = rnd(38, 56) * (.55 + p.z * .6); p.amp = rnd(14, 34) * p.z; p.f = rnd(.09, .17); p.ph = rnd(0, 6.28);
    p.spin = rnd(38, 80) * (Math.random() < .5 ? -1 : 1); p.ry = rnd(0, 360); p.rz0 = rnd(-24, 24); p.roll = rnd(-9, 9);
    p.el.style.opacity = d === 0 ? .5 : d === 1 ? .92 : 1;
    p.el.style.filter = d === 0 ? 'blur(1.4px)' : d === 2 && !MOBILE ? 'blur(.5px)' : '';
    p.el.style.zIndex = d;
  }
  function buildPieces(){
    layer.innerHTML = ''; pieces = [];
    var n = MOBILE ? 4 : 8;
    for(var i = 0; i < n; i++){
      var el = document.createElement('div'); el.className = 'jm-card v2';
      el.innerHTML = '<i class="cf"><b></b></i><i class="cf bk"><b></b></i>';
      layer.appendChild(el);
      var p = { el: el, i: i, f1: el.firstChild, f2: el.lastChild, s1: el.firstChild.firstChild, s2: el.lastChild.firstChild }; spawnPiece(p, true); pieces.push(p);
    }
    dress(); if(document.fonts) document.fonts.load('700 70px "Bebas Neue"').then(dress);
  }
  var mouse = { x: -9999, y: -9999, vx: 0, vy: 0, t: 0 };
  if(FINE){
    hero.addEventListener('pointermove', function(e){
      var r = hero.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      mouse.vx = x - mouse.x; mouse.vy = y - mouse.y; mouse.x = x; mouse.y = y; mouse.t = performance.now();
    });
    hero.addEventListener('pointerleave', function(){ mouse.x = mouse.y = -9999; });
  }

  /* tap-to-strike removed on request; lightning is automatic only */
  window.jmStrike = function(x, y){ strike(x, y, true); };

  /* ---------------- sizing ---------------- */
  function resize(){
    var r = hero.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    paintClouds(cloudDark, false); paintClouds(cloudLit, true);
    seedRain();
    if(!pieces.length) buildPieces(); else pieces.forEach(function(p){ spawnPiece(p, true); });
  }
  resize();
  var rt; window.addEventListener('resize', function(){ clearTimeout(rt); rt = setTimeout(resize, 200); });

  /* ---------------- loop ---------------- */
  var visible = true;
  if('IntersectionObserver' in window) new IntersectionObserver(function(es){ visible = es[0].isIntersecting; }, { threshold: 0 }).observe(hero);
  var last = performance.now();
  function frame(now){
    requestAnimationFrame(frame);
    var dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if(!visible || document.hidden) return;
    var k60 = dt * 60;

    /* wind gusts */
    if(now > windNext){ windT = rnd(0.6, 3.2); windNext = now + rnd(2500, 6000); }
    wind += (windT - wind) * 0.01 * k60;

    /* strikes */
    if(!RM && now > nextStrike) autoStrike(now);
    var fl = 0;
    for(var i = bolts.length - 1; i >= 0; i--){
      var b = bolts[i], step = (now - b.t0) / 65 | 0;
      if(step >= FLICK.length){ bolts.splice(i, 1); continue; }
      b.k = FLICK[Math.max(0, step)]; fl = Math.max(fl, b.k);
    }
    flash = Math.max(fl, flash * Math.pow(0.9, k60));
    sheet *= Math.pow(0.9, k60);
    var light = Math.max(flash, sheet * 0.8);
    /* cards catch the light only while a flash is happening (no filter the rest of the time) */
    var lf = light > 0.03 ? 'brightness(' + (1 + light * 0.9).toFixed(2) + ')' : '';
    if(layer._f !== lf){ layer.style.filter = lf; layer._f = lf; }

    ctx.clearRect(0, 0, W, H);

    /* clouds (drift) + lit clouds during flashes */
    cloudX = (Math.sin(now / 1000 * 0.035) * 0.5 + 0.5) * Math.max(0, cloudDark.width / CS - W); /* slow back-and-forth drift, never jumps */
    var cw = cloudDark.width / CS, ch = cloudDark.height / CS;
    ctx.globalAlpha = 0.9; ctx.drawImage(cloudDark, -cloudX, 0, cw, ch);
    if(light > 0.02){
      ctx.globalAlpha = Math.min(1, light); ctx.drawImage(cloudLit, -cloudX, 0, cw, ch);
      var fx = (flash > sheet ? flashX : sheetX) * W;
      var gr = ctx.createRadialGradient(fx, 0, 0, fx, 0, Math.max(W, H) * 0.8);
      gr.addColorStop(0, 'rgba(216,187,255,' + (0.13 * light) + ')'); gr.addColorStop(1, 'rgba(174,133,234,0)');
      ctx.globalAlpha = 1; ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    }
    ctx.globalAlpha = 1;

    /* wet floor: a soft violet sheen that brightens with the lightning */
    var fg = ctx.createLinearGradient(0, H * .74, 0, H);
    fg.addColorStop(0, 'rgba(120,70,230,0)'); fg.addColorStop(.55, 'rgba(120,70,230,' + (.07 + light * .16).toFixed(3) + ')'); fg.addColorStop(1, 'rgba(60,30,130,' + (.16 + light * .2).toFixed(3) + ')');
    ctx.fillStyle = fg; ctx.fillRect(0, H * .74, W, H * .26);

    /* rings spreading on the floor, flattened by perspective */
    ctx.lineWidth = 1;
    for(var ri = rings.length - 1; ri >= 0; ri--){
      var g = rings[ri]; g.t += dt * 1.5; if(g.t >= 1){ rings.splice(ri, 1); continue; }
      var e = 1 - (1 - g.t) * (1 - g.t);
      ctx.strokeStyle = 'rgba(205,190,255,' + (g.a * (1 - g.t) * (1 + light)).toFixed(3) + ')';
      ctx.beginPath(); ctx.ellipse(g.x, g.y, g.r * e, g.r * e * .27, 0, 0, 6.2832); ctx.stroke();
      if(g.t > .22){ var e2 = e * .55; ctx.beginPath(); ctx.ellipse(g.x, g.y, g.r * e2, g.r * e2 * .27, 0, 0, 6.2832); ctx.stroke(); }
    }

    /* rain */
    var boost = 1 + light * 1.2;
    for(var j = 0; j < drops.length; j++){
      var d = drops[j], li = d.li, L = LAYERS[li], vx = wind * (0.9 + li * 0.75);
      d.y += d.sp * k60; d.x += vx * k60;
      /* drops bend around the mouse like an invisible umbrella */
      if(mouse.x > -999){ var dx = d.x - mouse.x, dy = d.y - mouse.y; if(dx * dx + dy * dy < 9000 && dy < 40) d.x += (dx > 0 ? 1 : -1) * 3 * k60; }
      if(d.y > d.ground){
        if(li < 3){
          if(li && Math.random() < .8 && rings.length < 90) rings.push({ x: d.x, y: d.ground, r: rnd(7, 13) * (.6 + li * .75), a: .22 + li * .14, t: 0 });
          if(li && splashes.length < 150) for(var q0 = 0; q0 < 2 + li * 2; q0++) splashes.push({ x: d.x, y: d.ground, vx: rnd(-1.3, 1.3) * (.6 + li * .4) + vx * .15, vy: rnd(-3, -1.2) * (.5 + li * .42), life: 1, r: .5 + li * .42 });
        }
        var nd = mkDrop(L, false); nd.li = li; drops[j] = nd; continue;
      }
      if(d.y < -d.len) continue;
      if(d.x > W + 60) d.x -= W + 120;
      var an = Math.atan2(vx, d.sp), near = d.ground - d.y;
      ctx.globalAlpha = Math.min(.95, L.a * boost) * (near < 60 ? .5 + near / 120 : 1);
      ctx.setTransform(DPR * Math.cos(an), -DPR * Math.sin(an), DPR * Math.sin(an), DPR * Math.cos(an), d.x * DPR, d.y * DPR);
      ctx.drawImage(streak, -L.w / 2, -d.len, L.w, d.len);
    }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 1;
    /* splashes */
    if(splashes.length){
      ctx.fillStyle = 'rgba(222,212,255,.8)';
      for(var q = splashes.length - 1; q >= 0; q--){
        var p = splashes[q]; p.vy += 0.2 * k60; p.x += p.vx * k60; p.y += p.vy * k60; p.life -= 0.05 * k60;
        if(p.life <= 0){ splashes.splice(q, 1); continue; }
        ctx.globalAlpha = p.life * .8; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    /* bolts */
    for(var bi = 0; bi < bolts.length; bi++) if(bolts[bi].k > 0) drawBolt(bolts[bi], bolts[bi].k);

    /* cards: flutter side to side, tumble, and a highlight glides over the foil as they turn */
    var t = now / 1000;
    for(var pi = 0; pi < pieces.length; pi++){
      var c = pieces[pi], w1 = t * c.f * 6.283 + c.ph, sway = Math.sin(w1);
      c.y += c.vy * dt * (1 + Math.cos(w1 * 2) * .28); c.ry += c.spin * dt * (1 + sway * .35); c.rz0 += c.roll * dt; c.x0 += wind * 2.2 * c.z * dt;
      c.el.style.transform = 'translate3d(' + (c.x0 + sway * c.amp).toFixed(1) + 'px,' + c.y.toFixed(1) + 'px,0) scale(' + c.z.toFixed(2) + ') rotateZ(' + (c.rz0 + sway * 14).toFixed(1) + 'deg) rotateX(' + (Math.cos(w1) * 26).toFixed(1) + 'deg) rotateY(' + c.ry.toFixed(1) + 'deg)';
      var g1 = ((c.ry % 180) + 180) % 180, sh = (g1 / 180 * 240 - 70).toFixed(1) + '%';
      c.s1.style.transform = 'translateX(' + sh + ')'; c.s2.style.transform = 'translateX(' + sh + ')';
      if(c.y > H + 150) spawnPiece(c, false);
    }
  }
  if(!RM) requestAnimationFrame(frame);
  else{ ctx.drawImage(cloudDark, 0, 0, cloudDark.width / CS, cloudDark.height / CS); }
})();
