/* Regia della pagina: ingresso, viaggio nel vagone, muro di gesso e sezioni. GSAP + ScrollTrigger + Lenis. */
import { Ambient } from './ambient.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
gsap.registerPlugin(ScrollTrigger, SplitText);
history.scrollRestoration = 'manual'; scrollTo(0, 0);

const amb = new Ambient();
const TR = window.TRAIN, PL = window.PLASTER;
const mobile = matchMedia('(max-width: 760px)').matches;

const lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add(t => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);
lenis.stop();

/* ---------------- INGRESSO (come Unseen: lettere che si alternano, poi "Entra") ---------------- */
const mark = $('.en-mark'), cnt = $('.en-count');
function showMark(html) {
  const s = document.createElement('span'); s.innerHTML = html; mark.appendChild(s);
  gsap.fromTo(s, { yPercent: 105 }, { yPercent: 0, duration: 0.55, ease: 'expo.out' });
  /* tutte le lettere precedenti escono, non solo la prima */
  [...mark.children].forEach(prev => {
    if (prev === s || prev.dataset.out) return;
    prev.dataset.out = 1; gsap.killTweensOf(prev);
    gsap.to(prev, { yPercent: -105, duration: 0.45, ease: 'expo.out', onComplete: () => prev.remove() });
  });
}
const LET = ['A', 'N', 'T', 'O', 'N', 'I', 'O'];
let li = 1; showMark('A');
const cyc = setInterval(() => showMark(LET[li++ % LET.length]), 300);

const prog = { v: 0 };
const setCount = () => (cnt.textContent = Math.round(prog.v));
gsap.to(prog, { v: 86, duration: 2.4, ease: 'power1.out', onUpdate: setCount });
const plasterLoaded = new Promise(r => { if (PL && PL.state.loaded) r(); addEventListener('plaster-ready', r, { once: true }); setTimeout(r, 9000); });
Promise.all([document.fonts.ready, TR ? TR.ready : 0, plasterLoaded, new Promise(r => setTimeout(r, 2400))]).then(() => {
  gsap.to(prog, { v: 100, duration: 0.5, overwrite: true, onUpdate: setCount, onComplete: () => {
    clearInterval(cyc); showMark('<i>A</i>S');
    gsap.fromTo('.en-actions', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'expo.out', delay: 0.25 });
  } });
});

let entered = false;
function enter(sound) {
  if (entered) return; entered = true;
  if (sound) { amb.setOn(true); setSnd(true); setTimeout(() => amb.whoosh(), 120); }
  const tl = gsap.timeline();
  tl.to('.enter', { opacity: 0, duration: 1.1, ease: 'power2.inOut', onComplete: () => $('.enter').remove() })
    .to(TR.state, { entry: 1, duration: 4.4, ease: 'power2.inOut' }, 0.15)
    .add(heroIn, 3.1)
    .to(['.hd', '.hud'], { opacity: 1, duration: 1.2 }, 3.3)
    .add(() => { document.body.classList.remove('locked'); lenis.start(); ScrollTrigger.refresh(); }, 3.8);
}
$('.en-go').addEventListener('click', () => enter(true));
$('.en-mute').addEventListener('click', () => enter(false));

/* ---------------- AUDIO ---------------- */
const snd = $('.snd'), wave = $('.snd .wave');
let sndOn = false, wAmp = 0;
function setSnd(on) { sndOn = on; snd.setAttribute('aria-pressed', on); $('.snd-t').textContent = on ? 'Audio acceso' : 'Audio spento'; }
snd.addEventListener('click', () => { setSnd(!sndOn); amb.setOn(sndOn); });
gsap.ticker.add(t => {
  wAmp += ((sndOn ? 4 : 0) - wAmp) * 0.08;
  let d = 'M0 7';
  for (let x = 1; x <= 26; x++) d += ` L${x} ${(7 + Math.sin(x * 0.55 - t * 6) * wAmp * Math.sin(x / 26 * Math.PI)).toFixed(2)}`;
  wave.setAttribute('d', d);
});

/* ---------------- HERO nel vagone ---------------- */
let h1Split;
function heroIn() {
  gsap.set('.hero-copy', { visibility: 'visible' });
  h1Split = SplitText.create('.h1', { type: 'lines', mask: 'lines' });
  gsap.from(h1Split.lines, { yPercent: 110, duration: 1.4, stagger: 0.1, ease: 'expo.out' });
  gsap.from('.eyebrow', { opacity: 0, y: 14, duration: 1.1, ease: 'expo.out' });
  gsap.from('.hero .btn', { opacity: 0, y: 20, duration: 1.2, delay: 0.35, ease: 'expo.out' });
}
const P = { travel: 0, w0: 0, w1: 0, w2: 0, white: 0 };
const fade = { v: 1 };
const caps = $$('.wrapcap');
const heroTl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: { trigger: '.hero', start: 'top top', end: '+=340%', pin: true, scrub: 1 }
});
heroTl.to('.hero-copy', { opacity: 0, y: -70, duration: 0.08, ease: 'power1.in' }, 0.01)
  .to(P, { travel: 1, duration: 0.9 }, 0.02)
  .to(P, { w0: 1, duration: 0.2, ease: 'power1.inOut' }, 0.1)
  .fromTo(caps[0], { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.06 }, 0.15).to(caps[0], { opacity: 0, y: -24, duration: 0.05 }, 0.34)
  .to(P, { w1: 1, duration: 0.2, ease: 'power1.inOut' }, 0.38)
  .fromTo(caps[1], { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.06 }, 0.43).to(caps[1], { opacity: 0, y: -24, duration: 0.05 }, 0.6)
  .to(P, { w2: 1, duration: 0.2, ease: 'power1.inOut' }, 0.63)
  .fromTo(caps[2], { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.06 }, 0.68).to(caps[2], { opacity: 0, y: -24, duration: 0.05 }, 0.84)
  .to(P, { white: 1, duration: 0.11, ease: 'power2.in' }, 0.89);
/* dopo il vagone, il bianco si apre sul muro di gesso */
gsap.to(fade, { v: 0, ease: 'none', scrollTrigger: { trigger: '.manifesto', start: 'top bottom', end: 'top 35%', scrub: true } });

const whiteEl = $('.white'), trainCanvas = $('.train-canvas');
let plasterStart = 0, plasterK = 1;
ScrollTrigger.create({
  trigger: '.manifesto', start: 'top bottom', end: 'max',
  onRefresh: st => { plasterStart = st.start; plasterK = Math.min(1.15, Math.max(0.2, (PL.state.wallPx - innerHeight) / Math.max(1, ScrollTrigger.maxScroll(window) - plasterStart))); }
});
gsap.ticker.add(() => {
  const s = TR.state;
  s.travel = P.travel; s.wraps[0] = P.w0; s.wraps[1] = P.w1; s.wraps[2] = P.w2; s.white = P.white;
  const wo = P.white * fade.v;
  whiteEl.style.opacity = wo;
  const y = lenis.scroll;
  const hideTrain = P.white > 0.995 && y > plasterStart;
  s.running = !hideTrain; trainCanvas.style.visibility = hideTrain ? 'hidden' : 'visible';
  PL.state.running = P.white > 0.5 || y > plasterStart - innerHeight;
  PL.state.scroll = Math.max(0, y - plasterStart) * plasterK;
  $('.scrollhint').style.opacity = y > 60 ? 0 : 1;
});

/* ---------------- testi ---------------- */
document.fonts.ready.then(() => {
  $$('.split-lines').forEach(el => {
    const sp = SplitText.create(el, { type: 'lines', mask: 'lines' });
    gsap.from(sp.lines, { yPercent: 110, duration: 1.3, stagger: 0.09, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 82%' } });
  });
  /* manifesto: le parole si accendono man mano che si scorre, come su Immersive Garden */
  $$('.split-words').forEach(el => {
    const sp = SplitText.create(el, { type: 'words', wordsClass: 'w' });
    gsap.fromTo(sp.words, { opacity: 0.1, filter: 'blur(6px)', y: 12 }, { opacity: 1, filter: 'blur(0px)', y: 0, stagger: 0.05, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top 85%', end: 'bottom 45%', scrub: 1 } });
  });
  ScrollTrigger.refresh();
});

/* numeri che contano */
$$('[data-count]').forEach(el => {
  const to = +el.dataset.count, from = +(el.dataset.from || 0), suf = el.dataset.suffix || '', o = { v: from };
  el.textContent = from + suf;
  gsap.to(o, { v: to, duration: 2.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' }, onUpdate: () => (el.textContent = Math.round(o.v) + suf) });
});
gsap.from('.num', { y: 50, opacity: 0, duration: 1.2, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: '.numbers', start: 'top 85%' } });

/* casi: la foto si apre dal centro e scorre più lenta del testo */
$$('.case').forEach(c => {
  const fig = $('.case-img', c), img = $('img', c), txt = $('.case-txt', c);
  gsap.to(fig, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: c, start: 'top 95%', end: 'top 40%', scrub: true } });
  gsap.fromTo(img, { scale: 1.3, yPercent: -12 }, { scale: 1, yPercent: 0, ease: 'none', scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from(txt, { y: 70, opacity: 0, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: c, start: 'top 70%' } });
  fig.addEventListener('mouseenter', () => amb.hover());
});
$$('.par img').forEach(img => gsap.fromTo(img, { yPercent: -10 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: img.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } }));
gsap.from('.about dl > div', { y: 30, opacity: 0, duration: 1, stagger: 0.06, ease: 'expo.out', scrollTrigger: { trigger: '.facts', start: 'top 80%' } });
gsap.from('.srv', { y: 40, opacity: 0, duration: 1.1, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: '.services .list', start: 'top 85%' } });
gsap.from('.dnums > div', { y: 40, opacity: 0, duration: 1.1, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: '.dnums', start: 'top 88%' } });
gsap.from('.pillars > div', { y: 40, opacity: 0, duration: 1.1, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: '.pillars', start: 'top 85%' } });
gsap.from('.bcard', { y: 80, opacity: 0, duration: 1.3, stagger: 0.12, ease: 'expo.out', scrollTrigger: { trigger: '.beyond-grid', start: 'top 85%' } });

/* servizi: anteprima che segue il cursore */
const peek = $('.peek'), peekImgs = $$('.peek img');
const px = gsap.quickTo(peek, 'x', { duration: 0.7, ease: 'power3.out' }), py = gsap.quickTo(peek, 'y', { duration: 0.7, ease: 'power3.out' });
addEventListener('pointermove', e => { px(e.clientX + 30); py(e.clientY - 110); });
$$('.srv').forEach(r => {
  r.addEventListener('mouseenter', () => {
    amb.hover();
    peekImgs.forEach((im, i) => gsap.to(im, { opacity: i === +r.dataset.peek ? 1 : 0, duration: 0.4 }));
    gsap.to(peek, { opacity: 1, scale: 1, duration: 0.8, ease: 'elastic.out(1,.55)' });
  });
  r.addEventListener('mouseleave', () => gsap.to(peek, { opacity: 0, scale: 0.6, duration: 0.4, ease: 'power2.in' }));
});

/* ---------------- bottoni elastici ---------------- */
$$('.mag').forEach(b => {
  const xT = gsap.quickTo(b, 'x', { duration: 0.6, ease: 'power3.out' }), yT = gsap.quickTo(b, 'y', { duration: 0.6, ease: 'power3.out' });
  const sp = $('span', b);
  b.addEventListener('mouseenter', () => amb.hover());
  b.addEventListener('pointermove', e => {
    const r = b.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    xT(dx * 0.3); yT(dy * 0.4); gsap.to(sp, { x: dx * 0.12, y: dy * 0.12, duration: 0.6, ease: 'power3.out' });
  });
  b.addEventListener('pointerleave', () => {
    gsap.to(b, { x: 0, y: 0, duration: 1.3, ease: 'elastic.out(1,0.3)', overwrite: true });
    gsap.to(sp, { x: 0, y: 0, duration: 1.3, ease: 'elastic.out(1,0.3)' });
  });
});

/* ---------------- menu ---------------- */
const menu = $('.menu'), mbtn = $('.menu-btn');
let menuOpen = false;
function toggleMenu(open) {
  menuOpen = open; menu.classList.toggle('open', open); mbtn.setAttribute('aria-expanded', open);
  if (open) {
    lenis.stop();
    gsap.to(menu, { clipPath: 'inset(0 0 0% 0)', duration: 1, ease: 'expo.inOut' });
    gsap.fromTo('.menu li a', { yPercent: 110 }, { yPercent: 0, duration: 1.2, stagger: 0.06, ease: 'expo.out', delay: 0.35 });
  } else {
    lenis.start();
    gsap.to(menu, { clipPath: 'inset(0 0 100% 0)', duration: 0.9, ease: 'expo.inOut' });
  }
}
mbtn.addEventListener('click', () => toggleMenu(!menuOpen));
$('.menu-close').addEventListener('click', () => toggleMenu(false));
$$('.menu a').forEach(a => a.addEventListener('mouseenter', () => amb.hover()));
$$('[data-go]').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  const go = () => lenis.scrollTo(a.dataset.go === '#top' ? 0 : a.dataset.go, { duration: 2.2, easing: t => 1 - Math.pow(1 - t, 4) });
  if (menuOpen) { toggleMenu(false); setTimeout(go, 500); } else go();
}));

/* ---------------- orologio di Milano nel footer ---------------- */
const clock = $('.clock'), fmt = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
const tick = () => (clock.textContent = fmt.format(new Date())); tick(); setInterval(tick, 15000);

addEventListener('resize', () => ScrollTrigger.refresh());
