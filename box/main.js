/* The open gift box on the shop page. Cookies fly in from the right, hang over their hole, then lie down in it.
   app.js decides what goes where; this file only draws. Built into dist/box.js. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, MeshBasicMaterial, DirectionalLight, HemisphereLight,
  Shape, Path, ExtrudeGeometry, CylinderGeometry, CircleGeometry, PlaneGeometry, BoxGeometry, BufferGeometry, Float32BufferAttribute,
  CanvasTexture, TextureLoader, SRGBColorSpace, NeutralToneMapping, PCFSoftShadowMap, PMREMGenerator, BackSide, DoubleSide,
} from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const W = 7, D = 5, H = 1.2, STEP = 1.97, HOLE = .9, TOP = 1.02, FLOOR = .5;
const BROWN = '#4a2a1f', TRAY = '#6a4030', PINK = '#f0cfd0';
/* column by column: back left, front left, back middle, front middle, back right, front right */
const at = i => [(Math.floor(i / 2) - 1) * STEP, (i % 2 ? 1 : -1) * STEP / 2 + .02];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = v => (v = clamp(v), v * v * (3 - 2 * v)), out = v => 1 - (1 - clamp(v)) ** 3;
const rand = n => { const s = Math.sin(n * 91.7) * 437.58; return s - Math.floor(s); };

function canvasTex(w, h, draw, color) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c); t.anisotropy = 8; if (color) t.colorSpace = SRGBColorSpace; return t;
}

function gridGeometry(nu, nv, f, flip) {
  const p = [], uv = [], ix = [];
  for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const q = f(u / nu, v / nv); p.push(q[0], q[1], q[2]); uv.push(q[3] ?? u / nu, q[4] ?? v / nv); }
  for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = v * (nu + 1) + u, b = a + nu + 1; flip ? ix.push(a, a + 1, b, b, a + 1, b + 1) : ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

function buildBox(name, line) {
  const box = new Group(), board = new MeshStandardMaterial({color: BROWN, roughness: .62}), tray = new MeshStandardMaterial({color: TRAY, roughness: .78});
  const add = (g, m, x = 0, y = 0, z = 0, to = box) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const T = .13;
  add(new BoxGeometry(W, .1, D), board, 0, .05, 0);
  add(new BoxGeometry(W, H, T), board, 0, H / 2, D / 2 - T / 2); add(new BoxGeometry(W, H, T), board, 0, H / 2, -D / 2 + T / 2);
  add(new BoxGeometry(T, H, D - 2 * T), board, -W / 2 + T / 2, H / 2, 0); add(new BoxGeometry(T, H, D - 2 * T), board, W / 2 - T / 2, H / 2, 0);
  // the tray, with six round holes
  const pw = W / 2 - .5, pd = D / 2 - .5, s = new Shape(); s.moveTo(-pw, -pd); s.lineTo(pw, -pd); s.lineTo(pw, pd); s.lineTo(-pw, pd); s.closePath();
  for (let i = 0; i < 6; i++) { const [x, z] = at(i), h = new Path(); h.absarc(x, -z, HOLE + .05, 0, Math.PI * 2, true); s.holes.push(h); }
  const plate = add(new ExtrudeGeometry(s, {depth: .05, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 4, curveSegments: 56}), tray, 0, TOP - .1, 0); plate.rotation.x = -Math.PI / 2;
  const wall = tray.clone(); wall.side = BackSide;
  for (let i = 0; i < 6; i++) { const [x, z] = at(i); add(new CylinderGeometry(HOLE, HOLE - .05, TOP - FLOOR - .04, 56, 1, true), wall, x, (TOP + FLOOR) / 2 - .02, z).castShadow = false; add(new CircleGeometry(HOLE, 56), tray, x, FLOOR, z).rotation.x = -Math.PI / 2; }
  // tissue paper, ruffled, between the tray and the sides
  const satin = new MeshStandardMaterial({color: PINK, roughness: .5, side: DoubleSide});
  const ix = pw - .02, iz = pd - .02, per = 4 * (ix + iz);
  add(gridGeometry(420, 7, (u, v) => {
    let d = u * per, x, z, nx = 0, nz = 0;
    if (d < 2 * ix) { x = -ix + d; z = iz; nz = 1; } else if ((d -= 2 * ix) < 2 * iz) { x = ix; z = iz - d; nx = 1; } else if ((d -= 2 * iz) < 2 * ix) { x = ix - d; z = -iz; nz = -1; } else { d -= 2 * ix; x = -ix; z = -iz + d; nx = -1; }
    const cx = clamp((Math.abs(x) - ix + .3) / .3) * Math.sign(x), cz = clamp((Math.abs(z) - iz + .3) / .3) * Math.sign(z); nx = nx || cx; nz = nz || cz;
    const a = u * Math.PI * 2, w = Math.sin(a * 19 + Math.sin(a * 7) * 2) * .5 + Math.sin(a * 43 + 1.3 * Math.sin(a * 11)) * .45 + Math.sin(a * 9) * .3, o = v * .37;
    return [x + nx * (o - .03 + .03 * w * v * (1 - v) * 4), TOP - .05 + Math.sin(v * 2.4) * .3 + w * .13 * Math.sin(v * 2.9), z + nz * (o - .03 + .03 * w * v * (1 - v) * 4)];
  }), satin);
  // the lid, open, lined with padded satin
  const lid = new Group(); lid.position.set(0, H - .02, -D / 2 + .02); lid.rotation.x = -.3; box.add(lid);
  const L = D - .1, R = .5; // built standing up: x across, y up, z towards us
  add(new BoxGeometry(W, L, .12), board, 0, L / 2, -.06, lid); add(new BoxGeometry(W, .13, R), board, 0, L - .065, R / 2, lid);
  add(new BoxGeometry(.13, L, R), board, -W / 2 + .065, L / 2, R / 2, lid); add(new BoxGeometry(.13, L, R), board, W / 2 - .065, L / 2, R / 2, lid);
  const lw = W - .26, lh = L - .16;
  add(gridGeometry(90, 60, (u, v) => {
    const e = Math.min(u, 1 - u) * lw, f = Math.min(v, 1 - v) * lh, k = 1 - Math.exp(-Math.min(e, f) * 5);
    return [(u - .5) * lw, v * lh + .03, .03 + .12 * k + .012 * Math.sin(u * 7 + v * 9) + .008 * Math.sin(u * 23 - v * 13) + .02 * k * Math.sin(u * 5 - v * 3.5) ** 7];
  }, true), satin, 0, 0, 0, lid);
  // gold foil words
  const words = (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let z = 250; do { g.font = `${z}px Gloock, Georgia, serif`; z -= 4; } while (g.measureText(name).width > w * .95); g.fillText(name, w / 2, h * .4);
    g.font = '600 74px Figtree, sans-serif'; g.fillText(line, w / 2, h * .8);
  };
  const gold = canvasTex(1024, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, h * 1.6); [[0, '#b97f30'], [.18, '#dfb35c'], [.32, '#b57a2c'], [.5, '#dcae58'], [.66, '#b67c2e'], [.82, '#e6b95f'], [1, '#a96f27']].forEach(c => q.addColorStop(...c)); g.fillStyle = q; g.fillRect(0, 0, w, h); }, true);
  const mask = canvasTex(2048, 512, words), pg = new PlaneGeometry(lw * .88, lw * .22), py = lh * .5;
  for (const [z, o, m] of [[.185, -.022, new MeshBasicMaterial({color: '#9a6a5c', alphaMap: mask, transparent: true, opacity: .55, depthWrite: false})], [.2, 0, new MeshStandardMaterial({map: gold, metalness: .55, roughness: .34, alphaMap: mask, transparent: true, alphaTest: .35})]]) { const p = add(pg, m, -o * .6, py + o, z, lid); p.castShadow = false; }
  return box;
}

/* a cookie: a thick, uneven disc wearing a picture of the real thing */
const RINGS = 34, SEGS = 88;
function cookieGeometry(img, seed) {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', {willReadFrequently: true}); g.filter = 'blur(1.5px)'; g.drawImage(img, 0, 0, n, n);
  let px; try { px = g.getImageData(0, 0, n, n).data; } catch { px = null; }
  const lum = (x, y) => { if (!px) return .5; const i = (clamp(Math.round(y * n), 0, n - 1) * n + clamp(Math.round(x * n), 0, n - 1)) * 4; return (px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11) / 255; };
  const R = .83, T = .46;
  return gridGeometry(SEGS, RINGS, (u, v) => {
    const a = (u % 1) * Math.PI * 2, k = Math.min(1, v / .8), under = v > .8, wob = 1 + .018 * Math.sin(a * 3 + seed) + .012 * Math.sin(a * 7 + seed * 2);
    let r, y;
    if (!under) { r = Math.sin(k * Math.PI / 2 * .97) ** .92; y = T * (.42 + .58 * Math.sqrt(Math.max(0, 1 - r ** 3.4))); } else { const q = (v - .8) / .2; r = 1 - .04 * q - .9 * Math.max(0, q - .55); y = T * .42 * (1 - Math.min(1, q / .55)); }
    const s = Math.min(r, .985) * .5, U = .5 + s * Math.cos(a), V = .5 + s * Math.sin(a);
    if (!under) y += (lum(U, V) - .45) * .1 * (1 - r ** 6);
    return [Math.cos(a) * r * R * wob, y, Math.sin(a) * r * R * wob, U, 1 - V];
  }, true);
}

export default async function giftBox(canvas, {skins, name, line, onframe}) {
  const gl = new WebGLRenderer({canvas, alpha: true, antialias: true, powerPreference: 'low-power'});
  gl.outputColorSpace = SRGBColorSpace; gl.toneMapping = NeutralToneMapping; gl.toneMappingExposure = .96; gl.shadowMap.enabled = true; gl.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene(), pm = new PMREMGenerator(gl); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .56;
  const cam = new PerspectiveCamera(26, 1, 1, 60);
  const sun = new DirectionalLight('#fff3e2', 2.15); sun.position.set(-5, 10, 6.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, {left: -6, right: 6, top: 7, bottom: -5, near: 1, far: 24}); scene.add(sun, new HemisphereLight('#fff', '#e7c9bd', .5));
  await Promise.all([document.fonts.load('250px Gloock', name), document.fonts.load('600 74px Figtree', line)]).catch(() => {});
  scene.add(buildBox(name, line));
  // soft shadow on the table
  const blob = canvasTex(256, 256, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 10, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(70,30,20,.62)'); r.addColorStop(.55, 'rgba(70,30,20,.34)'); r.addColorStop(1, 'rgba(70,30,20,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, true);
  const under = new Mesh(new PlaneGeometry(W * 1.36, D * 1.42), new MeshBasicMaterial({map: blob, transparent: true, depthWrite: false})); under.rotation.x = -Math.PI / 2; under.position.set(.15, -.01, .25); scene.add(under);

  const load = new TextureLoader(), made = {};
  await Promise.all(Object.entries(skins).map(async ([id, url], i) => { const t = await load.loadAsync(url); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; made[id] = {g: cookieGeometry(t.image, i * 1.7), m: new MeshStandardMaterial({map: t, bumpMap: t, bumpScale: 1.6, roughness: .72})}; }));

  const slots = Array(6).fill(null), moves = new Set(); let raf = 0;
  function rest(o, i) { const [x, z] = at(i); o.position.set(x, FLOOR + .01, z); o.rotation.set(0, o.userData.turn, 0); o.scale.setScalar(1); }
  /* k 0..1: in from the right, facing us, close to the camera; a short hang over the hole; then it tips back and sinks in */
  function fly(o, i, k) {
    const [x, z] = at(i), a = out(k / .3), b = ease((k - .26) / .6), tip = 1 - ease((k - .3) / .56), drop = Math.sin(clamp((k - .86) / .14) * Math.PI);
    o.position.set(x + 3.6 * (1 - a) + .1 * (1 - b), FLOOR + .01 + (1.5 + .5 * (1 - a)) * (1 - b), z + 2 * (1 - a) + .9 * (1 - b));
    o.rotation.set(1.02 * tip, o.userData.turn, -.5 * (1 - a) - .16 * tip, 'ZXY'); const s = 1 + .2 * (1 - b); o.scale.set(s * (1 + .025 * drop), s * (1 - .07 * drop), s * (1 + .025 * drop));
  }
  function draw() { gl.render(scene, cam); }
  function tick(now) {
    raf = 0; for (const m of moves) { m.t0 ??= now; const k = clamp((now - m.t0) / m.ms); m.step(k); if (k >= 1) { moves.delete(m); m.end(); } }
    draw(); onframe?.(); if (moves.size) wake();
  }
  const wake = () => { raf ||= requestAnimationFrame(tick); };
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return; gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(w, h, false); cam.aspect = w / h;
    const d = Math.max(22.4, 27 / cam.aspect), az = .3, el = .8; cam.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); cam.lookAt(.05, 2.12, -.9); cam.updateProjectionMatrix(); wake();
  }
  new ResizeObserver(size).observe(canvas); size();
  const stop = i => { for (const m of moves) if (m.i === i) { moves.delete(m); m.end(); } };
  return {
    put(i, id, still) {
      stop(i); if (slots[i]) scene.remove(slots[i]); const {g, m} = made[id], o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; o.userData.turn = (rand(i + 3) - .5) * .9; slots[i] = o; scene.add(o);
      if (still) rest(o, i); else { fly(o, i, 0); moves.add({i, ms: 780, step: k => fly(o, i, k), end: () => { if (slots[i] === o) rest(o, i); }}); } wake();
    },
    take(i, still) {
      stop(i); const o = slots[i]; if (!o) return; slots[i] = null;
      if (still) scene.remove(o); else moves.add({i: -1, ms: 480, step: k => fly(o, i, 1 - k), end: () => scene.remove(o)}); wake();
    },
    draw,
  };
}
