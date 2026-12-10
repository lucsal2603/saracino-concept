/* Il "mondo" in cui si entra (come su Unseen), ma è un vagone della metro M5 di Milano in corsa:
   si parte dal buio della galleria davanti alla porta, le porte si aprono, si entra e si guarda lungo il treno.
   Scrollando il pavimento si "riveste" con le campagne (campo da calcio, spiaggia, fioritura),
   la camera avanza verso la luce in fondo e tutto sfuma nel bianco del muro in gesso. */
import * as THREE from 'three';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/geometries/RoundedBoxGeometry.js';

const canvas = document.querySelector('.train-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const mobile = matchMedia('(max-width: 760px)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.localClippingEnabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07080a);
const FOG_IN = new THREE.Color(0xe4e1db);
scene.fog = new THREE.Fog(FOG_IN.clone(), 16, 64);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.03).texture;

const camera = new THREE.PerspectiveCamera(mobile ? 62 : 48, 1, 0.05, 200);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
resize(); addEventListener('resize', resize);

/* ---------- texture disegnate ---------- */
const maxAniso = renderer.capabilities.getMaxAnisotropy();
function ctex(w, h, draw, srgb = true, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
}
const R = (a, b) => a + Math.random() * (b - a);
function speckle(g, w, h, n, cols, s = [1, 3]) { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; const r = R(...s); g.fillRect(R(0, w), R(0, h), r, r); } }

/* pavimento originale: gomma grigia puntinata */
const floorBaseTex = ctex(512, 512, (g, w, h) => { g.fillStyle = '#7d7e80'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#6a6b6d', '#929395', '#5c5d5f', '#a3a3a3']); }, true, [2, 10]);
/* le tre "vestizioni" del pavimento, come nelle campagne di Antonio */
const L = 12.8, WIN = 1.27;          /* lunghezza del vagone e semi-larghezza interna */
function wrapPitch() {
  return ctex(512, 2560, (g, w, h) => {
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#2f8a3a' : '#38983f'; g.fillRect(0, i * h / 16, w, h / 16); }
    speckle(g, w, h, 26000, ['rgba(20,70,25,.35)', 'rgba(110,190,90,.25)'], [1, 2]);
    g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 9;
    g.strokeRect(26, -10, w - 52, h + 20);
    g.beginPath(); g.moveTo(26, h / 2); g.lineTo(w - 26, h / 2); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 150, 0, 7); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, h / 2, 10, 0, 7); g.fill();
    g.strokeRect(w / 2 - 170, -10, 340, 300); g.strokeRect(w / 2 - 170, h - 290, 340, 300);
    g.beginPath(); g.arc(w / 2, 290, 90, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  });
}
function wrapBeach() {
  return ctex(512, 2560, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#e3cfa6'); gr.addColorStop(1, '#d6be92');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 40000, ['rgba(150,120,80,.35)', 'rgba(255,245,220,.5)', 'rgba(120,95,60,.25)'], [1, 2.5]);
    /* l'onda che arriva da un lato, con la schiuma */
    g.beginPath(); g.moveTo(0, 0);
    for (let y = 0; y <= h; y += 20) g.lineTo(120 + 40 * Math.sin(y / 90) + 18 * Math.sin(y / 23), y);
    g.lineTo(0, h); g.closePath();
    const sea = g.createLinearGradient(0, 0, 160, 0); sea.addColorStop(0, '#2c8fb0'); sea.addColorStop(0.7, '#5fc0d0'); sea.addColorStop(1, 'rgba(240,250,250,.95)');
    g.fillStyle = sea; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 7; g.beginPath();
    for (let y = 0; y <= h; y += 20) g.lineTo(122 + 40 * Math.sin(y / 90) + 18 * Math.sin(y / 23), y); g.stroke();
    /* stelle marine e conchiglie */
    for (let i = 0; i < 26; i++) {
      const x = R(200, w - 30), y = R(20, h - 20), s = R(12, 22);
      g.save(); g.translate(x, y); g.rotate(R(0, 6));
      if (i % 3) { g.fillStyle = '#c4462f'; g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? s * .38 : s; g.lineTo(Math.cos(k * Math.PI / 5) * r, Math.sin(k * Math.PI / 5) * r); } g.fill(); }
      else { g.fillStyle = '#f1e3cf'; g.beginPath(); g.ellipse(0, 0, s * .6, s * .45, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(160,120,90,.6)'; g.lineWidth = 1.5; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(0, s * .4); g.lineTo(k * s * .22, -s * .4); g.stroke(); } }
      g.restore();
    }
  });
}
function wrapBloom() {
  return ctex(512, 2560, (g, w, h) => {
    g.fillStyle = '#3d6b35'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 30000, ['rgba(30,60,25,.5)', 'rgba(110,160,80,.35)'], [1, 3]);
    for (let i = 0; i < 1600; i++) {
      const x = R(0, w), y = R(0, h), s = R(4, 11);
      g.fillStyle = ['#f6c6d6', '#f2a8c0', '#fbe1ea', '#e98bab', '#ffffff'][i % 5];
      g.save(); g.translate(x, y); g.rotate(R(0, 6));
      for (let k = 0; k < 5; k++) { g.rotate(Math.PI * 0.4); g.beginPath(); g.ellipse(s * .6, 0, s * .55, s * .32, 0, 0, 7); g.fill(); }
      g.fillStyle = '#f7d36a'; g.beginPath(); g.arc(0, 0, s * .22, 0, 7); g.fill(); g.restore();
    }
  });
}
const WRAPS = [wrapPitch(), wrapBeach(), wrapBloom()];

/* fiancata esterna (solo dove si entra): bianco M5 con le fasce lilla, finestrini e porte bucati */
const SHELL_H = 2.7;
function shellTextures() {
  const PX = 160, w = Math.round(L * PX), h = Math.round(SHELL_H * PX);
  const Z = z => (L / 2 - z) * PX, Y = y => (SHELL_H - (y + 0.25)) * PX;    /* il guscio parte 25 cm sotto il pavimento */
  const color = ctex(w, h, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d9dadd'); gr.addColorStop(0.5, '#f0f0f2'); gr.addColorStop(1, '#bfc0c4');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7f62b8'; g.fillRect(0, Y(0.55), w, 0.16 * PX);
    g.fillStyle = '#a68bd8'; g.fillRect(0, Y(0.33), w, 0.07 * PX);
    g.fillStyle = '#3a3a3e'; g.fillRect(0, Y(0.0), w, 0.25 * PX);
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 3;
    for (const dz of [3.2, -3.2]) g.strokeRect(Z(dz + 0.72), Y(2.0), 1.44 * PX, 2.0 * PX);
  });
  const alpha = ctex(w, h, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000';
    const hole = (z0, z1, y0, y1, r = 10) => { g.beginPath(); g.roundRect(Z(z0), Y(y1), (z0 - z1) * PX, (y1 - y0) * PX, r); g.fill(); };
    for (const dz of [3.2, -3.2]) hole(dz + 0.7, dz - 0.7, 0.0, 2.0, 4);
    for (const [a, b] of [[6.2, 3.95], [2.45, -2.45], [-3.95, -6.2]]) {
      const n = Math.max(1, Math.round((a - b) / 1.25));
      for (let i = 0; i < n; i++) { const z0 = a - (a - b) * i / n - 0.06, z1 = a - (a - b) * (i + 1) / n + 0.06; hole(z0, z1, 0.98, 1.84, 26); }
    }
  }, false);
  return { color, alpha };
}

/* manifesti delle campagne di Antonio sulle porte (le foto vere del suo sito) */
const loader = new THREE.TextureLoader();
const POSTERS = ['italia-figc', 'treno-estate-mare', 'treno-quattro-stagioni', 'this-is-ischia', 'avatar-movie', 'sansiro-red-bull', 'cortina-garibaldi-turnstiles', 'm5-radio-deejay'];
const pending = [];
const posterTex = POSTERS.map(n => {
  let done; pending.push(new Promise(r => (done = r)));
  const t = loader.load(`media/${n}.jpg`, tx => {
    const a = tx.image.width / tx.image.height, want = 0.56 / 0.8;    /* ritaglio centrale al formato del pannello */
    if (a > want) { tx.repeat.set(want / a, 1); tx.offset.set((1 - want / a) / 2, 0); } else { tx.repeat.set(1, a / want); tx.offset.set(0, (1 - a / want) / 2); }
    done();
  }, undefined, () => done());
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  return t;
});

/* ---------- materiali ---------- */
const M = {
  wall: new THREE.MeshStandardMaterial({ color: 0xf2f1ee, roughness: 0.5 }),
  panel: new THREE.MeshStandardMaterial({ color: 0xe6e6e4, roughness: 0.42 }),
  ceil: new THREE.MeshStandardMaterial({ color: 0xf6f6f4, roughness: 0.6 }),
  floor: new THREE.MeshStandardMaterial({ map: floorBaseTex, roughness: 0.85 }),
  seat: new THREE.MeshStandardMaterial({ color: 0x1e4da3, roughness: 0.9 }),
  shell: new THREE.MeshStandardMaterial({ color: 0xc9cacd, roughness: 0.45, metalness: 0.1 }),
  pole: new THREE.MeshStandardMaterial({ color: 0xf0bd12, roughness: 0.32, metalness: 0.25 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2b2c30, roughness: 0.7 }),
  bellow: new THREE.MeshStandardMaterial({ color: 0x55575c, roughness: 0.9 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x1a1e24, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.3, envMapIntensity: 1.4, depthWrite: false }),
  strip: new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(2.2) }),
  doorIn: new THREE.MeshStandardMaterial({ color: 0xeeeeec, roughness: 0.45 }),
  frame: new THREE.MeshStandardMaterial({ color: 0x9c9ea3, roughness: 0.35, metalness: 0.6 }),
};
const shellT = shellTextures();
const shellMat = new THREE.MeshStandardMaterial({ map: shellT.color, alphaMap: shellT.alpha, alphaTest: 0.5, roughness: 0.35, metalness: 0.15, side: THREE.FrontSide });
const doorOut = new THREE.MeshStandardMaterial({
  roughness: 0.35, metalness: 0.15, map: ctex(140, 400, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#dcdde0'); gr.addColorStop(1, '#c4c5c9'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7f62b8'; g.fillRect(0, h - 0.8 * 200, w, 0.16 * 200);
    g.fillStyle = '#16181d'; g.beginPath(); g.roundRect(18, 40, w - 36, 160, 10); g.fill();
    g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(18, 120); g.lineTo(w - 18, 60); g.lineTo(w - 18, 90); g.lineTo(18, 150); g.fill();
  })
});

/* ---------- costruzione di un vagone (geometrie statiche unite per materiale) ---------- */
const HGT = 2.2;
function box(list, mat, w, h, d, x, y, z, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); (list[mat] ||= []).push(g);
}
function cyl(list, mat, r, h, x, y, z, horizontal = false) {
  const g = new THREE.CylinderGeometry(r, r, h, 12); if (horizontal) g.rotateX(Math.PI / 2); g.translate(x, y, z); (list[mat] ||= []).push(g);
}
/* cuscini arrotondati: i sedili a blocchi sembravano mattoni */
function rbox(list, mat, w, h, d, x, y, z, rx = 0, r = 0.05) {
  const g = new RoundedBoxGeometry(w, h, d, 3, r); if (rx) g.rotateX(rx); g.translate(x, y, z); (list[mat] ||= []).push(g);
}
const DOORS = [3.2, -3.2];
function mk(geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; }
function buildCar(index) {
  const car = new THREE.Group(), parts = {};
  /* pavimento, soffitto e veletta centrale */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(WIN * 2, L).rotateX(-Math.PI / 2), M.floor); car.add(floor);
  box(parts, 'ceil', WIN * 2, 0.04, L, 0, HGT + 0.02, 0);
  box(parts, 'panel', 0.62, 0.05, L, 0, HGT - 0.04, 0);
  box(parts, 'strip', 0.1, 0.02, L - 0.4, -0.5, HGT - 0.03, 0);
  box(parts, 'strip', 0.1, 0.02, L - 0.4, 0.5, HGT - 0.03, 0);
  for (const s of [-1, 1]) {
    const x = s * WIN;
    /* fianco: parte bassa, fascia alta e raccordo inclinato verso il soffitto */
    for (const [a, b] of [[L / 2, 3.9], [2.5, -2.5], [-3.9, -L / 2]]) {
      const len = a - b, zc = (a + b) / 2;
      box(parts, 'wall', 0.06, 0.98, len, x, 0.49, zc);
      box(parts, 'wall', 0.06, 0.2, len, x, 1.94, zc);
      const g = new THREE.PlaneGeometry(len, 0.86); g.rotateY(-s * Math.PI / 2); g.translate(x + s * 0.01, 1.41, zc); (parts.glass ||= []).push(g);
      const n = Math.max(1, Math.round(len / 1.25));
      for (let i = 0; i <= n; i++) box(parts, 'panel', 0.08, 0.9, 0.1, x - s * 0.02, 1.41, a - len * i / n);
      box(parts, 'frame', 0.05, 0.03, len, x - s * 0.03, 0.97, zc);
    }
    /* raccordo inclinato tra fianco e soffitto, continuo anche sopra le porte */
    const cove = new THREE.BoxGeometry(0.05, 0.4, L); cove.rotateZ(s * 0.55); cove.translate(x - s * 0.11, 2.08, 0); (parts.wall ||= []).push(cove);
    box(parts, 'wall', 0.06, 0.2, L, x, 2.1, 0);
    /* sopra le porte */
    for (const dz of DOORS) { box(parts, 'wall', 0.06, 0.24, 1.4, x, 2.0, dz); box(parts, 'frame', 0.07, 2.0, 0.06, x, 1.0, dz + 0.72); box(parts, 'frame', 0.07, 2.0, 0.06, x, 1.0, dz - 0.72); }
    /* sedili blu a scompartimenti, uno di fronte all'altro */
    const bays = [[5.65, -1], [4.45, 1], [1.95, -1], [0.65, 1], [-0.65, -1], [-1.95, 1], [-4.45, -1], [-5.65, 1]];
    for (const [z, face] of bays) {
      const sx = s * 0.84;
      for (const k of [-1, 1]) {
        rbox(parts, 'seat', 0.37, 0.1, 0.46, sx + k * 0.195, 0.47, z + face * 0.02, 0, 0.045);
        rbox(parts, 'seat', 0.37, 0.58, 0.09, sx + k * 0.195, 0.82, z - face * 0.25, -face * 0.12, 0.04);
      }
      box(parts, 'dark', 0.74, 0.4, 0.4, sx, 0.2, z);
      cyl(parts, 'pole', 0.018, 0.62, s * 0.44, 1.2, z - face * 0.28);
    }
    /* pali verticali gialli vicino alle porte e corrimano lungo i sedili */
    for (const dz of DOORS) for (const e of [0.78, -0.78]) cyl(parts, 'pole', 0.02, HGT, s * 0.5, HGT / 2, dz + e);
    for (const [a, b] of [[L / 2 - 0.3, 3.95], [2.4, -2.4], [-3.95, -L / 2 + 0.3]]) cyl(parts, 'pole', 0.017, a - b, s * 0.46, 1.92, (a + b) / 2, true);
  }
  for (const [k, list] of Object.entries(parts)) {
    const mesh = new THREE.Mesh(mergeGeometries(list), M[k]);
    if (k === 'glass') mesh.renderOrder = 5;
    car.add(mesh);
  }
  /* porte: due ante per lato, con il manifesto all'interno */
  const doors = [];
  let pi = index * 8;
  for (const s of [-1, 1]) for (const dz of DOORS) for (const e of [1, -1]) {
    const leafGeo = new THREE.BoxGeometry(0.04, 2.0, 0.7);
    const mats = s > 0 ? [doorOut, M.doorIn, M.doorIn, M.doorIn, M.doorIn, M.doorIn] : [M.doorIn, doorOut, M.doorIn, M.doorIn, M.doorIn, M.doorIn];
    const leaf = new THREE.Group();
    const lm = new THREE.Mesh(leafGeo, mats); leaf.add(lm);
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.8), new THREE.MeshStandardMaterial({ map: posterTex[pi++ % posterTex.length], roughness: 0.38 }));
    poster.rotation.y = -s * Math.PI / 2; poster.position.set(-s * 0.026, 0.25, 0); leaf.add(poster);
    const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.84), M.frame); pg.rotation.y = -s * Math.PI / 2; pg.position.set(-s * 0.023, 0.25, 0); leaf.add(pg);
    leaf.position.set(s * (WIN - 0.01), 1.0, dz + e * 0.35);
    leaf.userData = { z0: dz + e * 0.35, e, s, dz };
    car.add(leaf); doors.push(leaf);
  }
  /* luci reali per dare volume (solo sui primi due vagoni) */
  if (index < 2) for (const z of [-4.3, 0, 4.3]) { const p = new THREE.PointLight(0xfff8ef, 5.5, 8, 1.6); p.position.set(0, HGT - 0.2, z); car.add(p); }
  /* rivestimenti del pavimento: si srotolano dal fondo verso chi guarda */
  const wraps = WRAPS.map((t, i) => {
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, clippingPlanes: [CLIPS[i]] });
    const f = new THREE.Mesh(new THREE.PlaneGeometry(WIN * 2 - 0.02, L).rotateX(-Math.PI / 2), m);
    f.position.y = 0.003 * (i + 1); f.renderOrder = 1; car.add(f); return f;
  });
  /* soffietto verso il vagone successivo */
  const bel = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    const z = -L / 2 - 0.08 - k * 0.12, g = k % 2 ? M.bellow : M.dark;
    bel.add(mk(new THREE.BoxGeometry(0.1, HGT, 0.06), g, -1.1, HGT / 2, z));
    bel.add(mk(new THREE.BoxGeometry(0.1, HGT, 0.06), g, 1.1, HGT / 2, z));
    bel.add(mk(new THREE.BoxGeometry(2.3, 0.1, 0.06), g, 0, HGT - 0.04, z));
  }
  bel.add(mk(new THREE.BoxGeometry(2.2, 0.03, 0.66), M.dark, 0, 0.01, -L / 2 - 0.33));
  if (index < 2) car.add(bel);
  return { car, doors, wraps };
}
const CLIPS = [0, 1, 2].map(() => new THREE.Plane(new THREE.Vector3(0, 0, -1), -60));

const CARS = [0, 1, 2].map(i => { const c = buildCar(i); scene.add(c.car); return c; });
/* guscio esterno sul lato da cui si entra */
const shell = new THREE.Mesh(new THREE.PlaneGeometry(L, SHELL_H), shellMat);
shell.rotation.y = Math.PI / 2; shell.position.set(WIN + 0.075, SHELL_H / 2 - 0.25, 0);
CARS[0].car.add(shell);
const roof = new THREE.Mesh(new THREE.BoxGeometry(WIN * 2 + 0.2, 0.08, L), M.shell); roof.position.y = HGT + 0.2; CARS[0].car.add(roof);
/* in fondo al treno: la luce */
const endLight = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(3), fog: false }));
scene.add(endLight);

/* ---------- galleria ---------- */
const tunnel = new THREE.Group(); scene.add(tunnel);
const concrete = ctex(1024, 256, (g, w, h) => {
  g.fillStyle = '#26272a'; g.fillRect(0, 0, w, h); speckle(g, w, h, 20000, ['#1d1e21', '#303135', '#2a2b2f'], [1, 4]);
  g.fillStyle = '#121315'; g.fillRect(0, h * .3, w, 6); g.fillRect(0, h * .34, w, 4); g.fillRect(0, h * .62, w, 10);
  for (let x = 0; x < w; x += 128) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 0, 5, h); }
}, true, [14, 1]);
for (const s of [-1, 1]) {
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(160, 5.5), new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.95, emissive: 0x6a6660, emissiveMap: concrete, emissiveIntensity: 0.55 }));
  wall.rotation.y = -s * Math.PI / 2; wall.position.set(s * 3.3, 1.9, -50); tunnel.add(wall);
}
const tFloor = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 160).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 1 }));
tFloor.position.set(0, -0.3, -50); tunnel.add(tFloor);
const tCeil = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 160).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0f0f11, roughness: 1 }));
tCeil.position.set(0, 4.6, -50); tunnel.add(tCeil);
/* lampade della galleria che sfrecciano */
const LAMPS = 18, lampGeo = new THREE.BoxGeometry(0.06, 0.1, 2.6);
const lamps = new THREE.InstancedMesh(lampGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.86, 0.62).multiplyScalar(4), fog: false }), LAMPS * 2);
tunnel.add(lamps);
const glowTex = ctex(128, 128, (g, w, h) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,220,170,.9)'); r.addColorStop(0.3, 'rgba(255,200,140,.25)'); r.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
const glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 6.5).rotateY(Math.PI / 2).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }), LAMPS * 2);
tunnel.add(glows);
const lampZ = Array.from({ length: LAMPS }, (_, i) => 20 - i * 9);
const tunnelLight = new THREE.PointLight(0xffd9a8, 3, 6, 1.5); tunnelLight.position.set(2.6, 2.4, 3.2); scene.add(tunnelLight);

scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 0.55));

/* ---------- stato pilotato dalla pagina ---------- */
const state = { entry: 0, travel: 0, white: 0, wraps: [0, 0, 0], speed: 1, running: true, mx: 0, my: 0 };
addEventListener('pointermove', e => { state.mx = e.clientX / innerWidth * 2 - 1; state.my = e.clientY / innerHeight * 2 - 1; });

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(1, 1, 1), tmpP = new THREE.Vector3();
const camPath = new THREE.CatmullRomCurve3([new THREE.Vector3(3.15, 1.5, 3.25), new THREE.Vector3(2.2, 1.56, 3.22), new THREE.Vector3(0.9, 1.6, 3.2), new THREE.Vector3(0.12, 1.62, 3.45), new THREE.Vector3(0, 1.62, 3.9)]);
const look = new THREE.Vector3(), lookA = new THREE.Vector3(0, 1.35, 3.2), lookB = new THREE.Vector3(0, 1.45, -30);
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let lmx = 0, lmy = 0, last = performance.now(), T = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!state.running) return;
  T += dt;
  /* il treno serpeggia appena: ogni vagone ruota un po' rispetto al precedente */
  const curve = 0.018 * Math.sin(T * 0.13) + 0.006 * Math.sin(T * 0.41);
  let pos = new THREE.Vector3(0, 0, 0), ang = 0;
  CARS.forEach((c, i) => {
    if (i > 0) { ang += curve; pos = pos.clone().add(new THREE.Vector3(-Math.sin(ang) * (L / 2 + 0.33), 0, -Math.cos(ang) * (L / 2 + 0.33))); }
    c.car.position.copy(pos); c.car.rotation.y = ang;
    pos = pos.clone().add(new THREE.Vector3(-Math.sin(ang) * (L / 2 + 0.33), 0, -Math.cos(ang) * (L / 2 + 0.33)));
  });
  endLight.position.copy(pos).add(new THREE.Vector3(0, 1.1, 0.4)); endLight.rotation.y = ang;

  /* porte: si aprono all'ingresso */
  const open = sm(0.05, 0.4, state.entry) * 0.66;
  for (const d of CARS[0].doors) if (d.userData.s > 0 && d.userData.dz > 0) d.position.z = d.userData.z0 + d.userData.e * open;
  shell.visible = roof.visible = state.entry < 0.98;

  /* rivestimenti: il bordo del rivestimento i corre da lontano verso la camera */
  /* il bordo parte 34 m davanti alla camera (nella nebbia) e arriva sotto i piedi */
  const camZ = 3.9 - state.travel * 21;
  state.wraps.forEach((v, i) => { CLIPS[i].constant = v >= 0.999 ? 200 : camZ - 34 + sm(0, 1, v) * 36; });

  /* galleria in corsa */
  const v = 16 * state.speed;
  for (let i = 0; i < LAMPS; i++) {
    lampZ[i] += v * dt; if (lampZ[i] > 22) lampZ[i] -= LAMPS * 9;
    for (const s of [-1, 1]) {
      tmpP.set(s * 3.2, 1.45, lampZ[i] + (s > 0 ? 0 : 4.5));
      tmpM.compose(tmpP, tmpQ, tmpS); lamps.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), tmpM);
      tmpP.x = s * 3.15; tmpM.compose(tmpP, tmpQ, tmpS); glows.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), tmpM);
    }
  }
  lamps.instanceMatrix.needsUpdate = glows.instanceMatrix.needsUpdate = true;
  concrete.offset.x -= v * dt / (160 / 14);
  tunnelLight.intensity = 3 * (1 - sm(0.4, 0.9, state.entry));

  /* camera: entrata dalla porta, poi viaggio lungo il treno */
  const e = state.entry;
  camPath.getPoint(sm(0.12, 1, e), camera.position);
  const tz = state.travel;
  camera.position.z -= tz * 21; camera.position.y += Math.sin(tz * Math.PI) * 0.04;
  look.lerpVectors(lookA, lookB, sm(0.45, 0.95, e)); look.z -= tz * 21;
  lmx += (state.mx - lmx) * 0.05; lmy += (state.my - lmy) * 0.05;
  look.x += lmx * (0.9 + e * 1.4); look.y -= lmy * 0.6;
  /* oscillazione del vagone */
  camera.position.x += Math.sin(T * 1.7) * 0.012 * e + Math.sin(T * 5.3) * 0.003 * e;
  camera.position.y += Math.sin(T * 3.1) * 0.006 * e;
  camera.lookAt(look);
  camera.rotation.z += Math.sin(T * 1.1) * 0.004 * e;

  /* bianco finale: la nebbia diventa luce */
  const w = state.white;
  scene.fog.color.copy(FOG_IN).lerp(new THREE.Color(0xf4f2ee), w);
  scene.fog.near = 16 * (1 - w) + 0.5 * w; scene.fog.far = 64 * (1 - w) + 6 * w;
  renderer.toneMappingExposure = 1.05 + w * 0.6;
  renderer.render(scene, camera);
}

const ready = Promise.race([Promise.all(pending), new Promise(r => setTimeout(r, 6000))]).then(() => {
  renderer.compile(scene, camera);
  requestAnimationFrame(frame);
});
window.TRAIN = { state, ready, canvas };
dispatchEvent(new Event('train-ready'));
