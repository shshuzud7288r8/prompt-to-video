// CURSED KINGDOM v2 — full game: animated menus, save/load, settings,
// animated character rigs (walk/run/attack/roll/jump/hit/death), combos,
// jump attacks, archers + projectiles, two bosses, dynamic music, touch UI.
import * as THREE from "./vendor/three.module.js";

/* ============================== DOM ============================== */
const $ = (id) => document.getElementById(id);
const show = (id) => $(id).classList.remove("hidden");
const hide = (id) => $(id).classList.add("hidden");

/* ============================== SETTINGS & SAVE ============================== */
const settings = { music: 0.7, sfx: 0.8, sens: 1.0, quality: "high" };
try { Object.assign(settings, JSON.parse(localStorage.getItem("ck-settings") || "{}")); } catch { /* fresh */ }
function saveSettings() {
  localStorage.setItem("ck-settings", JSON.stringify(settings));
  AudioSys.applyVolumes();
  applyQuality();
}
const SAVE_KEY = "ck-save";
function readSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); } catch { return null; }
}
function writeSave() {
  localStorage.setItem(SAVE_KEY, JSON.stringify({
    v: 2, level: player.level, echoes: player.echoes,
    str: player.str, end: player.end, vit: player.vit,
    hpMax: player.hpMax, stamMax: player.stamMax, flasksMax: player.flasksMax,
    x: Math.round(player.pos.x * 10) / 10, z: Math.round(player.pos.z * 10) / 10,
    wardenDead: bosses.warden.dead, kingDead: bosses.king.dead,
    playTime: Math.floor(game.playTime), savedAt: Date.now(),
  }));
}
function deleteSave() { localStorage.removeItem(SAVE_KEY); }

/* ============================== AUDIO ============================== */
const AudioSys = {
  ctx: null, musicGain: null, sfxGain: null, noiseBuf: null,
  boss: false, bossTimer: null, drumTimer: null,
  init() {
    if (this.ctx) return;
    const C = window.AudioContext || window.webkitAudioContext;
    this.ctx = new C();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.musicGain.connect(this.ctx.destination);
    this.sfxGain.connect(this.ctx.destination);
    this.applyVolumes();
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.startAmbience();
  },
  applyVolumes() {
    if (!this.ctx) return;
    this.musicGain.gain.value = settings.music * 0.75;
    this.sfxGain.gain.value = settings.sfx;
  },
  startAmbience() {
    const t = this.ctx.currentTime;
    const lp = this.ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 115;
    const g = this.ctx.createGain(); g.gain.value = 0.2;
    [55, 55.4, 82.5].forEach((f) => {
      const o = this.ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f;
      o.connect(lp); o.start(t);
    });
    lp.connect(g); g.connect(this.musicGain);
    const wind = this.ctx.createBufferSource(); wind.buffer = this.noiseBuf; wind.loop = true;
    const bp = this.ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 380; bp.Q.value = 0.6;
    const wg = this.ctx.createGain(); wg.gain.value = 0.06;
    wind.connect(bp); bp.connect(wg); wg.connect(this.musicGain); wind.start(t);
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lg = this.ctx.createGain(); lg.gain.value = 160;
    lfo.connect(lg); lg.connect(bp.frequency); lfo.start(t);
  },
  setBossMusic(on) {
    if (!this.ctx || on === this.boss) return;
    this.boss = on;
    if (on) {
      this.bossTimer = setInterval(() => {
        this.tone(55, 0.3, 0.55, "sine", 42);
        this.tone(110, 0.1, 0.4, "triangle");
      }, 1500);
      this.drumTimer = setInterval(() => this.tone(70, 0.42, 0.3, "sine", 36), 3000);
    } else {
      clearInterval(this.bossTimer); clearInterval(this.drumTimer);
      this.bossTimer = null; this.drumTimer = null;
    }
  },
  env(gainNode, t0, a, peak, dur) {
    gainNode.gain.setValueAtTime(0.0001, t0);
    gainNode.gain.exponentialRampToValueAtTime(peak, t0 + a);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  },
  burst(freq, q, peak, dur, type = "bandpass") {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    s.connect(f); f.connect(g); g.connect(this.sfxGain);
    this.env(g, t, 0.01, peak, dur);
    s.start(t); s.stop(t + dur + 0.05);
  },
  tone(freq, peak, dur, type = "sine", slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    const g = this.ctx.createGain();
    o.connect(g); g.connect(this.sfxGain);
    this.env(g, t, 0.012, peak, dur);
    o.start(t); o.stop(t + dur + 0.05);
  },
  // menu
  hover() { this.tone(660, 0.05, 0.07, "triangle"); },
  click() { this.tone(440, 0.12, 0.16, "triangle", 330); },
  back() { this.tone(330, 0.1, 0.14, "triangle", 240); },
  // combat & movement
  swing(heavy = false) { this.burst(heavy ? 1200 : 1800, 1.2, heavy ? 0.26 : 0.18, heavy ? 0.24 : 0.15); },
  hit() { this.tone(120, 0.5, 0.16, "square", 60); this.burst(900, 1, 0.22, 0.1); },
  clash() { this.burst(2600, 3, 0.16, 0.12); this.tone(1900, 0.1, 0.1, "triangle", 1200); },
  hurt() { this.tone(180, 0.42, 0.22, "sawtooth", 70); this.burst(500, 1, 0.18, 0.14); },
  roll() { this.burst(300, 0.8, 0.13, 0.22); },
  jump() { this.burst(600, 1, 0.1, 0.16, "highpass"); this.tone(300, 0.12, 0.14, "sine", 480); },
  land() { this.tone(90, 0.4, 0.16, "sine", 55); this.burst(260, 1, 0.16, 0.12); },
  step() { this.burst(150, 1.5, 0.055, 0.055); },
  heal() { this.tone(420, 0.22, 0.5, "sine", 840); },
  levelup() { [330, 440, 554, 660].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 0.6, "triangle"), i * 110)); },
  // boss
  roar() { this.tone(70, 0.62, 1.5, "sawtooth", 38); this.tone(140, 0.3, 1.2, "sawtooth", 60); this.burst(240, 0.7, 0.3, 1.1); },
  bossHit() { this.tone(90, 0.55, 0.22, "square", 45); this.burst(700, 1, 0.25, 0.12); },
  stomp() { this.tone(48, 0.7, 0.5, "sine", 30); this.burst(160, 0.8, 0.3, 0.35); },
  death() { this.tone(110, 0.5, 2.4, "sawtooth", 55); this.tone(165, 0.3, 2.2, "sawtooth", 82); this.tone(220, 0.18, 2.0, "sine", 110); },
  victory() { [220, 277, 330, 440].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 1.4, "sine"), i * 260)); },
};

window.addEventListener("pointerdown", () => AudioSys.init(), { once: true });

/* ============================== RENDERER / SCENE ============================== */
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
$("game").appendChild(renderer.domElement);

function applyQuality() {
  renderer.setPixelRatio(settings.quality === "high" ? Math.min(window.devicePixelRatio, 2) : 1);
  moon.castShadow = settings.quality === "high";
  renderer.shadowMap.enabled = settings.quality === "high";
}

const scene = new THREE.Scene();
const FOG_COLOR = 0x0a0c13;
scene.background = new THREE.Color(FOG_COLOR);
scene.fog = new THREE.FogExp2(FOG_COLOR, 0.02);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 260);
camera.position.set(0, 3.4, -26);

scene.add(new THREE.HemisphereLight(0x2c3858, 0x0b0a08, 0.6));
const moon = new THREE.DirectionalLight(0x93a7d6, 1.4);
moon.position.set(-30, 46, -18);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
moon.shadow.camera.left = -55; moon.shadow.camera.right = 55;
moon.shadow.camera.top = 55; moon.shadow.camera.bottom = -55;
moon.shadow.camera.far = 140;
scene.add(moon);

// moon disc + stars
{
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(7, 40),
    new THREE.MeshBasicMaterial({ color: 0xcfd8ee, fog: false })
  );
  disc.position.set(-70, 75, -110);
  disc.lookAt(0, 10, 0);
  scene.add(disc);
  const starCount = 700;
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 150 + Math.random() * 60;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.random() * Math.PI * 0.42;
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = 18 + r * Math.cos(ph);
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xbfc8e2, size: 0.7, fog: false, transparent: true, opacity: 0.85 })));
}

/* ============================== WORLD ============================== */
const mat = {
  ground: new THREE.MeshStandardMaterial({ color: 0x2b2723, roughness: 0.96, metalness: 0.02 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x3c3a38, roughness: 0.92 }),
  stoneDark: new THREE.MeshStandardMaterial({ color: 0x272523, roughness: 0.95 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x33281c, roughness: 0.9 }),
  ash: new THREE.MeshStandardMaterial({ color: 0x35322e, roughness: 1 }),
};
const world = new THREE.Group();
scene.add(world);
{
  const g = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), mat.ground);
  g.rotation.x = -Math.PI / 2;
  g.receiveShadow = true;
  world.add(g);
}
const rng = (a, b) => a + Math.random() * (b - a);
function box(x, y, z, sx, sy, sz, material, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  m.position.set(x, y + sy / 2, z);
  m.rotation.y = ry;
  m.castShadow = true; m.receiveShadow = true;
  world.add(m);
  return m;
}
// tomb entrance
box(0, 0, -22.5, 9, 1.1, 4.5, mat.stoneDark);
box(-3.2, 0, -22.2, 1.3, 7.2, 1.3, mat.stone);
box(3.2, 0, -22.2, 1.3, 7.2, 1.3, mat.stone);
box(0, 7.2, -22.2, 7.8, 1.2, 1.4, mat.stone);
box(0, 0, -24.6, 12, 5.2, 1.6, mat.stoneDark);
{
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.6), new THREE.MeshBasicMaterial({ color: 0x020204 }));
  dark.position.set(0, 2.8, -23.7);
  world.add(dark);
}
// perimeter ruins
for (let i = 0; i < 30; i++) {
  const ang = (i / 30) * Math.PI * 2 + rng(-0.12, 0.12);
  const rad = rng(36, 50);
  box(Math.cos(ang) * rad, 0, Math.sin(ang) * rad, rng(3, 9), rng(2, 8), rng(2.5, 5), i % 3 ? mat.stoneDark : mat.stone, rng(0, Math.PI));
}
// arena columns
for (let i = 0; i < 12; i++) {
  const ang = (i / 12) * Math.PI * 2;
  const h = rng(1.6, 5.2);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, h, 10), mat.stone);
  c.position.set(Math.cos(ang) * 18, h / 2, 16 + Math.sin(ang) * 18);
  c.castShadow = true; c.receiveShadow = true;
  world.add(c);
}
// dead trees
for (let i = 0; i < 14; i++) {
  const x = rng(-42, 42), z = rng(-42, 42);
  if (Math.hypot(x, z - 16) < 23 || Math.hypot(x, z + 20) < 11) continue;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, rng(4, 7.5), 6), mat.wood);
  trunk.position.set(x, 2.6, z);
  trunk.rotation.z = rng(-0.16, 0.16);
  trunk.castShadow = true;
  world.add(trunk);
  for (let b = 0; b < 3; b++) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, rng(1.6, 2.8), 5), mat.wood);
    br.position.set(x + rng(-1, 1), rng(4, 6.2), z + rng(-1, 1));
    br.rotation.set(rng(-1.2, -0.4), rng(0, Math.PI * 2), rng(-0.8, 0.8));
    world.add(br);
  }
}
// rocks
for (let i = 0; i < 44; i++) {
  const s = rng(0.3, 1.5);
  const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mat.ash);
  r.position.set(rng(-46, 46), s * 0.5, rng(-46, 46));
  r.rotation.set(rng(0, 3), rng(0, 3), rng(0, 3));
  r.castShadow = true; r.receiveShadow = true;
  world.add(r);
}
// torches
const torchLights = [];
function torch(x, z) {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 3.2, 6), mat.wood);
  post.position.set(x, 1.6, z);
  post.castShadow = true;
  world.add(post);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff9433 }));
  flame.position.set(x, 3.45, z);
  world.add(flame);
  const light = new THREE.PointLight(0xff8a2e, 60, 17, 1.9);
  light.position.set(x, 3.7, z);
  world.add(light);
  torchLights.push({ light, flame, base: 60 });
}
torch(-6, -14); torch(6, -14); torch(-8, -2); torch(8, -2);
torch(-11, 10); torch(11, 10); torch(-14, 22); torch(14, 22);
torch(0, 6); torch(0, 26); torch(-18, -20); torch(18, -20);
// bonfire
const bonfirePos = new THREE.Vector3(0, 0, -18);
{
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.5, 0.5, 10), mat.stone);
  bowl.position.copy(bonfirePos).setY(0.25);
  bowl.castShadow = true;
  world.add(bowl);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.5, 10), new THREE.MeshBasicMaterial({ color: 0xffb14d, transparent: true, opacity: 0.92 }));
  flame.position.copy(bonfirePos).setY(1.25);
  world.add(flame);
  const light = new THREE.PointLight(0xffa040, 85, 20, 1.9);
  light.position.copy(bonfirePos).setY(2);
  world.add(light);
  torchLights.push({ light, flame, base: 85 });
}
// fog gate
const gate = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 8),
  new THREE.MeshBasicMaterial({ color: 0x0c0e1c, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
);
gate.position.set(0, 4, 4);
world.add(gate);
// embers
const emberCount = 260;
const emberGeo = new THREE.BufferGeometry();
const emberPos = new Float32Array(emberCount * 3);
const emberVel = new Float32Array(emberCount);
for (let i = 0; i < emberCount; i++) {
  emberPos[i * 3] = rng(-50, 50);
  emberPos[i * 3 + 1] = rng(0, 15);
  emberPos[i * 3 + 2] = rng(-50, 50);
  emberVel[i] = rng(0.25, 1.1);
}
emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
scene.add(new THREE.Points(emberGeo, new THREE.PointsMaterial({
  color: 0xff8a3c, size: 0.14, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false,
})));

/* ============================== EVENT QUEUE ============================== */
const events = [];
function later(sec, fn) { events.push({ t: sec, fn }); }
function tickEvents(dt) {
  for (let i = events.length - 1; i >= 0; i--) {
    events[i].t -= dt;
    if (events[i].t <= 0) {
      const e = events.splice(i, 1)[0];
      try { e.fn(); } catch (err) { console.error(err); }
    }
  }
}

/* ============================== SPARKS / DUST ============================== */
const fx = [];
const sparkGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
function spawnSparks(pos, color = 0xffaa44, n = 8) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.position.copy(pos);
    scene.add(m);
    fx.push({ mesh: m, vel: new THREE.Vector3(rng(-3, 3), rng(1.5, 5), rng(-3, 3)), t: 0, max: 0.5 });
  }
}
function spawnDust(pos) {
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0x8a8072, transparent: true }));
    m.position.copy(pos).add(new THREE.Vector3(rng(-0.6, 0.6), 0.1, rng(-0.6, 0.6)));
    m.scale.setScalar(1.8);
    scene.add(m);
    fx.push({ mesh: m, vel: new THREE.Vector3(rng(-1, 1), rng(0.6, 1.8), rng(-1, 1)), t: 0, max: 0.7 });
  }
}
function tickFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const p = fx[i];
    p.t += dt;
    p.vel.y -= 9 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.material.opacity = 1 - p.t / p.max;
    if (p.t >= p.max) {
      scene.remove(p.mesh);
      p.mesh.material.dispose();
      fx.splice(i, 1);
    }
  }
}

/* ============================== CHARACTER RIG ============================== */
function buildRig({ scale = 1, dark = 0x44484f, cape = 0x5a1f1f, eye = 0, crown = false, big = false } = {}) {
  const group = new THREE.Group();
  const visual = new THREE.Group();
  group.add(visual);

  const armor = new THREE.MeshStandardMaterial({ color: dark, roughness: 0.55, metalness: 0.65 });
  const skin = new THREE.MeshStandardMaterial({ color: 0x8a7260, roughness: 0.8 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x9aa6b6, roughness: 0.35, metalness: 0.9, emissive: 0x000000 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.95, 6, 12), armor);
  torso.position.y = 1.12;
  torso.castShadow = true;
  visual.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 14), skin);
  head.position.y = 1.92;
  head.castShadow = true;
  visual.add(head);
  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.28, 10), armor);
  helm.position.y = 2.06;
  helm.castShadow = true;
  visual.add(helm);

  if (crown) {
    const cr = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.26, 0.3, 8),
      new THREE.MeshStandardMaterial({ color: 0xb0781e, roughness: 0.4, metalness: 0.9, emissive: 0x442200, emissiveIntensity: 0.7 })
    );
    cr.position.y = 2.32;
    visual.add(cr);
  }

  // legs (hip pivots)
  const mkLeg = (s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.2, 0.95, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.62, 4, 8), armor);
    leg.position.y = -0.45;
    leg.castShadow = true;
    pivot.add(leg);
    visual.add(pivot);
    return pivot;
  };
  const legL = mkLeg(-1);
  const legR = mkLeg(1);

  // arms (shoulder pivots)
  const mkArm = (s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.55, 1.52, 0);
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), armor);
    sh.castShadow = true;
    pivot.add(sh);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.55, 4, 8), armor);
    arm.position.y = -0.38;
    arm.castShadow = true;
    pivot.add(arm);
    visual.add(pivot);
    return pivot;
  };
  const armL = mkArm(-1);
  const armR = mkArm(1);

  // weapon in right hand
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 6), mat.wood);
  grip.position.set(0, -0.72, 0.12);
  grip.rotation.x = 1.15;
  armR.add(grip);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(big ? 0.16 : 0.11, big ? 1.6 : 1.25, big ? 0.34 : 0.26), bladeMat);
  blade.position.set(0, big ? -1.05 : -0.82, big ? 0.52 : 0.42);
  blade.rotation.x = 1.15;
  blade.castShadow = true;
  armR.add(blade);

  // cape
  const capeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 1.15),
    new THREE.MeshStandardMaterial({ color: cape, roughness: 0.95, side: THREE.DoubleSide })
  );
  capeMesh.position.set(0, 1.32, -0.33);
  capeMesh.rotation.x = 0.12;
  visual.add(capeMesh);

  if (eye) {
    [-1, 1].forEach((s) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshBasicMaterial({ color: eye }));
      e.position.set(s * 0.1, 1.93, 0.25);
      visual.add(e);
    });
  }

  group.scale.setScalar(scale);
  return { group, visual, torso, head, legL, legR, armL, armR, blade, bladeMat, capeMesh };
}

/* ---- animation ---- */
function setAnim(e, state, dur = 0) {
  // no-op when already in this state so locomotion cycles can advance;
  // attack/windup always restart (combo chains re-trigger them).
  if (e.anim.state === state && state !== "attack" && state !== "windup") return;
  e.anim.state = state;
  e.anim.t = 0;
  e.anim.dur = dur;
}
function swingAnim(kit, kind, k) {
  const armR = kit.armR, v = kit.visual;
  if (kind === "swingR") {
    const w = Math.min(k / 0.32, 1);
    const sw = k < 0.32 ? 0 : Math.min((k - 0.32) / 0.28, 1);
    armR.rotation.z = -1.35 + sw * 2.6;
    armR.rotation.x = -0.4 - w * 0.5 + sw * 0.4;
    v.rotation.y = -0.35 + sw * 0.75;
  } else if (kind === "swingO") {
    const w = Math.min(k / 0.36, 1);
    const sw = k < 0.36 ? 0 : Math.min((k - 0.36) / 0.26, 1);
    armR.rotation.x = -0.5 - w * 1.9 + sw * 2.6;
    armR.rotation.z = -0.2;
    v.rotation.x = sw * 0.18;
  } else if (kind === "thrust") {
    const sw = k < 0.3 ? 0 : Math.min((k - 0.3) / 0.22, 1);
    armR.rotation.x = -1.1 + sw * 1.15;
    armR.rotation.z = 0;
  } else if (kind === "heavyO") {
    const w = Math.min(k / 0.45, 1);
    const sw = k < 0.45 ? 0 : Math.min((k - 0.45) / 0.25, 1);
    armR.rotation.x = -0.4 - w * 2.3 + sw * 3.0;
    armR.rotation.z = -0.35 + sw * 0.35;
    v.rotation.x = sw * 0.25;
  }
}
function updateAnim(e, dt) {
  const a = e.anim;
  const kit = e.kit;
  const v = kit.visual;
  a.t += dt;
  switch (a.state) {
    case "idle": {
      v.position.y = Math.sin(a.t * 2.1) * 0.035;
      v.rotation.x *= 0.88; v.rotation.y *= 0.88;
      kit.legL.rotation.x = Math.sin(a.t * 1.1) * 0.05;
      kit.legR.rotation.x = -Math.sin(a.t * 1.1) * 0.05;
      kit.armL.rotation.x = Math.sin(a.t * 1.3) * 0.08 - 0.1;
      kit.armR.rotation.x = -Math.sin(a.t * 1.3) * 0.08 - 0.12;
      kit.armR.rotation.z *= 0.88;
      break;
    }
    case "run": {
      const speed = e.moveSpeed || 0;
      const freq = 5.5 + speed * 0.85;
      const amp = Math.min(0.42 + speed * 0.085, 1.05);
      const s = Math.sin(a.t * freq);
      kit.legL.rotation.x = s * amp;
      kit.legR.rotation.x = -s * amp;
      kit.armL.rotation.x = -s * amp * 0.65;
      kit.armR.rotation.x = s * amp * 0.5;
      kit.armR.rotation.z *= 0.85;
      v.position.y = Math.abs(Math.sin(a.t * freq)) * 0.065;
      v.rotation.x = speed > 6.5 ? 0.16 : 0.07;
      v.rotation.y *= 0.85;
      break;
    }
    case "attack": {
      swingAnim(kit, a.kind, Math.min(a.t / a.dur, 1));
      if (a.t >= a.dur) {
        a.state = "idle"; a.weaponBusy = false;
        v.rotation.x = 0; v.rotation.y = 0;
      }
      break;
    }
    case "roll": {
      v.rotation.x = -Math.PI * 2 * Math.min(a.t / 0.42, 1);
      kit.legL.rotation.x = 0.85; kit.legR.rotation.x = 0.85;
      kit.armL.rotation.x = 0.5; kit.armR.rotation.x = 0.5;
      if (a.t >= 0.42) { a.state = "idle"; v.rotation.x = 0; }
      break;
    }
    case "air": {
      kit.legL.rotation.x = 0.55; kit.legR.rotation.x = -0.38;
      kit.armL.rotation.x = -0.75;
      break;
    }
    case "hit": {
      v.rotation.x = -Math.sin(Math.min(a.t / 0.32, 1) * Math.PI) * 0.3;
      if (a.t >= 0.32) { a.state = "idle"; v.rotation.x = 0; }
      break;
    }
    case "death": {
      v.rotation.x = -Math.PI / 2 * Math.min(a.t / 0.85, 1);
      break;
    }
    case "windup": {
      kit.armR.rotation.x = -1.6 - a.t * 1.2;
      kit.armR.rotation.z = -0.5;
      kit.bladeMat.emissive.setHex(0xff4400);
      kit.bladeMat.emissiveIntensity = 0.4 + Math.sin(a.t * 18) * 0.25 + a.t * 0.8;
      break;
    }
    default:
      a.state = "idle";
  }
  // cape sway
  kit.capeMesh.rotation.x = 0.12 + Math.sin(a.t * 3) * 0.05;
}

/* ============================== PLAYER ============================== */
const playerKit = buildRig();
const player = {
  kit: playerKit,
  mesh: playerKit.group,
  anim: { state: "idle", t: 0, dur: 0, kind: "", weaponBusy: false, combo: 0, queued: false },
  pos: new THREE.Vector3(0, 0, -17),
  vy: 0, onGround: true,
  moveSpeed: 0,
  hp: 300, hpMax: 300,
  stam: 100, stamMax: 100,
  echoes: 0, level: 1, str: 0, end: 0, vit: 0,
  flasks: 3, flasksMax: 3,
  attackCd: 0, rolling: 0, rollDir: new THREE.Vector3(),
  iframes: 0, stamDelay: 0, stepAcc: 0,
  facing: 0, alive: true,
};
player.mesh.position.copy(player.pos);
scene.add(player.mesh);
const dmgOf = (base) => base * (1 + player.str * 0.06);

const ATTACKS = {
  light0: { dur: 0.52, cost: 18, dmg: 28, range: 3.3, arc: 0.5, hitAt: 0.2, kind: "swingR" },
  light1: { dur: 0.56, cost: 18, dmg: 31, range: 3.4, arc: 0.5, hitAt: 0.24, kind: "swingO" },
  light2: { dur: 0.62, cost: 20, dmg: 38, range: 3.9, arc: 0.35, hitAt: 0.28, kind: "thrust" },
  heavy: { dur: 0.88, cost: 34, dmg: 54, range: 4.2, arc: 0.35, hitAt: 0.42, kind: "heavyO" },
  jumpAtk: { dur: 0.75, cost: 30, dmg: 48, range: 3.8, arc: 0.4, hitAt: 0.3, kind: "heavyO" },
};

function playerAttack(kind) {
  if (game.state !== "PLAYING" || player.rolling > 0 || player.hp <= 0) return;
  const A = ATTACKS[kind];
  if (player.attackCd > 0) {
    if (kind.startsWith("light") && player.anim.state === "attack" && player.anim.t > player.anim.dur * 0.42) {
      player.anim.queued = true;
    }
    return;
  }
  if (player.stam < A.cost) { AudioSys.back(); return; }
  player.stam -= A.cost;
  player.stamDelay = 0.75;
  player.attackCd = A.dur * 0.72;
  player.anim.weaponBusy = true;
  player.anim.queued = false;
  if (kind.startsWith("light")) player.anim.combo = (parseInt(kind.slice(5), 10) + 1) % 3;
  setAnim(player, "attack", A.dur);
  player.anim.kind = A.kind;
  AudioSys.swing(kind === "heavy" || kind === "jumpAtk");
  if (kind === "jumpAtk") player.vy = -16;
  later(A.hitAt, () => {
    meleeHit(player.pos, player.facing, A.range, A.arc, dmgOf(A.dmg), kind === "heavy" || kind === "jumpAtk");
  });
  later(A.dur * 0.72, () => {
    if (player.anim.queued && player.anim.state !== "roll") {
      player.anim.queued = false;
      player.attackCd = 0;
      playerAttack("light" + player.anim.combo);
    }
  });
}

function meleeHit(pos, facing, range, arc, dmg, heavy) {
  const fwd = new THREE.Vector3(Math.sin(facing), 0, Math.cos(facing));
  let hitSomething = false;
  const tryHit = (ent, isBoss) => {
    if (ent.dead) return;
    const v = ent.pos.clone().sub(pos); v.y = 0;
    const d = v.length();
    if (d > range + (isBoss ? ent.radius || 1.6 : 0)) return;
    if (d > 0.01 && fwd.dot(v.normalize()) < arc) return;
    hitSomething = true;
    if (isBoss) damageBoss(ent, dmg, heavy);
    else damageEnemy(ent, dmg, heavy);
  };
  enemies.forEach((en) => { if (en.state !== "dead") tryHit(en, false); });
  Object.values(bosses).forEach((b) => { if (b.active && !b.dead) tryHit(b, true); });
  if (hitSomething) { AudioSys.hit(); spawnSparks(pos.clone().add(fwd.multiplyScalar(1.6)).setY(1.2)); }
}

function damageEnemy(en, dmg, heavy) {
  en.hp -= dmg;
  en.hitFlash = 0.18;
  if (heavy) { en.state = "recover"; en.t = 0.9; }
  else if (en.state !== "attack" && en.state !== "windup") { en.state = "hit"; setAnim(en, "hit"); }
  if (en.hp <= 0 && en.state !== "dead") {
    en.state = "dead";
    setAnim(en, "death");
    game.kills++;
    gainEchoes(en.echoes || 40);
    AudioSys.clash();
  }
}

function damageBoss(b, dmg, heavy) {
  if (b.dead) return;
  b.hp -= dmg;
  b.hitFlash = 0.15;
  AudioSys.bossHit();
  spawnSparks(b.pos.clone().setY(2 * (b.scale || 1)), 0xff7722, 10);
  if (heavy) b.stagger = Math.min((b.stagger || 0) + 0.5, 1.2);
  if (b.hp <= 0) {
    b.hp = 0;
    b.dead = true;
    b.active = false;
    setAnim(b, "death");
    AudioSys.setBossMusic(false);
    gainEchoes(b.echoes);
    game.kills++;
    if (b.name.includes("ASH KING")) {
      gate.visible = false;
      AudioSys.victory();
      writeSave();
      later(1.4, () => {
        if (game.state !== "PLAYING") return;
        $("victoryStats").innerHTML =
          `Ash King defeated in <b>${Math.floor(game.playTime - game.startedAt)}s</b> · deaths: <b>${game.deaths}</b> · level: <b>${player.level}</b>`;
        setState("VICTORY");
        releasePointer();
      });
    } else {
      AudioSys.victory();
      writeSave();
      later(1.2, () => { if (game.state === "PLAYING") gainEchoes(0); });
    }
    uiBossHidden();
  } else if (b.phase === 1 && b.hp < b.hpMax * 0.5) {
    b.phase = 2;
    $("bossName").textContent = b.name + " · THE FLAME AWAKENS";
    AudioSys.roar();
    game.shake = 0.8;
  }
}

function damagePlayer(dmg, fromPos) {
  if (player.iframes > 0 || player.hp <= 0 || game.state !== "PLAYING") return;
  player.hp -= dmg;
  game.shake = 0.45;
  AudioSys.hurt();
  if (player.anim.state !== "attack") setAnim(player, "hit");
  $("flash").style.opacity = "1";
  setTimeout(() => ($("flash").style.opacity = "0"), 120);
  spawnSparks(player.pos.clone().setY(1.3), 0xff3322, 6);
  if (fromPos) {
    const kb = player.pos.clone().sub(fromPos).setY(0).normalize().multiplyScalar(0.9);
    player.pos.add(kb);
  }
  if (player.hp <= 0) {
    player.hp = 0;
    game.deaths++;
    setAnim(player, "death");
    AudioSys.death();
    setState("DEAD");
    releasePointer();
    AudioSys.setBossMusic(false);
    uiBossHidden();
  }
}

function gainEchoes(n) {
  player.echoes += n;
  $("echoVal").textContent = player.echoes;
}

/* ============================== ENEMIES ============================== */
const enemies = [];
function spawnKnight(x, z, patA, patB, echoes = 40) {
  const kit = buildRig({ dark: 0x3a352e, cape: 0x2c2018, eye: 0xff3322 });
  kit.group.position.set(x, 0, z);
  scene.add(kit.group);
  enemies.push({
    kit, mesh: kit.group,
    anim: { state: "idle", t: 0, dur: 0, kind: "", weaponBusy: false },
    pos: new THREE.Vector3(x, 0, z),
    moveSpeed: 0,
    hp: 130, hpMax: 130,
    state: "patrol", t: 0,
    patA: new THREE.Vector3(patA[0], 0, patA[1]),
    patB: new THREE.Vector3(patB[0], 0, patB[1]),
    hitFlash: 0, dead: false, echoes, type: "knight",
  });
}
function spawnArcher(x, z) {
  const kit = buildRig({ dark: 0x2e3428, cape: 0x1e2418, eye: 0x66ff88 });
  kit.group.position.set(x, 0, z);
  scene.add(kit.group);
  enemies.push({
    kit, mesh: kit.group,
    anim: { state: "idle", t: 0, dur: 0, kind: "", weaponBusy: false },
    pos: new THREE.Vector3(x, 0, z),
    moveSpeed: 0,
    hp: 90, hpMax: 90,
    state: "patrol", t: 0,
    patA: new THREE.Vector3(x, 0, z), patB: new THREE.Vector3(x + 3, 0, z),
    hitFlash: 0, dead: false, echoes: 55, type: "archer", shootCd: 2,
  });
}
spawnKnight(-14, -6, [-14, -6], [-8, 2]);
spawnKnight(14, -6, [14, -6], [8, 2]);
spawnKnight(0, 8, [-6, 8], [6, 8]);
spawnArcher(-16, 12);

// projectiles
const projectiles = [];
function shootArrow(from, dir) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x77ff99 })
  );
  m.position.copy(from).setY(1.4);
  scene.add(m);
  projectiles.push({ mesh: m, vel: dir.normalize().multiplyScalar(11), t: 0 });
}
function tickProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.t += dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    const d = p.mesh.position.distanceTo(player.pos.clone().setY(1.2));
    if (d < 1.0) {
      damagePlayer(22, p.mesh.position);
      spawnSparks(p.mesh.position, 0x77ff99, 5);
      scene.remove(p.mesh);
      projectiles.splice(i, 1);
    } else if (p.t > 6 || p.mesh.position.y < 0) {
      scene.remove(p.mesh);
      projectiles.splice(i, 1);
    }
  }
}

function updateEnemy(en, dt) {
  if (en.dead) {
    en.anim.t += dt;
    return;
  }
  updateAnim(en, dt);
  const toP = player.pos.clone().sub(en.pos).setY(0);
  const dist = toP.length();

  if (en.state === "hit") {
    if (en.anim.state !== "hit") en.state = "chase";
  } else if (en.state === "patrol") {
    en.t += dt;
    const target = Math.floor(en.t / 6) % 2 === 0 ? en.patA : en.patB;
    const toT = target.clone().sub(en.pos).setY(0);
    if (toT.length() > 0.6) {
      en.moveSpeed = 1.5;
      en.pos.add(toT.normalize().multiplyScalar(dt * 1.5));
      en.mesh.rotation.y = Math.atan2(toT.x, toT.z);
      if (en.anim.state !== "attack") setAnim(en, "run");
    } else {
      en.moveSpeed = 0;
      if (en.anim.state !== "attack") setAnim(en, "idle");
    }
    if (dist < 18) en.state = "chase";
  } else if (en.state === "chase") {
    en.mesh.rotation.y = Math.atan2(toP.x, toP.z);
    if (en.type === "archer") {
      if (dist < 8) {
        // back away
        en.moveSpeed = 3;
        en.pos.add(toP.normalize().multiplyScalar(-dt * 3));
        setAnim(en, "run");
      } else if (dist > 17) {
        en.moveSpeed = 3;
        en.pos.add(toP.normalize().multiplyScalar(dt * 3));
        setAnim(en, "run");
      } else {
        en.moveSpeed = 0;
        setAnim(en, "idle");
        en.shootCd -= dt;
        if (en.shootCd <= 0) {
          en.shootCd = 3.2;
          shootArrow(en.pos, toP.clone().setY(0.1));
          AudioSys.swing(false);
        }
      }
      if (dist > 30) en.state = "patrol";
      en.mesh.position.copy(en.pos);
      return;
    }
    if (dist > 2.7) {
      en.moveSpeed = 3.7;
      en.pos.add(toP.normalize().multiplyScalar(dt * 3.7));
      setAnim(en, "run");
    } else {
      en.moveSpeed = 0;
      en.state = "windup"; en.t = 0;
      setAnim(en, "windup");
    }
    if (dist > 28) en.state = "patrol";
  } else if (en.state === "windup") {
    en.t += dt;
    en.mesh.rotation.y = Math.atan2(toP.x, toP.z);
    if (en.t > 0.68) {
      en.state = "attack"; en.t = 0;
      setAnim(en, "attack", 0.4);
      en.anim.kind = "swingR";
      AudioSys.swing(false);
      later(0.16, () => {
        if (en.dead) return;
        const v = player.pos.clone().sub(en.pos).setY(0);
        const fwd = new THREE.Vector3(Math.sin(en.mesh.rotation.y), 0, Math.cos(en.mesh.rotation.y));
        if (v.length() < 3.5 && fwd.dot(v.clone().normalize()) > 0.3) damagePlayer(26, en.pos);
      });
    }
  } else if (en.state === "attack") {
    if (en.anim.state !== "attack") { en.state = "recover"; en.t = 0; }
  } else if (en.state === "recover") {
    en.t += dt;
    if (en.t > 0.8) { en.state = "chase"; en.t = 0; }
  }
  en.mesh.position.copy(en.pos);
}

/* ============================== BOSSES ============================== */
function makeBoss(cfg) {
  const kit = buildRig({ scale: cfg.scale, dark: cfg.dark, cape: cfg.cape, eye: cfg.eye, crown: cfg.crown, big: true });
  kit.group.position.set(cfg.pos[0], 0, cfg.pos[2]);
  scene.add(kit.group);
  const glow = new THREE.PointLight(0xff6a1a, 45, 14, 2);
  glow.position.set(0, 2.6, 1.2);
  kit.group.add(glow);
  return {
    kit, mesh: kit.group,
    anim: { state: "idle", t: 0, dur: 0, kind: "", weaponBusy: false },
    pos: new THREE.Vector3(cfg.pos[0], 0, cfg.pos[2]),
    home: new THREE.Vector3(cfg.pos[0], 0, cfg.pos[2]),
    moveSpeed: 0, radius: 1.8,
    hp: cfg.hp, hpMax: cfg.hp, name: cfg.name,
    active: false, dead: false, state: "idle", t: 0, cd: 2,
    phase: 1, stagger: 0, hitFlash: 0,
    scale: cfg.scale, echoes: cfg.echoes,
    arena: cfg.arena, // [cx, cz, r]
    _strike: null, strikeDone: false, attackName: "", teleDur: 0,
    dashDir: new THREE.Vector3(),
  };
}
const bosses = {
  warden: makeBoss({
    name: "GRAVE WARDEN", pos: [0, 0, 1], hp: 520, scale: 1.55,
    dark: 0x2b2b30, cape: 0x23232e, eye: 0x66ccff, crown: false, echoes: 500, arena: [0, 0, 14],
  }),
  king: makeBoss({
    name: "ASH KING · LORD OF CINDERS", pos: [0, 0, 22], hp: 1700, scale: 2.65,
    dark: 0x1c1a1c, cape: 0x300d08, eye: 0xff7722, crown: true, echoes: 1400, arena: [0, 16, 17],
  }),
};

const teleRing = new THREE.Mesh(
  new THREE.RingGeometry(0.92, 1, 40),
  new THREE.MeshBasicMaterial({ color: 0xff5522, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
);
teleRing.rotation.x = -Math.PI / 2;
teleRing.visible = false;
scene.add(teleRing);

function bossAttack(b, name, telegraph, strikeFn) {
  b.state = "telegraph";
  b.attackName = name;
  b.teleDur = telegraph;
  b.t = 0;
  b.strikeDone = false;
  b._strike = strikeFn;
  setAnim(b, "windup");
}

function bossMelee(b, dmg, range, arcCos) {
  const v = player.pos.clone().sub(b.pos).setY(0);
  const d = v.length();
  const fwd = new THREE.Vector3(Math.sin(b.mesh.rotation.y), 0, Math.cos(b.mesh.rotation.y));
  if (d < range && fwd.dot(v.clone().normalize()) > arcCos) damagePlayer(dmg, b.pos);
}

function spawnAoe(pos, radius, dmg, color = 0xff7733) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1, 48),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.copy(pos).setY(0.15);
  ring.scale.setScalar(0.2);
  scene.add(ring);
  let t = 0;
  const grow = () => {
    t += 0.033;
    ring.scale.setScalar(Math.min(t * radius * 1.6, radius));
    ring.material.opacity = 0.75 * (1 - t * 1.35);
    if (t < 0.74) requestAnimationFrame(grow);
    else { scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); }
  };
  requestAnimationFrame(grow);
  later(0.26, () => {
    if (dmg > 0 && player.pos.distanceTo(pos) < radius * 0.85) damagePlayer(dmg, pos);
  });
}

function updateBoss(b, dt) {
  b.mesh.position.copy(b.pos);
  if (b.dead) { updateAnim(b, dt); return; }
  if (!b.active) return;

  const spd = b.phase === 2 ? 1.28 : 1;
  const toP = player.pos.clone().sub(b.pos).setY(0);
  const dist = toP.length();
  const desiredYaw = Math.atan2(toP.x, toP.z);
  let dy = desiredYaw - b.mesh.rotation.y;
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  b.mesh.rotation.y += dy * Math.min(1, dt * 4);

  if (b.stagger > 0) {
    b.stagger -= dt;
    b.mesh.position.y = Math.abs(Math.sin(b.stagger * 20)) * 0.08;
    return;
  }

  if (b.state === "idle") {
    updateAnim(b, dt);
    b.cd -= dt * spd;
    if (b.cd <= 0 && dist < 26) {
      const r = Math.random();
      if (dist > 10) {
        if (b.phase === 2 && r < 0.45) {
          bossAttack(b, "leap", 1.0, () => {
            b.pos.copy(player.pos).add(toP.normalize().multiplyScalar(2.2));
            spawnAoe(b.pos, 7, 60);
            game.shake = 0.9;
            AudioSys.stomp();
          });
        } else {
          bossAttack(b, "charge", 0.6, null);
          b.dashDir.copy(toP).normalize();
        }
      } else if (r < 0.38) {
        bossAttack(b, "slam", 0.85, () => {
          setAnim(b, "attack", 0.5);
          b.anim.kind = "heavyO";
          if (dist < 6.5) damagePlayer(b.name.includes("KING") ? 55 : 38, b.pos);
          spawnAoe(b.pos.clone().add(toP.clone().normalize().multiplyScalar(2)), 5.5, 0);
          game.shake = 0.8;
          AudioSys.stomp();
        });
      } else if (r < 0.72) {
        bossAttack(b, "sweep", 0.55, () => {
          setAnim(b, "attack", 0.45);
          b.anim.kind = "swingR";
          AudioSys.swing(true);
          bossMelee(b, b.phase === 2 ? 46 : 36, 8.5, 0.15);
        });
      } else if (b.phase === 2) {
        bossAttack(b, "triple", 0.5, () => {
          setAnim(b, "attack", 0.4);
          b.anim.kind = "swingO";
          AudioSys.swing(true);
          bossMelee(b, 34, 8.5, 0.15);
          later(0.33, () => { if (!b.dead && b.active) { AudioSys.swing(true); bossMelee(b, 34, 8.5, 0.15); } });
          later(0.66, () => { if (!b.dead && b.active) { AudioSys.swing(true); bossMelee(b, 38, 8.5, 0.15); } });
        });
      } else {
        bossAttack(b, "sweep", 0.55, () => {
          setAnim(b, "attack", 0.45);
          b.anim.kind = "swingR";
          AudioSys.swing(true);
          bossMelee(b, 36, 8.5, 0.15);
        });
      }
    } else if (dist > 7) {
      b.moveSpeed = 2.6 * spd;
      b.pos.add(toP.normalize().multiplyScalar(dt * 2.6 * spd));
      setAnim(b, "run");
    } else {
      b.moveSpeed = 0;
      setAnim(b, "idle");
    }
  } else if (b.state === "telegraph") {
    b.t += dt;
    updateAnim(b, dt);
    teleRing.visible = true;
    teleRing.position.copy(b.pos).setY(0.12);
    teleRing.scale.setScalar(b.attackName === "leap" ? 7 : 4.6);
    if (b.attackName === "charge") b.pos.add(toP.normalize().multiplyScalar(-dt * 1.4));
    if (b.t >= b.teleDur) {
      teleRing.visible = false;
      b.state = "strike";
      b.t = 0;
    }
  } else if (b.state === "strike") {
    b.t += dt;
    updateAnim(b, dt);
    if (b.attackName === "charge") {
      b.pos.add(b.dashDir.clone().multiplyScalar(dt * 16 * spd));
      if (!b.strikeDone && player.pos.distanceTo(b.pos) < 4.4) {
        b.strikeDone = true;
        damagePlayer(b.name.includes("KING") ? 45 : 32, b.pos);
      }
      if (b.t > 0.62) { b.state = "recover"; b.t = 0; }
    } else {
      if (!b.strikeDone && b.t > 0.1) {
        b.strikeDone = true;
        if (b._strike) b._strike();
      }
      if (b.t > 0.55) { b.state = "recover"; b.t = 0; }
    }
  } else if (b.state === "recover") {
    b.t += dt;
    updateAnim(b, dt);
    b.kit.bladeMat.emissiveIntensity = Math.max(0, b.kit.bladeMat.emissiveIntensity - dt * 2);
    if (b.t > (b.phase === 2 ? 0.7 : 1.0)) {
      b.state = "idle";
      b.cd = b.phase === 2 ? rng(0.7, 1.4) : rng(1.1, 2.1);
    }
  }
  // keep in arena
  const fromA = b.pos.clone().sub(new THREE.Vector3(b.arena[0], 0, b.arena[1])).setY(0);
  if (fromA.length() > b.arena[2]) {
    fromA.setLength(b.arena[2]);
    b.pos.x = b.arena[0] + fromA.x;
    b.pos.z = b.arena[1] + fromA.z;
  }
  b.mesh.position.copy(b.pos);
}

function uiBossHidden() {
  const anyActive = Object.values(bosses).some((b) => b.active && !b.dead);
  if (!anyActive) $("bossbar").classList.add("hidden");
}

function startBossIntro(b) {
  if (b.active || b.dead) return;
  game.state = "CINEMATIC";
  game.cinT = 0;
  game.cinBoss = b;
  $("biName").textContent = b.name.split(" · ")[0];
  $("biTitle").textContent = b.name.includes("KING") ? "LORD OF CINDERS" : "KEEPER OF THE GATE";
  show("bossIntro");
  AudioSys.roar();
  game.shake = 0.6;
  later(2.6, () => {
    hide("bossIntro");
    if (game.state !== "CINEMATIC") return;
    game.state = "PLAYING";
    b.active = true;
    b.cd = 1.5;
    $("bossName").textContent = b.name;
    $("bossbar").classList.remove("hidden");
    AudioSys.setBossMusic(true);
    lockPointer();
  });
}

/* ============================== INPUT ============================== */
const keys = new Set();
let mouseDx = 0, mouseDy = 0, pointerLocked = false;
let camYaw = 0, camPitch = -0.18;
let lockTarget = null;
let lockMarker = null;

const isTouch = navigator.maxTouchPoints > 0 || "ontouchstart" in window;
let lastTouchTs = 0;
const touchJoy = { x: 0, y: 0, id: null };
const touchLook = { id: null, x: 0, y: 0 };

function lockPointer() {
  if (isTouch) return;
  try { renderer.domElement.requestPointerLock(); } catch { /* ignore */ }
}
function releasePointer() {
  try { document.exitPointerLock(); } catch { /* ignore */ }
}

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  if (game.state === "PLAYING") {
    if (e.code === "KeyQ") toggleLock();
    if (e.code === "KeyF") useFlask();
    if (e.code === "KeyE") interact();
    if (e.code === "KeyJ") tryJump();
  }
  if (e.code === "Escape") {
    if (game.state === "PLAYING") setState("PAUSED"), releasePointer();
    else if (game.state === "PAUSED") setState("PLAYING"), lockPointer();
    else if (game.state === "SETTINGS" || game.state === "LOAD") backFromSub();
  }
  if (e.code === "Space") e.preventDefault();
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
renderer.domElement.addEventListener("click", () => {
  if (game.state === "PLAYING" && !pointerLocked) lockPointer();
});
document.addEventListener("pointerlockchange", () => {
  pointerLocked = document.pointerLockElement === renderer.domElement;
});
window.addEventListener("mousemove", (e) => {
  if (!pointerLocked) return;
  mouseDx += e.movementX; mouseDy += e.movementY;
});
window.addEventListener("mousedown", (e) => {
  if (game.state !== "PLAYING" || !pointerLocked) return;
  if (Date.now() - lastTouchTs < 700) return;
  if (e.button === 0) playerAttack("light" + player.anim.combo);
  if (e.button === 2) playerAttack("heavy");
});
window.addEventListener("contextmenu", (e) => e.preventDefault());

function moveDir() {
  const fwd = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
  const right = new THREE.Vector3(-Math.cos(camYaw), 0, Math.sin(camYaw));
  const d = new THREE.Vector3();
  if (keys.has("KeyW") || keys.has("ArrowUp")) d.add(fwd);
  if (keys.has("KeyS") || keys.has("ArrowDown")) d.sub(fwd);
  if (keys.has("KeyD") || keys.has("ArrowRight")) d.add(right);
  if (keys.has("KeyA") || keys.has("ArrowLeft")) d.sub(right);
  if (touchJoy.x !== 0 || touchJoy.y !== 0) {
    d.add(fwd.clone().multiplyScalar(-touchJoy.y));
    d.add(right.clone().multiplyScalar(touchJoy.x));
  }
  return d;
}

/* ============================== PLAYER ACTIONS ============================== */
function tryRoll() {
  if (game.state !== "PLAYING" || player.rolling > 0 || player.stam < 24 || player.attackCd > 0.15 || !player.onGround) return;
  player.stam -= 24;
  player.stamDelay = 0.75;
  player.rolling = 0.42;
  player.iframes = 0.34;
  const dir = moveDir();
  if (dir.lengthSq() < 0.01) dir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
  player.rollDir.copy(dir).normalize();
  setAnim(player, "roll");
  AudioSys.roll();
}
function tryJump() {
  if (game.state !== "PLAYING" || !player.onGround || player.rolling > 0 || player.stam < 15) return;
  player.stam -= 15;
  player.stamDelay = 0.6;
  player.vy = 8.6;
  player.onGround = false;
  setAnim(player, "air");
  AudioSys.jump();
}
function useFlask() {
  if (player.flasks <= 0 || player.hp <= 0 || player.hp >= player.hpMax) return;
  player.flasks--;
  player.hp = Math.min(player.hpMax, player.hp + player.hpMax * 0.55);
  AudioSys.heal();
}
function interact() {
  if (player.pos.distanceTo(bonfirePos) < 3.4) {
    setState("LEVELUP");
    releasePointer();
    refreshLevelUI();
    AudioSys.levelup();
    player.hp = player.hpMax;
    player.flasks = player.flasksMax;
    writeSave();
    enemies.forEach((en, i) => {
      if (en.dead) {
        en.dead = false; en.state = "patrol"; en.hp = en.hpMax;
        setAnim(en, "idle");
        en.mesh.rotation.set(0, 0, 0);
        const spots = [[-14, -6], [14, -6], [0, 8], [-16, 12]];
        en.pos.set(spots[i][0], 0, spots[i][1]);
        en.mesh.position.copy(en.pos);
      }
    });
  }
}
function toggleLock() {
  if (lockTarget) { lockTarget = null; return; }
  let best = null, bestD = 42;
  const consider = (pos, name, ref) => {
    const d = pos.distanceTo(player.pos);
    const to = pos.clone().sub(player.pos);
    const fwd = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
    if (d < bestD && fwd.dot(to.normalize()) > -0.15) { bestD = d; best = { pos, name, ref }; }
  };
  enemies.forEach((en) => { if (!en.dead) consider(en.pos, en.type === "archer" ? "ASHEN ARCHER" : "ASHEN KNIGHT", en); });
  Object.values(bosses).forEach((b) => { if (b.active && !b.dead) consider(b.pos, b.name.split(" · ")[0], b); });
  lockTarget = best;
}

/* ============================== GAME STATE / UI ============================== */
const game = {
  state: "MENU", // MENU | SETTINGS | LOAD | INTRO | PLAYING | PAUSED | CINEMATIC | DEAD | VICTORY | LEVELUP
  settingsFrom: "MENU",
  time: 0, playTime: 0, startedAt: 0, deaths: 0, kills: 0, shake: 0,
  cinT: 0, cinBoss: null,
};

function setState(s) {
  const prev = game.state;
  game.state = s;
  ["menu", "settings", "loadScreen", "intro", "pause", "died", "victory", "levelup"].forEach(hide);
  if (s === "MENU") show("menu");
  if (s === "SETTINGS") show("settings");
  if (s === "LOAD") show("loadScreen");
  if (s === "INTRO") show("intro");
  if (s === "PAUSED") show("pause");
  if (s === "DEAD") show("died");
  if (s === "VICTORY") show("victory");
  if (s === "LEVELUP") show("levelup");
  $("hud").classList.toggle("hidden", s === "MENU" || s === "SETTINGS" || s === "LOAD" || s === "INTRO");
  if (s === "PLAYING" && prev === "INTRO") {
    game.startedAt = game.playTime;
    lockPointer();
  }
}

function refreshLevelUI() {
  const cost = 100 + player.level * 60;
  $("lvCost").innerHTML =
    `Ashen Echoes: <b style="color:#e9d9a8">${player.echoes}</b> · cost: <b style="color:#e9d9a8">${cost}</b><br>` +
    `Level ${player.level} — STR ${player.str} · END ${player.end} · VIT ${player.vit}`;
}
function applySave(s) {
  player.level = s.level; player.echoes = s.echoes;
  player.str = s.str; player.end = s.end; player.vit = s.vit;
  player.hpMax = s.hpMax; player.stamMax = s.stamMax; player.flasksMax = s.flasksMax;
  player.hp = player.hpMax; player.stam = player.stamMax; player.flasks = player.flasksMax;
  player.pos.set(s.x, 0, s.z);
  game.playTime = s.playTime || 0;
  bosses.warden.dead = !!s.wardenDead;
  bosses.king.dead = !!s.kingDead;
  Object.values(bosses).forEach((b) => {
    if (b.dead) { b.mesh.visible = false; b.active = false; }
  });
  if (bosses.king.dead) gate.visible = false;
  $("echoVal").textContent = player.echoes;
}

/* menu buttons */
function bindMenu(id, fn) {
  const el = $(id);
  el.addEventListener("mouseenter", () => AudioSys.hover());
  el.addEventListener("click", () => { AudioSys.click(); fn(); });
}
bindMenu("btnNew", () => {
  deleteSave();
  // reset player
  Object.assign(player, {
    hp: 300, hpMax: 300, stam: 100, stamMax: 100, echoes: 0, level: 1,
    str: 0, end: 0, vit: 0, flasks: 3, flasksMax: 3,
  });
  player.pos.set(0, 0, -17);
  bosses.warden.dead = false; bosses.warden.active = false; bosses.warden.hp = bosses.warden.hpMax;
  bosses.king.dead = false; bosses.king.active = false; bosses.king.hp = bosses.king.hpMax;
  Object.values(bosses).forEach((b) => { b.mesh.visible = true; });
  gate.visible = true;
  game.playTime = 0;
  game.deaths = 0;
  $("echoVal").textContent = "0";
  setState("INTRO");
  later(7.2, () => { if (game.state === "INTRO") setState("PLAYING"); });
});
bindMenu("btnContinue", () => {
  const s = readSave();
  if (s) { applySave(s); setState("PLAYING"); lockPointer(); }
});
bindMenu("btnLoad", () => {
  const s = readSave();
  $("saveInfo").innerHTML = s
    ? `Level <b style="color:#e9d9a8">${s.level}</b> · ${s.echoes} echoes · playtime ${Math.floor((s.playTime || 0) / 60)} min<br>` +
      `${s.kingDead ? "Ash King defeated" : s.wardenDead ? "Grave Warden defeated" : "The tomb still waits"} · saved ${new Date(s.savedAt).toLocaleString()}`
    : "No save found.";
  $("btnLoadGo").disabled = !s;
  $("btnLoadDelete").disabled = !s;
  setState("LOAD");
});
bindMenu("btnSettings", () => { game.settingsFrom = "MENU"; setState("SETTINGS"); });
bindMenu("btnSettingsBack", () => backFromSub());
bindMenu("btnLoadBack", () => backFromSub());
bindMenu("btnLoadGo", () => {
  const s = readSave();
  if (s) { applySave(s); setState("PLAYING"); lockPointer(); }
});
bindMenu("btnLoadDelete", () => { deleteSave(); AudioSys.back(); $("btnLoadGo").disabled = true; $("btnLoadDelete").disabled = true; $("saveInfo").textContent = "No save found."; });
bindMenu("btnResume", () => { setState("PLAYING"); lockPointer(); });
bindMenu("btnPauseSettings", () => { game.settingsFrom = "PAUSED"; setState("SETTINGS"); });
bindMenu("btnToMenu", () => { writeSave(); AudioSys.setBossMusic(false); setState("MENU"); });
bindMenu("respawnBtn", () => respawn());
bindMenu("continueBtn", () => { setState("PLAYING"); lockPointer(); });
bindMenu("lvClose", () => { setState("PLAYING"); lockPointer(); });

function backFromSub() {
  AudioSys.back();
  setState(game.settingsFrom === "PAUSED" ? "PAUSED" : "MENU");
}

function respawn() {
  player.hp = player.hpMax;
  player.stam = player.stamMax;
  player.flasks = player.flasksMax;
  player.pos.copy(bonfirePos).add(new THREE.Vector3(0, 0, 1.5));
  player.iframes = 1.2;
  setAnim(player, "idle");
  enemies.forEach((en, i) => {
    const spots = [[-14, -6], [14, -6], [0, 8], [-16, 12]];
    en.dead = false; en.state = "patrol"; en.hp = en.hpMax;
    setAnim(en, "idle");
    en.mesh.rotation.set(0, 0, 0);
    en.pos.set(spots[i][0], 0, spots[i][1]);
    en.mesh.position.copy(en.pos);
  });
  Object.values(bosses).forEach((b) => {
    if (!b.dead && b.hp < b.hpMax) {
      b.hp = b.hpMax; b.phase = 1; b.active = false; b.state = "idle";
      b.pos.copy(b.home);
      b.mesh.position.copy(b.pos);
      b.mesh.visible = true;
      setAnim(b, "idle");
    }
    if (b.dead) b.mesh.visible = false;
  });
  uiBossHidden();
  if (!bosses.king.dead) gate.visible = true;
  setState("PLAYING");
  lockPointer();
}

/* settings inputs */
$("setMusic").value = settings.music;
$("setSfx").value = settings.sfx;
$("setSens").value = settings.sens;
function markQuality() {
  $("qLow").classList.toggle("on", settings.quality === "low");
  $("qHigh").classList.toggle("on", settings.quality === "high");
}
markQuality();
$("setMusic").addEventListener("input", (e) => { settings.music = parseFloat(e.target.value); saveSettings(); });
$("setSfx").addEventListener("input", (e) => { settings.sfx = parseFloat(e.target.value); saveSettings(); AudioSys.hover(); });
$("setSens").addEventListener("input", (e) => { settings.sens = parseFloat(e.target.value); saveSettings(); });
$("qLow").addEventListener("click", () => { settings.quality = "low"; markQuality(); saveSettings(); AudioSys.click(); });
$("qHigh").addEventListener("click", () => { settings.quality = "high"; markQuality(); saveSettings(); AudioSys.click(); });

/* level up buttons */
document.querySelectorAll(".lvbtn button[data-attr]").forEach((btn) => {
  btn.addEventListener("click", () => {
    AudioSys.click();
    const cost = 100 + player.level * 60;
    if (player.echoes < cost) return;
    player.echoes -= cost;
    player.level++;
    const a = btn.dataset.attr;
    if (a === "str") player.str++;
    if (a === "end") { player.end++; player.stamMax += 10; player.stam = player.stamMax; }
    if (a === "vit") { player.vit++; player.hpMax += 30; player.hp = player.hpMax; }
    $("echoVal").textContent = player.echoes;
    refreshLevelUI();
    AudioSys.levelup();
    writeSave();
  });
});

/* ============================== TOUCH ============================== */
if (isTouch) {
  show("touchUI");
  const joyZone = $("joyZone");
  const joyKnob = $("joyKnob");
  const updateJoy = (t) => {
    const r = joyZone.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = t.clientX - cx, dy = t.clientY - cy;
    const max = r.width / 2;
    const len = Math.hypot(dx, dy);
    if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
    touchJoy.x = dx / max;
    touchJoy.y = dy / max;
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  joyZone.addEventListener("touchstart", (e) => {
    e.preventDefault();
    lastTouchTs = Date.now();
    if (touchJoy.id === null) {
      const t = e.changedTouches[0];
      touchJoy.id = t.identifier;
      updateJoy(t);
    }
  }, { passive: false });
  window.addEventListener("touchmove", (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touchJoy.id) updateJoy(t);
      else if (t.identifier === touchLook.id) {
        mouseDx += (t.clientX - touchLook.x) * 1.35 * settings.sens;
        mouseDy += (t.clientY - touchLook.y) * 1.35 * settings.sens;
        touchLook.x = t.clientX;
        touchLook.y = t.clientY;
      }
    }
  }, { passive: true });
  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touchJoy.id) {
        touchJoy.id = null; touchJoy.x = 0; touchJoy.y = 0;
        joyKnob.style.transform = "translate(0px, 0px)";
      }
      if (t.identifier === touchLook.id) touchLook.id = null;
    }
  };
  window.addEventListener("touchend", endTouch);
  window.addEventListener("touchcancel", endTouch);
  renderer.domElement.addEventListener("touchstart", (e) => {
    lastTouchTs = Date.now();
    if (touchLook.id === null && game.state === "PLAYING") {
      const t = e.changedTouches[0];
      touchLook.id = t.identifier;
      touchLook.x = t.clientX;
      touchLook.y = t.clientY;
    }
  }, { passive: true });
  const bindBtn = (id, fn) => {
    $(id).addEventListener("touchstart", (e) => {
      e.preventDefault();
      e.stopPropagation();
      lastTouchTs = Date.now();
      fn();
    }, { passive: false });
  };
  bindBtn("btnLight", () => playerAttack("light" + player.anim.combo));
  bindBtn("btnHeavy", () => playerAttack("heavy"));
  bindBtn("btnRoll", tryRoll);
  bindBtn("btnJump", tryJump);
  bindBtn("btnLock", toggleLock);
  bindBtn("btnHeal", useFlask);
  bindBtn("btnInteract", interact);
}

/* ============================== CAMERA ============================== */
function updateCamera(dt) {
  if (game.state === "MENU" || game.state === "SETTINGS" || game.state === "LOAD") {
    const ang = game.time * 0.11;
    camera.position.set(Math.sin(ang) * 12, 4.4 + Math.sin(game.time * 0.3) * 0.7, -18 + Math.cos(ang) * 12);
    camera.lookAt(0, 2.4, -18);
    return;
  }
  if (game.state === "CINEMATIC" && game.cinBoss) {
    const b = game.cinBoss;
    const want = b.pos.clone().add(new THREE.Vector3(Math.sin(game.time * 0.4) * 6, 3.2, -7));
    camera.position.lerp(want, Math.min(1, dt * 2.2));
    camera.lookAt(b.pos.clone().setY(2.2));
    return;
  }
  if (game.state === "INTRO") {
    // swoop from sky to behind player
    const k = Math.min(game.playTime / 6.5, 1);
    const from = new THREE.Vector3(0, 30, -46);
    const to = player.pos.clone().add(new THREE.Vector3(0, 3.1, -7.4));
    camera.position.lerpVectors(from, to, k * k * (3 - 2 * k));
    camera.lookAt(player.pos.clone().add(new THREE.Vector3(0, 1.6, 0)));
    return;
  }
  camYaw -= mouseDx * 0.0023 * settings.sens;
  camPitch -= mouseDy * 0.0021 * settings.sens;
  camPitch = Math.max(-1.15, Math.min(0.5, camPitch));
  mouseDx = 0; mouseDy = 0;

  if (lockTarget) {
    const ref = lockTarget.ref;
    if (ref.dead || lockTarget.pos.distanceTo(player.pos) > 45) lockTarget = null;
    else {
      const toT = lockTarget.pos.clone().sub(player.pos).setY(0);
      const desired = Math.atan2(toT.x, toT.z);
      let dy = desired - camYaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      camYaw += dy * Math.min(1, dt * 3.2);
    }
  }
  const dist = 7.4, height = 3.1;
  const back = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
  const want = player.pos.clone()
    .add(back.multiplyScalar(-dist * Math.cos(camPitch)))
    .add(new THREE.Vector3(0, height + dist * -Math.sin(camPitch), 0));
  camera.position.lerp(want, Math.min(1, dt * 7));
  if (camera.position.y < 0.9) camera.position.y = 0.9;
  const look = player.pos.clone().add(new THREE.Vector3(0, 1.75, 0));
  if (lockTarget) look.lerp(lockTarget.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), 0.32);
  camera.lookAt(look);
  if (game.shake > 0) {
    game.shake -= dt;
    camera.position.x += (Math.random() - 0.5) * game.shake * 0.7;
    camera.position.y += (Math.random() - 0.5) * game.shake * 0.5;
    camera.position.z += (Math.random() - 0.5) * game.shake * 0.7;
  }
}

/* ============================== PLAYER UPDATE ============================== */
function updatePlayer(dt) {
  player.attackCd = Math.max(0, player.attackCd - dt);
  player.iframes = Math.max(0, player.iframes - dt);
  player.stamDelay = Math.max(0, player.stamDelay - dt);
  if (player.stamDelay <= 0) player.stam = Math.min(player.stamMax, player.stam + dt * 26);

  // gravity
  if (!player.onGround) {
    player.vy -= 22 * dt;
    player.pos.y += player.vy * dt;
    if (player.pos.y <= 0) {
      player.pos.y = 0;
      player.vy = 0;
      player.onGround = true;
      AudioSys.land();
      spawnDust(player.pos);
      if (player.anim.state === "air") setAnim(player, "idle");
    }
  }

  // roll
  if (player.rolling > 0) {
    player.rolling -= dt;
    const speed = 5 + 11 * (player.rolling / 0.42);
    player.pos.add(player.rollDir.clone().multiplyScalar(speed * dt));
    player.moveSpeed = speed;
  } else if (player.anim.state !== "attack" || true) {
    const d = moveDir();
    const moving = d.lengthSq() > 0.01;
    if (moving && player.anim.state !== "attack") {
      d.normalize();
      const wantYaw = Math.atan2(d.x, d.z);
      let dy = wantYaw - player.facing;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      player.facing += dy * Math.min(1, dt * 11);
      const joyMag = Math.hypot(touchJoy.x, touchJoy.y);
      const sprinting = ((keys.has("ShiftLeft") || keys.has("ShiftRight")) || joyMag > 0.92) && player.stam > 2;
      const speed = sprinting ? 8.6 : 5.2;
      if (sprinting) {
        player.stam = Math.max(0, player.stam - dt * 14);
        player.stamDelay = 0.6;
      }
      player.pos.add(d.multiplyScalar(speed * dt));
      player.moveSpeed = speed;
      player.stepAcc += speed * dt;
      if (player.stepAcc > 2.1) {
        player.stepAcc = 0;
        AudioSys.step();
      }
      if (player.onGround) setAnim(player, "run");
    } else if (player.onGround && player.anim.state !== "attack" && player.anim.state !== "roll" && player.anim.state !== "hit") {
      player.moveSpeed = 0;
      setAnim(player, "idle");
    }
  }
  player.mesh.rotation.y = player.facing;
  player.mesh.position.copy(player.pos);

  // bounds
  player.pos.x = Math.max(-50, Math.min(50, player.pos.x));
  player.pos.z = Math.max(-30, Math.min(50, player.pos.z));

  // gate seal during king fight
  if (gate.visible && bosses.king.active && !bosses.king.dead && player.pos.z > 3.4 && player.pos.z < 5) {
    player.pos.z = player.pos.z > 4 ? 5.1 : 3.3;
    player.mesh.position.copy(player.pos);
  }

  // boss triggers
  if (!bosses.warden.dead && !bosses.warden.active && player.pos.z > -4) startBossIntro(bosses.warden);
  if (bosses.warden.dead && !bosses.king.dead && !bosses.king.active && player.pos.z > 8) startBossIntro(bosses.king);

  // interact prompt
  if (player.pos.distanceTo(bonfirePos) < 3.4 && game.state === "PLAYING") {
    $("prompt").textContent = isTouch ? "✋ — Rest at the Tomb Flame" : "E — Rest at the Tomb Flame (level up · refill · save)";
    $("prompt").classList.remove("hidden");
  } else {
    $("prompt").classList.add("hidden");
  }
}

/* ============================== HUD ============================== */
function updateHud() {
  $("hpFill").style.width = `${(player.hp / player.hpMax) * 100}%`;
  $("stamFill").style.width = `${(player.stam / player.stamMax) * 100}%`;
  $("stamFill").classList.toggle("low", player.stam < player.stamMax * 0.2);
  $("flasks").textContent = "◆ ".repeat(player.flasks).trim() || "—";
  $("lvInfo").textContent = `LV ${player.level}`;
  $("vignette").style.opacity = player.hp > 0 && player.hp < player.hpMax * 0.3 ? "0.85" : "0";
  const active = Object.values(bosses).find((b) => b.active && !b.dead);
  if (active) {
    $("bossbar").classList.remove("hidden");
    $("bossName").textContent = active.phase === 2 ? active.name + " · THE FLAME AWAKENS" : active.name;
    $("bossFill").style.width = `${(active.hp / active.hpMax) * 100}%`;
  }
  if (lockTarget) {
    $("lockHint").classList.remove("hidden");
    $("lockName").textContent = lockTarget.name;
    if (!lockMarker) {
      lockMarker = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.12, 32),
        new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
      );
      lockMarker.rotation.x = -Math.PI / 2;
      scene.add(lockMarker);
    }
    lockMarker.visible = true;
    lockMarker.position.copy(lockTarget.pos).setY(0.12);
    lockMarker.rotation.z += 0.02;
  } else {
    $("lockHint").classList.add("hidden");
    if (lockMarker) lockMarker.visible = false;
  }
}

/* ============================== MAIN LOOP ============================== */
const clock = new THREE.Clock();
let autosaveCd = 60;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  game.time += dt;

  // torches flicker
  torchLights.forEach((t, i) => {
    const f = 0.82 + Math.sin(game.time * 9 + i * 1.7) * 0.1 + Math.random() * 0.12;
    t.light.intensity = t.base * f;
    t.flame.scale.setScalar(0.9 + Math.sin(game.time * 11 + i) * 0.12);
  });
  // embers
  const arr = emberGeo.attributes.position.array;
  for (let i = 0; i < emberCount; i++) {
    arr[i * 3 + 1] += emberVel[i] * dt;
    arr[i * 3] += Math.sin(game.time * 0.6 + i) * dt * 0.12;
    if (arr[i * 3 + 1] > 15) arr[i * 3 + 1] = 0;
  }
  emberGeo.attributes.position.needsUpdate = true;
  if (gate.visible) gate.material.opacity = 0.68 + Math.sin(game.time * 2.2) * 0.12;

  tickEvents(dt);
  tickFx(dt);

  const inWorld = ["PLAYING", "PAUSED", "CINEMATIC", "DEAD", "VICTORY", "LEVELUP", "INTRO"].includes(game.state);
  if (game.state === "PLAYING") {
    game.playTime += dt;
    updatePlayer(dt);
    enemies.forEach((en) => updateEnemy(en, dt));
    tickProjectiles(dt);
    updateBoss(bosses.warden, dt);
    updateBoss(bosses.king, dt);
    autosaveCd -= dt;
    if (autosaveCd <= 0) { autosaveCd = 60; writeSave(); }
  } else if (game.state === "DEAD" || game.state === "VICTORY") {
    enemies.forEach((en) => updateAnim(en, dt * 0.2));
    updateAnim(player, dt);
    Object.values(bosses).forEach((b) => updateAnim(b, dt * 0.2));
  } else if (game.state === "INTRO") {
    game.playTime += dt; // drives swoop
  }
  if (inWorld) updateHud();
  updateCamera(dt);
  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// boot
applyQuality();
if (readSave()) $("btnContinue").disabled = false;
else $("btnContinue").disabled = true;
setState("MENU");
animate();
