// CURSED KINGDOM — vertical slice
// Third-person soulslike: stamina combat, dodge i-frames, lock-on, boss fight.
import * as THREE from "./vendor/three.module.js";

/* ============================== DOM ============================== */
const $ = (id) => document.getElementById(id);
const ui = {
  game: $("game"), hud: $("hud"), hp: $("hpFill"), stam: $("stamFill"),
  flasks: $("flasks"), lvInfo: $("lvInfo"), echoVal: $("echoVal"),
  bossbar: $("bossbar"), bossFill: $("bossFill"), bossName: $("bossName"),
  prompt: $("prompt"), lockHint: $("lockHint"), lockName: $("lockName"),
  flash: $("flash"), title: $("title"), died: $("died"), victory: $("victory"),
  vStats: $("victoryStats"), levelup: $("levelup"), lvCost: $("lvCost"),
};

/* ============================== AUDIO ============================== */
const AudioSys = {
  ctx: null, master: null, noiseBuf: null,
  init() {
    if (this.ctx) return;
    const C = window.AudioContext || window.webkitAudioContext;
    this.ctx = new C();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    // noise buffer for SFX
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.startAmbience();
  },
  startAmbience() {
    const t = this.ctx.currentTime;
    // dark drone: two detuned saws through a lowpass
    const lp = this.ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 120;
    const g = this.ctx.createGain(); g.gain.value = 0.16;
    [55, 55.4, 82.5].forEach((f) => {
      const o = this.ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f;
      o.connect(lp); o.start(t);
    });
    lp.connect(g); g.connect(this.master);
    // wind
    const wind = this.ctx.createBufferSource(); wind.buffer = this.noiseBuf; wind.loop = true;
    const bp = this.ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 380; bp.Q.value = 0.6;
    const wg = this.ctx.createGain(); wg.gain.value = 0.045;
    wind.connect(bp); bp.connect(wg); wg.connect(this.master); wind.start(t);
    // slow wind LFO
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lg = this.ctx.createGain(); lg.gain.value = 160;
    lfo.connect(lg); lg.connect(bp.frequency); lfo.start(t);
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
    s.connect(f); f.connect(g); g.connect(this.master);
    this.env(g, t, 0.01, peak, dur);
    s.start(t); s.stop(t + dur + 0.05);
  },
  tone(freq, peak, dur, type = "sine", slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    o.connect(g); g.connect(this.master);
    this.env(g, t, 0.012, peak, dur);
    o.start(t); o.stop(t + dur + 0.05);
  },
  swing() { this.burst(1800, 1.2, 0.20, 0.16); },
  hit() { this.tone(120, 0.5, 0.16, "square", 60); this.burst(900, 1, 0.22, 0.1); },
  hurt() { this.tone(180, 0.42, 0.22, "sawtooth", 70); this.burst(500, 1, 0.18, 0.14); },
  roll() { this.burst(300, 0.8, 0.12, 0.22); },
  heal() { this.tone(420, 0.22, 0.5, "sine", 840); },
  step() { this.burst(160, 1.5, 0.06, 0.06); },
  roar() {
    this.tone(70, 0.62, 1.5, "sawtooth", 38);
    this.tone(140, 0.3, 1.2, "sawtooth", 60);
    this.burst(240, 0.7, 0.3, 1.1);
  },
  bossHit() { this.tone(90, 0.55, 0.22, "square", 45); this.burst(700, 1, 0.25, 0.12); },
  death() {
    this.tone(110, 0.5, 2.4, "sawtooth", 55);
    this.tone(165, 0.3, 2.2, "sawtooth", 82);
    this.tone(220, 0.18, 2.0, "sine", 110);
  },
  victory() {
    [220, 277, 330, 440].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 1.4, "sine"), i * 260));
  },
  levelup() {
    [330, 440, 554, 660].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 0.6, "triangle"), i * 110));
  },
};

/* ============================== RENDERER / SCENE ============================== */
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
ui.game.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const FOG_COLOR = 0x0a0c13;
scene.background = new THREE.Color(FOG_COLOR);
scene.fog = new THREE.FogExp2(FOG_COLOR, 0.022);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 220);
camera.position.set(0, 3, -10);

// lights
scene.add(new THREE.HemisphereLight(0x2a3450, 0x0b0a08, 0.55));
const moon = new THREE.DirectionalLight(0x8fa3d0, 1.35);
moon.position.set(-30, 42, -18);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
moon.shadow.camera.left = -55; moon.shadow.camera.right = 55;
moon.shadow.camera.top = 55; moon.shadow.camera.bottom = -55;
moon.shadow.camera.far = 130;
scene.add(moon);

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

// ground
{
  const g = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), mat.ground);
  g.rotation.x = -Math.PI / 2;
  g.receiveShadow = true;
  world.add(g);
}

function box(x, y, z, sx, sy, sz, material, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  m.position.set(x, y + sy / 2, z);
  m.rotation.y = ry;
  m.castShadow = true; m.receiveShadow = true;
  world.add(m);
  return m;
}

// tomb entrance (spawn point) — arch + steps at z=-20
box(0, 0, -22.5, 9, 1.1, 4.5, mat.stoneDark);
box(-3.2, 0, -22.2, 1.3, 7.2, 1.3, mat.stone);
box(3.2, 0, -22.2, 1.3, 7.2, 1.3, mat.stone);
box(0, 7.2, -22.2, 7.8, 1.2, 1.4, mat.stone);
box(0, 0, -24.6, 12, 5.2, 1.6, mat.stoneDark);
// tomb darkness inside
{
  const dark = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 5.6),
    new THREE.MeshBasicMaterial({ color: 0x020204 })
  );
  dark.position.set(0, 2.8, -23.7);
  world.add(dark);
}

// perimeter ruins + columns + dead trees
const rng = (a, b) => a + Math.random() * (b - a);
for (let i = 0; i < 26; i++) {
  const ang = (i / 26) * Math.PI * 2 + rng(-0.12, 0.12);
  const rad = rng(34, 44);
  const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
  box(x, 0, z, rng(3, 8), rng(2, 7), rng(2.5, 5), i % 3 ? mat.stoneDark : mat.stone, rng(0, Math.PI));
}
// broken columns around boss arena (center 0,0,16)
for (let i = 0; i < 10; i++) {
  const ang = (i / 10) * Math.PI * 2;
  const x = Math.cos(ang) * 17, z = 16 + Math.sin(ang) * 17;
  const h = rng(1.6, 4.8);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, h, 10), mat.stone);
  c.position.set(x, h / 2, z);
  c.castShadow = true; c.receiveShadow = true;
  world.add(c);
}
// dead trees
for (let i = 0; i < 12; i++) {
  const x = rng(-38, 38), z = rng(-38, 38);
  if (Math.hypot(x, z - 16) < 22 || Math.hypot(x, z + 20) < 10) continue;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, rng(4, 7), 6), mat.wood);
  trunk.position.set(x, 2.6, z);
  trunk.rotation.z = rng(-0.16, 0.16);
  trunk.castShadow = true;
  world.add(trunk);
  for (let b = 0; b < 3; b++) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, rng(1.6, 2.8), 5), mat.wood);
    br.position.set(x + rng(-1, 1), rng(4, 6), z + rng(-1, 1));
    br.rotation.set(rng(-1.2, -0.4), rng(0, Math.PI * 2), rng(-0.8, 0.8));
    world.add(br);
  }
}
// scattered rocks & ash piles
for (let i = 0; i < 40; i++) {
  const x = rng(-42, 42), z = rng(-42, 42);
  const s = rng(0.3, 1.4);
  const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mat.ash);
  r.position.set(x, s * 0.5, z);
  r.rotation.set(rng(0, 3), rng(0, 3), rng(0, 3));
  r.castShadow = true; r.receiveShadow = true;
  world.add(r);
}

// torches with flickering lights
const torchLights = [];
function torch(x, z) {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 3.2, 6), mat.wood);
  post.position.set(x, 1.6, z);
  post.castShadow = true;
  world.add(post);
  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xff9433 })
  );
  flame.position.set(x, 3.45, z);
  world.add(flame);
  const light = new THREE.PointLight(0xff8a2e, 60, 17, 1.9);
  light.position.set(x, 3.7, z);
  world.add(light);
  torchLights.push({ light, flame, base: 60 });
}
torch(-6, -14); torch(6, -14); torch(-8, -2); torch(8, -2);
torch(-11, 10); torch(11, 10); torch(-14, 22); torch(14, 22);
torch(0, 6); torch(0, 26);

// tomb flame (bonfire) at spawn
const bonfirePos = new THREE.Vector3(0, 0, -18);
{
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.5, 0.5, 10), mat.stone);
  bowl.position.copy(bonfirePos).setY(0.25);
  bowl.castShadow = true;
  world.add(bowl);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.5, 1.5, 10),
    new THREE.MeshBasicMaterial({ color: 0xffb14d, transparent: true, opacity: 0.92 })
  );
  flame.position.copy(bonfirePos).setY(1.25);
  world.add(flame);
  const light = new THREE.PointLight(0xffa040, 85, 20, 1.9);
  light.position.copy(bonfirePos).setY(2);
  world.add(light);
  torchLights.push({ light, flame, base: 85 });
}

// fog gate between path and boss arena
const gate = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 8),
  new THREE.MeshBasicMaterial({ color: 0x0c0e1c, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
);
gate.position.set(0, 4, 4);
world.add(gate);

// ember particles
const emberCount = 260;
const emberGeo = new THREE.BufferGeometry();
const emberPos = new Float32Array(emberCount * 3);
const emberVel = new Float32Array(emberCount);
for (let i = 0; i < emberCount; i++) {
  emberPos[i * 3] = rng(-45, 45);
  emberPos[i * 3 + 1] = rng(0, 14);
  emberPos[i * 3 + 2] = rng(-45, 45);
  emberVel[i] = rng(0.25, 1.1);
}
emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
const embers = new THREE.Points(
  emberGeo,
  new THREE.PointsMaterial({ color: 0xff8a3c, size: 0.14, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })
);
scene.add(embers);

/* ============================== PLAYER ============================== */
function buildKnight({ scale = 1, dark = 0x44484f, cape = 0x5a1f1f, eye = 0 } = {}) {
  const g = new THREE.Group();
  const armor = new THREE.MeshStandardMaterial({ color: dark, roughness: 0.55, metalness: 0.65 });
  const skin = new THREE.MeshStandardMaterial({ color: 0x8a7260, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.95, 6, 12), armor);
  body.position.y = 1.12; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 14), skin);
  head.position.y = 1.92; head.castShadow = true; g.add(head);
  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.28, 10), armor);
  helm.position.y = 2.06; helm.castShadow = true; g.add(helm);
  // shoulders
  [-1, 1].forEach((s) => {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), armor);
    sh.position.set(s * 0.52, 1.52, 0); sh.castShadow = true; g.add(sh);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.62, 4, 8), armor);
    leg.position.set(s * 0.2, 0.52, 0); leg.castShadow = true; g.add(leg);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.55, 4, 8), armor);
    arm.position.set(s * 0.55, 1.12, 0); arm.castShadow = true; g.add(arm);
  });
  // cape
  const capeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 1.15),
    new THREE.MeshStandardMaterial({ color: cape, roughness: 0.95, side: THREE.DoubleSide })
  );
  capeMesh.position.set(0, 1.32, -0.33);
  capeMesh.rotation.x = 0.12;
  g.add(capeMesh);
  if (eye) {
    [-1, 1].forEach((s) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshBasicMaterial({ color: eye }));
      e.position.set(s * 0.1, 1.93, 0.25);
      g.add(e);
    });
  }
  // sword arm (pivot at shoulder)
  const armPivot = new THREE.Group();
  armPivot.position.set(0.55, 1.5, 0);
  g.add(armPivot);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 6), mat.wood);
  grip.position.set(0, -0.42, 0.12);
  grip.rotation.x = 1.15;
  armPivot.add(grip);
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 1.25, 0.26),
    new THREE.MeshStandardMaterial({ color: 0x9aa6b6, roughness: 0.35, metalness: 0.9 })
  );
  blade.position.set(0, -0.82, 0.42);
  blade.rotation.x = 1.15;
  blade.castShadow = true;
  armPivot.add(blade);
  g.scale.setScalar(scale);
  return { group: g, armPivot, blade, capeMesh };
}

const playerKit = buildKnight();
const player = {
  kit: playerKit,
  mesh: playerKit.group,
  pos: new THREE.Vector3(0, 0, -17),
  vel: new THREE.Vector3(),
  hp: 300, hpMax: 300,
  stam: 100, stamMax: 100,
  echoes: 0, level: 1, str: 0, end: 0, vit: 0,
  flasks: 3, flasksMax: 3,
  attackCd: 0, attackAnim: 0, attackKind: 0,
  rolling: 0, rollDir: new THREE.Vector3(),
  iframes: 0, hitFlash: 0,
  stamDelay: 0, stepDist: 0,
  facing: 0, alive: true, damageBonus: 0,
};
player.mesh.position.copy(player.pos);
scene.add(player.mesh);

const dmgOf = (heavy) => (heavy ? 48 : 28) * (1 + player.str * 0.06) * (1 + player.damageBonus);

/* ============================== ENEMIES ============================== */
const enemies = [];
function spawnEnemy(x, z, patA, patB) {
  const kit = buildKnight({ dark: 0x3a352e, cape: 0x2c2018, eye: 0xff3322 });
  kit.group.position.set(x, 0, z);
  scene.add(kit.group);
  enemies.push({
    kit, mesh: kit.group,
    pos: new THREE.Vector3(x, 0, z),
    hp: 130, hpMax: 130,
    state: "patrol", t: 0, cd: rng(0.5, 1.6),
    patA: new THREE.Vector3(patA[0], 0, patA[1]),
    patB: new THREE.Vector3(patB[0], 0, patB[1]),
    target: null, hitFlash: 0, deadT: 0, dmg: 26,
  });
}
spawnEnemy(-14, -6, [-14, -6], [-8, 2]);
spawnEnemy(14, -6, [14, -6], [8, 2]);
spawnEnemy(0, 8, [-6, 8], [6, 8]);

/* ============================== BOSS ============================== */
const bossKit = buildKnight({ scale: 2.65, dark: 0x1c1a1c, cape: 0x300d08, eye: 0xff7722 });
bossKit.group.position.set(0, 0, 22);
scene.add(bossKit.group);
// crown
{
  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.33, 0.26, 0.3, 8),
    new THREE.MeshStandardMaterial({ color: 0xb0781e, roughness: 0.4, metalness: 0.9, emissive: 0x442200, emissiveIntensity: 0.7 })
  );
  crown.position.y = 2.32;
  bossKit.group.add(crown);
}
// chest glow
const bossGlow = new THREE.PointLight(0xff6a1a, 45, 14, 2);
bossGlow.position.set(0, 2.6, 1.2);
bossKit.group.add(bossGlow);

const boss = {
  kit: bossKit, mesh: bossKit.group,
  pos: new THREE.Vector3(0, 0, 22),
  hp: 1600, hpMax: 1600,
  active: false, dead: false,
  state: "idle", t: 0, cd: 2,
  phase: 1, hitFlash: 0, stagger: 0,
  attackName: "", telegraphDur: 0, strikeDone: false,
  dashDir: new THREE.Vector3(), ringMesh: null,
};
// boss telegraph ring (hidden)
const teleRing = new THREE.Mesh(
  new THREE.RingGeometry(0.92, 1, 40),
  new THREE.MeshBasicMaterial({ color: 0xff5522, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
);
teleRing.rotation.x = -Math.PI / 2;
teleRing.visible = false;
scene.add(teleRing);

const aoeRing = new THREE.Mesh(
  new THREE.RingGeometry(0.9, 1, 48),
  new THREE.MeshBasicMaterial({ color: 0xff7733, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })
);
aoeRing.rotation.x = -Math.PI / 2;
aoeRing.visible = false;
scene.add(aoeRing);
let aoeT = 0, aoeActive = false;

/* ============================== INPUT ============================== */
const keys = new Set();
let mouseDx = 0, mouseDy = 0, pointerLocked = false;
let camYaw = 0, camPitch = -0.18;
let lockTarget = null; // {pos, name, ref}
let lockMarker = null;

/* ============================== TOUCH ============================== */
const isTouch = navigator.maxTouchPoints > 0 || "ontouchstart" in window;
let lastTouchTs = 0;
const touchJoy = { x: 0, y: 0, id: null };
const touchLook = { id: null, x: 0, y: 0 };

function lockPointer() {
  if (isTouch) return;
  try { renderer.domElement.requestPointerLock(); } catch { /* ignore */ }
}

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === "KeyQ") toggleLock();
  if (e.code === "KeyF") useFlask();
  if (e.code === "KeyE") interact();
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
  if (Date.now() - lastTouchTs < 700) return; // ignore synthetic mouse after taps
  if (e.button === 0) tryAttack(false);
  if (e.button === 2) tryAttack(true);
});
window.addEventListener("contextmenu", (e) => e.preventDefault());
window.addEventListener("wheel", () => {}, { passive: true });

/* ============================== GAME STATE ============================== */
const game = {
  state: "TITLE", // TITLE | PLAYING | DEAD | VICTORY | LEVELUP
  time: 0, deaths: 0, kills: 0, shake: 0, startedAt: 0,
};

function setState(s) {
  game.state = s;
  ui.title.classList.toggle("hidden", s !== "TITLE");
  ui.died.classList.toggle("hidden", s !== "DEAD");
  ui.victory.classList.toggle("hidden", s !== "VICTORY");
  ui.levelup.classList.toggle("hidden", s !== "LEVELUP");
  ui.hud.classList.toggle("hidden", s === "TITLE");
}

/* ============================== COMBAT ============================== */
function tryAttack(heavy) {
  const cost = heavy ? 34 : 18;
  if (player.attackCd > 0 || player.rolling > 0 || player.stam < cost) return;
  player.stam -= cost;
  player.stamDelay = 0.75;
  player.attackCd = heavy ? 0.85 : 0.42;
  player.attackAnim = heavy ? 0.55 : 0.32;
  player.attackKind = heavy ? 2 : 1;
  AudioSys.swing();
  const dmg = dmgOf(heavy);
  const range = heavy ? 4.2 : 3.3;
  const arc = heavy ? 0.35 : 0.5; // cos threshold
  setTimeout(() => {
    if (game.state !== "PLAYING") return;
    const fwd = new THREE.Vector3(Math.sin(player.facing), 0, Math.cos(player.facing));
    const hit = (ent, isBoss) => {
      const v = ent.pos.clone().sub(player.pos); v.y = 0;
      const d = v.length();
      if (d > range + (isBoss ? 1.6 : 0)) return;
      if (d > 0.01 && fwd.dot(v.normalize()) < arc) return;
      if (isBoss) damageBoss(dmg, heavy);
      else damageEnemy(ent, dmg, heavy);
    };
    enemies.forEach((en) => { if (en.state !== "dead") hit(en, false); });
    if (boss.active && !boss.dead) hit(boss, true);
  }, heavy ? 260 : 150);
}

function damageEnemy(en, dmg, heavy) {
  en.hp -= dmg;
  en.hitFlash = 0.18;
  AudioSys.hit();
  if (heavy) { en.state = "recover"; en.t = 0.9; }
  if (en.hp <= 0 && en.state !== "dead") {
    en.state = "dead"; en.deadT = 0;
    game.kills++;
    gainEchoes(40);
  }
}

function damageBoss(dmg, heavy) {
  if (boss.dead) return;
  boss.hp -= dmg;
  boss.hitFlash = 0.15;
  AudioSys.bossHit();
  if (heavy) boss.stagger = Math.min(boss.stagger + 0.5, 1.2);
  if (boss.hp <= 0) {
    boss.hp = 0;
    boss.dead = true;
    boss.active = false;
    gate.visible = false;
    gainEchoes(1200);
    AudioSys.victory();
    setTimeout(() => {
      if (game.state !== "PLAYING") return;
      ui.vStats.innerHTML =
        `Ash King defeated in <b>${Math.floor(game.time - game.startedAt)}s</b> · ` +
        `deaths: <b>${game.deaths}</b> · level: <b>${player.level}</b> · echoes: <b>${player.echoes}</b>`;
      setState("VICTORY");
      document.exitPointerLock();
    }, 1100);
  } else if (boss.phase === 1 && boss.hp < boss.hpMax * 0.5) {
    boss.phase = 2;
    ui.bossName.textContent = "ASH KING · THE FLAME AWAKENS";
    AudioSys.roar();
    game.shake = 0.8;
  }
}

function damagePlayer(dmg, fromPos) {
  if (player.iframes > 0 || player.hp <= 0 || game.state !== "PLAYING") return;
  player.hp -= dmg;
  player.hitFlash = 0.4;
  game.shake = 0.45;
  AudioSys.hurt();
  ui.flash.style.opacity = "1";
  setTimeout(() => (ui.flash.style.opacity = "0"), 120);
  // knockback
  if (fromPos) {
    const kb = player.pos.clone().sub(fromPos).setY(0).normalize().multiplyScalar(0.9);
    player.pos.add(kb);
  }
  if (player.hp <= 0) {
    player.hp = 0;
    game.deaths++;
    AudioSys.death();
    setState("DEAD");
    document.exitPointerLock();
  }
}

function tryRoll() {
  if (player.rolling > 0 || player.stam < 24 || player.attackCd > 0.15) return;
  player.stam -= 24;
  player.stamDelay = 0.75;
  player.rolling = 0.42;
  player.iframes = 0.34;
  const dir = moveDir();
  if (dir.lengthSq() < 0.01) dir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
  player.rollDir.copy(dir).normalize();
  AudioSys.roll();
}

function useFlask() {
  if (player.flasks <= 0 || player.hp <= 0 || player.hp >= player.hpMax) return;
  player.flasks--;
  player.hp = Math.min(player.hpMax, player.hp + player.hpMax * 0.55);
  AudioSys.heal();
}

function gainEchoes(n) {
  player.echoes += n;
  ui.echoVal.textContent = player.echoes;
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
  enemies.forEach((en) => { if (en.state !== "dead") consider(en.pos, "ASHEN KNIGHT", en); });
  if (boss.active && !boss.dead) consider(boss.pos, "ASH KING", boss);
  lockTarget = best;
}

function moveDir() {
  const fwd = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
  const right = new THREE.Vector3(-Math.cos(camYaw), 0, Math.sin(camYaw));
  const d = new THREE.Vector3();
  if (keys.has("KeyW") || keys.has("ArrowUp")) d.add(fwd);
  if (keys.has("KeyS") || keys.has("ArrowDown")) d.sub(fwd);
  if (keys.has("KeyD") || keys.has("ArrowRight")) d.add(right);
  if (keys.has("KeyA") || keys.has("ArrowLeft")) d.sub(right);
  // touch joystick (push up = forward)
  if (touchJoy.x !== 0 || touchJoy.y !== 0) {
    d.add(fwd.clone().multiplyScalar(-touchJoy.y));
    d.add(right.clone().multiplyScalar(touchJoy.x));
  }
  return d;
}

function interact() {
  if (game.state !== "PLAYING") return;
  if (player.pos.distanceTo(bonfirePos) < 3.4) {
    setState("LEVELUP");
    document.exitPointerLock();
    refreshLevelUI();
    AudioSys.levelup();
    // rest: refill
    player.hp = player.hpMax;
    player.flasks = player.flasksMax;
    enemies.forEach((en) => {
      if (en.state === "dead") {
        en.state = "patrol"; en.hp = en.hpMax;
        en.mesh.rotation.set(0, 0, 0);
        en.mesh.visible = true;
      }
    });
  }
}

const levelCost = () => 100 + player.level * 60;
function refreshLevelUI() {
  ui.lvCost.innerHTML =
    `Ashen Echoes: <b style="color:#e9d9a8">${player.echoes}</b> &nbsp;·&nbsp; cost: <b style="color:#e9d9a8">${levelCost()}</b><br>` +
    `Level ${player.level} — STR ${player.str} · END ${player.end} · VIT ${player.vit}`;
}
document.querySelectorAll(".lvbtn button").forEach((btn) => {
  btn.addEventListener("click", () => {
    const cost = levelCost();
    if (player.echoes < cost) return;
    player.echoes -= cost;
    player.level++;
    const a = btn.dataset.attr;
    if (a === "str") player.str++;
    if (a === "end") { player.end++; player.stamMax += 10; player.stam = player.stamMax; }
    if (a === "vit") { player.vit++; player.hpMax += 30; player.hp = player.hpMax; }
    ui.echoVal.textContent = player.echoes;
    refreshLevelUI();
    AudioSys.levelup();
  });
});
$("lvClose").addEventListener("click", () => { setState("PLAYING"); });
$("startBtn").addEventListener("click", () => {
  AudioSys.init();
  setState("PLAYING");
  game.startedAt = game.time;
  lockPointer();
});
$("respawnBtn").addEventListener("click", () => {
  player.hp = player.hpMax;
  player.stam = player.stamMax;
  player.flasks = player.flasksMax;
  player.pos.copy(bonfirePos).add(new THREE.Vector3(0, 0, 1.5));
  player.iframes = 1.2;
  // reset enemies
  enemies.forEach((en, i) => {
    const spots = [[-14, -6], [14, -6], [0, 8]];
    en.state = "patrol"; en.hp = en.hpMax;
    en.pos.set(spots[i][0], 0, spots[i][1]);
    en.mesh.position.copy(en.pos);
    en.mesh.rotation.set(0, 0, 0);
  });
  // reset boss if it killed you mid-fight
  if (!boss.dead && boss.hp < boss.hpMax) {
    boss.hp = boss.hpMax;
    boss.phase = 1;
    boss.active = false;
    boss.state = "idle";
    boss.pos.set(0, 0, 22);
    boss.mesh.position.copy(boss.pos);
    ui.bossName.textContent = "ASH KING · LORD OF CINDERS";
    ui.bossbar.classList.add("hidden");
    gate.visible = true;
  }
  setState("PLAYING");
  lockPointer();
});
$("continueBtn").addEventListener("click", () => {
  setState("PLAYING");
  lockPointer();
});

/* ---- touch bindings ---- */
if (isTouch) {
  $("touchUI").classList.remove("hidden");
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
        mouseDx += (t.clientX - touchLook.x) * 1.35;
        mouseDy += (t.clientY - touchLook.y) * 1.35;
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

  // camera drag on the play surface
  renderer.domElement.addEventListener("touchstart", (e) => {
    lastTouchTs = Date.now();
    if (touchLook.id === null) {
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
  bindBtn("btnLight", () => tryAttack(false));
  bindBtn("btnHeavy", () => tryAttack(true));
  bindBtn("btnRoll", tryRoll);
  bindBtn("btnLock", toggleLock);
  bindBtn("btnHeal", useFlask);
  bindBtn("btnInteract", interact);
}

/* ============================== BOSS AI ============================== */
function bossAttack(name, telegraph, fn) {
  boss.state = "telegraph";
  boss.attackName = name;
  boss.telegraphDur = telegraph;
  boss.t = 0;
  boss.strikeDone = false;
  boss._strike = fn;
}

function updateBoss(dt) {
  const b = boss;
  b.mesh.position.copy(b.pos);
  if (b.dead) {
    b.mesh.rotation.x = Math.min(b.mesh.rotation.x + dt * 1.2, Math.PI / 2);
    return;
  }
  if (!b.active) return;

  // phase speed
  const spd = b.phase === 2 ? 1.28 : 1;

  // face player
  const toP = player.pos.clone().sub(b.pos).setY(0);
  const dist = toP.length();
  const desiredYaw = Math.atan2(toP.x, toP.z);
  let dy = desiredYaw - b.mesh.rotation.y;
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  b.mesh.rotation.y += dy * Math.min(1, dt * 4);

  if (b.stagger > 0) {
    b.stagger -= dt;
    b.mesh.position.y = Math.sin(b.stagger * 20) * 0.08;
    return;
  }

  if (b.state === "idle") {
    b.cd -= dt * spd;
    if (b.cd <= 0 && dist < 26) {
      // choose attack
      const r = Math.random();
      if (dist > 10) {
        if (b.phase === 2 && r < 0.45) {
          bossAttack("leap", 1.0, () => {
            b.pos.copy(player.pos).add(toP.normalize().multiplyScalar(2.2));
            spawnAoe(b.pos, 7, 60, b.phase === 2);
            game.shake = 0.9;
            AudioSys.roar();
          });
        } else {
          bossAttack("charge", 0.6, null);
          b.dashDir.copy(toP).normalize();
        }
      } else {
        if (r < 0.38) {
          bossAttack("slam", 0.85, () => {
            if (dist < 6) damagePlayer(55, b.pos);
            spawnAoe(b.pos.clone().add(toP.clone().normalize().multiplyScalar(2)), 5, 0, false);
            game.shake = 0.8;
            AudioSys.bossHit();
          });
        } else if (r < 0.72) {
          bossAttack("sweep", 0.55, () => {
            const v = player.pos.clone().sub(b.pos).setY(0);
            const d = v.length();
            const fwd = new THREE.Vector3(Math.sin(b.mesh.rotation.y), 0, Math.cos(b.mesh.rotation.y));
            if (d < 8.5 && fwd.dot(v.normalize()) > 0.15) damagePlayer(b.phase === 2 ? 46 : 38, b.pos);
            AudioSys.swing();
          });
        } else if (b.phase === 2) {
          bossAttack("triple", 0.5, () => {
            const v = player.pos.clone().sub(b.pos).setY(0);
            const d = v.length();
            const fwd = new THREE.Vector3(Math.sin(b.mesh.rotation.y), 0, Math.cos(b.mesh.rotation.y));
            if (d < 8.5 && fwd.dot(v.clone().normalize()) > 0.15) damagePlayer(34, b.pos);
            AudioSys.swing();
            setTimeout(() => {
              if (b.dead || !b.active) return;
              const v2 = player.pos.clone().sub(b.pos).setY(0);
              const d2 = v2.length();
              const fwd2 = new THREE.Vector3(Math.sin(b.mesh.rotation.y), 0, Math.cos(b.mesh.rotation.y));
              if (d2 < 8.5 && fwd2.dot(v2.normalize()) > 0.15) damagePlayer(34, b.pos);
              AudioSys.swing();
            }, 330);
          });
        } else {
          bossAttack("sweep", 0.55, () => {
            const v = player.pos.clone().sub(b.pos).setY(0);
            const d = v.length();
            const fwd = new THREE.Vector3(Math.sin(b.mesh.rotation.y), 0, Math.cos(b.mesh.rotation.y));
            if (d < 8.5 && fwd.dot(v.normalize()) > 0.15) damagePlayer(38, b.pos);
            AudioSys.swing();
          });
        }
      }
    } else if (b.cd <= 0) {
      // walk toward player
      b.cd = 0.35;
    }
    // idle approach
    if (dist > 7) {
      b.pos.add(toP.normalize().multiplyScalar(dt * 2.6 * spd));
    }
  } else if (b.state === "telegraph") {
    b.t += dt;
    // windup visuals: raise sword arm, glow
    b.kit.armPivot.rotation.x = -1.4 - b.t;
    b.kit.blade.material.emissive = new THREE.Color(0xff4400);
    b.kit.blade.material.emissiveIntensity = 0.4 + Math.sin(b.t * 18) * 0.25 + b.t;
    teleRing.visible = true;
    teleRing.position.copy(b.pos).setY(0.12);
    teleRing.scale.setScalar(b.attackName === "leap" ? 7 : 4.6);
    if (b.attackName === "charge") {
      // slight back-step
      b.pos.add(toP.normalize().multiplyScalar(-dt * 1.4));
    }
    if (b.t >= b.telegraphDur) {
      teleRing.visible = false;
      b.state = "strike";
      b.t = 0;
      if (b.attackName === "charge") {
        b.kit.armPivot.rotation.x = -0.6;
      }
    }
  } else if (b.state === "strike") {
    b.t += dt;
    if (b.attackName === "charge") {
      b.pos.add(b.dashDir.clone().multiplyScalar(dt * 16 * spd));
      const v = player.pos.clone().sub(b.pos).setY(0);
      if (v.length() < 4.2 && !b.strikeDone) {
        b.strikeDone = true;
        damagePlayer(45, b.pos);
      }
      if (b.t > 0.62) { b.state = "recover"; b.t = 0; }
    } else {
      if (!b.strikeDone && b.t > 0.12) {
        b.strikeDone = true;
        if (b._strike) b._strike();
        // sword slam down
        b.kit.armPivot.rotation.x = 0.9;
      }
      if (b.t > 0.5) { b.state = "recover"; b.t = 0; }
    }
  } else if (b.state === "recover") {
    b.t += dt;
    b.kit.armPivot.rotation.x += ( -0.35 - b.kit.armPivot.rotation.x) * dt * 5;
    b.kit.blade.material.emissiveIntensity = Math.max(0, b.kit.blade.material.emissiveIntensity - dt * 2);
    if (b.t > (b.phase === 2 ? 0.75 : 1.05)) {
      b.state = "idle";
      b.cd = b.phase === 2 ? rng(0.7, 1.4) : rng(1.1, 2.1);
    }
  }
  // keep in arena
  const fromArena = b.pos.clone().sub(new THREE.Vector3(0, 0, 16)).setY(0);
  if (fromArena.length() > 17) {
    fromArena.setLength(17);
    b.pos.x = fromArena.x;
    b.pos.z = 16 + fromArena.z;
  }
  b.mesh.position.copy(b.pos);
}

function spawnAoe(pos, radius, dmg, big) {
  // dedicated ring per AOE so overlapping attacks don't fight over one mesh
  const ring = aoeRing.clone();
  ring.material = aoeRing.material.clone();
  ring.visible = true;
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
  setTimeout(() => {
    if (dmg > 0 && player.pos.distanceTo(pos) < radius * 0.85) damagePlayer(dmg, pos);
    if (big) AudioSys.bossHit();
  }, 260);
}

/* ============================== ENEMY AI ============================== */
function updateEnemy(en, dt) {
  if (en.state === "dead") {
    en.deadT += dt;
    en.mesh.rotation.x = Math.min(en.mesh.rotation.x + dt * 2.4, Math.PI / 2);
    if (en.deadT > 5) en.mesh.position.y = Math.max(-3, en.mesh.position.y - dt * 0.7);
    return;
  }
  const toP = player.pos.clone().sub(en.pos).setY(0);
  const dist = toP.length();

  if (en.state === "patrol") {
    en.t += dt;
    const target = Math.floor(en.t / 6) % 2 === 0 ? en.patA : en.patB;
    const toT = target.clone().sub(en.pos).setY(0);
    if (toT.length() > 0.6) {
      en.pos.add(toT.normalize().multiplyScalar(dt * 1.5));
      en.mesh.rotation.y = Math.atan2(toT.x, toT.z);
    }
    if (dist < 17) en.state = "chase";
  } else if (en.state === "chase") {
    en.mesh.rotation.y = Math.atan2(toP.x, toP.z);
    if (dist > 2.6) {
      en.pos.add(toP.normalize().multiplyScalar(dt * 3.7));
    } else {
      en.state = "windup"; en.t = 0;
    }
    if (dist > 26) en.state = "patrol";
  } else if (en.state === "windup") {
    en.t += dt;
    en.kit.armPivot.rotation.x = -1.5;
    en.kit.blade.material.emissive = new THREE.Color(0xff2200);
    en.kit.blade.material.emissiveIntensity = 0.4 + en.t * 1.4;
    en.mesh.rotation.y = Math.atan2(toP.x, toP.z);
    if (en.t > 0.68) {
      en.state = "strike"; en.t = 0;
    }
  } else if (en.state === "strike") {
    en.t += dt;
    if (en.t < 0.14) {
      en.kit.armPivot.rotation.x += dt * 14;
    } else if (en.t < 0.3) {
      if (en.t - dt <= 0.14) {
        const v = player.pos.clone().sub(en.pos).setY(0);
        const fwd = new THREE.Vector3(Math.sin(en.mesh.rotation.y), 0, Math.cos(en.mesh.rotation.y));
        if (v.length() < 3.4 && fwd.dot(v.clone().normalize()) > 0.3) damagePlayer(en.dmg, en.pos);
        AudioSys.swing();
      }
    } else {
      en.state = "recover"; en.t = 0;
    }
  } else if (en.state === "recover") {
    en.t += dt;
    en.kit.armPivot.rotation.x += (-0.3 - en.kit.armPivot.rotation.x) * dt * 6;
    en.kit.blade.material.emissiveIntensity = Math.max(0, en.kit.blade.material.emissiveIntensity - dt * 3);
    if (en.t > 0.85) { en.state = "chase"; en.cd = rng(0.6, 1.4); }
  }
  en.mesh.position.copy(en.pos);
  // hit flash
  if (en.hitFlash > 0) {
    en.hitFlash -= dt;
  }
}

/* ============================== CAMERA ============================== */
function updateCamera(dt) {
  camYaw -= mouseDx * 0.0023;
  camPitch -= mouseDy * 0.0021;
  camPitch = Math.max(-1.15, Math.min(0.5, camPitch));
  mouseDx = 0; mouseDy = 0;

  if (lockTarget) {
    const aliveRef = lockTarget.ref;
    const isDead = aliveRef && (aliveRef.state === "dead" || aliveRef.dead);
    if (isDead || lockTarget.pos.distanceTo(player.pos) > 45) lockTarget = null;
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

  // screen shake
  if (game.shake > 0) {
    game.shake -= dt;
    camera.position.x += (Math.random() - 0.5) * game.shake * 0.7;
    camera.position.y += (Math.random() - 0.5) * game.shake * 0.5;
    camera.position.z += (Math.random() - 0.5) * game.shake * 0.7;
  }
}

/* ============================== MAIN LOOP ============================== */
const clock = new THREE.Clock();

function updatePlayer(dt) {
  // timers
  player.attackCd = Math.max(0, player.attackCd - dt);
  player.iframes = Math.max(0, player.iframes - dt);
  if (player.attackAnim > 0) {
    player.attackAnim -= dt;
    const k = 1 - player.attackAnim / (player.attackKind === 2 ? 0.55 : 0.32);
    // swing arc
    player.kit.armPivot.rotation.x = -0.45 - Math.sin(k * Math.PI) * 2.1;
    player.kit.armPivot.rotation.z = Math.sin(k * Math.PI) * (player.attackKind === 2 ? 0.9 : 0.55);
  } else {
    player.kit.armPivot.rotation.x += (-0.35 - player.kit.armPivot.rotation.x) * dt * 8;
    player.kit.armPivot.rotation.z += (0 - player.kit.armPivot.rotation.z) * dt * 8;
  }

  // stamina regen
  player.stamDelay = Math.max(0, player.stamDelay - dt);
  if (player.stamDelay <= 0) {
    player.stam = Math.min(player.stamMax, player.stam + dt * 26);
  }

  // roll
  if (player.rolling > 0) {
    player.rolling -= dt;
    const speed = 5 + 11 * (player.rolling / 0.42);
    player.pos.add(player.rollDir.clone().multiplyScalar(speed * dt));
    player.mesh.rotation.x = -Math.PI * 2 * (1 - player.rolling / 0.42);
  } else {
    player.mesh.rotation.x = 0;
    // movement
    const d = moveDir();
    const moving = d.lengthSq() > 0.01;
    if (moving) {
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
      // footsteps
      player.stepDist += speed * dt;
      if (player.stepDist > 2.1) {
        player.stepDist = 0;
        AudioSys.step();
      }
    }
  }
  player.mesh.rotation.y = player.facing;

  // world bounds
  player.pos.x = Math.max(-46, Math.min(46, player.pos.x));
  player.pos.z = Math.max(-30, Math.min(46, player.pos.z));
  // gate blocks (visual wall) when boss fight active & alive
  if (gate.visible && boss.active && !boss.dead && player.pos.z > 3.2 && player.pos.z < 5) {
    if (player.pos.z > 4) player.pos.z = 5.1; else player.pos.z = 3.1;
  }

  player.mesh.position.copy(player.pos);

  // boss trigger
  if (!boss.active && !boss.dead && player.pos.z > 8) {
    boss.active = true;
    boss.cd = 1.6;
    ui.bossbar.classList.remove("hidden");
    ui.bossName.textContent = "ASH KING · LORD OF CINDERS";
    AudioSys.roar();
    game.shake = 0.7;
  }

  // cape sway
  player.kit.capeMesh.rotation.x = 0.12 + Math.sin(game.time * 3) * 0.05;

  // interact prompt
  const nearBonfire = player.pos.distanceTo(bonfirePos) < 3.4;
  if (nearBonfire) {
    ui.prompt.textContent = "E — Rest at the Tomb Flame (level up · refill)";
    ui.prompt.classList.remove("hidden");
  } else if (game.state === "PLAYING") {
    ui.prompt.classList.add("hidden");
  }
}

function updateHud() {
  ui.hp.style.width = `${(player.hp / player.hpMax) * 100}%`;
  ui.stam.style.width = `${(player.stam / player.stamMax) * 100}%`;
  ui.flasks.textContent = "◆ ".repeat(player.flasks).trim() + (player.flasks ? "" : "—");
  ui.lvInfo.textContent = `LV ${player.level}`;
  if (boss.active && !boss.dead) {
    ui.bossbar.classList.remove("hidden");
    ui.bossFill.style.width = `${(boss.hp / boss.hpMax) * 100}%`;
  }
  // single reusable lock-on marker
  if (lockTarget) {
    ui.lockHint.classList.remove("hidden");
    ui.lockName.textContent = lockTarget.name;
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
    ui.lockHint.classList.add("hidden");
    if (lockMarker) lockMarker.visible = false;
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  game.time += dt;

  // torch flicker
  torchLights.forEach((t, i) => {
    const f = 0.82 + Math.sin(game.time * 9 + i * 1.7) * 0.1 + Math.random() * 0.12;
    t.light.intensity = t.base * f;
    t.flame.scale.setScalar(0.9 + Math.sin(game.time * 11 + i) * 0.12);
  });

  // embers rise
  const arr = emberGeo.attributes.position.array;
  for (let i = 0; i < emberCount; i++) {
    arr[i * 3 + 1] += emberVel[i] * dt;
    arr[i * 3] += Math.sin(game.time * 0.6 + i) * dt * 0.12;
    if (arr[i * 3 + 1] > 15) arr[i * 3 + 1] = 0;
  }
  emberGeo.attributes.position.needsUpdate = true;

  // gate shimmer
  if (gate.visible) {
    gate.material.opacity = 0.68 + Math.sin(game.time * 2.2) * 0.12;
  }

  if (game.state === "PLAYING" || game.state === "VICTORY" || game.state === "LEVELUP") {
    if (game.state === "PLAYING") {
      updatePlayer(dt);
      enemies.forEach((en) => updateEnemy(en, dt));
      updateBoss(dt);
    }
    updateCamera(dt);
    updateHud();
  }

  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

setState("TITLE");
animate();
