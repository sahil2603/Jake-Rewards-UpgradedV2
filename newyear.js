/* New Year touch for the January race. Home page only.
   Shows from the moment the January race starts (Dec 31, 12:00 PM US Eastern) until the end of Jan 7, then hides itself.
   Preview any time with ?ny=1. To remove for good: delete this file and its <script> line in index.html. */
(function(){
  var now = Date.now(), test = /[?&]ny=1/.test(location.search);
  if(!test && (now < Date.UTC(2026,11,31,17) || now > Date.UTC(2027,0,8,5))) return;
  var hero = document.querySelector('.hero'); if(!hero) return;
  var st = document.createElement('style');
  st.textContent = '.ny-bar{position:absolute;z-index:3;top:var(--ny-top,83px);left:0;right:0;display:block;text-align:center;padding:.7rem 1rem;background:linear-gradient(90deg,#32a5ff,#9cd0ff 50%,#32a5ff);color:#001320;font:500 1rem/1.35 var(--font-body)}.ny-bar b{font-weight:800}.ny-bar u{text-underline-offset:3px;margin-left:.5rem;white-space:nowrap}.hero.has-ny{padding-top:150px}.ny-cv{position:fixed;inset:0;width:100%;height:100%;z-index:90;pointer-events:none}@media(max-width:560px){.hero.has-ny{padding-top:160px!important}.ny-bar{font-size:.9rem}.ny-bar u{margin-left:.3rem}}';
  document.head.appendChild(st);
  var a = document.createElement('a'); a.className = 'ny-bar'; a.href = 'leaderboard.html';
  a.innerHTML = '<b>Happy New Year!</b> The $85,000 January race is live. <u>See the leaderboard</u>';
  var nav = document.querySelector('.nav'); if(nav) hero.style.setProperty('--ny-top', nav.offsetHeight + 'px');
  hero.classList.add('has-ny'); hero.appendChild(a);
  /* one burst of gold confetti per visit */
  if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try{ if(!test && sessionStorage.getItem('ny')) return; sessionStorage.setItem('ny','1'); }catch(e){}
  var c = document.createElement('canvas'); c.className = 'ny-cv'; c.setAttribute('aria-hidden','true'); document.body.appendChild(c);
  var x = c.getContext('2d'), d = Math.min(devicePixelRatio||1, 1.5), W = innerWidth, H = innerHeight; c.width = W*d; c.height = H*d; x.scale(d,d);
  var col = ['#52aeff','#a6d5ff','#daedff','#1999ff','#ffffff'], n = W < 700 ? 90 : 170, P = [];
  for(var i=0;i<n;i++){ var L = i%2; P.push({x:L?-10:W+10, y:H*.75, vx:(L?1:-1)*(4+Math.random()*W/95), vy:-(9+Math.random()*13), w:5+Math.random()*6, h:8+Math.random()*9, r:Math.random()*6, vr:(Math.random()-.5)*.25, f:Math.random()*6, c:col[i%5]}); }
  var t0 = 0, last = 0;
  requestAnimationFrame(function go(t){
    if(!t0) t0 = last = t; var k = Math.min(2.5,(t-last)/16.7), age = t-t0; last = t;
    x.clearRect(0,0,W,H); x.globalAlpha = age > 4200 ? Math.max(0, 1-(age-4200)/1300) : 1;
    P.forEach(function(p){ p.vx *= Math.pow(.985,k); p.vy = Math.min(3.2, p.vy + .3*k); p.x += p.vx*k + Math.sin(age/400+p.f)*.6; p.y += p.vy*k; p.r += p.vr*k;
      x.save(); x.translate(p.x,p.y); x.rotate(p.r); x.scale(1, Math.cos(age/170+p.f)); x.fillStyle = p.c; x.fillRect(-p.w/2,-p.h/2,p.w,p.h); x.restore(); });
    if(age < 5500) requestAnimationFrame(go); else c.remove();
  });
})();
