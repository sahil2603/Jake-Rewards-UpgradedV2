/* 3D podium. jmPodium(el, [{name,wagered,prize}, x3], {tap:true})
   3rd, 2nd and 1st rise in turn, the trophies drop in, then confetti for the winner. Tap a place for details. */
function jmPodium(el, top, opt){
  opt = opt || {};
  if(el._pdStop) el._pdStop();
  if(!top || !top.length){ el.innerHTML = ''; return; }
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var short = function(n){ return n >= 1e6 ? '$'+(n/1e6).toFixed(2)+'M' : n >= 1e3 ? '$'+(n/1e3).toFixed(1)+'K' : '$'+Math.round(n); };
  var money = function(n){ return '$'+Math.round(n).toLocaleString('en-US'); };
  var K = ['g','s','b'], IMG = ['art-trophy.webp','art-trophy-silver.webp','art-trophy-bronze.webp'], P = ['1st','2nd','3rd'];
  var col = function(i){ var p = top[i]; if(!p) return '';
    var t = opt.tap ? 'button type="button"' : 'div';
    return '<'+t+' class="pd-col '+K[i]+'" data-i="'+i+'" aria-label="'+P[i]+' place, '+short(p.wagered)+' wagered, wins '+money(p.prize)+'">'+
      '<span class="pd-up"><span class="pd-tro"><img src="'+IMG[i]+'" alt="" width="168" height="168"></span><span class="pd-who"><b></b><span>'+short(p.wagered)+' wagered</span></span></span>'+
      '<span class="pd-face"><span class="pd-num">'+P[i]+'</span><span class="pd-cash" data-v="'+p.prize+'">'+money(p.prize)+'</span></span>'+
      '</'+(opt.tap ? 'button' : 'div')+'>'; };
  var bk = function(i,n){ return top[i] ? '<div class="pd-bk '+K[i]+'" style="--m:url(pod-'+n+'.webp)"><img src="pod-'+n+'.webp" alt=""></div>' : ''; };
  el.className = 'pd';
  el.innerHTML = '<i class="pd-rays"></i><i class="pd-beam l"></i><i class="pd-beam r"></i><div class="pd-scene"><img class="pd-isl" src="pod-i.webp" alt="" width="1700" height="900">'+bk(1,2)+bk(2,3)+bk(0,1)+col(1)+col(2)+col(0)+'</div>'+(opt.tap ? '<p class="pd-info" aria-live="polite">Tap a player for the exact numbers</p>' : '')+'<canvas class="pd-cv" aria-hidden="true"></canvas>';
  [].forEach.call(el.querySelectorAll('.pd-col[data-i]'), function(c){ c.querySelector('.pd-who b').textContent = top[+c.dataset.i].name; });
  if(opt.tap) el.querySelector('.pd-scene').onclick = function(e){ var c = e.target.closest('.pd-col'); if(!c) return;
    var i = +c.dataset.i, p = top[i], n = top[i+1], a = top[i-1], s = '<b>'+P[i]+' place</b> wagered <b>'+money(p.wagered)+'</b>. ';
    s += a ? '<b>'+short(a.wagered-p.wagered)+'</b> behind '+P[i-1]+'.' : (n ? '<b>'+short(p.wagered-n.wagered)+'</b> ahead of 2nd.' : '');
    el.querySelector('.pd-info').innerHTML = s; };
  /* confetti */
  var cv = el.querySelector('canvas'), x = cv.getContext('2d'), raf = 0, tm = [], dead = false;
  function burst(){
    if(RM || dead) return; var r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio||1,1.5), W = r.width, H = r.height; if(!W) return;
    cv.width = W*d; cv.height = H*d; x.setTransform(d,0,0,d,0,0);
    var C = ['#FCC200','#FFE9A0','#B06BFF','#D9B8FF','#ffffff'], Q = [], n = W < 500 ? 60 : 110, t0 = performance.now(), last = t0, cy = W < 500 ? 150 : 190;
    for(var i=0;i<n;i++){ var a = Math.random()*6.283, v = 3+Math.random()*8; Q.push({x:W/2,y:cy,vx:Math.cos(a)*v,vy:Math.sin(a)*v-5,w:4+Math.random()*5,h:7+Math.random()*7,r:a,vr:(Math.random()-.5)*.3,f:a,c:C[i%5]}); }
    cancelAnimationFrame(raf);
    (function go(t){ var age = t-t0, k = Math.min(2.5,Math.max(0,(t-last)/16.7)); last = t; x.clearRect(0,0,W,H); x.globalAlpha = age > 2400 ? Math.max(0,1-(age-2400)/900) : 1;
      Q.forEach(function(p){ p.vx *= Math.pow(.97,k); p.vy = Math.min(2.8,p.vy+.24*k); p.x += p.vx*k; p.y += p.vy*k; p.r += p.vr*k; x.save(); x.translate(p.x,p.y); x.rotate(p.r); x.scale(1,Math.cos(age/150+p.f)); x.fillStyle = p.c; x.fillRect(-p.w/2,-p.h/2,p.w,p.h); x.restore(); });
      if(age < 3300 && !dead) raf = requestAnimationFrame(go); else x.clearRect(0,0,W,H); })(t0);
  }
  function countUp(){ if(RM) return; [].forEach.call(el.querySelectorAll('.pd-cash'), function(c){ var v = +c.dataset.v, g = c.closest('.g') ? 1050 : c.closest('.s') ? 700 : 350; c.textContent = '$0';
    tm.push(setTimeout(function(){ var t0 = performance.now(); (function f(t){ var k = Math.min(1,Math.max(0,(t-t0)/1100)), e = 1-Math.pow(1-k,3); c.textContent = money(v*e); if(k < 1 && !dead) requestAnimationFrame(f); else c.textContent = money(v); })(t0); }, g+500)); }); }
  function play(){ el.classList.add('on'); countUp(); tm.push(setTimeout(burst, 2250)); }
  var played = false, io = null;
  if(!('IntersectionObserver' in window)){ el.classList.add('vis'); play(); }
  else{ io = new IntersectionObserver(function(es){ es.forEach(function(e){ el.classList.toggle('vis', e.isIntersecting); if(e.intersectionRatio > .3 && !played){ played = true; play(); } }); }, {threshold:[0,.31]}); io.observe(el); }
  el._pdStop = function(){ dead = true; if(io) io.disconnect(); tm.forEach(clearTimeout); cancelAnimationFrame(raf); };
}
