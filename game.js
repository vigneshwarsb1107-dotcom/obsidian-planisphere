const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const ui = {
  speed: document.getElementById("speed"),
  nitro: document.getElementById("nitroFill"),
  lap: document.getElementById("lap"),
  position: document.getElementById("position"),
  timer: document.getElementById("timer"),
  countdown: document.getElementById("countdown"),
  guideText: document.getElementById("guideText"),
  polarityStatus: document.getElementById("polarityStatus"),
  polarityCharge: document.getElementById("polarityCharge"),
  bridgeStatus: document.getElementById("bridgeStatus"),
  portalStatus: document.getElementById("portalStatus"),
  portalReadout: document.getElementById("portalReadout"),
  hudLevel: document.getElementById("hudLevel"),
  hudProgress: document.getElementById("hudProgress"),
  hudProgressFill: document.getElementById("hudProgressFill"),
  hudObjective: document.getElementById("hudObjective"),
  hudPortal: document.getElementById("hudPortal"),
  hudIntegrity: document.getElementById("hudIntegrity"),
  checkpointStatus: document.getElementById("checkpointStatus"),
  checkpointList: [
    document.getElementById("checkpointOne"),
    document.getElementById("checkpointTwo"),
    document.getElementById("checkpointThree"),
    document.getElementById("checkpointFinish")
  ],
  sealConstellation: document.getElementById("sealConstellation"),
  sealAssembly: document.getElementById("sealAssembly"),
  sealBridges: document.getElementById("sealBridges"),
  spin: document.getElementById("spinFill"),
  assemblyLevel: document.getElementById("assemblyLevel"),
  assemblyRings: [
    document.getElementById("assemblyOne"),
    document.getElementById("assemblyTwo"),
    document.getElementById("assemblyThree")
  ],
  starWheel: document.getElementById("starWheel"),
  starStatus: document.getElementById("starStatus"),
  startOverlay: document.getElementById("startOverlay"),
  pauseOverlay: document.getElementById("pauseOverlay"),
  finishOverlay: document.getElementById("finishOverlay"),
  defeatOverlay: document.getElementById("defeatOverlay"),
  defeatReason: document.getElementById("defeatReason")
};

const W = canvas.width;
const H = canvas.height;
const keys = {};
const GAME_STATES = Object.freeze({
  MENU: "menu",
  COUNTDOWN: "countdown",
  RACING: "racing",
  PAUSED: "paused",
  VICTORY: "victory",
  DEFEAT: "defeat"
});
let state = GAME_STATES.MENU;
let lastTime = 0;
let raceTime = 0;
let countdownTimer = 0;
let countdownValue = 3;
let shake = 0;
let lapFlash = 0;
let selectedLevel = 1;
let beginnerMode = true;
let mouseSteer = 0;
let mouseAccelerating = false;
const glassParticles = [];
const constellationParticles = [];
let portalTransition = 0;
let audioContext = null;
let audioMaster = null;
let audioMuted = false;
let musicTimer = null;
let musicStep = 0;
let collisionSoundCooldown = 0;

const starWheel = {
  outer: 42,
  middle: -28,
  inner: 155,
  revealed: false,
  pulse: 0,
  target: 0,
  advancedStage: 0,
  rapidCharge: 0,
  rapidHits: 0,
  pulseWindow: 0
};

const track = {
  cx: W / 2,
  cy: H / 2 + 12,
  outerRX: 520,
  outerRY: 280,
  innerRX: 320,
  innerRY: 145
};

const player = {
  x: 170, y: H / 2 + 42, angle: 0, speed: 0,
  maxSpeed: beginnerMode ? 270 : 330, accel: 190, brake: 260, turnSpeed: beginnerMode ? 2.8 : 2.5,
  angleVelocity: 0,
  collisionRadius: 16,
  spinCharge: 0, assembly: 1, spinPulse: 0, drifting: false,
  polarity: "negative", polarityCharge: 100,
  checkpointIndex: 0, portalActivated: false,
  integrity: 100,
  nitro: 100, lap: 1, checkpoints: new Set(), progress: 0, finished: false
};

const vitricEdges = [
  { x: 760, y: 205, collected: false },
  { x: 1080, y: 350, collected: false },
  { x: 830, y: 580, collected: false },
  { x: 390, y: 500, collected: false },
  { x: 520, y: 260, collected: false },
  { x: 985, y: 180, collected: false }
];

const polarityBlocks = [
  { x: 575, y: 300, polarity: "positive", collected: false },
  { x: 1015, y: 485, polarity: "negative", collected: false },
  { x: 805, y: 195, polarity: "positive", collected: false },
  { x: 410, y: 540, polarity: "negative", collected: false }
];

const racingBridges = [
  { ax: 720, ay: 330, bx: 960, by: 330, required: "positive", unlocked: false },
  { ax: 720, ay: 470, bx: 960, by: 470, required: "negative", unlocked: false }
];

const skyPortals = [
  { x: 640, y: 355, radius: 36, linkedIndex: 1, cooldown: 0, openPulse: 0 },
  { x: 880, y: 535, radius: 36, linkedIndex: 0, cooldown: 0, openPulse: 0 }
];

const movingPlatforms = [
  { x: 920, y: 265, baseX: 920, baseY: 265, range: 74, speed: 1.05, axis: "y", r: 20, phase: 0 },
  { x: 560, y: 560, baseX: 560, baseY: 560, range: 82, speed: .78, axis: "x", r: 19, phase: 1.7 },
  { x: 350, y: 270, baseX: 350, baseY: 270, range: 58, speed: 1.28, axis: "y", r: 17, phase: 3.2 }
];

const unstableBridgeSegments = [
  { cx: 720, cy: 330, phase: 0, stable: true },
  { cx: 760, cy: 330, phase: 1.1, stable: true },
  { cx: 800, cy: 330, phase: 2.2, stable: true },
  { cx: 840, cy: 330, phase: 3.3, stable: true },
  { cx: 880, cy: 330, phase: 4.4, stable: true },
  { cx: 920, cy: 330, phase: 5.5, stable: true }
];

const cleavagePlanes = [
  { x: 510, y: 360, width: 150, height: 18, angle: -.18, timer: 0, state: "stable", required: "positive", fragments: [] },
  { x: 840, y: 510, width: 155, height: 18, angle: .32, timer: 1.4, state: "stable", required: "negative", fragments: [] },
  { x: 1010, y: 270, width: 130, height: 18, angle: -.38, timer: 2.8, state: "stable", required: "positive", fragments: [] }
];

const levelOneCheckpoints = [
  { x: 640, y: 150, label: "NORTH GATE" },
  { x: 1080, y: 372, label: "GLASS ARC" },
  { x: 640, y: 650, label: "FURNACE TURN" },
  { x: 170, y: 372, label: "FINISH LINE" }
];

const planisphereNodes = [
  { x: 490, y: 155, stage: 1, collected: false, targetOuter: 300, targetInner: 60 },
  { x: 1040, y: 355, stage: 2, collected: false, targetOuter: 120, targetInner: 240 },
  { x: 720, y: 615, stage: 3, collected: false, targetOuter: 210, targetInner: 330 }
];

const rivals = [
  { x: 205, y: H / 2 - 8, angle: 0, speed: beginnerMode ? 145 : 185, lap: 1, progress: 0, color: "#d8edf0", name: "VANTA" },
  { x: 238, y: H / 2 + 47, angle: 0, speed: beginnerMode ? 138 : 175, lap: 1, progress: 0, color: "#cf4d2e", name: "CRUX" },
  { x: 270, y: H / 2 - 12, angle: 0, speed: beginnerMode ? 132 : 168, lap: 1, progress: 0, color: "#70848a", name: "ONYX" }
];

const obstacles = [
  { x: 665, y: 205, r: beginnerMode ? 17 : 24 },
  { x: 990, y: 420, r: beginnerMode ? 14 : 20 },
  { x: 790, y: 565, r: beginnerMode ? 12 : 18 },
  { x: 425, y: 330, r: beginnerMode ? 11 : 17 },
  { x: 1080, y: 255, r: beginnerMode ? 10 : 15 }
];

const shards = [
  [760, 290], [845, 475], [1085, 410], [520, 520],
  [290, 260], [625, 610], [985, 195], [390, 430]
];

const crystalClusters = [
  { x: 170, y: 150, scale: 1.1, hue: "cyan" },
  { x: 1115, y: 130, scale: .85, hue: "ember" },
  { x: 1160, y: 590, scale: 1.25, hue: "cyan" },
  { x: 360, y: 640, scale: .95, hue: "ember" },
  { x: 730, y: 80, scale: .72, hue: "cyan" }
];

const fractureFields = [
  { x: 230, y: 460, rotation: -.4 },
  { x: 505, y: 125, rotation: .15 },
  { x: 925, y: 625, rotation: -.2 },
  { x: 1120, y: 330, rotation: .75 },
  { x: 715, y: 300, rotation: .3 }
];

function ellipsePoint(angle, rx, ry) {
  return { x: track.cx + Math.cos(angle) * rx, y: track.cy + Math.sin(angle) * ry };
}

function isOnTrack(x, y) {
  const dx = (x - track.cx) / track.outerRX;
  const dy = (y - track.cy) / track.outerRY;
  const outer = dx * dx + dy * dy <= 1;
  const idx = (x - track.cx) / track.innerRX;
  const idy = (y - track.cy) / track.innerRY;
  const inner = idx * idx + idy * idy <= 1;
  if (!inner) {
    const crossingBridge = racingBridges.find(bridge =>
      bridge.unlocked &&
      pointToSegmentDistance(x, y, bridge.ax, bridge.ay, bridge.bx, bridge.by) < 18
    );
    if (crossingBridge) {
      if (beginnerMode) return true;
      return unstableBridgeSegments.some(segment =>
        segment.stable &&
        Math.hypot(x - segment.cx, y - segment.cy) < 24
      );
    }
  }
  return outer && !inner;
}

function pointToSegmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function ensureAudio() {
  if (audioContext) {
    if (audioContext.state === "suspended") audioContext.resume();
    return;
  }
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  audioContext = new AudioEngine();
  audioMaster = audioContext.createGain();
  audioMaster.gain.value = audioMuted ? 0 : .32;
  audioMaster.connect(audioContext.destination);
}

function playTone(frequency, duration, type = "sine", volume = .12, slideTo = null) {
  if (audioMuted) return;
  ensureAudio();
  if (!audioContext || !audioMaster) return;
  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(.001, now + duration);
  oscillator.connect(gain);
  gain.connect(audioMaster);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

function playNoise(duration = .18, volume = .09) {
  if (audioMuted) return;
  ensureAudio();
  if (!audioContext || !audioMaster) return;
  const length = Math.floor(audioContext.sampleRate * duration);
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const source = audioContext.createBufferSource();
  const gain = audioContext.createGain();
  gain.gain.value = volume;
  source.buffer = buffer;
  source.connect(gain);
  gain.connect(audioMaster);
  source.start();
}

function playCollisionSound() {
  if (collisionSoundCooldown > 0) return;
  collisionSoundCooldown = .35;
  playNoise(.16, .12);
  playTone(90, .22, "square", .08, 38);
}

function playPortalSound() {
  playTone(180, .55, "sine", .11, 720);
  playTone(360, .42, "triangle", .06, 900);
}

function playBridgeSound() {
  playTone(220, .25, "triangle", .1, 440);
  playTone(440, .38, "sine", .08, 880);
}

function playCheckpointSound() {
  playTone(440, .12, "triangle", .08, 660);
  setTimeout(() => playTone(660, .18, "triangle", .07, 880), 70);
}

function startMusic() {
  ensureAudio();
  if (musicTimer || !audioContext) return;
  musicTimer = setInterval(() => {
    if (audioMuted || state !== GAME_STATES.RACING) return;
    const bassNotes = [55, 55, 65.41, 55, 73.42, 65.41, 49, 55];
    const beat = musicStep % bassNotes.length;
    playTone(bassNotes[beat], .16, "triangle", .035);
    if (musicStep % 2 === 0) playNoise(.035, .018);
    musicStep++;
  }, 180);
}

function spawnGlassBurst(x, y, count = 12, color = "#a7dad5") {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 45 + Math.random() * 110;
    glassParticles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: .4 + Math.random() * .55,
      size: 2 + Math.random() * 5,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - .5) * 8,
      color
    });
  }
  if (glassParticles.length > 180) glassParticles.splice(0, glassParticles.length - 180);
}

function spawnConstellationBurst(x, y, count = 18) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * .3;
    constellationParticles.push({
      x, y,
      vx: Math.cos(angle) * (35 + Math.random() * 55),
      vy: Math.sin(angle) * (35 + Math.random() * 55),
      life: .6 + Math.random() * .8,
      size: 1.5 + Math.random() * 2.5
    });
  }
  if (constellationParticles.length > 120) constellationParticles.splice(0, constellationParticles.length - 120);
}

function updateVisualParticles(dt) {
  glassParticles.forEach(particle => {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= Math.pow(.985, dt * 60);
    particle.vy *= Math.pow(.985, dt * 60);
    particle.angle += particle.spin * dt;
  });
  for (let i = glassParticles.length - 1; i >= 0; i--) {
    if (glassParticles[i].life <= 0) glassParticles.splice(i, 1);
  }

  constellationParticles.forEach(particle => {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
  });
  for (let i = constellationParticles.length - 1; i >= 0; i--) {
    if (constellationParticles[i].life <= 0) constellationParticles.splice(i, 1);
  }
}

function circlesOverlap(ax, ay, ar, bx, by, br) {
  const dx = bx - ax;
  const dy = by - ay;
  const radius = ar + br;
  return dx * dx + dy * dy <= radius * radius;
}

function isPointInsideTrackSurface(x, y, radius) {
  return [[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius]]
    .every(([offsetX, offsetY]) => isOnTrack(x + offsetX, y + offsetY));
}

function resolvePlayerCollision(oldX, oldY, impulse = 8) {
  if (!isPointInsideTrackSurface(player.x, player.y, player.collisionRadius)) {
    player.x = oldX;
    player.y = oldY;
    player.speed *= -0.16;
    player.integrity = Math.max(0, player.integrity - 8);
    shake = Math.max(shake, impulse);
    playCollisionSound();
    spawnGlassBurst(player.x, player.y, 10, "#9fcfc9");
    return true;
  }

  for (const obstacle of obstacles) {
    if (circlesOverlap(player.x, player.y, player.collisionRadius,
      obstacle.x, obstacle.y, obstacle.r)) {
      player.x = oldX;
      player.y = oldY;
      player.speed *= -0.25;
      player.nitro = Math.max(0, player.nitro - 12);
      player.spinCharge = Math.max(0, player.spinCharge - 20);
      player.integrity = Math.max(0, player.integrity - 12);
      shake = Math.max(shake, 12);
      playCollisionSound();
      spawnGlassBurst(player.x, player.y, 14);
      return true;
    }
  }

  for (const rival of rivals) {
    if (circlesOverlap(player.x, player.y, player.collisionRadius,
      rival.x, rival.y, 18)) {
      player.x = oldX;
      player.y = oldY;
      player.speed *= -0.12;
      rival.speed *= 0.82;
      player.integrity = Math.max(0, player.integrity - 6);
      shake = Math.max(shake, 9);
      playCollisionSound();
      return true;
    }
  }
  return false;
}

function updateLevelTwoHazards(dt) {
  movingPlatforms.forEach(platform => {
    platform.phase += dt * platform.speed;
    const offset = Math.sin(platform.phase) * platform.range;
    platform.x = platform.baseX + (platform.axis === "x" ? offset : 0);
    platform.y = platform.baseY + (platform.axis === "y" ? offset : 0);
  });

  unstableBridgeSegments.forEach((segment, i) => {
    const cycle = (raceTime / 1000 + segment.phase) % 5;
    segment.stable = cycle < 3.5;
  });

  cleavagePlanes.forEach((plane, i) => {
    plane.timer -= dt;
    if (plane.timer <= 0) {
      if (plane.state === "stable") {
        plane.state = "warning";
        plane.timer = .75;
      } else if (plane.state === "warning") {
        plane.state = "shattered";
        plane.timer = 1.25;
        spawnGlassBurst(plane.x, plane.y, 18,
          plane.required === "positive" ? "#ffc18a" : "#b9f5ef");
        plane.fragments = Array.from({ length: 12 }, (_, fragmentIndex) => ({
          x: (fragmentIndex - 6) * 11,
          y: 0,
          vx: (fragmentIndex - 6) * 8,
          vy: -35 - (fragmentIndex % 4) * 12,
          angle: fragmentIndex * .74
        }));
        shake = 10;
      } else {
        plane.state = "stable";
        plane.timer = 3.2 + i * .7;
      }
    }
  });
}

function formatTime(ms) {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const millis = Math.floor(ms % 1000);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

function resetRace() {
  beginnerMode = selectedLevel === 1;
  player.maxSpeed = beginnerMode ? 270 : 330;
  player.turnSpeed = beginnerMode ? 2.8 : 2.25;
  player.x = 170; player.y = H / 2 + 42; player.angle = 0;
  player.speed = 0; player.angleVelocity = 0; player.nitro = 100; player.lap = 1;
  player.spinCharge = 0; player.assembly = 1; player.spinPulse = 0; player.drifting = false;
  player.polarity = "negative"; player.polarityCharge = 100;
  player.checkpointIndex = 0; player.portalActivated = false;
  player.integrity = 100;
  player.checkpoints.clear(); player.progress = 0; player.finished = false;
  vitricEdges.forEach(edge => { edge.collected = false; });
  polarityBlocks.forEach(block => { block.collected = false; });
  racingBridges.forEach(bridge => { bridge.unlocked = false; });
  skyPortals.forEach(portal => { portal.cooldown = 0; portal.openPulse = 0; });
  glassParticles.length = 0;
  constellationParticles.length = 0;
  portalTransition = 0;
  movingPlatforms.forEach((platform, i) => {
    platform.x = platform.baseX;
    platform.y = platform.baseY;
    platform.phase = i * 1.7;
  });
  unstableBridgeSegments.forEach(segment => { segment.stable = true; });
  cleavagePlanes.forEach((plane, i) => {
    plane.timer = i * 1.4;
    plane.state = "stable";
    plane.fragments = [];
  });
  planisphereNodes.forEach(node => { node.collected = false; });
  starWheel.outer = 42;
  starWheel.middle = -28;
  starWheel.inner = 155;
  starWheel.revealed = false;
  starWheel.pulse = 0;
  starWheel.advancedStage = 0;
  starWheel.rapidCharge = 0;
  starWheel.rapidHits = 0;
  starWheel.pulseWindow = 0;
  rivals.forEach((r, i) => {
    r.x = 205 + i * 32;
    r.y = (i % 2 ? H / 2 - 8 : H / 2 + 47);
    r.angle = 0;
    r.speed = beginnerMode ? [145, 138, 132][i] : [215, 205, 198][i];
    r.lap = 1;
    r.progress = 0;
  });
  raceTime = 0;
  state = GAME_STATES.COUNTDOWN;
  countdownValue = 3;
  countdownTimer = 0;
  ui.countdown.textContent = "3";
  ui.finishOverlay.classList.add("hidden");
  ui.pauseOverlay.classList.add("hidden");
  ui.defeatOverlay.classList.add("hidden");
  ui.startOverlay.classList.add("hidden");
  ensureAudio();
  startMusic();
}

function update(dt) {
  if (state === GAME_STATES.DEFEAT || state === GAME_STATES.VICTORY) return;
  if (state === GAME_STATES.COUNTDOWN) {
    countdownTimer += dt;
    if (countdownTimer >= 1) {
      countdownTimer -= 1;
      countdownValue--;
      ui.countdown.textContent = countdownValue > 0 ? countdownValue : "GO!";
      if (countdownValue < 0) {
        ui.countdown.textContent = "";
        state = GAME_STATES.RACING;
      }
    }
    updateRivals(dt);
    updateStarWheel(dt);
    return;
  }
  if (state !== GAME_STATES.RACING) return;

  raceTime += dt * 1000;
  if (player.integrity <= 0) {
    defeatRace();
    return;
  }
  collisionSoundCooldown = Math.max(0, collisionSoundCooldown - dt);
  lapFlash = Math.max(0, lapFlash - dt);
  shake = Math.max(0, shake - dt * 20);
  portalTransition = Math.max(0, portalTransition - dt);
  updateVisualParticles(dt);
  updateStarWheel(dt);
  if (!beginnerMode) updateLevelTwoHazards(dt);

  const forward = keys.ArrowUp || keys.KeyW || mouseAccelerating;
  const back = keys.ArrowDown || keys.KeyS;
  const left = keys.ArrowLeft || keys.KeyA || mouseSteer < -.15;
  const right = keys.ArrowRight || keys.KeyD || mouseSteer > .15;
  const boosting = (keys.Space || keys.ShiftLeft) && player.nitro > 0 && player.speed > 40;
  const edgeSpinning = (keys.KeyQ || keys.KeyE) && player.spinCharge >= 18;

  player.drifting = !edgeSpinning && Math.abs(player.angleVelocity) > 0.42 &&
    Math.abs(player.speed) > 150 && (left || right);
  if (player.drifting) {
    player.spinCharge = Math.min(100, player.spinCharge + 22 * dt);
  }

  if (edgeSpinning) {
    player.spinCharge = Math.max(0, player.spinCharge - 32 * dt);
    player.spinPulse = 1;
  } else {
    player.spinPulse = Math.max(0, player.spinPulse - dt * 2);
  }

  const targetSpeed = forward
    ? player.maxSpeed + (player.assembly - 1) * 18 + (boosting ? 95 : 0) + (edgeSpinning ? 105 : 0)
    : back
      ? -70
      : 0;

  if (forward) {
    player.speed += (targetSpeed - player.speed) * Math.min(1, 2.8 * dt);
  } else if (back) {
    player.speed += (targetSpeed - player.speed) * Math.min(1, 4.1 * dt);
  } else {
    player.speed += (0 - player.speed) * Math.min(1, 1.55 * dt);
  }

  if (boosting) {
    player.nitro = Math.max(0, player.nitro - 24 * dt);
  } else {
    player.nitro = Math.min(100, player.nitro + 8 * dt);
  }
  player.speed = Math.max(-70, Math.min(
    player.maxSpeed + (player.assembly - 1) * 18 + (boosting ? 95 : 0) + (edgeSpinning ? 105 : 0),
    player.speed
  ));

  const steerInput = (right ? 1 : 0) - (left ? 1 : 0);
  const speedRatio = Math.min(1, Math.abs(player.speed) / 220);
  const targetAngleVelocity = steerInput * player.turnSpeed * (0.28 + speedRatio) *
    (player.speed < -5 ? -1 : 1);
  player.angleVelocity += (targetAngleVelocity - player.angleVelocity) * Math.min(1, 8 * dt);
  player.angle += player.angleVelocity * dt;

  const oldX = player.x;
  const oldY = player.y;
  player.x += Math.cos(player.angle) * player.speed * dt;
  player.y += Math.sin(player.angle) * player.speed * dt;

  resolvePlayerCollision(oldX, oldY, 8);

  if (!beginnerMode) {
    movingPlatforms.forEach(platform => {
      if (circlesOverlap(player.x, player.y, player.collisionRadius,
        platform.x, platform.y, platform.r)) {
        player.x = oldX;
        player.y = oldY;
        player.speed *= -.35;
        player.nitro = Math.max(0, player.nitro - 10);
        shake = 10;
        playCollisionSound();
      }
    });

    cleavagePlanes.forEach(plane => {
      if (plane.state !== "shattered") return;
      const dx = player.x - plane.x;
      const dy = player.y - plane.y;
      const localX = dx * Math.cos(-plane.angle) - dy * Math.sin(-plane.angle);
      const localY = dx * Math.sin(-plane.angle) + dy * Math.cos(-plane.angle);
      if (Math.abs(localX) < plane.width / 2 && Math.abs(localY) < plane.height / 2 + 12) {
        player.x = oldX;
        player.y = oldY;
        player.speed *= -.18;
        const polarityMatched = player.polarity === plane.required;
        player.nitro = Math.max(0, player.nitro - (polarityMatched ? 8 : 18));
        player.polarityCharge = Math.max(0, player.polarityCharge - (polarityMatched ? 4 : 25));
        if (!polarityMatched) ui.guideText.textContent =
          `Cleavage mismatch · set ${plane.required === "positive" ? "R (+)" : "F (−)"}`;
        shake = 14;
      }
    });
  }

  let collectedEdges = 0;
  vitricEdges.forEach(edge => {
    if (edge.collected) {
      collectedEdges++;
      return;
    }
    if (circlesOverlap(player.x, player.y, player.collisionRadius,
      edge.x, edge.y, 25)) {
      edge.collected = true;
      collectedEdges++;
      player.spinCharge = Math.min(100, player.spinCharge + 35);
      player.nitro = Math.min(100, player.nitro + 20);
      lapFlash = 1;
    }
  });
  player.assembly = Math.min(3, 1 + Math.floor(collectedEdges / 2));

  polarityBlocks.forEach(block => {
    if (block.collected) return;
    if (circlesOverlap(player.x, player.y, player.collisionRadius,
      block.x, block.y, 24)) {
      block.collected = true;
      setPolarity(block.polarity);
      player.polarityCharge = 100;
      player.nitro = Math.min(100, player.nitro + 15);
      lapFlash = 1;
    }
  });

  racingBridges.forEach(bridge => {
    if (bridge.unlocked) return;
    const distance = pointToSegmentDistance(player.x, player.y, bridge.ax, bridge.ay, bridge.bx, bridge.by);
    if (distance < 24 && player.polarity === bridge.required && player.polarityCharge >= 60) {
      bridge.unlocked = true;
      player.polarityCharge = 100;
      player.spinCharge = Math.min(100, player.spinCharge + 25);
      playBridgeSound();
      shake = 5;
    }
  });

  if (!beginnerMode) {
    planisphereNodes.forEach(node => {
      if (node.collected) return;
      if (circlesOverlap(player.x, player.y, player.collisionRadius,
        node.x, node.y, 31)) {
        node.collected = true;
        starWheel.advancedStage = node.stage;
        starWheel.target = node.targetOuter;
        player.spinCharge = 100;
        player.nitro = 100;
        spawnGlassBurst(player.x, player.y, 18, "#ffd19d");
        spawnConstellationBurst(player.x, player.y, 14);
        lapFlash = 1;
        shake = 8;
      }
    });
  }

  updateSkyPortals(dt);
  updateBeginnerCheckpoints();

  const trackAngle = Math.atan2(player.y - track.cy, player.x - track.cx);
  const normalized = (trackAngle + Math.PI * 2) % (Math.PI * 2);
  player.progress = normalized / (Math.PI * 2);

  if (player.progress > .22) player.checkpoints.add("east");
  if (player.progress > .48) player.checkpoints.add("south");
  if (player.progress > .72) player.checkpoints.add("west");
  if (player.progress < .08 && player.checkpoints.has("east") && player.checkpoints.has("south") && player.checkpoints.has("west")) {
    player.checkpoints.clear();
    player.lap++;
    lapFlash = 1;
  }

  updateRivals(dt);
  updateUI();
}

function skyPortalConditions() {
  const constellation = starWheel.revealed;
  const assembly = player.assembly === 3;
  const bridges = racingBridges.every(bridge => bridge.unlocked);
  return { constellation, assembly, bridges, open: constellation && assembly && bridges };
}

function updateSkyPortals(dt) {
  const conditions = skyPortalConditions();
  const conditionCount = [conditions.constellation, conditions.assembly, conditions.bridges].filter(Boolean).length;

  ui.portalStatus.textContent = conditions.open ? "OPEN" : "SEALED";
  ui.portalReadout.textContent = `${conditionCount} / 3 CONDITIONS`;
  ui.hudPortal.textContent = conditions.open ? "OPEN" : "SEALED";
  ui.hudPortal.classList.toggle("open", conditions.open);
  ui.sealConstellation.classList.toggle("active", conditions.constellation);
  ui.sealAssembly.classList.toggle("active", conditions.assembly);
  ui.sealBridges.classList.toggle("active", conditions.bridges);

  skyPortals.forEach(portal => {
    portal.cooldown = Math.max(0, portal.cooldown - dt);
    portal.openPulse = Math.max(0, portal.openPulse - dt);

    if (!conditions.open || portal.cooldown > 0) return;
    if (circlesOverlap(player.x, player.y, player.collisionRadius,
      portal.x, portal.y, portal.radius)) {
      const destination = skyPortals[portal.linkedIndex];
      player.x = destination.x;
      player.y = destination.y;
      portalTransition = .7;
      playPortalSound();
      spawnConstellationBurst(destination.x, destination.y, 24);
      spawnGlassBurst(player.x, player.y, 16, "#cffff7");
      player.speed = Math.max(player.speed, 260);
      player.nitro = 100;
      player.spinCharge = 100;
      destination.cooldown = 1.2;
      destination.openPulse = 1;
      portal.openPulse = 1;
      player.portalActivated = true;
      shake = 14;
      lapFlash = 1;
    }
  });
}

function updateBeginnerCheckpoints() {
  if (player.checkpointIndex >= levelOneCheckpoints.length) return;
  const checkpoint = levelOneCheckpoints[player.checkpointIndex];
  const dx = player.x - checkpoint.x;
  const dy = player.y - checkpoint.y;
  if (dx * dx + dy * dy > 42 * 42) return;

  if (checkpoint.label === "FINISH LINE" && !player.portalActivated) {
    ui.guideText.textContent = "Activate an open sky portal before the finish";
    return;
  }
  if (!beginnerMode && checkpoint.label === "FINISH LINE") {
    const conditions = skyPortalConditions();
    if (!conditions.open || !planisphereNodes.every(node => node.collected)) {
      ui.guideText.textContent = "Complete all three planisphere nodes";
      return;
    }
  }

  player.checkpointIndex++;
  lapFlash = 1;
  shake = 5;
  playCheckpointSound();
  if (checkpoint.label === "FINISH LINE") {
    finishRace();
  }
}

function updateRivals(dt) {
  rivals.forEach((r, i) => {
    r.progress += r.speed * dt / 1500;
    r.progress %= 1;
    r.angle = r.progress * Math.PI * 2;
    r.lap = 1 + Math.floor(r.progress + (r.progress === 0 ? 0 : 0));
    const raceAngle = r.angle - Math.PI;
    const point = ellipsePoint(raceAngle, 430 - i * 8, 210 - i * 5);
    r.x += (point.x - r.x) * Math.min(1, dt * 1.7);
    r.y += (point.y - r.y) * Math.min(1, dt * 1.7);
  });
}

function finishRace() {
  state = GAME_STATES.VICTORY;
  player.finished = true;
  playTone(440, .18, "triangle", .1, 660);
  setTimeout(() => playTone(660, .22, "triangle", .09, 880), 120);
  setTimeout(() => playTone(880, .55, "sine", .08, 1320), 260);
  document.getElementById("finishTime").textContent = `Final time ${formatTime(raceTime)}`;
  const position = getPosition();
  document.getElementById("finishEyebrow").textContent =
    position === 1
      ? `LEVEL ${selectedLevel} · QUARRY CONQUERED`
      : `LEVEL ${selectedLevel} · CIRCUIT COMPLETE`;
  document.getElementById("finishTitle").textContent = position === 1 ? "VICTORY" : `P${position} FINISH`;
  document.getElementById("victoryCheckpoints").textContent =
    `${levelOneCheckpoints.length} / ${levelOneCheckpoints.length}`;
  document.getElementById("victoryPosition").textContent = `P${position}`;
  document.querySelector(".victory-stats div strong").textContent =
    String(selectedLevel).padStart(2, "0");
  ui.finishOverlay.classList.remove("hidden");
}

function getPosition() {
  let position = 1;
  rivals.forEach(r => {
    if ((r.lap - 1 + r.progress) > (player.lap - 1 + player.progress)) position++;
  });
  return position;
}

function defeatRace(reason = "Obsidian integrity depleted.") {
  if (state === GAME_STATES.DEFEAT || state === GAME_STATES.VICTORY) return;
  state = GAME_STATES.DEFEAT;
  player.speed = 0;
  ui.defeatReason.textContent = reason;
  ui.defeatOverlay.classList.remove("hidden");
  playNoise(.28, .13);
  playTone(110, .45, "sawtooth", .07, 42);
}

function normalizeAngle(angle) {
  return ((angle % 360) + 360) % 360;
}

function setPolarity(polarity) {
  player.polarity = polarity;
  player.polarityCharge = Math.min(100, player.polarityCharge + 35);
  spawnGlassBurst(player.x, player.y, 6, polarity === "positive" ? "#ffc18a" : "#b9f5ef");
}

function wheelOffset(angle) {
  return Math.min(
    normalizeAngle(angle - starWheel.target),
    normalizeAngle(starWheel.target - angle)
  );
}

function updateStarWheel(dt) {
  starWheel.pulseWindow = Math.max(0, starWheel.pulseWindow - dt);
  if (starWheel.pulseWindow === 0) {
    starWheel.rapidHits = Math.max(0, starWheel.rapidHits - dt * 4);
  }
  starWheel.rapidCharge = Math.min(100,
    starWheel.rapidCharge + (starWheel.rapidHits > 8 ? 18 * dt : 4 * dt)
  );
  const rapidSpeed = !beginnerMode && starWheel.rapidCharge > 35 ? 66 : 18;
  starWheel.middle = normalizeAngle(starWheel.middle + dt * rapidSpeed);
  starWheel.pulse = Math.max(0, starWheel.pulse - dt);

  const outerAligned = wheelOffset(starWheel.outer) < 14;
  const middleAligned = wheelOffset(starWheel.middle) < 14;
  const innerAligned = wheelOffset(starWheel.inner) < 14;
  const aligned = outerAligned && middleAligned && innerAligned;

  if (starWheel.revealed) {
    ui.starStatus.textContent = "CONSTELLATION";
  } else if (!beginnerMode && starWheel.rapidCharge > 70) {
    ui.starStatus.textContent = `RAPID · ${Math.round(starWheel.rapidCharge)}%`;
  } else if (aligned) {
    ui.starStatus.textContent = "ALIGNED";
  } else {
    ui.starStatus.textContent = "SEEK SIGNAL";
  }

  drawStarWheel(aligned);
}

function lockStarWheel() {
  if (starWheel.revealed) return;
  if (!beginnerMode) {
    const currentNode = planisphereNodes.find(node => node.stage === starWheel.advancedStage);
    const allNodesCollected = planisphereNodes.every(node => node.collected);
    if (!allNodesCollected) {
      ui.starStatus.textContent = `NODE ${starWheel.advancedStage || 0} / 3`;
      starWheel.pulse = .35;
      return;
    }
    const stage3 = planisphereNodes[2];
    const outerAligned = wheelOffset(starWheel.outer) < 10;
    const middleAligned = wheelOffset(starWheel.middle) < 10;
    const innerAligned = Math.abs(normalizeAngle(starWheel.inner - stage3.targetInner)) < 10;
    const rapidAligned = starWheel.rapidCharge >= 70;
    const polarityAligned = racingBridges.every(bridge => bridge.unlocked) &&
      player.polarity === (starWheel.advancedStage === 3 ? "negative" : "positive");
    if (outerAligned && middleAligned && innerAligned && rapidAligned && polarityAligned) {
      starWheel.revealed = true;
      starWheel.pulse = 1;
      player.nitro = 100;
      player.spinCharge = 100;
      playPortalSound();
      spawnConstellationBurst(player.x, player.y, 32);
      ui.starStatus.textContent = "TRI-CONSTELLATION";
    } else {
      starWheel.pulse = .35;
      ui.starStatus.textContent = "ROTATE NODE III";
    }
    return;
  }

  const aligned = wheelOffset(starWheel.outer) < 14 &&
    wheelOffset(starWheel.middle) < 14 &&
    wheelOffset(starWheel.inner) < 14;

  if (aligned) {
    starWheel.revealed = true;
    starWheel.pulse = 1;
    player.nitro = 100;
    player.spinCharge = 100;
    ui.starStatus.textContent = "CONSTELLATION";
  } else {
    starWheel.pulse = .35;
    ui.starStatus.textContent = "MISALIGNED";
  }
}

function updateBeginnerGuide() {
  if (!beginnerMode) return;
  if (player.checkpointIndex < levelOneCheckpoints.length) {
    const checkpoint = levelOneCheckpoints[player.checkpointIndex];
    ui.guideText.textContent = `Next: ${checkpoint.label}`;
  }
  const nextBlock = polarityBlocks.find(block => !block.collected);
  if (nextBlock) {
    ui.guideText.textContent = `Drive to the ${nextBlock.polarity === "positive" ? "+" : "−"} polarity block`;
    return;
  }
  const nextBridge = racingBridges.find(bridge => !bridge.unlocked);
  if (nextBridge) {
    ui.guideText.textContent = `Press ${nextBridge.required === "positive" ? "R (+)" : "F (−)"} to unlock the bridge`;
    return;
  }
  ui.guideText.textContent = "Follow the glowing arrows — finish the lap";
}

function updateAdvancedGuide() {
  if (beginnerMode) return;
  const nextNode = planisphereNodes.find(node => !node.collected);
  if (nextNode) {
    ui.guideText.textContent = `Activate Planisphere Node ${nextNode.stage}`;
  } else if (!starWheel.revealed) {
    ui.guideText.textContent =
      `Rapid rotate Z/X · match polarity · lock (${Math.round(starWheel.rapidCharge)}%)`;
  } else if (!racingBridges.every(bridge => bridge.unlocked)) {
    ui.guideText.textContent = "Match polarity to stabilize both bridges";
  } else {
    ui.guideText.textContent = "Sky portals open · cross the finish";
  }
}

function updateRaceHud() {
  ui.hudLevel.textContent = String(selectedLevel).padStart(2, "0");
  ui.hudIntegrity.textContent = `${Math.max(0, Math.round(player.integrity))}%`;

  const lapCount = beginnerMode ? 2 : 3;
  const lapProgress = Math.max(0, Math.min(1, player.progress));
  const completedLaps = Math.max(0, Math.min(lapCount - 1, player.lap - 1));
  const progress = Math.round(((completedLaps + lapProgress) / lapCount) * 100);
  ui.hudProgress.textContent = `${progress}%`;
  ui.hudProgressFill.style.width = `${progress}%`;

  ui.hudObjective.textContent = ui.guideText.textContent || "FOLLOW THE ROUTE";
}

function updateUI() {
  ui.speed.textContent = Math.round(Math.abs(player.speed) * .78);
  ui.nitro.style.width = `${player.nitro}%`;
  ui.spin.style.width = `${player.spinCharge}%`;
  ui.polarityStatus.textContent = player.polarity === "positive" ? "+" : "−";
  ui.polarityCharge.style.width = `${player.polarityCharge}%`;
  ui.polarityCharge.style.background = player.polarity === "positive"
    ? "linear-gradient(90deg,#ff6238,#ffc277)"
    : "linear-gradient(90deg,#5daeb2,#cffbf5)";
  document.querySelectorAll("[data-polarity]").forEach(button => {
    button.classList.toggle("active", button.dataset.polarity === player.polarity);
  });
  const bridgeCount = racingBridges.filter(bridge => bridge.unlocked).length;
  ui.bridgeStatus.textContent = `${bridgeCount} / ${racingBridges.length} BRIDGES`;
  ui.assemblyLevel.textContent = ["I", "II", "III"][player.assembly - 1];
  ui.assemblyRings.forEach((ring, i) => {
    ring.classList.toggle("active", i < player.assembly);
  });
  ui.lap.innerHTML = `${Math.min(player.lap, beginnerMode ? 2 : 3)}<span>/${beginnerMode ? 2 : 3}</span>`;
  const position = getPosition();
  ui.position.innerHTML = `${position}<span>/4</span>`;
  ui.timer.textContent = formatTime(raceTime);
  ui.checkpointStatus.textContent =
    `${Math.min(player.checkpointIndex + 1, levelOneCheckpoints.length)} / ${levelOneCheckpoints.length}`;
  ui.checkpointList.forEach((marker, i) => {
    marker.classList.toggle("active", i < player.checkpointIndex);
  });
  updateBeginnerGuide();
  updateAdvancedGuide();
  updateRaceHud();
}

function draw() {
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);

  drawGround();
  drawTrack();
  drawLevelOneCheckpoints();
  drawPlanisphereNodes();
  drawLevelTwoHazards();
  drawBeginnerGuideRoute();
  drawSkyPortals();
  drawRacingBridges();
  drawPolarityBlocks();
  drawVitricEdges();
  drawObstacles();
  rivals.forEach(r => drawCar(r.x, r.y, r.angle, r.color, false));
  drawCar(player.x, player.y, player.angle, "#f05a32", true);
  drawVisualParticles();
  drawPortalTransition();
  drawVignette();
  ctx.restore();
}

function drawLevelTwoHazards() {
  if (beginnerMode) return;

  movingPlatforms.forEach(platform => {
    ctx.save();
    ctx.translate(platform.x, platform.y);
    ctx.fillStyle = "#20292a";
    ctx.strokeStyle = "#98c5c1";
    ctx.shadowColor = "#78d8d3";
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, platform.r + 8, platform.r * .58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ff9a55";
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  unstableBridgeSegments.forEach(segment => {
    ctx.save();
    ctx.translate(segment.cx, segment.cy);
    ctx.globalAlpha = segment.stable ? 1 : .18;
    ctx.fillStyle = segment.stable ? "#536c6d" : "#17191a";
    ctx.strokeStyle = segment.stable ? "#b6e7e2" : "#38403f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-18, -12, 36, 24, 5);
    ctx.fill();
    ctx.stroke();
    if (!segment.stable) {
      ctx.strokeStyle = "#ff7242";
      ctx.beginPath();
      ctx.moveTo(-12, 0); ctx.lineTo(12, 0);
      ctx.stroke();
    }
    ctx.restore();
  });

  cleavagePlanes.forEach(plane => {
    ctx.save();
    ctx.translate(plane.x, plane.y);
    ctx.rotate(plane.angle);
    if (plane.state !== "shattered") {
      ctx.fillStyle = plane.state === "warning"
        ? "rgba(255,112,66,.38)"
        : "rgba(126,170,168,.28)";
      ctx.strokeStyle = plane.state === "warning" ? "#ff9a55" : "#a1d0cb";
      ctx.lineWidth = plane.state === "warning" ? 3 : 1.5;
      ctx.shadowColor = plane.state === "warning" ? "#ff5a24" : "transparent";
      ctx.shadowBlur = plane.state === "warning" ? 14 : 0;
      ctx.beginPath();
      ctx.moveTo(-plane.width / 2, 0);
      for (let i = 1; i < 9; i++) {
        const x = -plane.width / 2 + plane.width * i / 8;
        ctx.lineTo(x, (i % 2 ? -7 : 7));
      }
      ctx.lineTo(plane.width / 2, 0);
      ctx.lineTo(plane.width / 2, plane.height);
      ctx.lineTo(-plane.width / 2, plane.height);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = plane.required === "positive" ? "#ffc18a" : "#b9f5ef";
      ctx.font = '700 9px "Oxanium", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(plane.required === "positive" ? "+" : "−", 0, 9);
    } else {
      plane.fragments.forEach(fragment => {
        ctx.save();
        ctx.translate(fragment.x, fragment.y);
        ctx.rotate(fragment.angle);
        ctx.fillStyle = "#87aaa7";
        ctx.beginPath();
        ctx.moveTo(-6, -5); ctx.lineTo(7, -2); ctx.lineTo(3, 7); ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    }
    ctx.restore();
  });
}

function drawBeginnerGuideRoute() {
  if (!beginnerMode) return;
  ctx.save();
  ctx.fillStyle = "rgba(173,241,235,.82)";
  ctx.strokeStyle = "rgba(211,255,250,.9)";
  ctx.shadowColor = "#78d8d3";
  ctx.shadowBlur = 8;
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI + i * (Math.PI * 2 / 10);
    const point = ellipsePoint(angle, 425, 215);
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(angle + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-7, -7);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawPlanisphereNodes() {
  if (beginnerMode) return;
  planisphereNodes.forEach(node => {
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.rotate(performance.now() * (.001 + node.stage * .0003));
    ctx.strokeStyle = node.collected ? "#72bcb5" : "#ffd19d";
    ctx.shadowColor = node.collected ? "#78d8d3" : "#ff9a55";
    ctx.shadowBlur = node.collected ? 18 : 24;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 27, 27, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = node.collected ? "#5e9b96" : "#c96f3d";
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#eefafa";
    ctx.font = '700 10px "Oxanium", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(node.stage), 0, 1);
    ctx.restore();
  });
}

function drawLevelOneCheckpoints() {
  levelOneCheckpoints.forEach((checkpoint, i) => {
    const active = i === player.checkpointIndex;
    const complete = i < player.checkpointIndex;
    ctx.save();
    ctx.translate(checkpoint.x, checkpoint.y);
    ctx.strokeStyle = complete ? "#77c6bd" : active ? "#ffc18a" : "#58605f";
    ctx.shadowColor = active ? "#ff9a55" : "transparent";
    ctx.shadowBlur = active ? 14 : 0;
    ctx.lineWidth = active ? 4 : 2;
    ctx.beginPath();
    if (checkpoint.label === "FINISH LINE") {
      ctx.moveTo(0, -42); ctx.lineTo(0, 42);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = active ? "#edf0e8" : "#6f7776";
      for (let row = -3; row <= 3; row++) {
        for (let col = -1; col <= 1; col++) {
          if ((row + col) % 2 === 0) ctx.fillRect(col * 10 - 15, row * 12, 10, 12);
        }
      }
    } else {
      ctx.ellipse(0, 0, 24, 24, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(performance.now() * .001);
      ctx.beginPath();
      ctx.moveTo(0, -32); ctx.lineTo(7, -18); ctx.lineTo(-7, -18); ctx.closePath();
      ctx.fillStyle = active ? "#ffb16d" : ctx.strokeStyle;
      ctx.fill();
    }
    ctx.restore();
  });
}

function drawGround() {
  ctx.fillStyle = "#171719";
  ctx.fillRect(0, 0, W, H);

  const obsidian = ctx.createRadialGradient(track.cx, track.cy, 40, track.cx, track.cy, 620);
  obsidian.addColorStop(0, "#302d2c");
  obsidian.addColorStop(.55, "#1b1b1d");
  obsidian.addColorStop(1, "#0b0c0d");
  ctx.fillStyle = obsidian;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.globalAlpha = .42;
  ctx.strokeStyle = "#77767a";
  ctx.lineWidth = 1;
  for (let y = 72; y < H; y += 86) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= W; x += 80) {
      ctx.lineTo(x + (y % 160 ? 12 : -8), y + Math.sin(x * .012 + y) * 7);
    }
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = "rgba(191,172,145,.08)";
  ctx.lineWidth = 1;
  for (let x = -400; x < W + 400; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 240, H);
    ctx.stroke();
  }
  for (let y = 20; y < H; y += 58) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y + 18);
    ctx.stroke();
  }

  ctx.fillStyle = "#2a211b";
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, track.outerRX + 75, track.outerRY + 55, 0, 0, Math.PI * 2);
  ctx.fill();

  drawFractures();
  drawCrystalClusters();
}

function drawFractures() {
  ctx.save();
  fractureFields.forEach(field => {
    ctx.save();
    ctx.translate(field.x, field.y);
    ctx.rotate(field.rotation);
    ctx.strokeStyle = "rgba(191,220,218,.38)";
    ctx.shadowColor = "#80aaa7";
    ctx.shadowBlur = 5;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-52, 5);
    ctx.lineTo(-18, -8);
    ctx.lineTo(4, 18);
    ctx.lineTo(38, 2);
    ctx.lineTo(68, 16);
    ctx.moveTo(-18, -8);
    ctx.lineTo(-27, -34);
    ctx.moveTo(4, 18);
    ctx.lineTo(15, 46);
    ctx.moveTo(38, 2);
    ctx.lineTo(50, -24);
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();
}

function drawCrystalClusters() {
  crystalClusters.forEach((cluster, clusterIndex) => {
    ctx.save();
    ctx.translate(cluster.x, cluster.y);
    ctx.scale(cluster.scale, cluster.scale);
    const warm = cluster.hue === "ember";
    ctx.shadowColor = warm ? "#ff762f" : "#82dcd6";
    ctx.shadowBlur = 18;

    for (let i = -2; i <= 2; i++) {
      const height = 24 + Math.abs(i) * 5 + ((i + clusterIndex) % 2) * 8;
      ctx.save();
      ctx.rotate(i * .18);
      ctx.translate(i * 9, 0);
      ctx.fillStyle = warm
        ? "rgba(190,64,30,.92)"
        : "rgba(76,145,146,.92)";
      ctx.strokeStyle = warm ? "#ffb06a" : "#b8f5ed";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-7, 14);
      ctx.lineTo(-4, -height * .55);
      ctx.lineTo(3, -height);
      ctx.lineTo(8, -height * .45);
      ctx.lineTo(7, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  });
}

function drawTrack() {
  ctx.save();
  ctx.fillStyle = "rgba(5,6,7,.78)";
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, track.outerRX + 18, track.outerRY + 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#16191a";
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, track.outerRX, track.outerRY, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#241f1b";
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, track.innerRX, track.innerRY, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#b8c8c7";
  ctx.globalAlpha = .42;
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, (track.outerRX + track.innerRX) / 2, (track.outerRY + track.innerRY) / 2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = "#6e7a79";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, track.outerRX, track.outerRY, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#090b0c";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, track.innerRX, track.innerRY, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "#eef6ee";
  ctx.globalAlpha = .85;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(170, H / 2 - 10);
  ctx.lineTo(170, H / 2 + 95);
  ctx.stroke();
  ctx.globalAlpha = 1;

  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? "#17191a" : "#e8eddf";
    ctx.fillRect(166 + (i % 2) * 12, H / 2 - 10 + i * 9, 12, 9);
  }
  ctx.restore();

  drawLavaPit();
  drawQuarryDetails();
}

function drawLavaPit() {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(track.cx, track.cy, track.innerRX - 24, track.innerRY - 20, 0, 0, Math.PI * 2);
  const grad = ctx.createRadialGradient(track.cx, track.cy, 30, track.cx, track.cy, 180);
  grad.addColorStop(0, "#ff6a28");
  grad.addColorStop(.18, "#cf3d1b");
  grad.addColorStop(.32, "#742116");
  grad.addColorStop(.72, "#191516");
  grad.addColorStop(.86, "#4b2020");
  grad.addColorStop(1, "#111315");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.clip();
  ctx.globalAlpha = .55;
  ctx.strokeStyle = "#ff8a38";
  ctx.lineWidth = 3;
  for (let i = -180; i < 200; i += 38) {
    ctx.beginPath();
    ctx.moveTo(track.cx - 250, track.cy + i * .45);
    ctx.bezierCurveTo(track.cx - 80, track.cy + i * .7, track.cx + 50, track.cy + i * .2, track.cx + 230, track.cy + i * .55);
    ctx.stroke();
  }
  ctx.restore();
}

function drawQuarryDetails() {
  ctx.save();
  ctx.translate(track.cx - 30, track.cy - 20);
  ctx.fillStyle = "#0d1010";
  ctx.strokeStyle = "#424a49";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-85, 55); ctx.lineTo(-50, -12); ctx.lineTo(-20, -45); ctx.lineTo(20, 25); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(35, 60); ctx.lineTo(65, 5); ctx.lineTo(105, -28); ctx.lineTo(130, 38); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();

  shards.forEach(([x, y], i) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(i * .73);
    ctx.fillStyle = i % 2 ? "#a9c1c1" : "#5d7475";
    ctx.beginPath();
    ctx.moveTo(0, -12); ctx.lineTo(9, 5); ctx.lineTo(2, 12); ctx.lineTo(-8, 3); ctx.closePath();
    ctx.fill();
    ctx.restore();
  });
}

function drawSkyPortals() {
  const conditions = skyPortalConditions();
  skyPortals.forEach((portal, i) => {
    ctx.save();
    ctx.translate(portal.x, portal.y);
    ctx.rotate(performance.now() * (i % 2 ? -.0012 : .0012));

    ctx.globalAlpha = conditions.open ? 1 : .28;
    ctx.strokeStyle = conditions.open ? "#bdfbf4" : "#697776";
    ctx.shadowColor = conditions.open ? "#78d8d3" : "transparent";
    ctx.shadowBlur = conditions.open ? 18 : 0;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, portal.radius, portal.radius * .72, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.ellipse(0, 0, portal.radius - 9, (portal.radius - 9) * .72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let s = 0; s < 7; s++) {
      const a = s / 7 * Math.PI * 2;
      ctx.fillStyle = conditions.open ? "#cffff7" : "#596362";
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 25, Math.sin(a) * 18, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (portal.openPulse > 0) {
      ctx.globalAlpha = portal.openPulse;
      ctx.strokeStyle = "#effffc";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, portal.radius + (1 - portal.openPulse) * 34,
        (portal.radius + (1 - portal.openPulse) * 34) * .72, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  });
}

function drawPolarityBlocks() {
  polarityBlocks.forEach((block, i) => {
    if (block.collected) return;
    ctx.save();
    ctx.translate(block.x, block.y);
    ctx.rotate(performance.now() * .002 * (i % 2 ? -1 : 1));
    ctx.shadowBlur = 16;
    ctx.shadowColor = block.polarity === "positive" ? "#ff8a45" : "#78d8d3";
    ctx.fillStyle = block.polarity === "positive" ? "#9d4428" : "#356b70";
    ctx.strokeStyle = block.polarity === "positive" ? "#ffc18a" : "#b9f5ef";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(-15, -15, 30, 30);
    ctx.fill();
    ctx.stroke();
    ctx.rotate(-performance.now() * .002 * (i % 2 ? -1 : 1));
    ctx.fillStyle = "#edfafa";
    ctx.font = '700 22px "Oxanium", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(block.polarity === "positive" ? "+" : "−", 0, 1);
    ctx.restore();
  });
}

function drawRacingBridges() {
  racingBridges.forEach(bridge => {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineWidth = bridge.unlocked ? 24 : 18;
    ctx.strokeStyle = bridge.unlocked
      ? (bridge.required === "positive" ? "#b85a32" : "#3d7b7d")
      : "#17191a";
    ctx.shadowColor = bridge.unlocked
      ? (bridge.required === "positive" ? "#ff8a45" : "#78d8d3")
      : "transparent";
    ctx.shadowBlur = bridge.unlocked ? 18 : 0;
    ctx.beginPath();
    ctx.moveTo(bridge.ax, bridge.ay);
    ctx.lineTo(bridge.bx, bridge.by);
    ctx.stroke();

    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = bridge.unlocked
      ? (bridge.required === "positive" ? "#ffd3aa" : "#c7fff9")
      : "#555c5c";
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  });
}

function drawVitricEdges() {
  vitricEdges.forEach((edge, i) => {
    if (edge.collected) return;
    ctx.save();
    ctx.translate(edge.x, edge.y);
    ctx.rotate(performance.now() * .0015 + i);
    ctx.shadowColor = "#80d8d4";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#a8ddd8";
    ctx.strokeStyle = "#eafffb";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(12, -4);
    ctx.lineTo(7, 14);
    ctx.lineTo(-9, 9);
    ctx.lineTo(-12, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
}

function drawObstacles() {
  obstacles.forEach(o => {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.fillStyle = "#090a0a";
    ctx.beginPath();
    ctx.moveTo(-o.r, o.r * .3); ctx.lineTo(-o.r * .5, -o.r); ctx.lineTo(o.r * .5, -o.r * .7); ctx.lineTo(o.r, o.r * .2); ctx.lineTo(o.r * .2, o.r); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#8fa9a9";
    ctx.globalAlpha = .5;
    ctx.stroke();
    ctx.restore();
  });
}

function drawStarWheel(aligned) {
  const starCtx = ui.starWheel.getContext("2d");
  const sw = ui.starWheel.width;
  const sh = ui.starWheel.height;
  const cx = sw / 2;
  const cy = sh / 2;
  starCtx.clearRect(0, 0, sw, sh);

  const base = starCtx.createRadialGradient(cx, cy, 8, cx, cy, 82);
  base.addColorStop(0, "#111719");
  base.addColorStop(1, "#080a0b");
  starCtx.fillStyle = base;
  starCtx.beginPath();
  starCtx.arc(cx, cy, 82, 0, Math.PI * 2);
  starCtx.fill();

  const constellation = [
    [0, -38], [22, -21], [34, 4], [18, 31],
    [-8, 38], [-30, 16], [-24, -14], [0, -38]
  ];
  const constellationAlpha = starWheel.revealed ? 1 : aligned ? .72 : .12;
  starCtx.save();
  starCtx.globalAlpha = constellationAlpha;
  starCtx.strokeStyle = "#a8ddd8";
  starCtx.lineWidth = starWheel.revealed ? 2 : 1;
  starCtx.shadowColor = "#80d8d4";
  starCtx.shadowBlur = starWheel.revealed ? 10 : 2;
  starCtx.beginPath();
  constellation.forEach(([x, y], i) => {
    if (i === 0) starCtx.moveTo(cx + x, cy + y);
    else starCtx.lineTo(cx + x, cy + y);
  });
  starCtx.stroke();
  constellation.forEach(([x, y], i) => {
    starCtx.fillStyle = i % 2 ? "#eafffb" : "#82bbb8";
    starCtx.beginPath();
    starCtx.arc(cx + x, cy + y, i === 0 ? 3.5 : 2.5, 0, Math.PI * 2);
    starCtx.fill();
  });
  starCtx.restore();

  const rings = [
    { inner: 58, outer: 78, angle: starWheel.outer },
    { inner: 38, outer: 54, angle: starWheel.middle },
    { inner: 18, outer: 34, angle: starWheel.inner }
  ];

  rings.forEach((ring, ringIndex) => {
    const apertureWidth = 24;
    for (let i = 0; i < 72; i++) {
      const a1 = i / 72 * Math.PI * 2;
      const a2 = (i + 1) / 72 * Math.PI * 2;
      const degree = normalizeAngle(a1 * 180 / Math.PI);
      const apertureCenter = normalizeAngle(ring.angle);
      const maskTarget = apertureCenter;
      const angleOffset = normalizeAngle(degree - normalizeAngle(maskTarget));
      if (Math.min(angleOffset, 360 - angleOffset) < apertureWidth) continue;

      starCtx.fillStyle = ringIndex === 0
        ? "rgba(46,57,58,.97)"
        : ringIndex === 1
          ? "rgba(24,34,35,.98)"
          : "rgba(12,18,19,.99)";
      starCtx.beginPath();
      starCtx.arc(cx, cy, ring.outer, a1, a2);
      starCtx.arc(cx, cy, ring.inner, a2, a1, true);
      starCtx.closePath();
      starCtx.fill();
    }

    starCtx.strokeStyle = ringIndex === 0 ? "#89aaa9" : "#526665";
    starCtx.lineWidth = 1;
    starCtx.beginPath();
    starCtx.arc(cx, cy, ring.outer, 0, Math.PI * 2);
    starCtx.stroke();
  });

  starCtx.fillStyle = "#b8e8e3";
  starCtx.beginPath();
  starCtx.arc(cx, cy, 5, 0, Math.PI * 2);
  starCtx.fill();
  starCtx.strokeStyle = "#516867";
  starCtx.beginPath();
  starCtx.arc(cx, cy, 10, 0, Math.PI * 2);
  starCtx.stroke();

  if (starWheel.pulse > 0) {
    starCtx.strokeStyle = `rgba(170,255,242,${starWheel.pulse})`;
    starCtx.lineWidth = 3;
    starCtx.beginPath();
    starCtx.arc(cx, cy, 84 + (1 - starWheel.pulse) * 18, 0, Math.PI * 2);
    starCtx.stroke();
  }
}

function drawCar(x, y, angle, color, isPlayer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(0,0,0,.42)";
  ctx.beginPath();
  ctx.ellipse(-2, 5, 21, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#090b0c";
  ctx.beginPath();
  ctx.roundRect(-15, -15, 10, 7, 2);
  ctx.roundRect(7, -15, 10, 7, 2);
  ctx.roundRect(-15, 8, 10, 7, 2);
  ctx.roundRect(7, 8, 10, 7, 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(12, -11); ctx.lineTo(-14, -10); ctx.lineTo(-20, -5);
  ctx.lineTo(-20, 5); ctx.lineTo(-14, 10); ctx.lineTo(12, 11); ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,.38)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-12, -9); ctx.lineTo(11, -9); ctx.lineTo(17, -4);
  ctx.moveTo(-12, 9); ctx.lineTo(11, 9); ctx.lineTo(17, 4);
  ctx.stroke();

  ctx.fillStyle = "#1b2526";
  ctx.beginPath();
  ctx.moveTo(9, -8); ctx.lineTo(-7, -7); ctx.lineTo(-11, 0); ctx.lineTo(-7, 7); ctx.lineTo(9, 8); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.5)";
  ctx.stroke();

  ctx.fillStyle = "#080a0b";
  ctx.fillRect(-17, -12, 5, 24);
  ctx.fillStyle = "#d7e5e3";
  ctx.globalAlpha = .8;
  ctx.fillRect(-15, -8, 2, 16);
  ctx.globalAlpha = 1;

  ctx.fillStyle = "#baf7ef";
  ctx.fillRect(15, -7, 3, 4); ctx.fillRect(15, 3, 3, 4);
  if (isPlayer) {
    ctx.fillStyle = "#ff8a45";
    ctx.fillRect(-23, -6, 4, 12);
    ctx.strokeStyle = "#ffc4a2";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = "#94d9d4";
    ctx.globalAlpha = .45 + player.spinPulse * .55;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 28 + player.assembly * 2, 20 + player.assembly * 2,
      performance.now() * .003, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    if (player.drifting) {
      ctx.fillStyle = "rgba(120,200,197,.42)";
      ctx.beginPath();
      ctx.ellipse(-18, 0, 12 + Math.abs(player.angleVelocity) * 4, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (keys.Space || keys.ShiftLeft) {
      ctx.fillStyle = "#ff6a2a";
      ctx.beginPath();
      ctx.moveTo(-22, -5); ctx.lineTo(-36 - Math.random() * 8, -2);
      ctx.lineTo(-22, 0); ctx.closePath();
      ctx.moveTo(-22, 5); ctx.lineTo(-36 - Math.random() * 8, 2);
      ctx.lineTo(-22, 0); ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawVisualParticles() {
  glassParticles.forEach(particle => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, particle.life);
    ctx.translate(particle.x, particle.y);
    ctx.rotate(particle.angle);
    ctx.fillStyle = particle.color;
    ctx.shadowColor = particle.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(-particle.size, particle.size * .35);
    ctx.lineTo(0, -particle.size);
    ctx.lineTo(particle.size * .8, particle.size * .5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  constellationParticles.forEach(particle => {
    ctx.save();
    ctx.globalAlpha = Math.min(1, particle.life * 1.8);
    ctx.fillStyle = "#dffffa";
    ctx.shadowColor = "#80d8d4";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function drawPortalTransition() {
  if (portalTransition <= 0) return;
  const strength = 1 - portalTransition / .7;
  ctx.save();
  ctx.globalAlpha = portalTransition * .7;
  const radial = ctx.createRadialGradient(player.x, player.y, 10,
    player.x, player.y, 220 + strength * 180);
  radial.addColorStop(0, "rgba(220,255,249,.95)");
  radial.addColorStop(.25, "rgba(112,209,202,.45)");
  radial.addColorStop(.8, "rgba(38,91,94,.12)");
  radial.addColorStop(1, "rgba(10,12,13,0)");
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, W, H);

  ctx.translate(player.x, player.y);
  ctx.rotate(performance.now() * .018);
  ctx.strokeStyle = "rgba(205,255,249,.9)";
  ctx.lineWidth = 4;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 35 + i * 22 + strength * 80,
      18 + i * 11 + strength * 45, i * .45, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawVignette() {
  const grad = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 680);
  grad.addColorStop(.55, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(0,0,0,.48)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (lapFlash > 0) {
    ctx.fillStyle = `rgba(255, 90, 36, ${lapFlash * .12})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function loop(timestamp) {
  const dt = Math.min(.033, (timestamp - lastTime) / 1000 || 0);
  lastTime = timestamp;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", e => {
  if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space","KeyQ","KeyE","KeyZ","KeyX","KeyV","KeyB","KeyC","KeyR","KeyF","KeyP","Enter","Escape"].includes(e.code)) e.preventDefault();
  if (e.code === "KeyZ") {
    starWheel.outer = normalizeAngle(starWheel.outer - (beginnerMode ? 6 : 14));
    if (!beginnerMode) {
      starWheel.rapidHits++;
      starWheel.pulseWindow = .8;
      starWheel.rapidCharge = Math.min(100, starWheel.rapidCharge + 7);
    }
  }
  if (e.code === "KeyX") {
    starWheel.outer = normalizeAngle(starWheel.outer + (beginnerMode ? 6 : 14));
    if (!beginnerMode) {
      starWheel.rapidHits++;
      starWheel.pulseWindow = .8;
      starWheel.rapidCharge = Math.min(100, starWheel.rapidCharge + 7);
    }
  }
  if (e.code === "KeyV") starWheel.inner = normalizeAngle(starWheel.inner - 6);
  if (e.code === "KeyB") starWheel.inner = normalizeAngle(starWheel.inner + 6);
  if (e.code === "KeyC" && !e.repeat) lockStarWheel();
  if (e.code === "KeyR" && !e.repeat) setPolarity("positive");
  if (e.code === "KeyF" && !e.repeat) setPolarity("negative");
  if ((e.code === "Enter" || e.code === "Escape") && !e.repeat) {
    if (state === GAME_STATES.VICTORY ||
      state === GAME_STATES.DEFEAT ||
      state === GAME_STATES.MENU) resetRace();
  }
  if (e.code === "KeyP" && !e.repeat) togglePause();
  keys[e.code] = true;
});
window.addEventListener("keyup", e => { keys[e.code] = false; });

canvas.addEventListener("mousemove", event => {
  const rect = canvas.getBoundingClientRect();
  const localX = ((event.clientX - rect.left) / rect.width) * W;
  mouseSteer = Math.max(-1, Math.min(1, (localX - W / 2) / (W / 2)));
});
canvas.addEventListener("mouseleave", () => {
  mouseSteer = 0;
  mouseAccelerating = false;
  keys.Space = false;
});
canvas.addEventListener("mousedown", event => {
  event.preventDefault();
  if (event.button === 0) mouseAccelerating = true;
  if (event.button === 1) lockStarWheel();
  if (event.button === 2) {
    setPolarity(player.polarity === "positive" ? "negative" : "positive");
  }
});
canvas.addEventListener("mouseup", event => {
  if (event.button === 0) mouseAccelerating = false;
});
canvas.addEventListener("contextmenu", event => event.preventDefault());

document.querySelectorAll("[data-key]").forEach(button => {
  const key = button.dataset.key;
  const press = event => {
    event.preventDefault();
    keys[key] = true;
  };
  const release = event => {
    event.preventDefault();
    keys[key] = false;
  };
  button.addEventListener("pointerdown", press);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("pointerleave", release);
});

document.querySelectorAll("[data-wheel]").forEach(button => {
  button.addEventListener("click", () => {
    const action = button.dataset.wheel;
    if (action === "outer-left") {
      starWheel.outer = normalizeAngle(starWheel.outer - (beginnerMode ? 12 : 18));
      if (!beginnerMode) {
        starWheel.rapidHits++;
        starWheel.pulseWindow = .8;
        starWheel.rapidCharge = Math.min(100, starWheel.rapidCharge + 7);
      }
    }
    if (action === "outer-right") {
      starWheel.outer = normalizeAngle(starWheel.outer + (beginnerMode ? 12 : 18));
      if (!beginnerMode) {
        starWheel.rapidHits++;
        starWheel.pulseWindow = .8;
        starWheel.rapidCharge = Math.min(100, starWheel.rapidCharge + 7);
      }
    }
    if (action === "inner-left") starWheel.inner = normalizeAngle(starWheel.inner - 12);
    if (action === "inner-right") starWheel.inner = normalizeAngle(starWheel.inner + 12);
  });
});

document.getElementById("starLock").addEventListener("click", lockStarWheel);
document.querySelectorAll("[data-polarity]").forEach(button => {
  button.addEventListener("click", () => setPolarity(button.dataset.polarity));
});

document.getElementById("startButton").addEventListener("click", resetRace);
document.getElementById("restartButton").addEventListener("click", resetRace);
document.getElementById("retryButton").addEventListener("click", resetRace);
document.getElementById("pauseButton").addEventListener("click", togglePause);
document.getElementById("resumeButton").addEventListener("click", togglePause);
document.getElementById("audioButton").addEventListener("click", () => {
  ensureAudio();
  audioMuted = !audioMuted;
  if (audioMaster) audioMaster.gain.value = audioMuted ? 0 : .32;
  const button = document.getElementById("audioButton");
  button.classList.toggle("muted", audioMuted);
  button.textContent = audioMuted ? "×" : "♪";
  button.setAttribute("aria-label", audioMuted ? "Unmute audio" : "Mute audio");
  if (!audioMuted) playTone(440, .12, "triangle", .08, 660);
});
document.querySelectorAll("[data-level]").forEach(button => {
  button.addEventListener("click", () => {
    selectedLevel = Number(button.dataset.level);
    beginnerMode = selectedLevel === 1;
    document.querySelectorAll("[data-level]").forEach(option => {
      option.classList.toggle("active", option === button);
    });
    document.getElementById("levelButton").textContent = `LEVEL ${selectedLevel}`;
    ui.hudLevel.textContent = String(selectedLevel).padStart(2, "0");
    document.querySelector(".checkpoint-panel > span").textContent =
      `LEVEL ${selectedLevel} CHECKPOINTS`;
  });
});
document.getElementById("levelButton").addEventListener("click", () => {
  ui.startOverlay.classList.remove("hidden");
});

function togglePause() {
  if (state === GAME_STATES.RACING || state === GAME_STATES.COUNTDOWN) {
    state = GAME_STATES.PAUSED;
    ui.pauseOverlay.classList.remove("hidden");
  } else if (state === GAME_STATES.PAUSED) {
    state = GAME_STATES.RACING;
    ui.pauseOverlay.classList.add("hidden");
  }
}

updateUI();
updateStarWheel(0);
updateSkyPortals(0);
requestAnimationFrame(loop);
