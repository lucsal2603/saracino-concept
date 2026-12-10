/* Il muro di gesso con i bassorilievi, come su Immersive Garden: a riposo i rilievi sono appena accennati,
   dove passa il mouse "emergono" dal muro e poi ci rientrano piano.
   La normal map (media/relief.png) viene da tools/bake_relief.py: Milano, la M5, San Siro, Dubai, le nuvole. */
import * as THREE from 'three';

const canvas = document.querySelector('.plaster-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const mobile = matchMedia('(max-width: 760px)').matches;
const DPR = Math.min(devicePixelRatio, mobile ? 1.25 : 1.5);
renderer.setPixelRatio(DPR);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.PlaneGeometry(2, 2);

/* ---- scia del mouse: due render target che si passano il testimone ---- */
const half = renderer.capabilities.isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
const TW = 320, rt = [0, 1].map(() => new THREE.WebGLRenderTarget(TW, TW, { type: half, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }));
const trailMat = new THREE.ShaderMaterial({
  uniforms: { uPrev: { value: null }, uA: { value: new THREE.Vector2(-9, -9) }, uB: { value: new THREE.Vector2(-9, -9) }, uAspect: { value: 1 }, uR: { value: 0.16 }, uStr: { value: 0 }, uAuto: { value: new THREE.Vector3(-9, -9, 0) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `
    precision highp float; varying vec2 vUv;
    uniform sampler2D uPrev; uniform vec2 uA, uB; uniform float uAspect, uR, uStr; uniform vec3 uAuto;
    float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.); return length(pa - ba * h); }
    void main(){
      float v = texture2D(uPrev, vUv).r;
      v = max(v * 0.982 - 0.0016, 0.);                          /* il rilievo rientra piano nel muro */
      vec2 asp = vec2(uAspect, 1.);
      float d = seg(vUv * asp, uA * asp, uB * asp);
      v += uStr * exp(-d * d / (uR * uR)) * (1.0 - v * 0.6);
      float da = length((vUv - uAuto.xy) * asp);
      v += uAuto.z * exp(-da * da / (uR * uR * 1.6));
      gl_FragColor = vec4(min(v, 1.), 0., 0., 1.);
    }`,
  depthTest: false, depthWrite: false
});
const trailScene = new THREE.Scene(); trailScene.add(new THREE.Mesh(quad, trailMat));

/* ---- il muro ---- */
const relief = new THREE.TextureLoader().load('media/relief.png', () => { state.loaded = true; dispatchEvent(new Event('plaster-ready')); });
relief.colorSpace = THREE.NoColorSpace; relief.anisotropy = 4;
relief.minFilter = THREE.LinearMipmapLinearFilter;
const wallMat = new THREE.ShaderMaterial({
  uniforms: {
    uRelief: { value: relief }, uTrail: { value: null }, uRes: { value: new THREE.Vector2(1, 1) },
    uScroll: { value: 0 }, uWallW: { value: 1 }, uWallH: { value: 4 }, uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2(-999, -999) }, uBase: { value: 0.16 }, uStrength: { value: 1.0 }, uFade: { value: 1 }
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `
    precision highp float; varying vec2 vUv;
    uniform sampler2D uRelief, uTrail; uniform vec2 uRes, uMouse; uniform float uScroll, uWallW, uWallH, uTime, uBase, uStrength, uFade;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
    float fbm(vec2 p){ float a = 0., m = .5; for(int i = 0; i < 4; i++){ a += m * noise(p); p *= 2.03; m *= .5; } return a; }
    vec2 wallUv(vec2 px){ float yTop = uRes.y - px.y; return vec2((px.x - (uRes.x - uWallW) * .5) / uWallW, 1. - (yTop + uScroll) / uWallH); }
    void main(){
      vec2 px = gl_FragCoord.xy;
      vec2 uv = wallUv(px);
      vec3 t = texture2D(uRelief, uv).rgb;
      vec2 nxy = t.rg * 2. - 1.; float h = t.b;
      if(uv.y < 0. || uv.y > 1.) { nxy = vec2(0.); h = 0.; }
      /* quanto è "emerso" il rilievo qui: un minimo sempre, di più dove è passato il mouse, e un respiro lento */
      float trail = texture2D(uTrail, px / uRes).r;
      float breathe = smoothstep(.45, .85, fbm(uv * vec2(3., 12.) + vec2(uTime * .03, -uTime * .02))) * .22;
      float reveal = clamp(uBase + breathe + trail * (1. - uBase), 0., 1.);
      reveal = reveal * reveal * (3. - 2. * reveal);
      /* micro grana del gesso */
      vec2 gp = px / uRes.y * 360.;
      float g1 = fbm(gp), g2 = fbm(gp * 2.7 + 13.);
      vec2 grain = vec2(fbm(gp + vec2(.6, 0.)) - g1, fbm(gp + vec2(0., .6)) - g1) * .9;
      vec3 N = normalize(vec3(nxy * reveal * uStrength * .95 + grain * .12, 1.));
      vec3 Ld = normalize(vec3(-.5, .62, .62));
      float diff = dot(N, Ld) - Ld.z;
      /* occlusione nelle cavità, dall'altezza dei punti vicini */
      vec2 o = vec2(6. / uWallW, 6. / uWallH);
      float hb = (texture2D(uRelief, uv + vec2(o.x, 0.)).b + texture2D(uRelief, uv - vec2(o.x, 0.)).b + texture2D(uRelief, uv + vec2(0., o.y)).b + texture2D(uRelief, uv - vec2(0., o.y)).b) * .25;
      float ao = 1. - clamp((hb - h) * 2.2 * reveal, 0., .12);
      /* ombra portata morbida verso il basso a destra */
      vec2 so = vec2(10. / uWallW, -10. / uWallH);
      float hs = texture2D(uRelief, uv - so * 1.0).b;
      float sh = 1. - clamp((hs - h) * 1.6 * reveal, 0., .08);
      vec3 albedo = vec3(.925, .918, .903) + (g2 - .5) * .02;
      float shade = 1. + diff * .62;
      /* compressione delle ombre: il gesso resta chiaro anche nelle cavità */
      shade = mix(shade, 1., .25 * step(shade, 1.));
      /* luce morbida che segue il mouse */
      float md = length((px - uMouse) / uRes.y);
      shade += .05 * exp(-md * md * 9.) * reveal;
      vec3 col = albedo * shade * ao * sh;
      /* vignettatura leggerissima */
      vec2 q = px / uRes - .5; col *= 1. - dot(q, q) * .08;
      col = mix(vec3(.957, .949, .933), col, uFade);
      gl_FragColor = vec4(col, 1.);
    }`,
  depthTest: false, depthWrite: false
});
const wallScene = new THREE.Scene(); wallScene.add(new THREE.Mesh(quad, wallMat));

/* ---- stato ---- */
const state = { scroll: 0, running: true, fade: 1 };
let W = 1, H = 1;
function resize() {
  W = innerWidth; H = innerHeight;
  renderer.setSize(W, H, false);
  wallMat.uniforms.uRes.value.set(W * DPR, H * DPR);
  /* il muro copre tutta la larghezza; su schermi stretti si allarga e si taglia ai lati */
  const ww = Math.max(W, H * 1.15);
  wallMat.uniforms.uWallW.value = ww * DPR;
  wallMat.uniforms.uWallH.value = ww * 4 * DPR;
  trailMat.uniforms.uAspect.value = W / H;
  state.wallPx = ww * 4;
}
resize(); addEventListener('resize', resize);

let mx = -1, my = -1, pmx = -1, pmy = -1, speed = 0, lastMove = 0;
addEventListener('pointermove', e => { mx = e.clientX / W; my = 1 - e.clientY / H; lastMove = performance.now(); if (pmx < 0) { pmx = mx; pmy = my; } });
addEventListener('pointerdown', e => { mx = e.clientX / W; my = 1 - e.clientY / H; pmx = mx; pmy = my; lastMove = performance.now(); });

let ping = 0, t0 = performance.now(), lastScroll = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!state.running) return;
  const t = (now - t0) / 1000;
  /* scia */
  const moved = Math.hypot(mx - pmx, my - pmy);
  speed += (Math.min(moved * 60, 1) - speed) * 0.2;
  const idle = now - lastMove > 1800;
  const ds = Math.abs(state.scroll - lastScroll); lastScroll = state.scroll;
  trailMat.uniforms.uPrev.value = rt[ping].texture;
  trailMat.uniforms.uA.value.set(pmx, pmy); trailMat.uniforms.uB.value.set(mx, my);
  trailMat.uniforms.uStr.value = mx < 0 ? 0 : 0.09 + speed * 0.25 + Math.min(ds * 0.004, 0.08);
  /* senza mouse (telefono o mouse fermo) un "cursore" invisibile vaga piano e scopre i rilievi */
  const ax = 0.5 + 0.38 * Math.sin(t * 0.21) + 0.08 * Math.sin(t * 0.67), ay = 0.5 + 0.3 * Math.sin(t * 0.17 + 1.3);
  trailMat.uniforms.uAuto.value.set(ax, ay, (idle || mobile) ? 0.045 : 0);
  renderer.setRenderTarget(rt[1 - ping]); renderer.render(trailScene, cam);
  ping = 1 - ping; pmx = mx; pmy = my;
  /* muro */
  wallMat.uniforms.uTrail.value = rt[ping].texture;
  wallMat.uniforms.uScroll.value = state.scroll * DPR;
  wallMat.uniforms.uTime.value = t;
  wallMat.uniforms.uMouse.value.set(mx * W * DPR, my * H * DPR);
  wallMat.uniforms.uFade.value = state.fade;
  renderer.setRenderTarget(null); renderer.render(wallScene, cam);
}
requestAnimationFrame(frame);
window.PLASTER = { state };
