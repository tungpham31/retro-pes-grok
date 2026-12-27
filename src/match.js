import * as THREE from 'three';
import { PITCH, buildStadium, rippleGoalNet, impactGoalNet, setGoalNetOpacity, applyTimeOfDay, applyStadium, updateStadiumAtmosphere, updateStadiumScoreboard, updateStadiumJumbotron, updateGoalFlashes, updateCurlTrajectory, STADIUM_IDS } from './stadium.js';

function normalizeTimeOfDay(value) {
  if (value === 'night') return 'night';
  if (value === 'evening' || value === 'dusk') return 'evening';
  return 'day';
}

function makeTrophyMesh() {
  const gold = new THREE.MeshStandardMaterial({
    color: 0xf0c14b,
    metalness: 0.86,
    roughness: 0.22,
    emissive: 0x8a6410,
    emissiveIntensity: 0.38,
  });
  const group = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.28, 16), gold);
  bowl.position.y = 0.42;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.028, 8, 18), gold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.56;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.22, 10), gold);
  stem.position.y = 0.2;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.07, 14), gold);
  base.position.y = 0.05;
  const handleL = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 12, Math.PI), gold);
  handleL.position.set(-0.24, 0.42, 0);
  handleL.rotation.z = Math.PI / 2;
  const handleR = handleL.clone();
  handleR.position.x = 0.24;
  handleR.rotation.z = -Math.PI / 2;
  group.add(bowl, rim, stem, base, handleL, handleR);
  group.scale.setScalar(1.18);
  return group;
}

function makeConfetti(count = 240) {
  const geo = new THREE.PlaneGeometry(0.22, 0.13);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  const dummy = new THREE.Object3D();
  const bits = [];
  for (let i = 0; i < count; i++) {
    bits.push({
      x: (Math.random() - 0.5) * 22,
      y: 5.4 + Math.random() * 8,
      z: (Math.random() - 0.5) * 16,
      vx: (Math.random() - 0.5) * 1.4,
      vy: -1.1 - Math.random() * 1.6,
      vz: (Math.random() - 0.5) * 1.1,
      rx: Math.random() * Math.PI,
      ry: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 6,
      color: i % 3 === 0 ? 0xf0c14b : i % 3 === 1 ? 0xfff1c2 : 0xffffff,
    });
    dummy.position.set(bits[i].x, bits[i].y, bits[i].z);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, new THREE.Color(bits[i].color));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.visible = false;
  mesh.userData.bits = bits;
  mesh.userData.dummy = dummy;
  return mesh;
}

function makeCornerRing() {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.55, 2.05, 36),
    new THREE.MeshBasicMaterial({
      color: 0xf6e7b0,
      transparent: true,
      opacity: 0.46,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.045;
  ring.visible = false;
  ring.renderOrder = 4;
  return ring;
}

function makeKnuckleTrail() {
  const group = new THREE.Group();
  group.visible = false;
  const rings = [];
  for (let i = 0; i < 7; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.16 + i * 0.018, 0.018, 6, 14),
      new THREE.MeshBasicMaterial({
        color: i % 2 ? 0xd7f3ff : 0xffffff,
        transparent: true,
        opacity: 0.46 - i * 0.04,
        depthWrite: false,
      }),
    );
    ring.userData.lag = 0.045 * (i + 1);
    group.add(ring);
    rings.push(ring);
  }
  group.userData.rings = rings;
  group.userData.hist = [];
  return group;
}

function makeFourthOfficial() {
  const g = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: 0xc68642 });
  const shirt = new THREE.MeshLambertMaterial({ color: 0x1f2937 });
  const shorts = new THREE.MeshLambertMaterial({ color: 0x374151 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.64, 0.24), shirt);
  torso.position.y = 1.18;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), skin);
  head.position.y = 1.64;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.2), shorts);
  legs.position.y = 0.52;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.12), shirt);
  arm.position.set(0.28, 1.42, 0);
  arm.rotation.z = -0.85;
  const board = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 80;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.58, 0.06),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 0.7),
    new THREE.MeshBasicMaterial({ color: 0x39ff7a, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  glow.position.z = 0.04;
  board.add(plate, glow);
  board.position.set(0.42, 1.92, 0.08);
  g.add(torso, head, legs, arm, board);
  g.visible = false;
  g.userData.board = board;
  g.userData.canvas = canvas;
  g.userData.tex = tex;
  g.userData.arm = arm;
  return g;
}

function makeLinesmanFlag() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.78, 6),
    new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
  );
  pole.position.y = 0.39;
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.3),
    new THREE.MeshBasicMaterial({ color: 0xffb020, side: THREE.DoubleSide }),
  );
  cloth.position.set(0.24, 0.66, 0);
  g.add(pole, cloth);
  g.visible = false;
  g.userData.cloth = cloth;
  return g;
}

function makeFkFoam() {
  const group = new THREE.Group();
  const arc = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.085, 8, 36, Math.PI * 1.55),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    }),
  );
  arc.rotation.x = Math.PI / 2;
  arc.rotation.z = -Math.PI * 0.78;
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 0.28),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  wall.rotation.x = -Math.PI / 2;
  group.add(arc, wall);
  group.visible = false;
  group.userData.arc = arc;
  group.userData.wall = wall;
  group.renderOrder = 5;
  arc.renderOrder = 5;
  wall.renderOrder = 5;
  return group;
}

function paintStoppageBoard(official, added) {
  if (!official?.userData?.canvas) return;
  const canvas = official.userData.canvas;
  const g = canvas.getContext('2d');
  g.fillStyle = '#04140a';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#39ff7a';
  g.shadowColor = '#39ff7a';
  g.shadowBlur = 16;
  g.font = 'bold 52px Arial Black, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(`+${added}`, canvas.width / 2, canvas.height / 2 + 2);
  official.userData.tex.needsUpdate = true;
}
import { createPlayerMesh, animatePlayer, restylePlayer, setRefereeCard } from './players.js';
import { FORMATION_IDS, formationById, mentalityByLevel, tenManSlot } from './formations.js';
import { createTurfFx } from './turfFx.js';
import {
  attachBall,
  ballSpeed,
  clearOwner,
  createBallState,
  detachBall,
  GROUND_Y,
  collideBallCylinder,
  integrateFreeBall,
  interceptPoint,
  predictTrajectory,
  setBallAngular,
  setWetPitch,
  RAIN_SKID_FACTOR,
} from './ballPhysics.js';
import { collectOffsideIds, isForwardPass, offsideRestartExempt, secondLastLineX } from './offside.js';
import { applyWetPitch, createRain } from './weather.js';
import { teamBench } from './teams.js';
import { applyCondition, assignBenchConditions, assignSquadConditions, formCard } from './condition.js';

const REF_KIT = { shirt: '#1c1c1c', shorts: '#111111', socks: '#111111', trim: '#2a2a2a', pattern: 'solid' };
const LINESMAN_KIT = { shirt: '#1f2937', shorts: '#111827', socks: '#111827', trim: '#f0c14b', pattern: 'solid' };

const DIFF = {
  beginner: { speed: 0.76, react: 0.5, shoot: 13, mistake: 0.36, press: 0.4, tempo: 0.58, rush: 0.22, pass: 0.16, oneTouch: 0.06, intercept: 0.52, gkErr: 1.62, shotSpread: 0.16 },
  amateur: { speed: 0.84, react: 0.38, shoot: 15, mistake: 0.26, press: 0.55, tempo: 0.72, rush: 0.34, pass: 0.22, oneTouch: 0.12, intercept: 0.68, gkErr: 1.35, shotSpread: 0.12 },
  regular: { speed: 0.96, react: 0.2, shoot: 18, mistake: 0.12, press: 0.78, tempo: 1.0, rush: 0.58, pass: 0.35, oneTouch: 0.22, intercept: 0.84, gkErr: 0.62, shotSpread: 0.08 },
  professional: { speed: 1.02, react: 0.14, shoot: 20, mistake: 0.08, press: 0.88, tempo: 1.12, rush: 0.7, pass: 0.41, oneTouch: 0.34, intercept: 0.92, gkErr: 0.42, shotSpread: 0.05 },
  top: { speed: 1.06, react: 0.1, shoot: 22, mistake: 0.05, press: 0.95, tempo: 1.22, rush: 0.82, pass: 0.46, oneTouch: 0.48, intercept: 1, gkErr: 0.28, shotSpread: 0.03 },
  easy: { speed: 0.84, react: 0.38, shoot: 15, mistake: 0.26, press: 0.55, tempo: 0.72, rush: 0.34, pass: 0.22, oneTouch: 0.12, intercept: 0.68, gkErr: 1.35, shotSpread: 0.12 },
  normal: { speed: 0.96, react: 0.2, shoot: 18, mistake: 0.12, press: 0.78, tempo: 1.0, rush: 0.58, pass: 0.35, oneTouch: 0.22, intercept: 0.84, gkErr: 0.62, shotSpread: 0.08 },
  hard: { speed: 1.06, react: 0.1, shoot: 22, mistake: 0.05, press: 0.95, tempo: 1.22, rush: 0.82, pass: 0.46, oneTouch: 0.48, intercept: 1, gkErr: 0.28, shotSpread: 0.03 },
};

const REPLAY_CAMS = [
  { id: 1, key: 'broadcast', label: 'BROADCAST' },
  { id: 2, key: 'behind', label: 'BEHIND GOAL' },
  { id: 3, key: 'pitchside', label: 'PITCHSIDE' },
];

const REPLAY_HZ = 30;
const REPLAY_SECONDS = 4.6;
const REPLAY_PLAYBACK = 3.5;
const REPLAY_SPEED = 0.55;

const SQUAD = 11;
const MAX_SUBS = 3;
const CAMERA_MODES = ['wide', 'long', 'dynamic'];

function dampCritically(current, vel, target, dt, omega, maxSpeed) {
  const x = current - target;
  const exp = Math.exp(-omega * dt);
  let next = target + (x + (vel + omega * x) * dt) * exp;
  let nextVel = (vel - omega * (vel + omega * x) * dt) * exp;
  const step = next - current;
  const cap = Math.max(0.001, maxSpeed) * dt;
  if (Math.abs(step) > cap) {
    next = current + Math.sign(step) * cap;
    nextVel = Math.sign(step) * maxSpeed;
  }
  return [next, nextVel];
}

const COMMENTARY_KEY = 'ubunbun-commentary';

function readCommentaryOn() {
  try {
    const raw = localStorage.getItem(COMMENTARY_KEY);
    if (raw == null) return true;
    return raw !== '0' && raw !== 'off' && raw !== 'false';
  } catch {
    return true;
  }
}

function writeCommentaryOn(on) {
  try {
    localStorage.setItem(COMMENTARY_KEY, on ? '1' : '0');
  } catch {
    // Ignore private-mode storage failures.
  }
}

function emptyPerf() {
  return { goals: 0, assists: 0, sot: 0, saves: 0, tackles: 0, passes: 0 };
}

function playerRating(perf = emptyPerf()) {
  const raw = 6
    + (perf.goals || 0) * 1.05
    + (perf.assists || 0) * 0.55
    + (perf.sot || 0) * 0.16
    + (perf.saves || 0) * 0.38
    + (perf.tackles || 0) * 0.14
    + (perf.passes || 0) * 0.035;
  return Math.max(5, Math.min(9.5, Math.round(raw * 10) / 10));
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function len(x, z) {
  return Math.hypot(x, z);
}

export class MatchEngine {
  constructor(canvas, audio) {
    this.canvas = canvas;
    this.audio = audio;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(21.4, 1, 0.05, 320);
    this.world = buildStadium(this.scene);
    this.turf = createTurfFx(this.scene);
    this.knuckleTrail = makeKnuckleTrail();
    this.scene.add(this.knuckleTrail);
    this.cornerRing = makeCornerRing();
    this.scene.add(this.cornerRing);
    this.passTargetRing = makeCornerRing();
    this.passTargetRing.material = this.passTargetRing.material.clone();
    this.passTargetRing.material.color.set(0x9be7ff);
    this.passTargetRing.material.opacity = 0.38;
    this.scene.add(this.passTargetRing);
    this.fourthOfficial = makeFourthOfficial();
    this.scene.add(this.fourthOfficial);
    this.fkFoam = makeFkFoam();
    this.scene.add(this.fkFoam);
    this.linesmen = [];
    this.rain = createRain(this.scene);
    this.offsideLine = this.makeOffsideLine();
    this.scene.add(this.offsideLine);
    this.players = [];
    this.meshes = [];
    this.badges = [];
    this.menuAngle = 0.6;
    this.camPos = new THREE.Vector3(0, 10.4, 30.6);
    this.ref = null;
    this.time = 0;
    this.look = new THREE.Vector3();
    this.mode = 'menu';
    this.paused = false;
    this.banner = '';
    this.bannerT = 0;
    this.config = null;
    this.charge = 0;
    this.charging = false;
    this.passCharge = 0;
    this.passCharging = false;
    this.lobCharge = 0;
    this.lobCharging = false;
    this.throughCharge = 0;
    this.throughCharging = false;
    this.setPieceT = 0;
    this.timeOfDay = 'day';
    this.shielding = false;
    this.shieldCallT = 0;
    this.trophyCeremony = null;
    this.trophyMesh = null;
    this.confetti = makeConfetti();
    this.scene.add(this.confetti);
    this.finesseShot = false;
    this.chipShotArmed = false;
    this.chipLive = false;
    this.chipShotApexM = 0;
    this.chipShotBackspin = false;
    this.keeperParryReboundLive = false;
    this.giveAndGoBurstSpeedMs = 0;
    this.superCancelT = 0;
    this.superCancelActive = false;
    this.lastVolleySpeed = 0;
    this.lastVolleyTiming = '';
    this.chipPillT = 0;
    this.finessePillT = 0;
    this.knucklePillT = 0;
    this.mentalityPillT = 0;
    this.fingertipPillT = 0;
    this.lastFirstTouchDist = 0;
    this.lastCloseControlDist = 0;
    this.loftedThroughBackspinCheck = false;
    this.netRippleTriggered = false;
    this.jumboGoalT = 0;
    this.wallJumpPillT = 0;
    this.wallJumpArmed = false;
    this.cornerZone = 'spot';
    this.shortCornerMate = null;
    this.attackSpellT = 0;
    this.terraceT = 0;
    this.secondPresser = null;
    this.secondPresserAway = null;
    this.forceSecondMan = false;
    this.secondManHoldT = 0;
    this.secondManHoldAwayT = 0;
    this.lastCrossT = 0;
    this.fourthBoardT = 0;
    this.divotSlideT = 0;
    this.skillTapT = 0;
    this.rouletteT = 0;
    this.roulettePillT = 0;
    this.bodyFeintT = 0;
    this.bodyFeintPlayer = null;
    this.feintLateralBurstM = 0;
    this.defenderAnkleBreakTriggered = false;
    this.advantagePlayTriggered = false;
    this.dummyLetThroughTriggered = false;
    this.shieldHoldUpActive = false;
    this.rainBallSkidSpeedFactor = 1;
    this.cornerSwingLateralM = 0;
    this.knuckleballDipM = 0;
    this.knockOnPillT = 0;
    this.backheelPillT = 0;
    this.backheelCoolT = 0;
    this.rabonaPillT = 0;
    this.drivenCrossPillT = 0;
    this.cutbackPillT = 0;
    this.offsideSkipLock = 0;
    this.replayCam = 1;
    this.replaySlow = false;
    this.pendingRunOns = [];
    this.sprintTapT = [0, 0];
    this.fkFoamT = 0;
    this.fkFoamLive = false;
    this.closeTapT = [0, 0];
    this.stepOverT = 0;
    this.stepOverPlayer = null;
    this.strategy = null;
    this.strategies = [null, null];
    this.keeperUp = null;
    this.keeperParries = 0;
    this.keeperCatches = 0;
    this.skillHeldLive = [false, false];
    this.forceSkillPreview = false;
    this.prevOwnerTeam = null;
    this.crowdWaveT = 0;
    this.stoppage = null;
    this.stoppageEvents = 0;
    this.halfStoppage = { goals: 0, fouls: 0, cards: 0, subs: 0 };
    this.lineupSkipLock = 0;
    this.oneTwoWindow = 0;
    this.oneTwoRunner = null;
    this.lastPasser = null;
    this.passInFlight = null;
    this.pendingOneTwo = false;
    this.cameraFlashT = 0;
    this.crowdWaveT = 0;
    this.celebDustT = 0;
    this.gkRushT = 0;
    this.gkRushHold = false;
    this.gkRushAwayHold = false;
    this.offsideTrapT = 0;
    this.offsideTrapTeam = 0;
    this.fkCurl = 0;
    this.fkDip = 0;
    this.wallPlayers = [];
    this.wallJumpT = 0;
    this.yellowCard = null;
    this.redCard = null;
    this.redCards = [0, 0];
    this.training = false;
    this.trainingWall = false;
    this.directFkCam = false;
    this.quickFk = false;
    this.panenkaLive = false;
    this.setPieceTakerIndex = 0;
    this.pendingFoul = null;
    this.advantage = null;
    this.crowdPulse = 0;
    this.callout = '';
    this.calloutT = 0;
    this.commentary = '';
    this.commentaryT = 0;
    this.commentaryOn = readCommentaryOn();
    this.camShakeT = 0;
    this.shotLog = [];
    this.pendingShot = null;
    this.penaltyAim = 0;
    this.penaltyLive = false;
    this.penaltyTeam = 0;
    this.shootout = null;
    this.throughCallT = 0;
    this.woodworkLock = 0;
    this.boundGraceT = 0;
    this.weather = 'clear';
    this.cameraMode = 'wide';
    this.stadium = 'sansiro';
    this.versus = false;
    this.cpuVsCpu = false;
    this.onlineRole = '';
    this.extraTime = false;
    this.etHalf = 30;
    this.controlledAway = 20;
    this.benches = [[], []];
    this.subsLeft = [MAX_SUBS, MAX_SUBS];
    this.retired = [];
    this.subGraphic = null;
    this.subGraphicT = 0;
    this.offside = null;
    this.pendingOffside = null;
    this.indirectFk = false;
    this.formationId = '4-4-2';
    this.awayFormationId = '4-4-2';
    this.mentality = [2, 2];
    this.strategy = null;
    this.strategies = [null, null];
    this.keeperUp = null;
    this.skillHeldLive = [false, false];
    this.prevOwnerTeam = null;
    this.aerialLock = 0;
    this.replayBuf = [];
    this.replayAcc = 0;
    this.goalLog = [];
    this.goalReel = null;
    this.lobTapT = [0, 0];
    this.pendingLob = null;
    this.receiveIntent = [{ axis: { x: 0, z: 0, mag: 0 }, sprint: false }, { axis: { x: 0, z: 0, mag: 0 }, sprint: false }];
    this.oneTouch = [null, null];
    this.lastGoalTelemetry = null;
    this.replayTelemetry = null;
    this.cameraToast = '';
    this.cameraToastT = 0;
    this.resetIdleBall();
    this.prediction = [];
    this.resize();
  }

  resetIdleBall() {
    this.ball = createBallState();
    this.prediction = [];
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  begin(config) {
    this.clearPlayers();
    this.config = config;
    this.mode = 'match';
    this.paused = false;
    this.half = 1;
    this.elapsed = 0;
    this.duration = config.minutes * 60;
    this.score = [0, 0];
    this.stats = [
      { shots: 0, onTarget: 0, passes: 0, passOk: 0, poss: 0, tackles: 0, corners: 0, offsides: 0 },
      { shots: 0, onTarget: 0, passes: 0, passOk: 0, poss: 0, tackles: 0, corners: 0, offsides: 0 },
    ];
    this.timeOfDay = normalizeTimeOfDay(config.timeOfDay);
    this.weather = config.weather === 'rain' ? 'rain' : 'clear';
    this.cameraMode = CAMERA_MODES.includes(config.cameraMode) ? config.cameraMode : 'wide';
    this.stadium = STADIUM_IDS.includes(config.stadium) ? config.stadium : 'sansiro';
    this.versus = !!config.versus && !config.training && !config.shootout && !config.cpuVsCpu;
    this.cpuVsCpu = !!config.cpuVsCpu && !config.training && !config.shootout && !this.versus;
    if (this.cpuVsCpu) this.config.difficulty = 'top';
    this.onlineRole = config.onlineRole || '';
    this.halfTimeHoldT = 0;
    this.extraTime = !!config.extraTime && !config.training && !config.shootout;
    this.etHalf = 30;
    this.controlledAway = 20;
    this.benches = [teamBench(config.home), teamBench(config.away)];
    assignBenchConditions(this.benches[0], 5);
    assignBenchConditions(this.benches[1], 8);
    this.subsLeft = [MAX_SUBS, MAX_SUBS];
    this.retired = [];
    this.subGraphic = null;
    this.subGraphicT = 0;
    this.formationId = FORMATION_IDS.includes(config.formation) ? config.formation : '4-4-2';
    this.awayFormationId = FORMATION_IDS.includes(config.awayFormation) ? config.awayFormation : '4-4-2';
    this.mentality = [2, 2];
    this.strategy = null;
    this.strategies = [null, null];
    this.keeperUp = null;
    this.skillHeldLive = [false, false];
    this.prevOwnerTeam = null;
    this.closeTapT = [0, 0];
    this.stepOverT = 0;
    this.stepOverPlayer = null;
    this.aerialLock = 0;
    applyTimeOfDay(this.world, this.scene, this.renderer, this.timeOfDay);
    applyStadium(this.world, this.scene, this.stadium);
    applyTimeOfDay(this.world, this.scene, this.renderer, this.timeOfDay);
    this.applyWeather();
    this.replayBuf = [];
    this.replayAcc = 0;
    this.replayFrames = [];
    this.replayClock = 0;
    this.replaySkipLock = 0;
    this.goalLog = [];
    this.goalReel = null;
    this.lobTapT = [0, 0];
    this.pendingLob = null;
    this.receiveIntent = [{ axis: { x: 0, z: 0, mag: 0 }, sprint: false }, { axis: { x: 0, z: 0, mag: 0 }, sprint: false }];
    this.oneTouch = [null, null];
    this.lastGoalTelemetry = null;
    this.replayTelemetry = null;
    this.cameraToast = '';
    this.cameraToastT = 0;
    this.shielding = false;
    this.shieldCallT = 0;
    this.clearTrophyCeremony();
    this.throwSwingT = 0;
    this.throwLong = false;
    this.throwMate = null;
    this.cornerAim = null;
    this.cornerBall = null;
    this.cornerCurl = 0;
    this.cornerSide = null;
    this.lastShotT = 0;
    this.closeCallT = 0;
    this.boundGraceT = 0;
    this.controlled = 9;
    this.controlledAway = 20;
    this.switchLock = 0;
    this.charge = 0;
    this.charging = false;
    this.passCharge = 0;
    this.passCharging = false;
    this.lobCharge = 0;
    this.lobCharging = false;
    this.throughCharge = 0;
    this.throughCharging = false;
    this.setPieceT = 0;
    this.setPieceTeam = 0;
    this.finesseShot = false;
    this.superCancelT = 0;
    this.superCancelActive = false;
    this.chipPillT = 0;
    this.finessePillT = 0;
    this.attackSpellT = 0;
    this.terraceT = 0;
    this.oneTwoWindow = 0;
    this.oneTwoRunner = null;
    this.lastPasser = null;
    this.passInFlight = null;
    this.pendingOneTwo = false;
    this.cameraFlashT = 0;
    this.celebDustT = 0;
    this.statsTicker = '';
    this.statsTickerT = 0;
    this.statsTickerPending = 0;
    this.statsTickerShown = { 30: false, 60: false };
    this.sweetSpotT = 0;
    this.sweetSpotGlowT = 0;
    this.gkRushT = 0;
    this.gkRushHold = false;
    this.gkRushAwayHold = false;
    this.offsideTrapT = 0;
    this.offsideTrapTeam = 0;
    this.crowdWaveT = 0;
    this.fkCurl = 0;
    this.fkDip = 0;
    this.wallPlayers = [];
    this.wallJumpT = 0;
    this.yellowCard = null;
    this.redCard = null;
    this.redCards = [0, 0];
    this.training = !!config.training;
    this.trainingWall = false;
    this.directFkCam = false;
    this.quickFk = false;
    this.panenkaLive = false;
    this.setPieceTakerIndex = 0;
    this.pendingFoul = null;
    this.advantage = null;
    this.crowdPulse = 0;
    this.callout = '';
    this.calloutT = 0;
    this.commentary = '';
    this.commentaryT = 0;
    this.commentaryOn = readCommentaryOn();
    this.camShakeT = 0;
    this.shotLog = [];
    this.pendingShot = null;
    this.penaltyAim = 0;
    this.penaltyLive = false;
    this.penaltyTeam = 0;
    this.shootout = config.shootout ? { active: true, kicks: [[], []], order: 0, sudden: false, done: false } : null;
    this.throughCallT = 0;
    this.woodworkLock = 0;
    this.offside = null;
    this.pendingOffside = null;
    this.indirectFk = false;
    this.phase = 'kickoff';
    this.phaseT = 0;
    this.kickoffTeam = 0;
    this.replayGoal = 1;
    this.replayLabel = false;
    this.instantReplay = false;
    this.replayResume = null;
    this.goalNetHit = false;
    this.manualSwitchT = 0;
    this.message = 'KICK OFF';
    this.chipShotArmed = false;
    this.superCancelT = 0;
    this.superCancelActive = false;
    this.chipPillT = 0;
    this.finessePillT = 0;
    this.knucklePillT = 0;
    this.mentalityPillT = 0;
    this.fingertipPillT = 0;
    this.jumboGoalT = 0;
    this.wallJumpPillT = 0;
    this.wallJumpArmed = false;
    this.cornerZone = 'spot';
    this.shortCornerMate = null;
    this.attackSpellT = 0;
    this.terraceT = 0;
    this.secondPresser = null;
    this.secondPresserAway = null;
    this.forceSecondMan = false;
    this.secondManHoldT = 0;
    this.secondManHoldAwayT = 0;
    this.lastCrossT = 0;
    this.fourthBoardT = 0;
    this.divotSlideT = 0;
    this.skillTapT = 0;
    this.rouletteT = 0;
    this.roulettePillT = 0;
    this.bodyFeintT = 0;
    this.bodyFeintPlayer = null;
    this.feintLateralBurstM = 0;
    this.defenderAnkleBreakTriggered = false;
    this.advantagePlayTriggered = false;
    this.dummyLetThroughTriggered = false;
    this.shieldHoldUpActive = false;
    this.rainBallSkidSpeedFactor = 1;
    this.cornerSwingLateralM = 0;
    this.knuckleballDipM = 0;
    this.knockOnPillT = 0;
    this.backheelPillT = 0;
    this.backheelCoolT = 0;
    this.rabonaPillT = 0;
    this.drivenCrossPillT = 0;
    this.cutbackPillT = 0;
    this.offsideSkipLock = 0;
    this.replayCam = 1;
    this.replaySlow = false;
    this.pendingRunOns = [];
    this.sprintTapT = [0, 0];
    this.fkFoamT = 0;
    this.fkFoamLive = false;
    this.closeTapT = [0, 0];
    this.stepOverT = 0;
    this.stepOverPlayer = null;
    this.stoppage = null;
    this.stoppageEvents = 0;
    this.halfStoppage = { goals: 0, fouls: 0, cards: 0, subs: 0 };
    this.lineupSkipLock = 0.12;
    this.turf?.clearDivots?.();
    if (this.fourthOfficial) this.fourthOfficial.visible = false;
    if (this.knuckleTrail) this.knuckleTrail.visible = false;
    this.chargeAge = 0;
    this.lobChargeAge = 0;
    this.fakeShotT = 0;
    this.fakeShotPlayer = null;
    this.spawnTeams(config);
    assignSquadConditions(this.players.filter((p) => p.team === 0), 19);
    assignSquadConditions(this.players.filter((p) => p.team === 1), 37);
    this.setupKickoff(0);
    this.audio.startCrowd();
    if (config.shootout) this.startShootout(true);
    else if (config.training) this.startTraining();
    else this.startLineup();
    this.badges = [];
    this.camera.fov = 22.6;
    this.camera.updateProjectionMatrix();
    this.camPos.set(0, 18.0, 15.2);
    this.camVelX = 0;
    this.camVelY = 0;
    this.camVelZ = 0;
    this.lookVelX = 0;
    this.lookVelY = 0;
    this.lookVelZ = 0;
    this.look.set(0, 0.54, -3.6);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  clearPlayers() {
    for (const mesh of this.meshes) this.scene.remove(mesh);
    if (this.ref?.mesh) this.scene.remove(this.ref.mesh);
    for (const linesman of this.linesmen || []) {
      if (linesman?.mesh) this.scene.remove(linesman.mesh);
    }
    for (const badge of this.badges) {
      this.scene.remove(badge);
      badge.material.map?.dispose();
      badge.material.dispose();
      badge.geometry.dispose();
    }
    this.meshes = [];
    this.players = [];
    this.ref = null;
    this.linesmen = [];
    this.badges = [];
  }

  placePitchBadges(config) {
    const sides = [
      { team: config.home, kit: config.homeKit, x: -5.05 },
      { team: config.away, kit: config.awayKit, x: 5.05 },
    ];
    for (const side of sides) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const g = canvas.getContext('2d');
      g.clearRect(0, 0, 256, 256);
      g.fillStyle = 'rgba(18, 28, 16, 0.12)';
      g.beginPath();
      g.ellipse(128, 132, 118, 112, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = side.kit.shirt;
      g.beginPath();
      g.arc(128, 128, 112, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = side.kit.trim || '#f8fafc';
      g.lineWidth = 12;
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(128, 128, 98, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = side.kit.shorts || '#111827';
      g.beginPath();
      g.arc(128, 128, 78, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = side.kit.trim || '#f8fafc';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(128, 128, 78, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = side.kit.shirt;
      g.beginPath();
      g.moveTo(128, 68);
      g.lineTo(164, 98);
      g.lineTo(152, 162);
      g.lineTo(104, 162);
      g.lineTo(92, 98);
      g.closePath();
      g.fill();
      g.fillStyle = '#f8fafc';
      g.font = 'bold 28px Arial Black, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(side.team.code || 'FC', 128, 124);
      g.fillStyle = side.kit.trim || '#f8fafc';
      for (const sx of [108, 128, 148]) {
        g.beginPath();
        g.arc(sx, 176, 5, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = 'rgba(40, 70, 28, 0.16)';
      for (let i = 0; i < 90; i++) {
        g.fillRect((i * 37) % 256, (i * 53) % 256, 3, 2);
      }
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.repeat.x = -1;
      map.offset.x = 1;
      map.needsUpdate = true;
      const badge = new THREE.Mesh(
        new THREE.CircleGeometry(3.15, 48),
        new THREE.MeshBasicMaterial({
          map,
          transparent: true,
          opacity: 0.58,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        }),
      );
      badge.rotation.x = -Math.PI / 2;
      badge.position.set(side.x * 1.18, 0.045, 0);
      badge.renderOrder = 2;
      this.scene.add(badge);
      this.badges.push(badge);
    }
  }

  spawnTeams(config) {
    const kits = [config.homeKit, config.awayKit];
    const gks = [config.homeGk, config.awayGk];
    const teams = [config.home, config.away];
    for (let team = 0; team < 2; team++) {
      for (let slot = 0; slot < SQUAD; slot++) {
        const role = this.slotDef(team, slot);
        const kit = role.role === 'gk' ? (gks[team] || kits[team]) : kits[team];
        const mesh = createPlayerMesh(kit, team * SQUAD + slot, {
          number: slot + 1,
          keeper: role.role === 'gk',
          captain: slot === 9,
          armband: kit.trim || '#f0c14b',
          look: teams[team].look,
          slot,
        });
        mesh.userData.kit = kit;
        mesh.rotation.y = team === 0 ? 0 : Math.PI;
        this.scene.add(mesh);
        this.meshes.push(mesh);
        const spd = teams[team].stats.spd;
        this.players.push({
          id: team * SQUAD + slot,
          team,
          slot,
          role: role.role,
          pos: role.pos,
          name: teams[team].names[slot],
          number: slot + 1,
          kit,
          yellow: false,
          red: false,
          sentOff: false,
          hidden: false,
          perf: emptyPerf(),
          x: 0,
          z: 0,
          vx: 0,
          vz: 0,
          facing: team === 0 ? 0 : Math.PI,
          stamina: 1,
          burstT: 0,
          baseSpeedMul: 0.88 + spd * 0.018,
          speedMul: 0.88 + spd * 0.018,
          form: 'normal',
          formMul: 1,
          formArrow: '→',
          formColor: '#22c55e',
          foot: (slot + team) % 5 === 0 ? 'L' : 'R',
          kickT: 0,
          tackleT: 0,
          slide: false,
          recoverT: 0,
          feintT: 0,
          feintCd: 0,
          runT: 0,
          wallJumpT: 0,
          wallHoldT: 0,
          thinkT: Math.random() * 0.2,
          diveT: 0,
          diveSide: 1,
          holdT: 0,
          headerT: 0,
          headerCd: 0,
          volleyT: 0,
          diveHeaderT: 0,
          bicycleT: 0,
          mesh,
        });
      }
    }
    const refMesh = createPlayerMesh(REF_KIT, 22, { number: 0, keeper: false, referee: true });
    refMesh.userData.arrow.visible = false;
    refMesh.userData.ring.visible = false;
    if (refMesh.userData.cursor) refMesh.userData.cursor.visible = false;
    if (refMesh.userData.cursorNum) refMesh.userData.cursorNum.visible = false;
    if (refMesh.userData.runCue) refMesh.userData.runCue.visible = false;
    refMesh.rotation.y = 0;
    this.scene.add(refMesh);
    this.ref = { x: 0.3, z: 8.1, vx: 0, vz: 0, facing: Math.PI, mesh: refMesh };
    this.spawnLinesmen();
  }

  spawnLinesmen() {
    this.linesmen = [];
    for (let i = 0; i < 2; i++) {
      const mesh = createPlayerMesh(LINESMAN_KIT, 30 + i, { number: 0, keeper: false, referee: true });
      mesh.userData.arrow.visible = false;
      mesh.userData.ring.visible = false;
      if (mesh.userData.cursor) mesh.userData.cursor.visible = false;
      if (mesh.userData.cursorNum) mesh.userData.cursorNum.visible = false;
      if (mesh.userData.runCue) mesh.userData.runCue.visible = false;
      const flag = makeLinesmanFlag();
      mesh.add(flag);
      mesh.userData.linesmanFlag = flag;
      this.scene.add(mesh);
      const side = i === 0 ? -1 : 1;
      this.linesmen.push({
        half: side,
        x: side * 18,
        z: -(PITCH.halfW + 1.42),
        vx: 0,
        vz: 0,
        facing: Math.PI / 2,
        flagT: 0,
        mesh,
      });
    }
  }

  attackDir(team) {
    const homePositive = (this.half % 2) === 1;
    if (team === 0) return homePositive ? 1 : -1;
    return homePositive ? -1 : 1;
  }

  isHumanTeam(team) {
    if (this.cpuVsCpu) return false;
    return team === 0 || (this.versus && team === 1);
  }

  cpuBrain(team) {
    return this.cpuVsCpu || team === 1;
  }

  humanSlot(team) {
    return team === 1 ? 1 : 0;
  }

  controlledId(team) {
    return team === 1 ? this.controlledAway : this.controlled;
  }

  setControlled(team, id) {
    if (team === 1) this.controlledAway = id;
    else this.controlled = id;
  }

  halfClockEnd() {
    if (this.half === 1) return this.duration / 2;
    if (this.half === 2) return this.duration;
    if (this.half === 3) return this.duration + this.etHalf;
    return this.duration + this.etHalf * 2;
  }

  halfLabel() {
    if (this.training) return 'TRN';
    if (this.half === 1) return '1st';
    if (this.half === 2) return '2nd';
    if (this.half === 3) return 'ET 1st';
    if (this.half === 4) return 'ET 2nd';
    return '2nd';
  }

  ownGoalX(team) {
    return -this.attackDir(team) * PITCH.halfL;
  }

  oppGoalX(team) {
    return this.attackDir(team) * PITCH.halfL;
  }

  isOnPitch(p) {
    return !!p && !p.sentOff && !p.hidden;
  }

  pitchPlayers() {
    return this.players.filter((p) => this.isOnPitch(p));
  }

  teammates(player) {
    return this.players.filter((p) => p.team === player.team && this.isOnPitch(p));
  }

  opponents(player) {
    return this.players.filter((p) => p.team !== player.team && this.isOnPitch(p));
  }

  setupKickoff(team) {
    this.phase = 'kickoff';
    this.phaseT = 3.6;
    this.kickoffTeam = team;
    this.replayLabel = false;
    this.graceT = 1.15;
    clearOwner(this.ball);
    this.ball.cooldown = 0;
    this.ball.x = 0;
    this.ball.y = 0.13;
    this.ball.z = 0;
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
    for (const p of this.players) {
      if (!this.isOnPitch(p)) {
        p.mesh.visible = false;
        continue;
      }
      const spot = this.formationSpot(p, true);
      p.x = spot.x;
      p.z = spot.z;
      p.vx = 0;
      p.vz = 0;
      p.facing = this.attackDir(p.team) > 0 ? 0 : Math.PI;
      p.recoverT = 0;
      p.tackleT = 0;
      p.slide = false;
      p.holdT = 0;
    }
    const taker = this.players.find((p) => p.team === team && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === team && p.role === 'fwd' && this.isOnPitch(p))
      || this.players.find((p) => p.team === team && p.role !== 'gk' && this.isOnPitch(p));
    const support = this.players.find((p) => p.team === team && p.slot === 10 && this.isOnPitch(p))
      || this.players.find((p) => p.team === team && p !== taker && p.role !== 'gk' && this.isOnPitch(p));
    if (taker) {
      taker.x = -this.attackDir(team) * 1.1;
      taker.z = 0;
    }
    if (support) {
      support.x = -this.attackDir(team) * 8;
      support.z = 6.5;
    }
    if (taker) this.giveBall(taker);
    this.clearOffside();
    this.offsideKickExempt = true;
    if (this.isHumanTeam(team) && taker) this.setControlled(team, taker.id);
    if (this.ref) {
      this.ref.x = 0.35;
      this.ref.z = 8.1;
      this.ref.facing = Math.PI;
      this.ref.vx = 0;
      this.ref.vz = 0;
    }
  }

  slotDef(team, slot) {
    const id = team === 0 ? this.formationId : this.awayFormationId;
    const sent = this.players.find((p) => p.team === team && p.sentOff);
    if (sent) return tenManSlot(id, slot, sent.slot) || formationById(id)[slot] || formationById('4-4-2')[slot];
    return formationById(id)[slot] || formationById('4-4-2')[slot];
  }

  applyFormation(team, id) {
    if (!FORMATION_IDS.includes(id)) return;
    if (team === 0) this.formationId = id;
    else this.awayFormationId = id;
    for (const p of this.players) {
      if (p.team !== team) continue;
      const role = this.slotDef(team, p.slot);
      p.role = role.role;
      p.pos = role.pos;
    }
  }

  setFormation(id) {
    this.applyFormation(0, id);
    if (this.paused || this.phase === 'kickoff' || this.phase === 'restart') {
      for (const p of this.players) {
        if (p.team !== 0 || !this.isOnPitch(p)) continue;
        const spot = this.formationSpot(p, this.phase === 'kickoff');
        p.x = spot.x;
        p.z = spot.z;
      }
    }
    this.showBanner(id, 0.9);
  }

  nudgeMentality(delta, team = 0) {
    const next = clamp((this.mentality[team] ?? 2) + delta, 0, 4);
    if (next === this.mentality[team]) return;
    this.mentality[team] = next;
    const label = mentalityByLevel(next).name;
    this.mentalityPill = label;
    this.mentalityPillT = 1.15;
    this.showBanner(label, 0.85);
  }

  mentalityPillLabel() {
    return this.mentalityPill || mentalityByLevel(this.mentality?.[0] ?? 2).name;
  }

  tallestCenterBack(team) {
    const cbs = this.players.filter((p) => p.team === team && p.role === 'def' && this.isOnPitch(p) && (p.pos === 'CB' || p.slot === 2 || p.slot === 3));
    const pool = cbs.length ? cbs : this.players.filter((p) => p.team === team && p.role === 'def' && this.isOnPitch(p));
    return pool.slice().sort((a, b) => (b.mesh?.scale?.y || 1) - (a.mesh?.scale?.y || 1))[0] || null;
  }

  lateMatch() {
    const total = (this.duration || 180) + (this.extraTime ? (this.etHalf || 0) * 2 : 0);
    return (this.elapsed || 0) >= total * 0.72 || this.half >= 2 && (this.elapsed || 0) > (this.duration || 180) * 0.82;
  }

  shouldKeeperComeUp(team) {
    const minute = this.matchMinute();
    const late = minute >= 88 || !!this.stoppage;
    if (!late) return false;
    const mine = this.score?.[team] || 0;
    const theirs = this.score?.[1 - team] || 0;
    return theirs - mine === 1;
  }

  beginKeeperUp(team) {
    if (!this.shouldKeeperComeUp(team)) {
      if (this.keeperUp?.team === team) this.keeperUp = null;
      return false;
    }
    this.keeperUp = { team, returning: false };
    this.showBanner('KEEPER COMES UP!', 1.45);
    this.showCallout('KEEPER COMES UP!', 1.55);
    this.showCommentary('The goalkeeper is coming up for the corner!', 2.25);
    return true;
  }

  tickKeeperUp() {
    if (!this.keeperUp) return;
    const team = this.keeperUp.team;
    const gk = this.players.find((p) => p.team === team && p.role === 'gk' && this.isOnPitch(p));
    if (!gk) {
      this.keeperUp = null;
      return;
    }
    if (this.keeperUp.returning) {
      const homeX = this.ownGoalX(team);
      if (Math.abs(gk.x - homeX) < 7.5 && Math.abs(gk.z) < 8.5) this.keeperUp = null;
      return;
    }
    if (this.phase === 'restart' && this.message === 'CORNER KICK') return;
    const owner = this.ball.owner;
    const dir = this.attackDir(team);
    const cleared = (owner && owner.team !== team)
      || (this.phase === 'play' && this.ball.x * dir < 6)
      || this.phase === 'goal'
      || this.message === 'GOAL KICK'
      || this.message === 'THROW IN'
      || this.message === 'FREE KICK';
    if (cleared) this.keeperUp.returning = true;
  }

  updateKeeperUp(gk, dt) {
    const dir = this.attackDir(gk.team);
    if (this.keeperUp?.returning) {
      const tx = this.ownGoalX(gk.team) + dir * 2.2;
      this.drivePlayer(gk, tx - gk.x, 0 - gk.z, true, dt, false);
      return;
    }
    const goalX = this.oppGoalX(gk.team);
    let tx = goalX - dir * 7.2;
    let tz = clamp((this.ball.z || 0) * 0.32, -4.4, 4.4);
    if (!this.ball.owner && Math.abs(this.ball.x - goalX) < 18.5) {
      tx = this.ball.x;
      tz = this.ball.z;
    }
    this.drivePlayer(gk, tx - gk.x, tz - gk.z, true, dt, false);
  }

  projectedPassTarget(passer, kind) {
    if (!passer) return null;
    const axis = this.receiveIntent?.[passer.team]?.axis || { x: this.attackDir(passer.team), z: 0, mag: 1 };
    const dir = this.attackDir(passer.team);
    if (kind === 'early') {
      const goalX = this.oppGoalX(passer.team);
      return {
        x: goalX - dir * 11.0,
        z: clamp((axis?.mag > 0.2 ? axis.z * 1.6 : 0), -3.4, 3.4),
      };
    }
    const power = kind === 'lob' ? (this.throughCharge || 0.7) : 0.7;
    const target = this.pickTarget(passer, axis, false, power);
    let tx = passer.x + dir * 16;
    let tz = passer.z;
    if (target) {
      const run = Math.max(0, target.vx * dir);
      const lead = 7.2 + run * 0.7;
      tx = target.x + dir * lead + target.vx * 0.46;
      tz = target.z + target.vz * 0.38;
    }
    return { x: tx, z: tz };
  }

  formationSpot(p, kickoff = false) {
    const f = this.slotDef(p.team, p.slot);
    const dir = this.attackDir(p.team);
    let x = f.x * dir;
    let z = f.z * (p.team === 0 ? 1 : -1);
    if (!kickoff) {
      x += this.ball.x * 0.16;
      z += this.ball.z * 0.12;
      if (this.cpuVsCpu && p.role !== 'gk') z *= 0.40;
      if (this.cpuVsCpu && p.role !== 'gk') z += this.ball.z * 0.08;
      const attacking = this.ball.owner && this.ball.owner.team === p.team;
      const ment = (this.mentality[p.team] ?? 2) - 2;
      if (attacking && p.role === 'fwd') x += dir * (this.cpuVsCpu ? 12.2 : 11);
      if (attacking && p.role === 'mid') x += dir * (this.cpuVsCpu ? 6.4 : 5.2);
      if (attacking && p.role === 'def') x += dir * (this.cpuVsCpu ? 5.6 : 2.4);
      if (!attacking && p.role === 'fwd') x -= dir * (this.cpuVsCpu ? 2.6 : 4.5);
      if (!attacking && p.role === 'mid') x -= dir * (this.cpuVsCpu ? 0.6 : 2.2);
      if (!attacking && p.role === 'def') {
        x -= dir * (this.cpuVsCpu ? 0.2 : 1.2);
        z *= this.cpuVsCpu ? 0.78 : 0.90;
      }
      if (p.role === 'def') x += dir * ment * 3.05;
      if (p.role === 'mid') x += dir * ment * 3.15;
      if (p.role === 'fwd') x += dir * ment * 1.75;
      if (ment < 0 && p.role !== 'gk') {
        z *= 1 - Math.abs(ment) * 0.08;
        if (!attacking) x -= dir * Math.abs(ment) * 2.4;
      }
      if (ment > 0 && (p.role === 'mid' || p.role === 'fwd')) x += dir * ment * 0.95;
      if (ment > 0 && p.role === 'def' && (p.pos === 'LB' || p.pos === 'RB' || p.pos === 'LWB' || p.pos === 'RWB')) {
        x += dir * ment * 1.35;
      }
      const shaped = this.applyStrategyShape(p, x, z, attacking, dir);
      x = shaped.x;
      z = shaped.z;
      if (p.role === 'gk') {
        const goalX = this.ownGoalX(p.team);
        const depth = Math.max(4, Math.abs(this.ball.x - goalX));
        x = goalX + dir * (depth < 16 ? 1.2 : 2.1);
        z = clamp(this.ball.z * Math.min(1, 6.4 / depth), -3.3, 3.3);
      }
    } else if (p.role === 'gk') {
      x = this.ownGoalX(p.team) + dir * 2.4;
      z = 0;
    }
    if (p.role !== 'gk') {
      x = clamp(x, -PITCH.halfL + 2, PITCH.halfL - 2);
      z = clamp(z, -PITCH.halfW + 2, PITCH.halfW - 2);
      if (kickoff) {
        const homeLeft = (this.half % 2) === 1;
        if (p.team === 0 && homeLeft) x = Math.min(x, -1.5);
        if (p.team === 1 && homeLeft) x = Math.max(x, 1.5);
        if (p.team === 0 && !homeLeft) x = Math.max(x, 1.5);
        if (p.team === 1 && !homeLeft) x = Math.min(x, -1.5);
      }
    }
    return { x, z };
  }

  makeOffsideLine() {
    const group = new THREE.Group();
    const cyan = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, PITCH.width + 1.2),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide }),
    );
    const gold = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, PITCH.width + 1.2),
      new THREE.MeshBasicMaterial({ color: 0xf0c14b, transparent: true, opacity: 0.98, depthWrite: false, side: THREE.DoubleSide }),
    );
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, PITCH.width + 1.2),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
    );
    const zone = new THREE.Mesh(
      new THREE.PlaneGeometry(18, PITCH.width + 1.2),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    );
    cyan.rotation.x = -Math.PI / 2;
    gold.rotation.x = -Math.PI / 2;
    glow.rotation.x = -Math.PI / 2;
    zone.rotation.x = -Math.PI / 2;
    gold.position.y = 0.006;
    glow.position.y = -0.002;
    zone.position.y = -0.01;
    group.add(zone, glow, cyan, gold);
    group.userData.zone = zone;
    group.position.y = 0.048;
    group.visible = false;
    group.renderOrder = 4;
    return group;
  }

  placeOffsideLine(lineX, attackDir = 1) {
    if (!this.offsideLine) return;
    const dir = attackDir >= 0 ? 1 : -1;
    this.offsideLine.position.x = lineX;
    const zone = this.offsideLine.userData.zone;
    if (zone) zone.position.x = dir * 9.1;
    this.offsideLine.visible = true;
  }

  applyWeather() {
    const raining = this.weather === 'rain';
    setWetPitch(raining);
    this.turf?.setRain(raining);
    this.rain?.setActive(raining && this.mode === 'match');
    applyWetPitch(this.world, raining);
    this.rainBallSkidSpeedFactor = raining ? RAIN_SKID_FACTOR : 1;
  }

  clearOffside() {
    this.offside = null;
    this.pendingOffside = null;
    if (this.offsideLine) this.offsideLine.visible = false;
  }

  markOffsideFromPass(passer, tx, tz) {
    if (!passer || this.phase !== 'play') return;
    if (this.offsideKickExempt || offsideRestartExempt(this.message)) {
      this.offsideKickExempt = false;
      this.clearOffside();
      return;
    }
    const dir = this.attackDir(passer.team);
    if (!isForwardPass(passer, tx, tz, dir)) {
      this.clearOffside();
      return;
    }
    const ids = collectOffsideIds(passer, this.players, this.ball, dir);
    if (!ids.size) {
      this.clearOffside();
      return;
    }
    const opponents = this.opponents(passer);
    this.offside = {
      team: passer.team,
      ids,
      lineX: secondLastLineX(opponents, dir),
      passerId: passer.id,
    };
  }

  callOffside(player) {
    if (!player || this.phase !== 'play') return;
    this.clearCharges();
    clearOwner(this.ball);
    this.ball.x = player.x;
    this.ball.z = player.z;
    this.ball.y = 0.13;
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
    const defend = player.team === 0 ? 1 : 0;
    const lineX = this.offside?.lineX ?? player.x;
    const margin = Math.abs((player.x - lineX));
    this.pendingOffside = {
      team: defend,
      x: player.x,
      z: player.z,
      lineX,
      name: player.name,
      number: player.number ?? (player.slot + 1),
      margin,
      attackDir: this.attackDir(player.team),
    };
    this.stats[player.team].offsides = (this.stats[player.team].offsides || 0) + 1;
    this.phase = 'offside';
    this.phaseT = 2.0;
    this.offsideSkipLock = 0.08;
    this.message = 'OFFSIDE';
    this.showBanner('', 0);
    this.showCallout('', 0);
    this.commentary = '';
    this.commentaryT = 0;
    this.showCommentary(`Offside. ${player.name} is caught beyond the last line.`, 1.9);
    this.audio.whistle(true);
    this.placeOffsideLine(lineX, this.pendingOffside.attackDir);
  }

  wantsOffsideSkip(input) {
    if (!input) return false;
    if ((this.offsideSkipLock || 0) > 0) return false;
    if (input.anySkipPressed?.() || input.lineupSkipPressed?.()) return true;
    return false;
  }

  finishOffsideFreeze() {
    if (this.phase !== 'offside' || !this.pendingOffside) return;
    const call = this.pendingOffside;
    this.pendingOffside = null;
    this.clearOffside();
    this.awardIndirectFreeKick(call.team, call.x, call.z);
  }

  awardIndirectFreeKick(team, x, z) {
    this.awardFreeKick(team, x, z);
    this.indirectFk = true;
    this.quickFk = false;
    this.directFkCam = false;
    this.message = 'INDIRECT FREE KICK';
    this.showBanner('INDIRECT FREE KICK', 1.2);
  }

  giveBall(player) {
    if (
      this.phase === 'play'
      && this.offside?.ids?.has(player.id)
      && this.ball.lastTeam === player.team
      && player.id !== this.offside.passerId
    ) {
      this.callOffside(player);
      return;
    }
    if (this.offside && player.team !== this.offside.team) this.clearOffside();
    else if (this.offside && player.team === this.offside.team && !this.offside.ids.has(player.id)) this.clearOffside();
    if (
      this.phase === 'play'
      && this.passInFlight === player.team
      && this.lastPasser
      && this.lastPasser !== player
    ) {
      this.stats[player.team].passOk = (this.stats[player.team].passOk || 0) + 1;
      this.lastPasser.perf = this.lastPasser.perf || emptyPerf();
      this.lastPasser.perf.passes = (this.lastPasser.perf.passes || 0) + 1;
    }
    const receivingPass = this.passInFlight === player.team && this.lastPasser && this.lastPasser !== player;
    const recollectingTouch = !receivingPass && (this.ball.carrier === player || this.ball.lastPlayer === player) && this.ball.lastTeam === player.team;
    const incomingY = this.ball.y;
    if (this.tryDummyLetThrough(player, receivingPass)) return;
    this.passInFlight = null;
    const queued = receivingPass ? this.takeOneTouch(player) : null;
    if (queued) queued.incomingY = incomingY;
    if (receivingPass && !queued && this.applyFirstTouch(player, incomingY)) {
      this.tryHoldUpOnReceive(player);
      if (this.cpuVsCpu && !this.isHumanTeam(player.team) && player.role !== 'gk') {
        player.possessT = Math.max(player.possessT || 0, Math.random() < 0.34 ? 1.46 + Math.random() * 0.36 : 0.98 + Math.random() * 0.22);
        player.carryT = player.possessT;
        this.ball.cooldown = 0.30;
        this.ball.claimLockT = 0.30;
      }
      if (player.team === 1 && !this.versus && player.role !== 'gk' && this.phase === 'play') {
        const oneTouch = DIFF[this.diffKey()]?.oneTouch || 0;
        if (!this.cpuVsCpu && Math.random() < oneTouch * 0.55) {
          const axis = { x: this.attackDir(player.team), z: (Math.random() - 0.5) * 0.38, mag: 1 };
          this.groundPass(player, axis, this.teamStats(player).mid, true, 0.5);
        }
      }
      return;
    }
    attachBall(this.ball, player);
    this.ball.cooldown = 0.54;
    this.ball.claimLockT = 0.54;
    this.ball.strideT = 0;
    const close = !!player.close || !!queued;
    const lead = queued ? 0.18 : close ? 0.32 : 0.54;
    this.ball.x = player.x + Math.cos(player.facing) * lead;
    this.ball.z = player.z + Math.sin(player.facing) * lead;
    this.ball.y = GROUND_Y;
    this.ball.vx = close ? player.vx * 0.18 : player.vx * 0.72;
    this.ball.vz = close ? player.vz * 0.18 : player.vz * 0.72;
    if (this.isHumanTeam(player.team)) this.setControlled(player.team, player.id);
    if (!recollectingTouch) {
      player.possessT = queued ? 0.08 : close ? 0.18 : (this.isHumanTeam(player.team) ? 0.42 : (this.cpuVsCpu ? (0.36 + Math.random() * 0.22) : (1.02 + Math.random() * 0.58)));
      if (!this.isHumanTeam(player.team) && this.cpuVsCpu && Math.abs(this.oppGoalX(player.team) - player.x) < 26) player.possessT = 0.18 + Math.random() * 0.10;
      else if (!this.isHumanTeam(player.team) && !this.cpuVsCpu && Math.abs(this.oppGoalX(player.team) - player.x) < 38) player.possessT = 0.16;
      player.carryT = this.cpuVsCpu ? (player.possessT || 0) : (player.carryT || 0);
    }
    if (queued) this.executeOneTouch(player, queued);
    else if (receivingPass) this.tryHoldUpOnReceive(player);
    else if (receivingPass && player.team === 1 && !this.versus && player.role !== 'gk' && this.phase === 'play') {
      const oneTouch = DIFF[this.diffKey()]?.oneTouch || 0;
      if (!this.cpuVsCpu && Math.random() < oneTouch) {
        const axis = { x: this.attackDir(player.team), z: (Math.random() - 0.5) * 0.38, mag: 1 };
        this.groundPass(player, axis, this.teamStats(player).mid, true, 0.5);
      }
    }
    player.possessAge = recollectingTouch ? (player.possessAge || 0) : 0;
    if (player.role === 'gk' && (this.phase === 'play' || this.message === 'GOAL KICK') && !player._held) {
      this.beginKeeperHold(player);
    }
  }

  beginKeeperHold(gk) {
    if (!gk || gk.role !== 'gk') return;
    const human = this.isHumanTeam(gk.team);
    gk._held = true;
    gk.holdAge = 0;
    gk.holdT = human ? 6 : (this.cpuVsCpu ? 1.56 + Math.random() * 0.46 : 1.50 + Math.random() * 0.52);
    gk.holdMax = human ? 6 : 2.15;
  }

  keeperIsHolding(gk = this.ball.owner) {
    return !!(gk && gk.role === 'gk' && this.ball.owner === gk && (gk._held || (gk.holdT || 0) > 0));
  }

  distributeKeeper(gk) {
    if (!gk) return;
    if (this.ball.owner !== gk) {
      gk.holdT = 0;
      gk._held = false;
      gk.holdAge = 0;
      return;
    }
    const pressed = this.opponents(gk).some((o) => o.role !== 'gk' && len(o.x - gk.x, o.z - gk.z) < 10.5);
    const nearLine = Math.abs(gk.x - this.ownGoalX(gk.team)) < 9.2;
    const openOutlet = this.teammates(gk).some((m) => {
      if (m.role === 'gk') return false;
      const dist = len(m.x - gk.x, m.z - gk.z);
      if (dist < 6 || dist > 22) return false;
      return this.opponents(gk).every((o) => o.role === 'gk' || len(o.x - m.x, o.z - m.z) > 3.0);
    });
    if (pressed || nearLine || !openOutlet || Math.random() < 0.48) {
      if (pressed || nearLine || Math.random() < 0.58) this.keeperPunt(gk, 0.80 + Math.random() * 0.08);
      else this.keeperThrow(gk);
    } else if (Math.random() < 0.42) {
      this.keeperThrow(gk);
    } else {
      this.keeperRoll(gk);
    }
    if (this.ball.owner === gk) {
      this.keeperPunt(gk, 0.82);
    }
    gk.holdT = 0;
    gk._held = false;
    gk.holdAge = 0;
  }

  applyFirstTouch(player, incomingY = 0) {
    if (!player || player.role === 'gk') return false;
    const intent = this.receiveIntent?.[player.team] || { axis: { x: 0, z: 0, mag: 0 }, sprint: false };
    const hasDir = intent.axis.mag >= 0.22;
    const nx = hasDir ? intent.axis.x : Math.cos(player.facing);
    const nz = hasDir ? intent.axis.z : Math.sin(player.facing);
    if (hasDir) player.facing = Math.atan2(nz, nx);
    if (this.isHumanTeam(player.team)) this.setControlled(player.team, player.id);
    if (this.isHumanTeam(player.team) && intent.sprint && hasDir) {
      clearOwner(this.ball);
      this.ball.lastTeam = player.team;
      this.ball.lastPlayer = player;
      this.ball.x = player.x + nx * 1.4;
      this.ball.z = player.z + nz * 1.4;
      this.ball.y = GROUND_Y;
      this.ball.vx = nx * 10.4 + player.vx * 0.32;
      this.ball.vz = nz * 10.4 + player.vz * 0.32;
      this.ball.vy = incomingY > 0.4 ? 0.18 : 0;
      this.ball.cooldown = 0.1;
      this.ball.carrier = player;
      player.burstT = Math.max(player.burstT || 0, 0.42);
      player.possessT = 0.08;
      player.kickT = Math.max(player.kickT || 0, 0.14);
      player.vx = player.vx * 0.35 + nx * 7.6;
      player.vz = player.vz * 0.35 + nz * 7.6;
      this.lastFirstTouchDist = 1.4;
      this.turf?.spawn(player.x + nx * 0.55, player.z + nz * 0.55, 14, 'cut');
      this.showBanner('KNOCK-ON', 0.45);
      this.showCallout('INTO STRIDE', 0.7);
      return true;
    }
    const pace = Math.hypot(this.ball.vx, this.ball.vz);
    const recvSpeed = Math.hypot(player.vx, player.vz);
    const ballDir = Math.atan2(this.ball.vz, this.ball.vx);
    let faceErr = player.facing - ballDir;
    while (faceErr > Math.PI) faceErr -= Math.PI * 2;
    while (faceErr < -Math.PI) faceErr += Math.PI * 2;
    const offAngle = Math.abs(faceErr);
    const alignErr = Math.min(offAngle, Math.abs(Math.PI - offAngle));
    const awkward = pace > 15.4 || recvSpeed > 7.35 || alignErr > 1.05 || incomingY > 0.55;
    const moveMag = recvSpeed > 0.35 ? recvSpeed : 1;
    const mx = recvSpeed > 0.35 ? player.vx / moveMag : Math.cos(player.facing);
    const mz = recvSpeed > 0.35 ? player.vz / moveMag : Math.sin(player.facing);
    if (!awkward) {
      const dist = clamp(0.52 + recvSpeed * 0.038 + pace * 0.010, 0.50, 0.90);
      attachBall(this.ball, player);
      this.ball.cooldown = 0.18;
      this.ball.strideT = 0;
      this.ball.x = player.x + mx * dist;
      this.ball.z = player.z + mz * dist;
      this.ball.y = GROUND_Y;
      this.ball.vx = player.vx * 0.62 + mx * 1.15;
      this.ball.vz = player.vz * 0.62 + mz * 1.15;
      player.vx *= 0.78;
      player.vz *= 0.78;
      player.possessT = 0.28;
      player.trapT = 0.22;
      this.lastFirstTouchDist = dist;
      if (this.isHumanTeam(player.team)) this.showBanner('CUSHION', 0.38);
      return true;
    }
    const heavy = clamp(1.08 + pace * 0.018 + alignErr * 0.16, 1.05, 1.55);
    clearOwner(this.ball);
    this.ball.lastTeam = player.team;
    this.ball.lastPlayer = player;
    this.ball.carrier = player;
    this.ball.x = player.x + mx * heavy;
    this.ball.z = player.z + mz * heavy;
    this.ball.y = GROUND_Y;
    this.ball.vx = mx * (4.6 + pace * 0.12) + player.vx * 0.28;
    this.ball.vz = mz * (4.6 + pace * 0.12) + player.vz * 0.28;
    this.ball.vy = incomingY > 0.35 ? 0.22 : 0.04;
    this.ball.cooldown = 0.08;
    this.ball.releaseLock = 0.10;
    player.possessT = 0.10;
    player.trapT = 0.18;
    player.stumbleT = Math.max(player.stumbleT || 0, 0.16);
    this.lastFirstTouchDist = heavy;
    if (this.isHumanTeam(player.team)) this.showBanner('HEAVY TOUCH', 0.42);
    return true;
  }

  applyDirectionalTrap(player) {
    return this.applyFirstTouch(player, this.ball?.y || 0);
  }

  goalLowerThirdLabel() {
    const p = this.ball.lastPlayer;
    const num = p?.number ?? ((p?.slot ?? 9) + 1);
    const name = String(p?.name || 'GOAL').toUpperCase();
    return `GOAL!  #${num} ${name}  ${this.matchMinuteLabel()}`;
  }

  tryDummyLetThrough(player, receivingPass = false) {
    if (!player || player.role === 'gk' || this.phase !== 'play') return false;
    if ((player.dummyLockT || 0) > 0) return false;
    if ((this.ball.y || 0) > 0.48) return false;
    const intent = this.receiveIntent?.[player.team] || {};
    const dummyWanted = !!(intent.dummy || (intent.sprint && (intent.axis?.mag || 0) < 0.2));
    if (!dummyWanted) return false;
    const speed = Math.hypot(this.ball.vx || 0, this.ball.vz || 0);
    if (!receivingPass && speed < 3.4) return false;
    const dirx = speed > 0.2 ? this.ball.vx / speed : Math.cos(player.facing);
    const dirz = speed > 0.2 ? this.ball.vz / speed : Math.sin(player.facing);
    this.dummyLetThroughTriggered = true;
    player.dummyT = 0.48;
    player.dummyLockT = 0.42;
    player.stepOverT = Math.max(player.stepOverT || 0, 0.28);
    player.possessT = 0;
    const side = player.z >= this.ball.z ? 1 : -1;
    player.z += side * 0.18;
    this.ball.owner = null;
    this.ball.carrier = player;
    this.ball.attached = false;
    this.ball.released = true;
    this.ball.lastTeam = player.team;
    this.ball.lastPlayer = player;
    this.ball.cooldown = 0.24;
    this.ball.releaseLock = 0.2;
    this.ball.y = GROUND_Y;
    this.ball.vx = dirx * Math.max(speed, 7.4) * 0.96;
    this.ball.vz = dirz * Math.max(speed, 7.4) * 0.96;
    this.ball.vy = 0;
    if (this.isHumanTeam(player.team)) this.setControlled(player.team, player.id);
    this.showCallout('DUMMY!', 0.72);
    this.showBanner('LET THROUGH', 0.48);
    return true;
  }

  tryHoldUpOnReceive(player) {
    if (!player || player.role === 'gk' || this.phase !== 'play') return false;
    const intent = this.receiveIntent?.[player.team] || {};
    const closeHeld = !!intent.close;
    if (!closeHeld) return false;
    const presser = this.nearestPresser(player, 2.45);
    if (!presser) return false;
    this.activateHoldUp(player, presser);
    return true;
  }

  activateHoldUp(player, presser) {
    if (!player || !presser) return;
    player.shield = true;
    player.close = true;
    this.shielding = true;
    this.shieldHoldUpActive = true;
    const away = Math.atan2(player.z - presser.z, player.x - presser.x);
    player.facing = away;
    player.aimFacing = away;
    player.vx *= 0.38;
    player.vz *= 0.38;
    if (this.ball.owner === player || this.ball.carrier === player) {
      this.ball.x = player.x + Math.cos(away) * 0.32;
      this.ball.z = player.z + Math.sin(away) * 0.32;
    }
    presser.vx *= 0.42;
    presser.vz *= 0.42;
    presser.jostleT = Math.max(presser.jostleT || 0, 0.28);
    this.showCallout('HOLD UP', 0.8);
    this.showCommentary('He plants his back and holds the defender off.', 1.6);
    for (const mate of this.teammates(player)) {
      if (mate === player || mate.role === 'gk') continue;
      const wide = mate.pos === 'LB' || mate.pos === 'RB' || mate.pos === 'LWB' || mate.pos === 'RWB'
        || mate.pos === 'LM' || mate.pos === 'RM' || mate.pos === 'LW' || mate.pos === 'RW';
      if (!wide) continue;
      if (len(mate.x - player.x, mate.z - player.z) > 20) continue;
      mate.runT = Math.max(mate.runT || 0, 1.25);
      mate.burstT = Math.max(mate.burstT || 0, 0.42);
    }
  }

  onFlank(p) {
    return !!p && Math.abs(p.z) > 16;
  }

  onDeepFlank(p) {
    if (!this.onFlank(p)) return false;
    const distGoal = Math.abs(this.oppGoalX(p.team) - p.x);
    return distGoal > 16.5;
  }

  tickPendingLob(dt) {
    if (!this.pendingLob) return;
    const pending = this.pendingLob;
    if (!pending.player || this.ball.owner !== pending.player) {
      this.pendingLob = null;
      return;
    }
    pending.age = (pending.age || 0) + dt;
    this.pendingLobT = Math.max(0, (this.pendingLobT || 0) - dt);
    if (this.pendingLobT > 0) return;
    this.pendingLob = null;
    const taps = pending.taps || 1;
    if (taps >= 3) this.lowCutback(pending.player, pending.axis, false);
    else if (taps >= 2) this.drivenCross(pending.player, pending.axis, false);
    else this.lobPass(pending.player, pending.axis, false, pending.power);
  }

  drivenLowCross(passer, axis, err = false) {
    this.drivenCross(passer, axis, err);
  }

  drivenCross(passer, axis, err = false) {
    this.lastPasser = passer;
    this.passInFlight = passer.team;
    const dir = this.attackDir(passer.team);
    const goalX = this.oppGoalX(passer.team);
    let tx = goalX - dir * 6.4;
    let tz = clamp(-Math.sign(passer.z || 1) * 1.1 + (axis?.mag > 0.2 ? axis.z * 2.2 : 0), -4.8, 4.8);
    if (err) {
      tx += (Math.random() - 0.5) * 2.4;
      tz += (Math.random() - 0.5) * 2.4;
    }
    const dx = tx - passer.x;
    const dz = tz - passer.z;
    const dist = len(dx, dz) || 1;
    const speed = clamp(26 + dist * 0.16, 27, 32);
    passer.facing = Math.atan2(dz, dx);
    this._releaseCurl = -Math.sign(passer.z || 1) * (Math.sign(goalX) || 1) * 4.6;
    this._releaseBackspin = 0.55;
    this.releaseBall(passer, (dx / dist) * speed, 4.55, (dz / dist) * speed);
    this.markOffsideFromPass(passer, tx, tz);
    this.stats[passer.team].passes += 1;
    this.audio.kick(0.62, 'loft');
    this.showBanner('DRIVEN CROSS!', 0.9);
    this.showCallout('DRIVEN CROSS!', 0.85);
    this.showCommentary('A whipped driven cross, waist-high and bending into the box!', 1.9);
    this.drivenCrossPillT = 1.15;
    this.lobTapT[passer.team] = 0;
    this.maybeRabona(passer, 'cross');
  }

  lowCutback(passer, axis, err = false) {
    this.lastPasser = passer;
    this.passInFlight = passer.team;
    const dir = this.attackDir(passer.team);
    const goalX = this.oppGoalX(passer.team);
    const trailer = this.players
      .filter((p) => p.team === passer.team && p !== passer && p.role !== 'gk' && this.isOnPitch(p))
      .sort((a, b) => Math.abs(a.x - (goalX - dir * 11)) - Math.abs(b.x - (goalX - dir * 11)))[0];
    let tx = goalX - dir * 11.0;
    let tz = trailer ? clamp(trailer.z * 0.35, -3.4, 3.4) : clamp(axis?.mag > 0.2 ? axis.z * 1.6 : 0, -3.2, 3.2);
    if (err) {
      tx += (Math.random() - 0.5) * 1.8;
      tz += (Math.random() - 0.5) * 1.8;
    }
    const dx = tx - passer.x;
    const dz = tz - passer.z;
    const dist = len(dx, dz) || 1;
    const speed = clamp(24 + dist * 0.2, 25, 31);
    passer.facing = Math.atan2(dz, dx);
    this._releaseCurl = -Math.sign(passer.z || 1) * (Math.sign(goalX) || 1) * 1.4;
    this._releaseBackspin = 0.15;
    this.releaseBall(passer, (dx / dist) * speed, 0.42, (dz / dist) * speed);
    this.ball.y = 0.16;
    this.markOffsideFromPass(passer, tx, tz);
    this.stats[passer.team].passes += 1;
    this.audio.kick(0.58, 'pass');
    this.showBanner('LOW CUTBACK!', 0.9);
    this.showCallout('LOW CUTBACK!', 0.85);
    this.showCommentary('Low cutback drilled across the turf toward the penalty spot!', 1.9);
    this.cutbackPillT = 1.15;
    this.lobTapT[passer.team] = 0;
  }

  releaseBall(player, vx, vy, vz) {
    clearOwner(this.ball);
    this.ball.lastTeam = player.team;
    this.ball.lastPlayer = player;
    this.ball.x = player.x + Math.cos(player.facing) * 0.72;
    this.ball.z = player.z + Math.sin(player.facing) * 0.72;
    this.ball.y = vy > 0.4 ? 0.22 : 0.18;
    this.ball.vx = vx;
    this.ball.vy = vy;
    this.ball.vz = vz;
    this.ball.spin = Math.hypot(vx, vz) * 0.18;
    this.ball.curl = this._releaseCurl || 0;
    setBallAngular(this.ball, this._releaseBackspin || 0, (this._releaseCurl || 0) * 2.35);
    this._releaseCurl = 0;
    this._releaseBackspin = 0;
    this.ball.cooldown = 0.16;
    this.ball.bounceCount = 0;
    player.kickT = 0.22;
  }

  showBanner(text, t = 1.6) {
    this.banner = text;
    this.bannerT = t;
    if (this.callout && this.callout === text) {
      this.callout = /FINGERTIP/i.test(text) ? 'TIPPED OVER!' : '';
      if (!this.callout) this.calloutT = 0;
    }
  }

  userPlayer(team = 0) {
    const current = this.players[this.controlledId(team)];
    if (this.isOnPitch(current) && current.team === team) return current;
    return this.players.find((p) => p.team === team && this.isOnPitch(p) && p.role !== 'gk')
      || this.players.find((p) => p.team === team && this.isOnPitch(p))
      || this.players[team === 1 ? 20 : 9];
  }

  update(dt, input) {
    if (this.mode !== 'match') return;
    if (this.paused) return;
    if (this.onlineRole === 'guest') {
      this.time += dt;
      this.syncMeshes(dt);
      return;
    }
    this.time += dt;
    if (this.phase !== 'goal') this.cameraFlashT = Math.max(0, (this.cameraFlashT || 0) - dt);
    this.crowdWaveT = Math.max(0, (this.crowdWaveT || 0) - dt);
    if (this.phase !== 'trophy') this.updateReferee(dt);
    this.updateLinesmen(dt);
    this.updateFkFoam(dt);

    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) this.banner = '';
    }
    if (this.subGraphicT > 0) {
      this.subGraphicT -= dt;
      if (this.subGraphicT <= 0) this.subGraphic = null;
    }
    this.sweetSpotT = Math.max(0, (this.sweetSpotT || 0) - dt);
    this.sweetSpotGlowT = Math.max(0, (this.sweetSpotGlowT || 0) - dt);
    this.updateStatsTicker(dt);
    this.backheelPillT = Math.max(0, (this.backheelPillT || 0) - dt);
    this.backheelCoolT = Math.max(0, (this.backheelCoolT || 0) - dt);
    this.rabonaPillT = Math.max(0, (this.rabonaPillT || 0) - dt);
    this.drivenCrossPillT = Math.max(0, (this.drivenCrossPillT || 0) - dt);
    this.cutbackPillT = Math.max(0, (this.cutbackPillT || 0) - dt);
    this.armPendingRunOns();
    this.tickSubRunOn(dt);
    if (this.calloutT > 0) {
      this.calloutT -= dt;
      if (this.calloutT <= 0) this.callout = '';
    }
    if (this.commentaryT > 0) {
      this.commentaryT -= dt;
      if (this.commentaryT <= 0) this.commentary = '';
    }
    this.camShakeT = Math.max(0, (this.camShakeT || 0) - dt);
    this.throughCallT = Math.max(0, (this.throughCallT || 0) - dt);
    this.woodworkLock = Math.max(0, (this.woodworkLock || 0) - dt);
    this.lastShotT = Math.max(0, (this.lastShotT || 0) - dt);
    this.closeCallT = Math.max(0, (this.closeCallT || 0) - dt);
    this.boundGraceT = Math.max(0, (this.boundGraceT || 0) - dt);
    this.cameraToastT = Math.max(0, (this.cameraToastT || 0) - dt);
    if (this.cameraToastT <= 0) this.cameraToast = '';
    this.fakeShotT = Math.max(0, (this.fakeShotT || 0) - dt);
    this.chipPillT = Math.max(0, (this.chipPillT || 0) - dt);
    this.finessePillT = Math.max(0, (this.finessePillT || 0) - dt);
    this.knucklePillT = Math.max(0, (this.knucklePillT || 0) - dt);
    this.mentalityPillT = Math.max(0, (this.mentalityPillT || 0) - dt);
    this.fingertipPillT = Math.max(0, (this.fingertipPillT || 0) - dt);
    this.jumboGoalT = Math.max(0, (this.jumboGoalT || 0) - dt);
    this.goalLowerT = Math.max(0, (this.goalLowerT || 0) - dt);
    this.wallJumpPillT = Math.max(0, (this.wallJumpPillT || 0) - dt);
    this.lastCrossT = Math.max(0, (this.lastCrossT || 0) - dt);
    this.fourthBoardT = Math.max(0, (this.fourthBoardT || 0) - dt);
    this.updateFourthOfficial(dt);
    this.updateKnuckleTrail();
    this.trackSlideDivots(dt);
    this.tickOneTouch(dt);

    if (this.phase === 'halftime' || this.phase === 'fulltime') {
      this.syncMeshes(dt);
      if (this.cpuVsCpu && this.phase === 'halftime') {
        this.halfTimeHoldT = (this.halfTimeHoldT || 0) + dt;
        const skip = input?.just?.('Enter') || input?.just?.('Space') || input?.just?.('KeyR');
        if (skip || this.halfTimeHoldT >= 2.4) {
          this.halfTimeHoldT = 0;
          this.startSecondHalf();
        }
      }
      return;
    }

    if (this.phase === 'trophy') {
      this.updateTrophyCeremony(dt, input);
      return;
    }

    if (this.phase === 'lineup') {
      this.phaseT -= dt;
      this.lineupSkipLock = Math.max(0, (this.lineupSkipLock || 0) - dt);
      const skip = this.lineupSkipLock <= 0 && this.wantsLineupSkip(input);
      this.syncMeshes(dt);
      if (skip || this.phaseT <= 0) this.finishLineup();
      this.updateCamera(dt);
      return;
    }

    if (this.phase === 'shootoutWait') {
      this.phaseT -= dt;
      for (const p of this.players) {
        p.vx = 0;
        p.vz = 0;
      }
      this.syncMeshes(dt);
      if (this.phaseT <= 0) this.advanceShootout();
      return;
    }

    if (this.phase === 'foul') {
      this.phaseT -= dt;
      this.elapsed += dt;
      for (const p of this.players) {
        p.vx = 0;
        p.vz = 0;
      }
      this.syncMeshes(dt);
      if (this.phaseT <= 0 && this.pendingFoul) {
        const foul = this.pendingFoul;
        this.pendingFoul = null;
        this.yellowCard = null;
        this.redCard = null;
        if (foul.red && foul.offender) this.sendOff(foul.offender);
        if (foul.penalty) this.awardPenalty(foul.team);
        else this.awardFreeKick(foul.team, foul.x, foul.z);
      }
      this.checkClock();
      return;
    }

    if (this.phase === 'offside') {
      this.phaseT -= dt;
      this.offsideSkipLock = Math.max(0, (this.offsideSkipLock || 0) - dt);
      this.elapsed += dt;
      for (const p of this.players) {
        p.vx = 0;
        p.vz = 0;
      }
      this.syncMeshes(dt);
      this.updateCamera(dt);
      if ((this.wantsOffsideSkip(input) || this.phaseT <= 0) && this.pendingOffside) {
        this.finishOffsideFreeze();
      }
      this.checkClock();
      return;
    }

    if (this.phase === 'goal') {
      this.phaseT -= dt;
      this.simulateGoalNetBall(dt);
      this.crowdPulse = Math.max(this.crowdPulse || 0, 0.72);
      const scorer = this.celebrationScorer();
      if (scorer) {
        const tag = this.positionTag(scorer);
        this.banner = `${tag}  ${scorer.slot + 1}  ${scorer.name}\nGoals today  ${this.score[this.scoreFlashTeam]}`;
        this.bannerT = Math.max(this.bannerT, 0.2);
        const corner = this.celebrationCorner(scorer);
        const style = scorer.celebStyle === 'airplane' ? 'airplane' : scorer.celebStyle === 'fist' ? 'fist' : 'kneeslide';
        scorer.celebStyle = style;
        const runX = clamp(corner.x, -PITCH.halfL + 2.2, PITCH.halfL - 2.2);
        const runZ = clamp(corner.z, -PITCH.halfW + 2.4, PITCH.halfW - 2.4);
        const age = 4.0 - this.phaseT;
        const nearCorner = len(scorer.x - runX, scorer.z - runZ) < 3.4;
        const slide = style === 'kneeslide' && nearCorner && age > 0.32;
        scorer.celebSlide = slide;
        if (slide) {
          scorer.vx *= 0.82;
          scorer.vz *= 0.82;
          if ((this.celebDustT || 0) <= 0) {
            this.turf?.spawn(scorer.x, scorer.z, 12, 'slide');
            this.turf?.spawnDivot?.(scorer.x, scorer.z, -scorer.facing, 1.35);
            this.celebDustT = 0.16;
          }
        } else {
          const dx = runX - scorer.x;
          const dz = runZ - scorer.z;
          const dist = Math.hypot(dx, dz) || 1;
          const pace = style === 'airplane' ? 9.4 : 8.8;
          scorer.vx = (dx / dist) * pace;
          scorer.vz = (dz / dist) * pace;
          scorer.facing = Math.atan2(dz, dx);
        }
        this.celebDustT = Math.max(0, (this.celebDustT || 0) - dt);
        const mates = this.players
          .filter((p) => p !== scorer && p.team === this.scoreFlashTeam && p.role !== 'gk')
          .sort((a, b) => len(a.x - scorer.x, a.z - scorer.z) - len(b.x - scorer.x, b.z - scorer.z));
        const joinCount = 3;
        for (const p of this.players) {
          if (p === scorer) continue;
          const mateIdx = mates.indexOf(p);
          if (p.team === this.scoreFlashTeam && p.role !== 'gk' && mateIdx >= 0 && mateIdx < joinCount) {
            const delay = p.celebDelay || 0;
            const dx = scorer.x - p.x + ((p.slot % 3) - 1) * 1.15;
            const dz = scorer.z - p.z + ((p.slot % 5) - 2) * 0.85;
            const dist = Math.hypot(dx, dz) || 1;
            if (age < delay) {
              p.vx *= 0.9;
              p.vz *= 0.9;
              continue;
            }
            const hold = 1.85 + (p.slot % 3) * 0.32;
            if (dist > hold) {
              const chase = Math.min(13.6, 9.4 + dist * 0.12);
              p.vx = (dx / dist) * chase;
              p.vz = (dz / dist) * chase;
              p.facing = Math.atan2(dz, dx);
            } else {
              p.vx *= 0.62;
              p.vz *= 0.62;
            }
          } else {
            p.vx *= 0.86;
            p.vz *= 0.86;
          }
        }
      }
      this.integratePlayers(dt);
      this.recordReplay(dt);
      this.syncMeshes(dt);
      this.updateCameraFlashes(dt);
      if (this.phaseT <= 0) this.startReplay();
      return;
    }

    if (this.phase === 'replay') {
      this.phaseT -= dt;
      this.banner = '';
      this.replayLabel = true;
      this.replaySkipLock = Math.max(0, (this.replaySkipLock || 0) - dt);
      this.handleReplayControls(input);
      this.replayClock = (this.replayClock || 0) + dt * this.replayPlaybackSpeed();
      this.applyReplayFrame(this.replayClock);
      if (this.goalReel?.active) {
        const goal = this.goalLog?.[this.goalReel.index];
        if (goal) this.banner = `${goal.minute}  ${goal.number} ${goal.name}${goal.penalty ? ' (P)' : ''}`;
      }
      const skip = this.replaySkipLock <= 0 && this.wantsReplaySkip(input);
      this.syncMeshes(dt);
      if (skip && this.goalReel?.active) {
        this.finishGoalReel();
        return;
      }
      const duration = (this.replayFrames?.length || 0) / REPLAY_HZ;
      if (skip || this.replayClock >= duration + 0.08 || this.phaseT <= 0 || !this.replayFrames?.length) this.finishReplay();
      return;
    }

    if (this.training && this.phase !== 'replay') {
      if (input?.just?.('KeyT') || input?.just?.('Space')) {
        this.resetTraining();
        return;
      }
      if (input?.just?.('KeyF')) {
        this.toggleTrainingWall();
        return;
      }
    }

    if (this.phase === 'play' && input?.just?.('KeyR')) {
      this.startInstantReplay();
      return;
    }

    if ((this.phase === 'play' || this.phase === 'restart' || this.phase === 'kickoff') && input?.cameraPressed?.()) {
      this.cycleCameraMode();
    }
    if (this.cpuVsCpu && (this.phase === 'play' || this.phase === 'restart' || this.phase === 'kickoff') && input?.just?.('KeyC')) {
      this.cycleCameraMode();
    }
    if (this.cpuVsCpu && (input?.just?.('Enter') || input?.just?.('Space'))) {
      if (this.phase === 'lineup') this.finishLineup();
      else if (this.phase === 'kickoff' || this.phase === 'restart') this.phase = this.phase === 'kickoff' ? 'play' : this.phase;
    }

    if (this.phase === 'kickoff' || this.phase === 'restart') {
      this.phaseT -= dt;
      if (!this.shootout?.active) this.elapsed += dt;
      this.setPieceT = (this.setPieceT || 0) + dt;
      this.holdSetPiece(dt);
      const buttons = input.consumeMatchButtons();
      const buttonsP2 = this.versus ? input.consumeMatchButtons(1) : null;
      if (this.phase === 'restart' && input?.just?.('Tab') && this.canSwitchSetPieceTaker()) {
        this.cycleSetPieceTaker();
      }
      const mentRestart = input.mentalityDelta?.() || 0;
      if (mentRestart) this.nudgeMentality(mentRestart, 0);
      this.tickDefendWallJump(input);
      if (this.phase === 'restart') {
        this.updateSetPiece(dt, buttons, input, buttonsP2);
      } else if (this.phaseT <= 0 || buttons.pass || buttons.shootReleased || buttonsP2?.pass || buttonsP2?.shootReleased || (this.cpuVsCpu && this.phaseT <= 2.4)) {
        this.phase = 'play';
      }
      this.wallJumpT = Math.max(0, (this.wallJumpT || 0) - dt);
      for (const pl of this.players) {
        pl.wallJumpT = Math.max(0, (pl.wallJumpT || 0) - dt);
        pl.wallHoldT = Math.max(0, (pl.wallHoldT || 0) - dt);
      }
      this.recordReplay(dt);
      this.syncMeshes(dt);
      this.checkClock();
      return;
    }

    if (!this.shootout?.active) this.elapsed += dt;
    this.crowdPulse = Math.max(0, (this.crowdPulse || 0) - dt * 0.48);
    this.graceT = Math.max(0, (this.graceT || 0) - dt);
    this.switchLock = Math.max(0, this.switchLock - dt);
    this.manualSwitchT = Math.max(0, (this.manualSwitchT || 0) - dt);
    this.oneTwoWindow = Math.max(0, (this.oneTwoWindow || 0) - dt);
    if (this.gkRushHold) this.gkRushT = Math.max(this.gkRushT || 0, 0.18);
    else this.gkRushT = Math.max(0, (this.gkRushT || 0) - dt);
    if (this.gkRushAwayHold) this.gkRushAwayT = Math.max(this.gkRushAwayT || 0, 0.18);
    else this.gkRushAwayT = Math.max(0, (this.gkRushAwayT || 0) - dt);
    this.offsideTrapT = Math.max(0, (this.offsideTrapT || 0) - dt);
    this.wallJumpT = Math.max(0, (this.wallJumpT || 0) - dt);
    for (const pl of this.players) {
      pl.possessT = Math.max(0, (pl.possessT || 0) - dt);
      pl.feintT = Math.max(0, (pl.feintT || 0) - dt);
      pl.feintCd = Math.max(0, (pl.feintCd || 0) - dt);
      pl.fakeShotT = Math.max(0, (pl.fakeShotT || 0) - dt);
      pl.stumbleT = Math.max(0, (pl.stumbleT || 0) - dt);
      pl.recoverStepT = Math.max(0, (pl.recoverStepT || 0) - dt);
      if ((pl.recoverStepT || 0) > 0) {
        const side = pl.jostleSide || 1;
        pl.x += Math.cos(pl.facing + side * 0.9) * 0.55 * dt;
        pl.z += Math.sin(pl.facing + side * 0.9) * 0.55 * dt;
      }
      pl.stepOverT = Math.max(0, (pl.stepOverT || 0) - dt);
      pl.bodyFeintT = Math.max(0, (pl.bodyFeintT || 0) - dt);
      pl.rouletteT = Math.max(0, (pl.rouletteT || 0) - dt);
      pl.gkRollT = Math.max(0, (pl.gkRollT || 0) - dt);
      pl.brakeFxT = Math.max(0, (pl.brakeFxT || 0) - dt);
      pl.runT = Math.max(0, (pl.runT || 0) - dt);
      if ((pl.runT || 0) <= 0) pl.oneTwoRun = false;
      pl.wallJumpT = Math.max(0, (pl.wallJumpT || 0) - dt);
      pl.wallHoldT = Math.max(0, (pl.wallHoldT || 0) - dt);
      pl.headerT = Math.max(0, (pl.headerT || 0) - dt);
      pl.headerCd = Math.max(0, (pl.headerCd || 0) - dt);
      pl.volleyT = Math.max(0, (pl.volleyT || 0) - dt);
      pl.diveHeaderT = Math.max(0, (pl.diveHeaderT || 0) - dt);
      pl.bicycleT = Math.max(0, (pl.bicycleT || 0) - dt);
      pl.trapT = Math.max(0, (pl.trapT || 0) - dt);
      pl.backheelT = Math.max(0, (pl.backheelT || 0) - dt);
      pl.rabonaT = Math.max(0, (pl.rabonaT || 0) - dt);
      pl.diveLock = Math.max(0, (pl.diveLock || 0) - dt);
    }
    this.aerialLock = Math.max(0, (this.aerialLock || 0) - dt);
    this.rouletteT = Math.max(0, (this.rouletteT || 0) - dt);
    this.roulettePillT = Math.max(0, (this.roulettePillT || 0) - dt);
    this.knockOnPillT = Math.max(0, (this.knockOnPillT || 0) - dt);
    this.sprintTapT[0] = Math.max(0, (this.sprintTapT?.[0] || 0) - dt);
    this.sprintTapT[1] = Math.max(0, (this.sprintTapT?.[1] || 0) - dt);
    this.skillTapT = Math.max(0, (this.skillTapT || 0) - dt);
    this.closeTapT[0] = Math.max(0, (this.closeTapT?.[0] || 0) - dt);
    this.closeTapT[1] = Math.max(0, (this.closeTapT?.[1] || 0) - dt);
    this.stepOverT = Math.max(0, (this.stepOverT || 0) - dt);
    this.bodyFeintT = Math.max(0, (this.bodyFeintT || 0) - dt);
    this.lobTapT[0] = Math.max(0, (this.lobTapT[0] || 0) - dt);
    this.lobTapT[1] = Math.max(0, (this.lobTapT[1] || 0) - dt);
    this.tickPendingLob(dt);
    const ment = this.cpuVsCpu ? 0 : (input.mentalityDelta?.() || 0);
    if (ment) this.nudgeMentality(ment, 0);
    if (this.versus) {
      const mentAway = input.p2?.()?.mentalityDelta?.() || 0;
      if (mentAway) this.nudgeMentality(mentAway, 1);
    }
    this.tickDefendWallJump(input);
    if (!this.cpuVsCpu) this.handleTacticsInput(input, 0);
    if (this.versus) this.handleTacticsInput(input.p2 ? input.p2() : input, 1);
    this.tickStrategy();
    this.updateControl(dt, input);
    this.applyRoulette(dt);
    this.applyBodyFeint(dt);
    this.applyStepOver(dt);
    this.updateAI(dt);
    this.tickKeeperUp();
    this.integratePlayers(dt);
    this.separatePlayers();
    this.holdCloseupPin(dt);
    this.updateBall(dt);
    this.updateAerial(dt);
    this.tryPlayNetImpact();
    this.prediction = predictTrajectory(this.ball, 224, 1 / 60);
    this.checkBounds();
    this.updatePenaltyLive(dt);
    this.updatePossessionStats();
    this.updateAdvantage(dt);
    this.recordReplay(dt);
    this.checkClock();
    this.updateCrowdTension(dt);
    this.syncMeshes(dt);
  }

  holdSetPiece() {
    if (!this.ball.owner) return;
    const p = this.ball.owner;
    this.ball.attached = true;
    this.ball.released = false;
    this.ball.carrier = p;
    if (this.message === 'THROW IN') {
      this.ball.x = p.x + Math.cos(p.facing) * 0.08;
      this.ball.z = p.z + Math.sin(p.facing) * 0.08;
      this.ball.y = 2.42;
      this.ball.vx = this.ball.vy = this.ball.vz = 0;
      return;
    }
    if (this.message === 'PENALTY KICK') {
      this.ball.x = p.x + Math.cos(p.facing) * 0.62;
      this.ball.z = p.z + Math.sin(p.facing) * 0.62;
      this.ball.y = 0.13;
      this.ball.vx = this.ball.vy = this.ball.vz = 0;
      return;
    }
    if (this.message === 'CORNER KICK' && this.cornerBall) {
      this.ball.x = this.cornerBall.x;
      this.ball.z = this.cornerBall.z;
      this.ball.y = 0.13;
      this.ball.vx = this.ball.vy = this.ball.vz = 0;
      this.jostleCornerBox();
      return;
    }
    if (this.message === 'THROW IN' && this.throwMate) {
      const mate = this.throwMate;
      mate.z += Math.sin(this.time * 3.4) * 0.012;
      mate.facing = Math.atan2(p.z - mate.z, p.x - mate.x);
    }
    this.ball.x = p.x + Math.cos(p.facing) * 0.55;
    this.ball.z = p.z + Math.sin(p.facing) * 0.55;
    this.ball.y = 0.13;
  }

  checkClock() {
    if (this.shootout?.active || this.training) return;
    const live = this.phase === 'play' || this.phase === 'restart' || this.phase === 'kickoff';
    const halfEnd = this.halfClockEnd();
    if (this.elapsed >= halfEnd && live) {
      if (!this.stoppage) this.beginStoppage();
      const expired = this.elapsed >= this.stoppage.until;
      if (expired && !this.inAttackingDanger() && (this.lastShotT || 0) <= 0.12 && (this.lastCrossT || 0) <= 0.12) {
        this.stoppage = null;
        if (this.half === 1 || this.half === 3) {
          this.phase = 'halftime';
          this.audio.whistle('double');
          this.showBanner(this.half === 3 ? 'ET HALF TIME' : 'HALF TIME', 2);
        } else if (this.half === 2 && this.extraTime && this.score[0] === this.score[1]) {
          this.startExtraTime();
        } else {
          this.phase = 'fulltime';
          this.audio.whistle('triple');
          this.showBanner('FULL TIME', 2);
        }
      }
    }
  }

  beginStoppage() {
    const half = this.halfStoppage || { goals: 0, fouls: 0, cards: 0, subs: 0 };
    const weight = (half.goals || 0) + (half.fouls || 0) * 0.55 + (half.cards || 0) * 0.7 + (half.subs || 0) * 0.45
      + Math.min(2, this.stoppageEvents || 0) * 0.35;
    const added = clamp(1 + Math.min(2, Math.floor(weight)), 1, 3);
    const seconds = (added / 90) * this.duration;
    this.stoppage = { added, until: this.elapsed + Math.max(1.6, seconds) };
    this.showBanner(`+${added}`, 1.1);
    this.raiseFourthOfficial(added);
  }

  inAttackingDanger() {
    if ((this.lastShotT || 0) > 0.18 || (this.lastCrossT || 0) > 0.18) return true;
    if (!this.ball.owner && this.ball.y > 0.7 && ballSpeed(this.ball) > 8) return true;
    const owner = this.ball.owner;
    const team = owner ? owner.team : this.ball.lastTeam;
    if (team !== 0 && team !== 1) return Math.abs(this.ball.x) > 28;
    const dir = this.attackDir(team);
    const progress = this.ball.x * dir;
    const box = Math.abs(this.ball.x) > 34 && Math.abs(this.ball.z) < 22;
    return progress > PITCH.halfL * 0.32 || box || (!owner && ballSpeed(this.ball) > 12 && progress > 8);
  }

  noteStoppageEvent(kind = 'foul') {
    this.stoppageEvents = Math.min(4, (this.stoppageEvents || 0) + 1);
    this.halfStoppage = this.halfStoppage || { goals: 0, fouls: 0, cards: 0, subs: 0 };
    if (kind === 'goal') this.halfStoppage.goals += 1;
    else if (kind === 'card') this.halfStoppage.cards += 1;
    else if (kind === 'sub') this.halfStoppage.subs += 1;
    else this.halfStoppage.fouls += 1;
  }

  raiseFourthOfficial(added) {
    this.fourthBoardT = 3.6;
    if (!this.fourthOfficial) return;
    paintStoppageBoard(this.fourthOfficial, added);
    this.fourthOfficial.visible = true;
    this.fourthOfficial.position.set(0.4, 0, -PITCH.halfW - 2.55);
    this.fourthOfficial.rotation.y = 0.18;
    if (this.fourthOfficial.userData.board) this.fourthOfficial.userData.board.position.y = 1.55;
  }

  updateFourthOfficial(dt) {
    if (!this.fourthOfficial) return;
    const live = (this.fourthBoardT || 0) > 0 && !!this.stoppage;
    this.fourthOfficial.visible = live;
    if (!live) return;
    const board = this.fourthOfficial.userData.board;
    if (board) board.position.y += (2.08 - board.position.y) * Math.min(1, 6 * dt);
    const arm = this.fourthOfficial.userData.arm;
    if (arm) arm.rotation.z += (-1.35 - arm.rotation.z) * Math.min(1, 5 * dt);
  }

  updateKnuckleTrail() {
    const trail = this.knuckleTrail;
    if (!trail) return;
    const live = !!this.ball.knuckle && !this.ball.owner && this.phase === 'play';
    trail.visible = live;
    if (!live) {
      trail.userData.hist = [];
      return;
    }
    const hist = trail.userData.hist || [];
    hist.unshift({ x: this.ball.x, y: this.ball.y, z: this.ball.z });
    if (hist.length > 18) hist.length = 18;
    trail.userData.hist = hist;
    const rings = trail.userData.rings || [];
    for (let i = 0; i < rings.length; i++) {
      const sample = hist[Math.min(hist.length - 1, 2 + i * 2)] || hist[hist.length - 1];
      if (!sample) continue;
      rings[i].position.set(sample.x, sample.y, sample.z);
      rings[i].lookAt(this.ball.x + this.ball.vx, this.ball.y + this.ball.vy, this.ball.z + this.ball.vz);
    }
  }

  trackSlideDivots(dt) {
    this.divotSlideT = Math.max(0, (this.divotSlideT || 0) - dt);
    for (const p of this.players) {
      if (!p.slide || (p.tackleT || 0) <= 0) continue;
      if ((p._divotT || 0) > 0) {
        p._divotT -= dt;
        continue;
      }
      p._divotT = 0.06;
      this.turf?.spawnDivot?.(p.x, p.z, -p.facing, 1.15);
      this.turf?.spawn(p.x, p.z, 16, 'slide');
      this.turf?.spawn(p.x - Math.cos(p.facing) * 0.35, p.z - Math.sin(p.facing) * 0.35, 12, 'blade');
    }
  }

  startLineup() {
    this.phase = 'lineup';
    this.phaseT = 2.5;
    this.lineupSkipLock = 0.12;
    this.message = 'INTRO';
  }

  finishLineup() {
    this.setupKickoff(this.kickoffTeam || 0);
    this.phase = 'kickoff';
    this.phaseT = 3.6;
    this.message = 'KICK OFF';
    this.audio.whistle(false);
  }

  wantsLineupSkip(input) {
    if (!input) return false;
    if (input.anySkipPressed?.() || input.lineupSkipPressed?.()) return true;
    if (input.just?.('Enter') || input.just?.('Space') || input.justAction?.('pass')) return true;
    return false;
  }

  skipIntro() {
    if (this.phase === 'lineup') this.finishLineup();
  }

  inFinalThird(player) {
    if (!player) return false;
    const dir = this.attackDir(player.team);
    return player.x * dir > PITCH.halfL * 0.28;
  }

  showCallout(text, t = 1.35) {
    let next = text || '';
    if (next && this.banner && next === this.banner) {
      next = /FINGERTIP/i.test(next) ? 'TIPPED OVER!' : '';
    }
    this.callout = next;
    this.calloutT = next ? t : 0;
  }

  showCommentary(text, t = 2.15) {
    if (!this.commentaryOn) return;
    this.commentary = text;
    this.commentaryT = t;
  }

  setCommentary(on) {
    this.commentaryOn = !!on;
    writeCommentaryOn(this.commentaryOn);
    if (!this.commentaryOn) {
      this.commentary = '';
      this.commentaryT = 0;
    }
    return this.commentaryOn;
  }

  toggleCommentary() {
    return this.setCommentary(!this.commentaryOn);
  }

  noteShot(player, x, z) {
    if (!player) return;
    const shot = {
      team: player.team,
      x: x ?? player.x,
      z: z ?? player.z,
      outcome: 'miss',
      name: player.name,
      kmh: 0,
      dist: 0,
      kind: 'shot',
      penalty: !!this.penaltyLive,
    };
    this.shotLog = this.shotLog || [];
    this.shotLog.push(shot);
    this.pendingShot = shot;
  }

  resolveShot(outcome) {
    if (!this.pendingShot) return;
    if (this.pendingShot.outcome === 'goal') return;
    if (outcome === 'woodwork' && this.pendingShot.outcome === 'miss') {
      this.pendingShot.outcome = 'woodwork';
      return;
    }
    if (outcome === 'save' && (this.pendingShot.outcome === 'miss' || this.pendingShot.outcome === 'woodwork')) {
      this.pendingShot.outcome = 'save';
    } else if (outcome === 'goal' || outcome === 'miss') {
      this.pendingShot.outcome = outcome;
    }
    if (outcome !== 'woodwork') this.pendingShot = null;
  }

  stampShotTelemetry(player, kind = 'shot') {
    if (!this.pendingShot || !player) return;
    const speed = ballSpeed(this.ball);
    const goalX = this.oppGoalX(player.team);
    const dist = Math.hypot(goalX - (this.pendingShot.x ?? player.x), this.pendingShot.z ?? player.z);
    this.pendingShot.kmh = Math.max(1, Math.round(speed * 3.6));
    this.pendingShot.dist = Math.max(1, Math.round(dist));
    this.pendingShot.kind = kind;
    this.pendingShot.penalty = !!this.penaltyLive || this.message === 'PENALTY KICK';
  }

  telemetryLabel(info) {
    if (!info) return '';
    const speed = Math.max(1, Math.round(info.kmh || 0));
    const dist = Math.max(1, Math.round(info.dist || 0));
    const tags = [];
    if (info.penalty) tags.push('PENALTY');
    const kind = String(info.kind || '').toLowerCase();
    if (kind === 'header') tags.push('HEADER');
    else if (kind === 'volley') tags.push('VOLLEY');
    else if (kind === 'bicycle') tags.push('BICYCLE');
    const tag = tags.length ? `  ${tags.join(' · ')}` : '';
    return `${speed} km/h · ${dist}m${tag}`;
  }

  inPenaltyBox(defendingTeam, x, z) {
    const gx = this.ownGoalX(defendingTeam);
    const sign = Math.sign(gx) || 1;
    const depth = (gx - x) * sign;
    return depth >= -0.2 && depth <= 16.5 && Math.abs(z) <= 20.16;
  }

  updateCrowdTension(dt = 1 / 60) {
    const owner = this.ball.owner;
    const attackTeam = owner ? owner.team : this.ball.lastTeam;
    const dir = attackTeam === 0 || attackTeam === 1 ? this.attackDir(attackTeam) : 1;
    const progress = (this.ball.x * dir + PITCH.halfL) / (PITCH.halfL * 2);
    const finalThird = progress > 0.66;
    const box = Math.abs(this.ball.x) > 36 && Math.abs(this.ball.z) < 22;
    const shotHeat = !this.ball.owner && ballSpeed(this.ball) > 18 ? 0.35 : 0;
    let oneVone = 0;
    if (owner && owner.role !== 'gk') {
      const distGoal = Math.abs(this.oppGoalX(owner.team) - owner.x);
      const ahead = this.opponents(owner).filter((o) => o.role !== 'gk' && (o.x - owner.x) * this.attackDir(owner.team) > 0.4);
      if (distGoal < 28 && distGoal > 7 && ahead.length === 0 && Math.abs(owner.z) < 16) oneVone = 0.42;
    }
    const target = Math.min(1, progress * 0.48 + (finalThird ? 0.26 : 0) + (box ? 0.3 : 0) + shotHeat + oneVone);
    this.crowdHeat = (this.crowdHeat || 0) + (target - (this.crowdHeat || 0)) * 0.08;
    this.audio.setCrowdExcitement(this.crowdHeat);
    const homeAttack = attackTeam === 0 && progress > 0.52;
    if (homeAttack && this.phase === 'play') this.attackSpellT = (this.attackSpellT || 0) + dt;
    else this.attackSpellT = Math.max(0, (this.attackSpellT || 0) - dt * 1.4);
    this.terraceT = Math.max(0, (this.terraceT || 0) - dt);
    if (this.attackSpellT > 1.6 && this.terraceT <= 0) {
      this.audio.terraceChant(Math.min(1, 0.28 + this.attackSpellT * 0.08 + (finalThird ? 0.22 : 0)));
      this.terraceT = Math.max(0.42, 0.92 - this.attackSpellT * 0.04);
    }
    if (box) this.audio.tension(0.78);
    else if (finalThird || oneVone) this.audio.tension(oneVone ? 0.62 : 0.4);
    this.boxRoarT = Math.max(0, (this.boxRoarT || 0) - dt);
    if (box && this.boxRoarT <= 0) {
      this.audio.boxRoar(0.55 + this.crowdHeat * 0.35);
      this.boxRoarT = 0.55;
    }
    if (owner && owner.role !== 'gk' && this.throughCallT <= 0 && oneVone) {
      this.showCallout('THROUGH ON GOAL!', 1.15);
      this.showCommentary('He is through on goal!', 1.8);
      this.throughCallT = 4.2;
      this.audio.swellCrowd(0.45);
    }
  }

  startSecondHalf() {
    this.autoSubs(1);
    if (this.half === 3) {
      this.half = 4;
      this.elapsed = this.duration + this.etHalf;
      this.stoppage = null;
      this.stoppageEvents = 0;
      this.halfStoppage = { goals: 0, fouls: 0, cards: 0, subs: 0 };
      this.turf?.clearDivots?.();
      this.setupKickoff(0);
      this.phase = 'kickoff';
      this.audio.whistle(false);
      this.showBanner('ET 2nd', 1.4);
      return;
    }
    this.half = 2;
    this.elapsed = this.duration / 2;
    this.stoppage = null;
    this.stoppageEvents = 0;
    this.halfStoppage = { goals: 0, fouls: 0, cards: 0, subs: 0 };
    this.turf?.clearDivots?.();
    this.setupKickoff(1);
    this.refreshPendingRunOnTargets();
    this.phase = 'kickoff';
    this.audio.whistle(false);
    this.showBanner('SECOND HALF', 1.4);
  }

  startExtraTime() {
    this.half = 3;
    this.elapsed = this.duration;
    this.stoppage = null;
    this.stoppageEvents = 0;
    this.halfStoppage = { goals: 0, fouls: 0, cards: 0, subs: 0 };
    this.turf?.clearDivots?.();
    this.setupKickoff(0);
    this.phase = 'kickoff';
    this.audio.whistle(false);
    this.showBanner('EXTRA TIME', 1.8);
    this.showCallout('ET 1st', 1.5);
  }

  updateControl(dt, input) {
    if (this.cpuVsCpu) return;
    this.updateTeamControl(dt, input, 0);
    if (this.versus) this.updateTeamControl(dt, input.p2 ? input.p2() : input, 1);
  }

  updateTeamControl(dt, input, team) {
    const buttons = input.consumeMatchButtons ? input.consumeMatchButtons(team === 1 ? 1 : 0) : input.consumeMatchButtons();
    const user = this.userPlayer(team);
    const rawAxis = input.axis(team === 1 ? 1 : 0);
    // Camera sits on the +Z touchline looking across the pitch, so screen-right is world +X.
    const axis = { x: rawAxis.x, z: rawAxis.z, mag: rawAxis.mag };
    const teamHasBall = this.ball.owner && this.ball.owner.team === team;

    if (teamHasBall) {
      this.setControlled(team, this.ball.owner.id);
    } else if (!buttons.superCancel && this.passInFlight === team && this.lastPasser) {
      const receiver = this.passReceiver(team);
      if (receiver) this.setControlled(team, receiver.id);
    } else if (buttons.skill && !((this.oneTwoWindow || 0) > 0 && this.lastPasser && team === 0)) {
      this.switchToNext(team);
      this.manualSwitchT = 0.62;
    } else if (!buttons.superCancel && this.switchLock <= 0 && (this.manualSwitchT || 0) <= 0 && !this.presserFor(team)) {
      const pick = this.bestInterceptor(team);
      if (pick && pick.id !== this.controlledId(team)) {
        const cur = this.userPlayer(team);
        const curScore = this.interceptScore(cur);
        const newScore = this.interceptScore(pick);
        if (newScore + 0.22 < curScore || cur.role === 'gk') {
          this.setControlled(team, pick.id);
          this.switchLock = 0.34;
        }
      }
    }

    const p = this.userPlayer(team);
    const sprintHeld = input.sprint(team === 1 ? 1 : 0) && p.stamina > 0.02;
    const sprint = sprintHeld && axis.mag > 0.2;
    const closeHeld = input.closeControl(team === 1 ? 1 : 0);
    this.receiveIntent[team] = {
      axis: { x: axis.x, z: axis.z, mag: axis.mag },
      sprint: sprintHeld,
      close: closeHeld,
      dummy: sprintHeld && axis.mag < 0.2,
    };
    const shiftClose = !!(input.sprint?.(team === 1 ? 1 : 0) && axis.mag > 0.12 && axis.mag < 0.72);
    const presser = this.opponents(p).find((o) => o.role !== 'gk' && len(o.x - p.x, o.z - p.z) < 2.15);
    p.close = closeHeld || shiftClose || (!!presser && this.ball.owner === p);
    const slot = team === 1 ? 1 : 0;
    const closeJust = !!input.closePressed?.(slot);
    const skillHeldNow = !!input.skillHeld?.(slot);
    if (!this.skillHeldLive) this.skillHeldLive = [false, false];
    this.skillHeldLive[team] = skillHeldNow;
    const closeHeldNow = !!p.close;
    if (teamHasBall && p === this.ball.owner && ((skillHeldNow && closeJust) || (closeHeldNow && buttons.skill))) {
      this.tryRoulette(p, axis);
      this.skillTapT = 0;
      this.closeTapT[team] = 0;
    } else if (teamHasBall && p === this.ball.owner && closeJust) {
      this.tryCloseTap(p, axis, team);
    }
    if (teamHasBall && p === this.ball.owner && input.sprintPressed?.(slot)) {
      if ((this.sprintTapT[team] || 0) > 0 && (sprint || p.sprinting)) this.tryKnockOn(p, axis);
      else if ((this.sprintTapT[team] || 0) > 0) this.tryBodyFeint(p, axis);
      else this.sprintTapT[team] = 0.32;
    }
    if (buttons.superCancel) {
      this.applySuperCancel(p, team);
      this.superCancelActive = true;
    } else {
      this.superCancelActive = false;
      if (team === 0) this.superCancelT = Math.max(0, (this.superCancelT || 0) - dt);
    }
    const defending = !teamHasBall;
    if ((p.subRunT || 0) > 0) {
      const dx = (p.subTx ?? p.x) - p.x;
      const dz = (p.subTz ?? p.z) - p.z;
      this.drivePlayer(p, dx, dz, true, dt, true);
      return;
    }
    if (defending) this.jockeyPress(p, axis, dt);
    this.updateSecondMan(dt, input, defending, team);
    let driveX = axis.x;
    let driveZ = axis.z;
    let driveSprint = sprint;
    if ((p.runT || 0) > 0 && !teamHasBall && !buttons.superCancel) {
      driveX = this.attackDir(p.team);
      driveZ = clamp(-p.z * 0.04, -0.28, 0.28);
      driveSprint = true;
    }
    this.drivePlayer(p, driveX, driveZ, driveSprint, dt, true);
    this.updateBallShield(p, axis, sprint, dt);

    const stats = team === 0 ? this.config.home.stats : this.config.away.stats;
    if (teamHasBall && p === this.ball.owner && p.role === 'gk') {
      this.controlKeeperHold(p, axis, buttons, dt);
    } else if (teamHasBall && p === this.ball.owner) {
      if (buttons.skill && !closeHeldNow && !buttons.pass && !buttons.passHeld && !buttons.shootPressed && !buttons.shootHeld) this.trySkillMove(p, axis);
      this.chargeOnBall(p, axis, buttons, dt, stats);
    } else {
      if (!this.versus || !this.ball.owner || this.ball.owner.team !== (team === 0 ? 1 : 0)) this.clearCharges();
      if (team === 0 && buttons.skill && (this.oneTwoWindow || 0) > 0 && this.lastPasser) {
        this.startOneTwo(this.lastPasser);
      }
      const aerialFinish = (buttons.shootPressed || buttons.shootReleased) && (this.tryBicycleKick(p, stats.att) || this.tryDivingHeader(p, stats.att));
      const looseVolley = !this.ball.owner && this.canVolley(p);
      const queuedTouch = !aerialFinish && !buttons.superCancel && this.queueOneTouchIfIncoming(p, axis, buttons, team);
      if (aerialFinish) {
        // Special box finishes consume the shoot press.
      } else if (looseVolley && (buttons.shootPressed || buttons.shootReleased || this.oneTouch?.[team]?.action === 'shoot')) {
        this.oneTouch[team] = null;
        this.volley(p, axis, stats.att);
      } else if (queuedTouch) {
        // First-time pre-input consumes the press until the ball arrives.
      } else {
        if (buttons.pass) this.tackle(p, false);
        if (buttons.shootPressed) this.tackle(p, sprint);
        if (buttons.lob) this.tackle(p, true);
        if (team === 0 && (buttons.gkRushPressed || input.gkRushPressed?.(0))) this.rushKeeper();
        if (team === 1 && (buttons.gkRushPressed || input.gkRushPressed?.(1))) this.rushKeeperAway();
      }
    }
    if (defending) {
      const rushHeld = !!input.gkRushHeld?.(team === 1 ? 1 : 0);
      if (team === 0) {
        if (!rushHeld && this.gkRushHold) this.gkRushT = Math.max(this.gkRushT || 0, 0.55);
        this.gkRushHold = rushHeld;
        if (rushHeld) this.gkRushT = Math.max(this.gkRushT || 0, 0.22);
      } else {
        if (!rushHeld && this.gkRushAwayHold) this.gkRushAwayT = Math.max(this.gkRushAwayT || 0, 0.55);
        this.gkRushAwayHold = rushHeld;
        if (rushHeld) this.gkRushAwayT = Math.max(this.gkRushAwayT || 0, 0.22);
      }
    } else if (team === 0) {
      if (this.gkRushHold) this.gkRushT = Math.max(this.gkRushT || 0, 0.55);
      this.gkRushHold = false;
    } else {
      if (this.gkRushAwayHold) this.gkRushAwayT = Math.max(this.gkRushAwayT || 0, 0.55);
      this.gkRushAwayHold = false;
    }
    void user;
  }

  presserFor(team = 0) {
    return team === 1 ? this.secondPresserAway : this.secondPresser;
  }

  updateSecondMan(dt, input, defending, team = 0) {
    if (team === 0 && this.forceSecondMan && this.secondPresser) return;
    const held = defending && (team === 1 ? input.secondManHeld?.() : input.secondManHeld?.());
    const holdKey = team === 1 ? 'secondManHoldAwayT' : 'secondManHoldT';
    if (held) this[holdKey] = (this[holdKey] || 0) + dt;
    else this[holdKey] = 0;
    if (!held || (this[holdKey] || 0) < 0.08) {
      if (team === 1) this.secondPresserAway = null;
      else this.secondPresser = null;
      return;
    }
    const user = this.userPlayer(team);
    let best = null;
    let bestD = Infinity;
    for (const mate of this.players) {
      if (mate.team !== team || mate.role === 'gk' || mate === user) continue;
      if ((mate.recoverT || 0) > 0.2 || (mate.stamina ?? 1) < 0.08) continue;
      const d = len(mate.x - this.ball.x, mate.z - this.ball.z);
      if (d < bestD) {
        bestD = d;
        best = mate;
      }
    }
    if (team === 1) this.secondPresserAway = best;
    else this.secondPresser = best;
  }

  trySkillMove(p, axis) {
    if ((this.skillTapT || 0) > 0 && this.ball.owner === p) {
      this.tryRoulette(p, axis);
      this.skillTapT = 0;
      return;
    }
    this.tryFeint(p, axis);
    this.skillTapT = 0.28;
  }

  applyRoulette(dt) {
    const p = this.roulettePlayer;
    if (!p || (this.rouletteT || 0) <= 0 || this.ball.owner !== p) {
      if ((this.rouletteT || 0) <= 0) this.roulettePlayer = null;
      return;
    }
    const side = this.rouletteSide || 1;
    const window = 0.62;
    p.facing += side * (Math.PI * 2 / window) * dt;
    const age = window - this.rouletteT;
    const drag = age < 0.22 ? 0.22 : 0.34;
    const pull = age < 0.18 ? -0.16 : 0.08;
    const lat = Math.sin((age / window) * Math.PI) * side * 1.28;
    const nx = Math.cos((this.rouletteStartFacing ?? p.facing) + Math.PI / 2);
    const nz = Math.sin((this.rouletteStartFacing ?? p.facing) + Math.PI / 2);
    this.ball.x = p.x + Math.cos(p.facing) * drag + Math.cos(p.facing + Math.PI) * pull + nx * lat;
    this.ball.z = p.z + Math.sin(p.facing) * drag + Math.sin(p.facing + Math.PI) * pull + nz * lat;
    this.ball.y = GROUND_Y;
    p.x += nx * side * 2.15 * dt;
    p.z += nz * side * 2.15 * dt;
    if (age > 0.46) {
      p.vx = Math.cos(p.facing) * 8.9 + nx * side * 3.4;
      p.vz = Math.sin(p.facing) * 8.9 + nz * side * 3.4;
      p.burstT = Math.max(p.burstT || 0, 0.32);
    } else {
      p.vx *= 0.48;
      p.vz *= 0.48;
    }
    if (this.rouletteStart) {
      const burst = Math.abs((this.ball.x - this.rouletteStart.x) * nx + (this.ball.z - this.rouletteStart.z) * nz);
      this.feintLateralBurstM = Math.max(this.feintLateralBurstM || 0, burst);
    }
    if (p.mesh) p.mesh.rotation.y = -p.facing;
  }

  tryRoulette(p, axis) {
    if (!p || this.ball.owner !== p) return;
    if ((this.rouletteT || 0) > 0.08) return;
    p.feintCd = 1.05;
    p.feintT = 0.62;
    p.rouletteT = 0.62;
    p.burstT = 0.42;
    p.stamina = Math.max(0, (p.stamina ?? 1) - 0.06);
    const dir = p.facing;
    const side = axis.mag > 0.2 ? Math.sign(axis.z || 1) : 1;
    p.facing = dir + Math.PI * 2 * side * 0.02;
    p.vx = Math.cos(dir) * 1.6;
    p.vz = Math.sin(dir) * 1.6;
    this.rouletteT = 0.62;
    this.rouletteSide = side;
    this.roulettePlayer = p;
    this.rouletteStart = { x: p.x, z: p.z };
    this.rouletteStartFacing = dir;
    this.roulettePillT = 1.15;
    p.kickT = Math.max(p.kickT || 0, 0.18);
    this.audio.bootDrag?.();
    this.turf?.spawn(p.x, p.z, 10, 'cut');
    this.showCallout('ROULETTE!', 0.85);
    this.showCommentary('A silky Marseille roulette spins past the challenge!', 1.9);
    this.maybeAnkleBreak(p, 3.4);
  }

  maybeAnkleBreak(p, radius = 3.2) {
    if (!p) return false;
    let hit = false;
    for (const d of this.opponents(p)) {
      const dist = len(d.x - p.x, d.z - p.z);
      if (dist > radius) continue;
      d.recoverT = Math.max(d.recoverT || 0, 0.52);
      d.thinkT = Math.max(d.thinkT || 0, 0.40);
      d.stumbleT = Math.max(d.stumbleT || 0, 0.38);
      d.vx *= 0.18;
      d.vz *= 0.18;
      if (dist < 2.55) hit = true;
    }
    if (hit) this.defenderAnkleBreakTriggered = true;
    return hit;
  }

  tryBodyFeint(p, axis) {
    if (!p || this.ball.owner !== p) return;
    if ((this.bodyFeintT || 0) > 0.08 || (p.feintCd || 0) > 0.2) return;
    p.feintCd = 0.96;
    p.feintT = 0.48;
    p.bodyFeintT = 0.48;
    p.burstT = 0.40;
    p.stamina = Math.max(0, (p.stamina ?? 1) - 0.05);
    const side = axis.mag > 0.2 ? Math.sign(axis.z || axis.x || 1) : (p.z >= 0 ? 1 : -1);
    const dir = p.facing;
    const nx = Math.cos(dir + Math.PI / 2) * side;
    const nz = Math.sin(dir + Math.PI / 2) * side;
    this.bodyFeintT = 0.48;
    this.bodyFeintPlayer = p;
    this.bodyFeintSide = side;
    this.bodyFeintStart = { x: this.ball.x, z: this.ball.z, nx, nz };
    p.vx = Math.cos(dir) * 4.6 + nx * 6.8;
    p.vz = Math.sin(dir) * 4.6 + nz * 6.8;
    p.kickT = Math.max(p.kickT || 0, 0.14);
    this.ball.x = p.x + Math.cos(dir) * 0.42 + nx * 1.28;
    this.ball.z = p.z + Math.sin(dir) * 0.42 + nz * 1.28;
    this.ball.y = GROUND_Y;
    this.feintLateralBurstM = Math.max(this.feintLateralBurstM || 0, 1.28);
    this.audio.kick(0.16, 'pass');
    this.turf?.spawn(p.x, p.z, 8, 'cut');
    this.showCallout('BODY FEINT', 0.8);
    this.showCommentary('A sharp shoulder drop sends the marker the wrong way!', 1.8);
    this.maybeAnkleBreak(p, 3.1);
  }

  applyBodyFeint(dt) {
    const p = this.bodyFeintPlayer;
    if (!p || (this.bodyFeintT || 0) <= 0 || this.ball.owner !== p) {
      if ((this.bodyFeintT || 0) <= 0) this.bodyFeintPlayer = null;
      return;
    }
    const side = this.bodyFeintSide || 1;
    const age = 0.48 - this.bodyFeintT;
    const nx = Math.cos(p.facing + Math.PI / 2) * side;
    const nz = Math.sin(p.facing + Math.PI / 2) * side;
    const lat = age < 0.18 ? 0.55 + age * 4.2 : 1.28 + Math.min(0.22, (age - 0.18) * 0.6);
    this.ball.x = p.x + Math.cos(p.facing) * 0.38 + nx * lat;
    this.ball.z = p.z + Math.sin(p.facing) * 0.38 + nz * lat;
    this.ball.y = GROUND_Y;
    if (age > 0.20) {
      p.vx += nx * 16 * dt;
      p.vz += nz * 16 * dt;
    }
    if (this.bodyFeintStart) {
      const burst = Math.abs((this.ball.x - this.bodyFeintStart.x) * this.bodyFeintStart.nx
        + (this.ball.z - this.bodyFeintStart.z) * this.bodyFeintStart.nz);
      this.feintLateralBurstM = Math.max(this.feintLateralBurstM || 0, burst, lat);
    }
  }

  tryKnockOn(p, axis) {
    if (!p || this.ball.owner !== p) return;
    const nx = axis.mag > 0.2 ? axis.x : Math.cos(p.facing);
    const nz = axis.mag > 0.2 ? axis.z : Math.sin(p.facing);
    const mag = Math.hypot(nx, nz) || 1;
    const dx = nx / mag;
    const dz = nz / mag;
    clearOwner(this.ball);
    this.ball.lastTeam = p.team;
    this.ball.lastPlayer = p;
    this.ball.x = p.x + dx * 3.4;
    this.ball.z = p.z + dz * 3.4;
    this.ball.y = GROUND_Y;
    this.ball.vx = dx * 12.4 + p.vx * 0.22;
    this.ball.vz = dz * 12.4 + p.vz * 0.22;
    this.ball.vy = 0.15;
    this.ball.cooldown = 0.16;
    this.ball.carrier = p;
    p.facing = Math.atan2(dz, dx);
    p.knockBurstT = 0.8;
    p.burstT = Math.max(p.burstT || 0, 0.8);
    p.kickT = Math.max(p.kickT || 0, 0.16);
    p.stamina = Math.max(0, (p.stamina ?? 1) - 0.04);
    this.knockOnPillT = 1.05;
    this.sprintTapT[p.team] = 0;
    this.audio.kick(0.28, 'pass');
    this.turf?.spawn(p.x + dx * 0.6, p.z + dz * 0.6, 12, 'cut');
    this.showCallout('KNOCK-ON!', 0.8);
    this.showCommentary('Knock-on! He races onto the heavy touch!', 1.7);
  }

  clearCharges() {
    this.charging = false;
    this.charge = 0;
    this.passCharging = false;
    this.passCharge = 0;
    this.lobCharging = false;
    this.lobCharge = 0;
    this.throughCharging = false;
    this.throughCharge = 0;
    this.finesseShot = false;
    this.chipShotArmed = false;
    this.chargeAge = 0;
    this.lobChargeAge = 0;
  }

  applySuperCancel(p, team) {
    this.clearCharges();
    if (p) {
      p.kickT = 0;
      p.runT = 0;
      p.possessT = 0;
      p.burstT = 0;
    }
    this.oneTwoWindow = 0;
    this.pendingOneTwo = false;
    this.oneTouch = this.oneTouch || [null, null];
    this.oneTouch[team] = null;
    this.superCancelT = 0.55;
    this.superCancelActive = true;
    this.chipPillT = 0;
    this.finessePillT = 0;
    if (p) p.superCancel = true;
  }

  chargeRate() {
    return 1 / 0.38;
  }

  chargeOnBall(p, axis, buttons, dt, stats) {
    const rate = this.chargeRate();
    if (buttons.shootPressed && !buttons.superCancel) {
      this.clearCharges();
      this.charging = true;
      this.charge = 0.08;
      this.chargeAge = 0;
      this.chipShotArmed = !!(buttons.skillHeld || buttons.throughHeld);
      this.finesseShot = !this.chipShotArmed && !!p.close;
    }
    if (this.charging && buttons.shootHeld) {
      this.chargeAge = (this.chargeAge || 0) + dt;
      this.charge = Math.min(this.finesseShot || p.close ? 0.78 : 1, this.charge + dt * rate);
      if (buttons.skillHeld || buttons.throughHeld) {
        this.chipShotArmed = true;
        this.finesseShot = false;
      } else if (p.close) {
        this.finesseShot = true;
      }
    }
    if (this.charging && buttons.pass && (this.chargeAge || 0) <= 0.24) {
      this.shotFake(p, axis);
      return;
    }
    if (this.lobCharging && buttons.pass && (this.lobChargeAge || 0) <= 0.24) {
      this.shotFake(p, axis);
      return;
    }
    if (this.charging && buttons.shootReleased && !buttons.superCancel) {
      if (this.chipShotArmed || buttons.skillHeld || buttons.throughHeld) this.chipShot(p, this.charge, stats.att);
      else this.shoot(p, this.charge, stats.att, false, this.finesseShot || !!p.close);
      this.clearCharges();
    }
    if (!this.charging && buttons.pass) {
      this.passCharging = true;
      this.passCharge = 0.12;
      this.pendingOneTwo = !!(buttons.skill || buttons.skillHeld);
    }
    if (this.passCharging && buttons.passHeld) this.passCharge = Math.min(1, this.passCharge + dt * rate);
    if (this.passCharging && buttons.passReleased) {
      this.groundPass(p, axis, stats.mid, false, this.passCharge);
      this.lastPasser = p;
      this.oneTwoWindow = 0.52;
      if (this.pendingOneTwo || buttons.skillHeld) this.startOneTwo(p);
      this.pendingOneTwo = false;
      this.passCharging = false;
      this.passCharge = 0;
    }
    if (!this.charging && buttons.through) {
      this.throughCharging = true;
      this.throughCharge = 0.14;
    }
    if (this.throughCharging && buttons.throughHeld) this.throughCharge = Math.min(1, this.throughCharge + dt * rate);
    if (this.throughCharging && buttons.throughReleased) {
      if (buttons.skillHeld) this.lobThroughPass(p, axis, stats.mid, false, this.throughCharge);
      else this.throughPass(p, axis, stats.mid, false, this.throughCharge);
      this.throughCharging = false;
      this.throughCharge = 0;
    }
    if (!this.charging && !this.lobCharging && buttons.lob) {
      if (this.pendingLob && this.pendingLob.player === p && this.onFlank(p)) {
        this.pendingLob.taps = (this.pendingLob.taps || 1) + 1;
        this.pendingLob.axis = { x: axis.x, z: axis.z, mag: axis.mag };
        if (this.pendingLob.taps >= 3) {
          const pending = this.pendingLob;
          this.pendingLob = null;
          this.lowCutback(p, pending.axis, false);
          this.clearCharges();
          return;
        }
        this.pendingLobT = Math.max(0.06, 0.34 - (this.pendingLob.age || 0));
        this.lobTapT[p.team] = 0;
        return;
      }
      if (this.onFlank(p) && !!p.close) {
        this.pendingLob = null;
        this.lobTapT[p.team] = 0;
        this.drivenCross(p, axis, false);
        this.clearCharges();
        return;
      }
      this.lobTapT[p.team] = 0.26;
      this.lobCharging = true;
      this.lobCharge = 0.16;
      this.lobChargeAge = 0;
    }
    if (this.lobCharging && buttons.lobHeld) {
      this.lobChargeAge = (this.lobChargeAge || 0) + dt;
      this.lobCharge = Math.min(1, this.lobCharge + dt * rate);
    }
    if (this.lobCharging && buttons.lobReleased) {
      if (buttons.skillHeld && this.onDeepFlank(p)) {
        this.earlyCross(p, axis, false, this.lobCharge);
      } else if (this.onFlank(p) && this.lobCharge < 0.34) {
        this.pendingLob = {
          player: p,
          axis: { x: axis.x, z: axis.z, mag: axis.mag },
          power: this.lobCharge,
          team: p.team,
          taps: 1,
          age: 0,
        };
        this.pendingLobT = 0.26;
      } else {
        this.lobPass(p, axis, false, this.lobCharge);
      }
      this.lobCharging = false;
      this.lobCharge = 0;
    }
  }

  jockeyPress(p, axis, dt) {
    const owner = this.ball.owner;
    if (!owner || owner.team === p.team) return;
    const d = len(owner.x - p.x, owner.z - p.z);
    if (d > 4.8) return;
    const want = Math.atan2(this.ball.z - p.z, this.ball.x - p.x);
    let delta = want - p.facing;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    p.facing += clamp(delta, -6.4 * dt, 6.4 * dt);
    p.jockey = true;
    if (p.close && axis.mag < 0.2) {
      p.vx *= 0.82;
      p.vz *= 0.82;
    }
  }

  rushKeeper() {
    this.gkRushT = 0.85;
  }

  rushKeeperAway() {
    this.gkRushAwayT = 0.85;
  }

  triggerOffsideTrap(team = 0) {
    if (this.phase !== 'play' || this.training) return;
    if (this.ball.owner && this.ball.owner.team === team) return;
    this.offsideTrapT = 2.5;
    this.offsideTrapTeam = team;
    this.showBanner('OFFSIDE TRAP!', 1.15);
    this.showCallout('OFFSIDE TRAP!', 1.25);
  }

  applyOffsideTrap(p, target) {
    if (!target || (this.offsideTrapT || 0) <= 0 || p.team !== this.offsideTrapTeam) return target;
    if (p.role === 'gk' || p.role === 'fwd') return target;
    const dir = this.attackDir(p.team);
    return {
      x: clamp(target.x + dir * 7.6, -PITCH.halfL + 2, PITCH.halfL - 2),
      z: target.z,
    };
  }

  localHumanTeam() {
    return this.onlineRole === 'guest' ? 1 : 0;
  }

  strategyOf(team = 0) {
    return this.strategies?.[team] || (team === 0 ? this.strategy : null) || null;
  }

  strategyLabel(team = this.localHumanTeam()) {
    const kind = this.strategyOf(team);
    if (kind === 'counter') return 'COUNTER';
    if (kind === 'wing') return 'WING PLAY';
    if (kind === 'allout') return 'ALL-OUT';
    return '';
  }

  handleTacticsInput(input, team = 0) {
    if (!input) return;
    const strat = input.strategyPressed?.();
    if (strat) this.toggleStrategy(strat, team);
    if (input.offsideTrapPressed?.()) this.triggerOffsideTrap(team);
  }

  toggleStrategy(kind, team = 0) {
    if (this.phase !== 'play' || this.training || this.shootout?.active) return;
    if (!this.strategies) this.strategies = [null, null];
    this.strategies[team] = this.strategies[team] === kind ? null : kind;
    this.strategy = this.strategies[0];
    const names = { counter: 'COUNTER ATTACK', wing: 'WING PLAY', allout: 'ALL-OUT ATTACK' };
    this.showBanner(this.strategies[team] ? names[kind] : 'BALANCED', 0.9);
  }

  isWideAttacker(p) {
    return p.pos === 'LW' || p.pos === 'RW' || p.pos === 'LM' || p.pos === 'RM' || p.role === 'fwd';
  }

  isFullback(p) {
    return p.pos === 'LB' || p.pos === 'RB' || p.pos === 'LWB' || p.pos === 'RWB';
  }

  applyStrategyShape(p, x, z, attacking, dir) {
    const strategy = this.strategyOf(p.team);
    if (!strategy || p.role === 'gk') return { x, z };
    if (strategy === 'counter') {
      if (!attacking) {
        if (p.role === 'def') x -= dir * 5.4;
        if (p.role === 'mid') x -= dir * 4.2;
        z *= 0.82;
      }
      if (attacking && p.role === 'fwd') x += dir * 6.8;
    } else if (strategy === 'wing') {
      if (this.isFullback(p)) x += dir * (attacking ? 10.2 : 5.4);
      if (p.pos === 'LW' || p.pos === 'RW' || p.pos === 'LM' || p.pos === 'RM') {
        const side = z === 0 ? (p.slot < 5 ? -1 : 1) : Math.sign(z);
        z = side * Math.max(Math.abs(z), 28.6);
      }
    } else if (strategy === 'allout') {
      if (p.role === 'def') x += dir * 6.4;
      if (p.role === 'mid') x += dir * (attacking ? 7.8 : 3.2);
      if (attacking && p.role === 'mid' && (p.pos === 'CM' || p.pos === 'CDM' || p.pos === 'CAM' || !p.pos)) {
        x += dir * 4.6;
        z *= 0.62;
      }
    }
    return { x, z };
  }

  tickStrategy() {
    const ownerTeam = this.ball.owner ? this.ball.owner.team : this.prevOwnerTeam;
    for (const team of [0, 1]) {
      if (this.strategyOf(team) !== 'counter') continue;
      if (ownerTeam === team && this.prevOwnerTeam === 1 - team) {
        for (const p of this.players) {
          if (p.team !== team || !this.isOnPitch(p) || p.role !== 'fwd') continue;
          p.runT = Math.max(p.runT || 0, 1.45);
          p.burstT = Math.max(p.burstT || 0, 0.72);
        }
      }
    }
    if (this.ball.owner) this.prevOwnerTeam = this.ball.owner.team;
  }

  tryCloseTap(p, axis, team = 0) {
    if ((this.closeTapT[team] || 0) > 0 && this.ball.owner === p) {
      this.tryStepOver(p, axis);
      this.closeTapT[team] = 0;
      return;
    }
    this.closeTapT[team] = 0.3;
  }

  tryStepOver(p, axis) {
    if (!p || this.ball.owner !== p) return;
    p.feintCd = 0.9;
    p.feintT = 0.42;
    p.stepOverT = 0.42;
    p.burstT = 0.34;
    p.stamina = Math.max(0, (p.stamina ?? 1) - 0.045);
    const side = axis.mag > 0.2 ? Math.sign(axis.z || 1) : (p.z >= 0 ? 1 : -1);
    const dir = p.facing;
    p.vx = Math.cos(dir) * 5.2 + Math.cos(dir + Math.PI / 2) * side * 7.4;
    p.vz = Math.sin(dir) * 5.2 + Math.sin(dir + Math.PI / 2) * side * 7.4;
    p.kickT = Math.max(p.kickT || 0, 0.12);
    this.stepOverT = 0.42;
    this.stepOverPlayer = p;
    this.stepOverSide = side;
    this.audio.kick(0.15, 'pass');
    this.showCallout('STEP-OVER', 0.9);
    this.showCommentary('A crisp step-over leaves the defender lunging!', 1.85);
    let nearest = null;
    let best = Infinity;
    for (const d of this.opponents(p)) {
      const dist = len(d.x - p.x, d.z - p.z);
      if (dist < best) {
        best = dist;
        nearest = d;
      }
    }
    if (nearest && best < 6.4) {
      nearest.recoverT = Math.max(nearest.recoverT || 0, 0.45);
      nearest.thinkT = Math.max(nearest.thinkT || 0, 0.45);
      nearest.vx *= 0.16;
      nearest.vz *= 0.16;
    }
  }

  applyStepOver(dt) {
    const p = this.stepOverPlayer;
    if (!p || (this.stepOverT || 0) <= 0 || this.ball.owner !== p) {
      if ((this.stepOverT || 0) <= 0) this.stepOverPlayer = null;
      return;
    }
    const side = this.stepOverSide || 1;
    const age = 0.42 - this.stepOverT;
    const sway = Math.sin((age / 0.42) * Math.PI * 2) * side;
    this.ball.x = p.x + Math.cos(p.facing) * 0.28 + Math.cos(p.facing + Math.PI / 2) * sway * 0.18;
    this.ball.z = p.z + Math.sin(p.facing) * 0.28 + Math.sin(p.facing + Math.PI / 2) * sway * 0.18;
    this.ball.y = GROUND_Y;
    if (age > 0.26) {
      p.vx += Math.cos(p.facing + Math.PI / 2) * side * 18 * dt;
      p.vz += Math.sin(p.facing + Math.PI / 2) * side * 18 * dt;
    }
  }

  noteBounce() {
    this.audio.bounce();
    if (this.weather === 'rain') this.turf?.spawn(this.ball.x, this.ball.z, 12, 'bounce');
  }

  switchToNext(team = 0) {
    const ranked = this.players
      .filter((p) => p.team === team && p.role !== 'gk' && this.isOnPitch(p))
      .sort((a, b) => len(a.x - this.ball.x, a.z - this.ball.z) - len(b.x - this.ball.x, b.z - this.ball.z));
    const idx = ranked.findIndex((p) => p.id === this.controlledId(team));
    const next = ranked[(idx + 1) % ranked.length] || ranked[0];
    if (next) {
      this.setControlled(team, next.id);
      this.switchLock = 0.55;
      this.manualSwitchT = 0.62;
    }
  }

  nearestHomeToBall() {
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== 0 || p.role === 'gk' || !this.isOnPitch(p)) continue;
      const d = len(p.x - this.ball.x, p.z - this.ball.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (Math.abs(this.ball.x - this.ownGoalX(0)) < 16 && Math.abs(this.ball.z) < 18) {
      const gk = this.players.find((p) => p.team === 0 && p.role === 'gk' && this.isOnPitch(p));
      const d = len(gk.x - this.ball.x, gk.z - this.ball.z);
      if (d < 8) return gk;
    }
    return best;
  }

  interceptScore(p) {
    if (!p) return Infinity;
    const pace = ((p.sprinting ? 8.4 : 6.4) * (p.speedMul || 1));
    const hit = interceptPoint(this.prediction?.length ? this.prediction : [{ x: this.ball.x, z: this.ball.z, t: 0 }], p.x, p.z, pace);
    const dist = len(p.x - hit.x, p.z - hit.z);
    const face = Math.atan2(this.ball.z - p.z, this.ball.x - p.x);
    let delta = face - p.facing;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    return dist / Math.max(4.2, pace) + Math.abs(delta) * 0.04 + (p.role === 'gk' ? 1.8 : 0);
  }

  bestHomeInterceptor() {
    return this.bestInterceptor(0);
  }

  bestInterceptor(team = 0) {
    let best = null;
    let bestScore = Infinity;
    for (const p of this.players) {
      if (p.team !== team || p.role === 'gk' || !this.isOnPitch(p)) continue;
      const score = this.interceptScore(p);
      if (score < bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (Math.abs(this.ball.x - this.ownGoalX(team)) < 16 && Math.abs(this.ball.z) < 18) {
      const gk = this.players.find((p) => p.team === team && p.role === 'gk' && this.isOnPitch(p));
      if (gk && len(gk.x - this.ball.x, gk.z - this.ball.z) < 8) return gk;
    }
    return best;
  }

  holdDefensiveZone(p, target) {
    const spot = this.formationSpot(p, false);
    let x = target.x * 0.58 + spot.x * 0.42;
    let z = target.z * 0.52 + spot.z * 0.48;
    for (const mate of this.teammates(p)) {
      if (mate === p || mate.role === 'gk') continue;
      const mx = x - mate.x;
      const mz = z - mate.z;
      const md = len(mx, mz);
      if (md < 5.6 && md > 0.05) {
        x += (mx / md) * (5.6 - md) * 0.8;
        z += (mz / md) * (5.6 - md) * 0.8;
      }
    }
    return {
      x: clamp(x, -PITCH.halfL + 2, PITCH.halfL - 2),
      z: clamp(z, -PITCH.halfW + 2, PITCH.halfW - 2),
    };
  }

  drivePlayer(p, ax, az, sprint, dt, user) {
    const mag = Math.hypot(ax, az);
    const close = !!p.close && this.ball.owner === p;
    const jockey = !!p.jockey && this.ball.owner && this.ball.owner.team !== p.team;
    p.jockey = false;
    const knockBoost = (p.knockBurstT || 0) > 0 ? 1.15 : 1;
    const burstBoost = (p.burstT || 0) > 0 ? 1.18 : 1;
    const feintBoost = ((p.feintT || 0) > 0 ? 1.28 : p.oneTwoRun ? 1.22 : (p.runT || 0) > 0 ? 1.16 : 1) * knockBoost * burstBoost;
    const stam = clamp(p.stamina ?? 1, 0, 1);
    let stamMul = 0.80 + 0.20 * stam;
    if (sprint && stam < 0.25) stamMul *= 0.78 + 0.22 * (stam / 0.25);
    if (stam < 0.25) stamMul *= 0.9;
    const fatigueSprintFactor = this.fatigueSprintFactor(p);
    if (sprint && stam < 0.30) stamMul = fatigueSprintFactor;
    const max = (sprint ? 8.55 : close ? 4.55 : jockey ? 4.95 : 6.22) * p.speedMul * stamMul * (user ? 1 : this.aiSpeed(p)) * feintBoost;
    p.sprinting = !!sprint;
    p.jockeying = jockey;
    if (p.recoverT > 0 || (p.stumbleT || 0) > 0) {
      const recoverDrag = stam < 0.25 ? 0.76 : 0.86;
      p.vx *= recoverDrag;
      p.vz *= recoverDrag;
      if ((p.recoverStepT || 0) > 0 || ((p.stumbleT || 0) > 0 && (p.stumbleT || 0) < 0.18)) {
        const side = p.jostleSide || 1;
        p.vx += Math.cos(p.facing + side * 1.05) * 1.8 * dt;
        p.vz += Math.sin(p.facing + side * 1.05) * 1.8 * dt;
      }
    } else if (mag > 0.12) {
      const want = Math.atan2(az, ax);
      p.aimFacing = want;
      let delta = want - p.facing;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      const speedNow = len(p.vx, p.vz);
      const sharp = Math.abs(delta) > (112 * Math.PI) / 180;
      const cut90 = Math.abs(delta) > (72 * Math.PI) / 180;
      const cut180 = Math.abs(delta) > (158 * Math.PI) / 180;
      if ((cut90 || sharp) && speedNow > 4.6 && (p.cutFxT || 0) <= 0) {
        this.turf?.spawn(p.x, p.z, sprint ? 12 : 7, 'cut');
        p.cutFxT = sprint ? 0.34 : 0.24;
        p.cutPlantT = sprint ? 0.32 : 0.22;
        p.hipDropT = sprint ? 0.34 : 0.24;
        p.cutSide = delta >= 0 ? -1 : 1;
      }
      if (cut180 && speedNow > 4.2) {
        p.brakeT = 0.28;
        p.vx *= sprint ? 0.70 : 0.62;
        p.vz *= sprint ? 0.70 : 0.62;
      }
      p.cutFxT = Math.max(0, (p.cutFxT || 0) - dt);
      p.cutPlantT = Math.max(0, (p.cutPlantT || 0) - dt);
      p.hipDropT = Math.max(0, (p.hipDropT || 0) - dt);
      p.brakeT = Math.max(0, (p.brakeT || 0) - dt);
      const closeTurn = close ? 1.04 : 1;
      const speedT = clamp(speedNow / 8.55, 0, 1);
      const jogTurn = THREE.MathUtils.lerp(7.05, 6.35, speedT);
      const sprintTurn = THREE.MathUtils.lerp(5.65, 4.25, speedT);
      const turnRate = (sharp || (sprint && cut90) ? (sprint ? 5.45 : 6.95) : (sprint ? sprintTurn : jogTurn)) * closeTurn;
      const step = clamp(delta, -turnRate * dt, turnRate * dt);
      p.facing += step;
      if ((cut90 || sharp) && speedNow > 3.4) {
        const plant = cut180 ? 0.62 : 0.78;
        p.vx *= plant;
        p.vz *= plant;
        p.cutPlantT = Math.max(p.cutPlantT || 0, cut180 ? 0.28 : 0.18);
        p.hipDropT = Math.max(p.hipDropT || 0, 0.22);
      }
      const carry = sprint && cut90 && !cut180 ? 0.72 : sharp ? (close ? 0.70 : 0.54) : 1;
      const targetSpeed = max * Math.min(1, mag) * carry * (cut180 ? (sprint ? 0.46 : 0.40) : 1);
      const tx = Math.cos(p.facing) * targetSpeed;
      const tz = Math.sin(p.facing) * targetSpeed;
      const accelTime = (sprint ? 0.78 : 0.34) * (stam < 0.25 ? 1.22 : 1);
      const accel = (user ? 1.08 : 0.90) * (max / accelTime) * knockBoost;
      p.vx += clamp(tx - p.vx, -accel * dt, accel * dt);
      p.vz += clamp(tz - p.vz, -accel * dt, accel * dt);
    } else {
      const speedNow = len(p.vx, p.vz);
      if (speedNow > 5.4) {
        p.brakeT = Math.max(p.brakeT || 0, 0.28);
        p.vx *= 0.78;
        p.vz *= 0.78;
        if ((p.brakeFxT || 0) <= 0) {
          this.turf?.spawn(p.x, p.z, 10, 'brake');
          this.turf?.spawn(p.x, p.z, 8, 'dirt');
          p.brakeFxT = 0.22;
        }
      }
      p.vx *= Math.pow(0.00055, dt);
      p.vz *= Math.pow(0.00055, dt);
      p.brakeT = Math.max(0, (p.brakeT || 0) - dt);
      p.cutPlantT = Math.max(0, (p.cutPlantT || 0) - dt);
      p.hipDropT = Math.max(0, (p.hipDropT || 0) - dt);
    }
    if (this.phase === 'play' || this.phase === 'restart' || this.phase === 'kickoff') {
      const bursting = (p.feintT || 0) > 0 || (p.burstT || 0) > 0;
      if (sprint && mag > 0.2) p.stamina = Math.max(0, p.stamina - dt * (bursting ? 0.20 : 0.145));
      else if (bursting) p.stamina = Math.max(0, p.stamina - dt * 0.08);
      if (this.presserFor(p.team) === p) p.stamina = Math.max(0, (p.stamina ?? 1) - dt * 0.11);
      else if (mag > 0.2) p.stamina = Math.min(1, p.stamina + dt * 0.042 * (p.formMul || 1));
      else p.stamina = Math.min(1, p.stamina + dt * 0.078 * (p.formMul || 1));
    }
    p.burstT = Math.max(0, (p.burstT || 0) - dt);
    p.knockBurstT = Math.max(0, (p.knockBurstT || 0) - dt);
  }

  fatigueSprintFactor(p) {
    const stam = clamp(p?.stamina ?? 1, 0, 1);
    if (stam >= 0.30) return 1;
    return 0.88 + 0.04 * (stam / 0.30);
  }

  fatigueSpread(p) {
    if (!p) return 0;
    const stam = p.stamina ?? 1;
    let spread = 0;
    if (p.sprinting && stam < 0.25) spread += (0.25 - stam) * 5.2;
    if (stam < 0.30) spread += (0.30 - stam) * 2.4;
    return spread;
  }

  crowdCheer(amount = 0.6) {
    this.crowdPulse = Math.min(1, (this.crowdPulse || 0) + amount);
    this.audio.swellCrowd(Math.min(0.7, amount * 0.55));
  }

  diffKey() {
    const d = this.config?.difficulty;
    if (d === 'beginner') return 'beginner';
    if (d === 'amateur' || d === 'easy') return 'amateur';
    if (d === 'professional' || d === 'pro') return 'professional';
    if (d === 'top' || d === 'hard') return 'top';
    return 'regular';
  }

  diffProfile() {
    return DIFF[this.diffKey()] || DIFF.regular;
  }

  aiSpeed(p) {
    if (this.cpuBrain(p.team)) return DIFF[this.diffKey()].speed;
    return 0.98;
  }

  updateAI(dt) {
    const diff = DIFF[this.diffKey()];
    for (const p of this.players) {
      if (!this.isOnPitch(p)) continue;
      p.thinkT -= dt;
      p.carryT = Math.max(0, (p.carryT || 0) - dt);
      p.kickT = Math.max(0, p.kickT - dt);
      p.jostleT = Math.max(0, (p.jostleT || 0) - dt);
      p.brakeT = Math.max(0, (p.brakeT || 0) - dt);
      p.tackleT = Math.max(0, p.tackleT - dt);
      p.dummyLockT = Math.max(0, (p.dummyLockT || 0) - dt);
      p.dummyT = Math.max(0, (p.dummyT || 0) - dt);
      if (p.tackleT <= 0) p.slide = false;
      p.recoverT = Math.max(0, p.recoverT - dt);
      const divingNow = (p.diveT || 0) > 0;
      p.diveT = Math.max(0, p.diveT - dt);
      if (p.role === 'gk' && divingNow && (p.diveT || 0) <= 0) p.gkRollT = 0.48;
      p.holdT = Math.max(0, p.holdT - dt);
      if (this.ball.owner === p) p.possessAge = (p.possessAge || 0) + dt;
      else p.possessAge = 0;

      if (p.role === 'gk') {
        if (this.keeperUp && p.team === this.keeperUp.team) {
          this.updateKeeperUp(p, dt);
          continue;
        }
        if (!(this.isHumanTeam(p.team) && p.id === this.controlledId(p.team) && this.ball.owner !== p)) {
          this.updateGK(p, dt);
          continue;
        }
      }
      if (!this.isOnPitch(p)) continue;
      if ((p.subRunT || 0) > 0) {
        const dx = (p.subTx ?? p.x) - p.x;
        const dz = (p.subTz ?? p.z) - p.z;
        this.drivePlayer(p, dx, dz, true, dt, false);
        continue;
      }
      if (this.isHumanTeam(p.team) && p.id === this.controlledId(p.team)) continue;
      if ((p.wallHoldT || 0) > 0) {
        p.vx = 0;
        p.vz = 0;
        continue;
      }
      if ((p.runT || 0) > 0 && this.ball.owner !== p) {
        if (this.isHumanTeam(p.team) && p.id === this.controlledId(p.team)) {
          // Super Cancel already cleared runT for the user; leftover rails stay AI-only.
        } else {
          const dir = this.attackDir(p.team);
          this.drivePlayer(p, dir, clamp(-p.z * 0.05, -0.32, 0.32), true, dt, false);
          continue;
        }
      }

      let target = this.applyOffsideTrap(p, this.aiTarget(p));
      if (this.cpuVsCpu && this.ball.owner === p && p.role !== 'gk') {
        const dir = this.attackDir(p.team);
        const goalX = this.oppGoalX(p.team);
        target = {
          x: clamp(p.x + dir * 11.5, -PITCH.halfL + 1.5, PITCH.halfL - 1.5),
          z: clamp(p.z * 0.82 + (Math.abs(goalX - p.x) < 28 ? -Math.sign(p.z || 1) * 2.2 : 0), -18, 18),
        };
      }
      const dx = target.x - p.x;
      const dz = target.z - p.z;
      const dist = len(dx, dz);
      const tempo = this.cpuBrain(p.team) ? (diff.tempo || 1) : 1;
      const sprint = dist > 7 / tempo || (this.ball.owner && this.ball.owner.team !== p.team && dist > 4 && p.role !== 'def') || this.presserFor(p.team) === p;
      const marking = this.ball.owner && this.ball.owner.team !== p.team && dist < 4.6 && (p.role === 'def' || this.presserOfTeam(p.team) === p || this.coverOfTeam(p.team, this.presserOfTeam(p.team)) === p);
      if (marking) {
        p.jockey = true;
      } else {
        p.jockey = false;
      }
      if (this.ball.owner === p) {
        p.close = !!p.shield;
      } else {
        p.close = false;
      }
      if (dist > 0.35) this.drivePlayer(p, dx, dz, sprint && !p.jockey, dt, false);
      else this.drivePlayer(p, 0, 0, false, dt, false);

      if (!this.ball.owner && p.role !== 'gk' && (this.tryBicycleKick(p, this.teamStats(p).att) || this.tryDivingHeader(p, this.teamStats(p).att))) {
        continue;
      }

      if (this.cpuVsCpu && this.ball.owner === p && p.role !== 'gk') {
        const distGoalNow = Math.abs(this.oppGoalX(p.team) - p.x);
        const presser = this.nearestPresser(p, 2.35);
        if (presser && distGoalNow > 18) {
          p.shield = true;
          p.close = true;
          p.burstT = Math.max(p.burstT || 0, 0.42);
        }
        if (p.thinkT <= 0 && (p.possessAge || 0) > 0.28) {
          p.thinkT = 0.16 + Math.random() * 0.08;
          this.aiOnBall(p, diff);
        }
        const shotProgress = p.x * this.attackDir(p.team);
        if (this.ball.owner === p && shotProgress > 14 && Math.abs(p.z) < 22 && (p.possessAge || 0) > 0.18) {
          this.shoot(p, 0.84, this.teamStats(p).att, false, Math.abs(p.z) > 4);
        }
      } else if (this.ball.owner === p && p.thinkT <= 0 && (p.possessT || 0) <= 0) {
        p.thinkT = this.cpuBrain(p.team) ? diff.react / Math.max(0.7, tempo) : 0.18;
        this.aiOnBall(p, diff);
      }
    }
  }

  keepSpacing(p, owner, target) {
    let { x, z } = target;
    const dx = x - owner.x;
    const dz = z - owner.z;
    const d = len(dx, dz);
    const ownerGap = this.cpuVsCpu ? 8.0 : 5.2;
    if (d < ownerGap) {
      const push = ownerGap - d;
      const nx = d > 0.2 ? dx / d : this.attackDir(p.team);
      const nz = d > 0.2 ? dz / d : (p.z >= owner.z ? 1 : -1);
      x += nx * push;
      z += nz * push;
    }
    for (const mate of this.teammates(p)) {
      if (mate === p || mate === owner || mate.role === 'gk') continue;
      const mx = x - mate.x;
      const mz = z - mate.z;
      const md = len(mx, mz);
      const minGap = this.cpuVsCpu ? (p.role === 'def' ? 6.8 : 7.4) : (p.role === 'def' ? 4.8 : 4.4);
      if (md < minGap && md > 0.05) {
        x += (mx / md) * (minGap - md) * 0.86;
        z += (mz / md) * (minGap - md) * 0.86;
      }
    }
    return {
      x: clamp(x, -PITCH.halfL + 2, PITCH.halfL - 2),
      z: clamp(z, -PITCH.halfW + 2, PITCH.halfW - 2),
    };
  }

  presserOfTeam(team) {
    let best = null;
    let bestScore = Infinity;
    for (const p of this.players) {
      if (p.team !== team || p.role === 'gk') continue;
      const d = len(p.x - this.ball.x, p.z - this.ball.z);
      const roleBias = p.role === 'def' && Math.abs(this.ball.x - this.ownGoalX(team)) < 28 ? -1.4 : 0;
      const score = d + roleBias;
      if (score < bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best;
  }

  coverOfTeam(team, presser) {
    let best = null;
    let bestD = Infinity;
    const goalX = this.ownGoalX(team);
    for (const p of this.players) {
      if (p.team !== team || p.role === 'gk' || p === presser) continue;
      const d = len(p.x - this.ball.x, p.z - this.ball.z) + Math.abs(p.x - goalX) * 0.08;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  markFor(p) {
    let best = null;
    let bestScore = Infinity;
    for (const opp of this.opponents(p)) {
      if (opp.role === 'gk') continue;
      const channel = Math.abs(opp.z - this.slotDef(p.team, p.slot).z * (p.team === 0 ? 1 : -1));
      const d = len(opp.x - p.x, opp.z - p.z);
      const score = d + channel * 0.35;
      if (score < bestScore) {
        bestScore = score;
        best = opp;
      }
    }
    return best;
  }

  aiTarget(p) {
    const spot = this.formationSpot(p, false);
    const owner = this.ball.owner;
    if (!owner) {
      const d = len(p.x - this.ball.x, p.z - this.ball.z);
      const nearest = this.nearestOfTeam(p.team);
      const second = this.coverOfTeam(p.team, nearest);
      const aerial = this.ball.y > 1.35;
      if (nearest === p || (second === p && d < 9) || (aerial && d < 12)) {
        const pace = (p.sprinting ? 8.4 : 6.3) * p.speedMul;
        const hit = interceptPoint(this.prediction, p.x, p.z, pace);
        return { x: hit.x, z: hit.z };
      }
      return spot;
    }
    if (owner.team !== p.team) {
      if (this.keeperIsHolding(owner)) {
        const outlets = this.teammates(owner)
          .filter((m) => m.role !== 'gk')
          .sort((a, b) => len(a.x - owner.x, a.z - owner.z) - len(b.x - owner.x, b.z - owner.z));
        const mark = outlets[p.slot % Math.max(1, Math.min(3, outlets.length))] || outlets[0];
        if (mark) {
          return {
            x: clamp(mark.x + this.attackDir(p.team) * -1.6, -PITCH.halfL + 2, PITCH.halfL - 2),
            z: clamp(mark.z + (p.z >= mark.z ? 1.4 : -1.4), -PITCH.halfW + 2, PITCH.halfW - 2),
          };
        }
        const back = this.attackDir(p.team);
        return {
          x: clamp(owner.x + back * 11.5, -PITCH.halfL + 2, PITCH.halfL - 2),
          z: clamp(p.z * 0.72, -18, 18),
        };
      }
      if (this.presserFor(p.team) === p) {
        const dx = owner.x - p.x;
        const dz = owner.z - p.z;
        const d = len(dx, dz) || 1;
        p.stamina = Math.max(0, (p.stamina ?? 1) - 0.012);
        const ownerDistGoal = Math.abs(this.oppGoalX(owner.team) - owner.x);
        const cpuHoldOff = this.cpuVsCpu && ownerDistGoal > 24.5 && d > 0.62;
        const shieldHold = this.cpuVsCpu && owner.shield && d > 0.78;
        if (!cpuHoldOff && !shieldHold && (this.graceT || 0) <= 0 && d < (this.cpuVsCpu ? 0.78 : 1.22) && p.tackleT <= 0 && p.recoverT <= 0) this.tackle(p, false);
        if (cpuHoldOff || shieldHold) {
          return { x: owner.x + owner.vx * 0.10 - this.attackDir(owner.team) * 1.35, z: owner.z + owner.vz * 0.10 };
        }
        return { x: owner.x + owner.vx * 0.12, z: owner.z + owner.vz * 0.12 };
      }
      const presser = this.presserOfTeam(p.team);
      if (presser === p) {
        const dx = this.ball.x - p.x;
        const dz = this.ball.z - p.z;
        const d = len(dx, dz) || 1;
        const canChallenge = (this.graceT || 0) <= 0 && (owner.possessT || 0) <= 0;
        const press = this.cpuBrain(p.team) ? (this.diffProfile().press || 0.78) : 0.78;
        const intercept = this.cpuBrain(p.team) ? (this.diffProfile().intercept || 0.84) : 0.9;
        const easyPress = this.cpuBrain(p.team) && press < 0.6;
        const ownerDistGoal = Math.abs(this.oppGoalX(owner.team) - owner.x);
        const cpuHoldOff = this.cpuVsCpu && (ownerDistGoal > 24.5 || owner.shield);
        if (!cpuHoldOff && canChallenge && d < 0.78 + press * 0.18 && p.tackleT <= 0 && p.recoverT <= 0 && (!easyPress || Math.random() < 0.02 + press * 0.03)) {
          this.tackle(p, false);
        }
        const pace = (p.sprinting ? 8.4 : 6.3) * p.speedMul * (0.82 + intercept * 0.18);
        const hit = interceptPoint(this.prediction, p.x, p.z, pace);
        const side = p.z >= this.ball.z ? 0.42 : -0.42;
        if (owner.shield) {
          const orbit = side >= 0 ? 1 : -1;
          return {
            x: owner.x + Math.cos(owner.facing + orbit * 1.15) * 1.55,
            z: owner.z + Math.sin(owner.facing + orbit * 1.15) * 1.55,
          };
        }
        if (easyPress && d > 0.2) {
          const slack = 1.35 - press;
          return { x: hit.x - (dx / d) * slack, z: hit.z - (dz / d) * slack + side };
        }
        return { x: hit.x, z: hit.z + side };
      }
      const cover = this.coverOfTeam(p.team, presser);
      if (cover === p) {
        const goalX = this.ownGoalX(p.team);
        return this.holdDefensiveZone(p, {
          x: clamp(owner.x * 0.42 + goalX * 0.58, -PITCH.halfL + 3, PITCH.halfL - 3),
          z: clamp(owner.z * 0.28 + spot.z * 0.72, -PITCH.halfW + 3, PITCH.halfW - 3),
        });
      }
      const mark = this.markFor(p);
      if (mark && p.role !== 'fwd') {
        return this.holdDefensiveZone(p, {
          x: clamp(mark.x - this.attackDir(p.team) * 1.8 + spot.x * 0.28, -PITCH.halfL + 2, PITCH.halfL - 2),
          z: clamp(mark.z * 0.48 + spot.z * 0.52, -PITCH.halfW + 2, PITCH.halfW - 2),
        });
      }
      return this.holdDefensiveZone(p, spot);
    }
    if (!this.ball.attached && this.ball.lastTeam === p.team) {
      const pace = (p.sprinting ? 8.2 : 6.2) * p.speedMul;
      const hit = interceptPoint(this.prediction, p.x, p.z, pace);
      const receiver = this.nearestOfTeam(p.team);
      const chase = this.cpuVsCpu ? 18 : 8;
      if (receiver === p || len(hit.x - p.x, hit.z - p.z) < chase || len(this.ball.x - p.x, this.ball.z - p.z) < chase) {
        return { x: hit.x, z: hit.z };
      }
    }
    if (owner === p) {
      if (this.cpuVsCpu) {
        const goalX = this.oppGoalX(p.team);
        const presser = this.nearestPresser(p, 2.6);
        p.facing = Math.atan2(clamp(-p.z * 0.08, -0.35, 0.35), goalX - p.x);
        p.sprinting = Math.abs(goalX - p.x) > 12;
        if (presser) {
          p.shield = true;
          p.burstT = Math.max(p.burstT || 0, 0.38);
          const awayZ = p.z + (p.z >= presser.z ? 1.8 : -1.8);
          return {
            x: clamp(p.x + this.attackDir(p.team) * 9.2, -PITCH.halfL + 1.4, PITCH.halfL - 1.4),
            z: clamp(awayZ * 0.35 + p.z * 0.65, -PITCH.halfW + 1.4, PITCH.halfW - 1.4),
          };
        }
      }
      const reach = p.sprinting ? (this.cpuVsCpu ? 12.4 : 6.2) : (this.cpuVsCpu ? 8.6 : 2.6);
      const openZ = Math.abs(p.z) > 16 ? p.z * 0.72 : p.z * 0.88;
      return {
        x: clamp(this.cpuVsCpu ? p.x + this.attackDir(p.team) * reach : p.x + Math.cos(p.facing) * reach, -PITCH.halfL + 1.4, PITCH.halfL - 1.4),
        z: clamp(this.cpuVsCpu ? openZ : p.z + Math.sin(p.facing) * reach, -PITCH.halfW + 1.4, PITCH.halfW - 1.4),
      };
    }
    const dir = this.attackDir(p.team);
    const ownerProg = owner.x * dir;
    const inMidfield = ownerProg > -10 && ownerProg < 30;
    const inFinalThird = ownerProg >= 28;
    if (p.role === 'fwd') {
      const wide = p.pos === 'LW' || p.pos === 'RW';
      const side = (p.team === 0 ? 1 : -1) * (p.pos === 'LW' || p.slot === 9 ? -1 : 1);
      if (this.cpuVsCpu) {
        const defs = this.opponents(p).filter((o) => o.role === 'def');
        let lastLine = ownerProg + 10;
        if (defs.length) lastLine = defs.reduce((best, o) => Math.max(best, o.x * dir), -PITCH.halfL);
        const behind = clamp(Math.max(lastLine + 3.4, ownerProg + 14, 28), 26, 42);
        const diagonalZ = wide ? side * 13.4 : side * 6.2 + (owner.z >= 0 ? -2.4 : 2.4);
        return {
          x: clamp(behind * dir, -48, 48),
          z: clamp(diagonalZ, -18.5, 18.5),
        };
      }
      if (wide) {
        return this.keepSpacing(p, owner, {
          x: clamp(owner.x + dir * (inFinalThird ? 8.4 : 5.2), -48, 48),
          z: clamp(side * (inFinalThird ? 9.2 : 10.2) + owner.z * 0.18, -16.5, 16.5),
        });
      }
      const defs = this.opponents(p).filter((o) => o.role === 'def');
      let lastLine = ownerProg + 8;
      if (defs.length) {
        lastLine = defs.reduce((best, o) => Math.max(best, o.x * dir), -PITCH.halfL);
      }
      const peel = lastLine - (inFinalThird ? 1.15 : 1.85);
      const diagonal = this.cpuVsCpu && inFinalThird ? (owner.z >= 0 ? -1 : 1) : 0;
      const targetX = clamp(Math.max(owner.x * dir + (this.cpuVsCpu ? 11.6 : 6.5), peel) * dir, -48, 48);
      return this.keepSpacing(p, owner, {
        x: targetX,
        z: clamp(side * (inFinalThird ? 4.6 : 6.8) + owner.z * 0.16 + diagonal * (inFinalThird ? 3.6 : 0), -18, 18),
      });
    }
    if (p.role === 'mid') {
      const wide = p.pos === 'LM' || p.pos === 'RM' || p.pos === 'LWB' || p.pos === 'RWB';
      if (wide) {
        const hug = (p.team === 0 ? 1 : -1) * (p.pos === 'LM' || p.pos === 'LWB' ? -1 : 1);
        const ment = (this.mentality[p.team] ?? 2) - 2;
        const overlap = inMidfield || inFinalThird || ment >= 1;
        if (this.cpuVsCpu) {
          const behind = clamp(Math.max(ownerProg + 16, 27), 26, 40);
          return {
            x: clamp(behind * dir, -48, 48),
            z: clamp(hug * 14.2 + owner.z * 0.10, -19.5, 19.5),
          };
        }
        return this.keepSpacing(p, owner, {
          x: clamp(owner.x + dir * (overlap ? 12.2 + Math.max(0, ment) * 1.6 : 4.6), -48, 48),
          z: clamp(hug * (overlap ? 10.8 : 10.2) + owner.z * 0.16, -16.5, 16.5),
        });
      }
      const side = (p.team === 0 ? 1 : -1) * (p.slot === 6 ? -1 : 1);
      const drop = ownerProg < 8;
      return this.keepSpacing(p, owner, {
        x: clamp(owner.x + dir * (drop ? -5.2 : 6.1), -46, 46),
        z: clamp(owner.z + side * 5.4, -16, 16),
      });
    }
    if (p.role === 'def' && (p.pos === 'LB' || p.pos === 'RB')) {
      const ment = (this.mentality[p.team] ?? 2) - 2;
      if (ment >= 1 && (inMidfield || inFinalThird)) {
        const hug = (p.team === 0 ? 1 : -1) * (p.pos === 'LB' ? -1 : 1);
        return this.keepSpacing(p, owner, {
          x: clamp(owner.x + dir * (10.4 + ment * 1.8), -48, 48),
          z: clamp(hug * (12.2 + ment * 0.2) + owner.z * 0.10, -17.5, 17.5),
        });
      }
    }
    return this.keepSpacing(p, owner, spot);
  }

  nearestOfTeam(team) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== team || p.role === 'gk') continue;
      const d = len(p.x - this.ball.x, p.z - this.ball.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  beginCpuOneTwo(passer, receiver) {
    if (!this.cpuVsCpu || !passer || !receiver) return;
    passer.oneTwoRun = true;
    passer.runT = Math.max(passer.runT || 0, 2.4);
    this.oneTwoWindow = 0.72;
    this.oneTwoRunner = passer;
    this.lastPasser = passer;
  }

  cpuClearance(p) {
    if (!p || this.ball.owner !== p) return;
    const dir = this.attackDir(p.team);
    const tx = p.x + dir * 22;
    const tz = clamp(p.z * 0.25, -8, 8);
    const dx = tx - p.x;
    const dz = tz - p.z;
    const dist = len(dx, dz) || 1;
    clearOwner(this.ball);
    this.ball.lastTeam = p.team;
    this.ball.lastPlayer = p;
    this.ball.vx = (dx / dist) * 16.4;
    this.ball.vz = (dz / dist) * 16.4;
    this.ball.vy = 5.2;
    this.ball.cooldown = 0.18;
    p.kickT = 0.28;
    p.facing = Math.atan2(dz, dx);
    this.showBanner('CLEARANCE', 0.55);
    this.audio.kick(0.62, 'shot');
  }

  forceCpuRelease(p) {
    if (!p || this.ball.owner !== p || p.role === 'gk') return;
    const dir = this.attackDir(p.team);
    const mate = this.teammates(p)
      .filter((m) => m !== p && m.role !== 'gk')
      .sort((a, b) => {
        const da = len(a.x - p.x, a.z - p.z) - Math.max(0, (a.x - p.x) * dir) * 0.85;
        const db = len(b.x - p.x, b.z - p.z) - Math.max(0, (b.x - p.x) * dir) * 0.85;
        return da - db;
      })[0];
    if (mate) this.groundPass(p, { x: mate.x - p.x, z: mate.z - p.z, mag: 1 }, this.teamStats(p).mid, false, 0.74);
    else this.groundPass(p, { x: dir, z: 0, mag: 1 }, this.teamStats(p).mid, false, 0.70);
  }

  aiOnBall(p, diff) {
    const goalX = this.oppGoalX(p.team);
    const distGoal = Math.abs(goalX - p.x);
    const dir = this.attackDir(p.team);
    const brain = this.cpuBrain(p.team);
    const top = this.cpuVsCpu || this.diffKey() === 'top' || this.diffKey() === 'professional';
    const err = brain && !this.cpuVsCpu;
    const pressureMates = this.opponents(p).filter((o) => o.role !== 'gk' && len(o.x - p.x, o.z - p.z) < 2.55);
    const pressure = pressureMates.length > 0;
    const shootRange = this.cpuVsCpu ? 25.5 : (brain ? diff.shoot + (top ? 8 : 4) : 20);
    const inBox = distGoal < 16.8 && Math.abs(p.z) < 13.5;
    const laneClear = Math.abs(p.z) < 16.5 && !this.opponents(p).some((o) => {
      if (o.role === 'gk') return false;
      const along = (o.x - p.x) * dir;
      return along > 0.4 && along < distGoal && Math.abs(o.z - p.z) < (inBox ? 1.55 : 2.1);
    });
    const sightOfGoal = Math.abs(p.z) < 20.5 && (laneClear || (inBox && distGoal < 13.5));
    const shootChance = this.cpuVsCpu ? 0.72 : (inBox ? 0.92 : (brain ? 1 - diff.mistake * 0.28 : 0.95));
    if (this.cpuVsCpu) {
      const heldAge = p.possessAge || 0;
      this.cpuAerialT = (this.cpuAerialT || 0) + 0.24;
      const progress = p.x * dir;
      const ownGoal = this.ownGoalX(p.team);
      const inOwnBox = Math.abs(p.x - ownGoal) < 16.8 && Math.abs(p.z) < 20.4;
      const highPressure = pressureMates.length > 0 && pressureMates.some((o) => len(o.x - p.x, o.z - p.z) < 2.15);
      if (inOwnBox && highPressure && heldAge > 0.18) {
        this.cpuClearance(p);
        return;
      }
      const shotLane = (progress > 24 || distGoal < 28) && Math.abs(p.z) < 20 && (laneClear || inBox || distGoal < 24 || progress > 28);
      if (shotLane && heldAge > 0.10) {
        const finesse = (Math.abs(p.z) > 3.6 || distGoal > 14) && Math.random() < 0.38;
        const driven = !finesse && distGoal > 16 && Math.random() < 0.42;
        const power = finesse ? 0.70 + Math.random() * 0.08 : driven ? 0.86 + Math.random() * 0.08 : (inBox ? 0.82 + Math.random() * 0.10 : 0.84 + Math.random() * 0.10);
        this.shoot(p, power, this.teamStats(p).att, err, finesse);
        return;
      }
      const boxMates = this.teammates(p).filter((m) => m !== p && m.role !== 'gk' && Math.abs(this.oppGoalX(p.team) - m.x) < 18.5 && Math.abs(m.z) < 14.5);
      const bylineRun = distGoal < 16.8 && Math.abs(p.z) > 14.8;
      if (bylineRun && heldAge > 0.18) {
        const cutback = (distGoal < 10.2 || Math.abs(p.z) > 22.4) && boxMates.length > 0;
        if (cutback) this.lowCutback(p, { x: dir * 0.18, z: -Math.sign(p.z || 1), mag: 1 }, err);
        else this.lobPass(p, { x: dir * 0.30, z: -Math.sign(p.z || 1), mag: 1 }, err, 0.80 + Math.random() * 0.10);
        this.cpuAerialT = 0;
        return;
      }
      const wide = Math.abs(p.z) > 10.2;
      if (wide && distGoal < 32 && distGoal > 12.4 && heldAge > 0.28) {
        this.lobPass(p, { x: dir * 0.42, z: -Math.sign(p.z || 1), mag: 1 }, err, 0.82 + Math.random() * 0.10);
        this.cpuAerialT = 0;
        return;
      }
      const runner = this.teammates(p)
        .filter((m) => m !== p && m.role !== 'gk' && (m.x - p.x) * dir > 5.5 && (m.role === 'fwd' || Math.abs(m.z) > 7))
        .sort((a, b) => ((b.x - p.x) * dir) - ((a.x - p.x) * dir))[0];
      if (runner && progress > 18 && progress < 36 && heldAge > 0.42) {
        this.throughPass(p, { x: runner.x - p.x, z: runner.z - p.z, mag: 1 }, this.teamStats(p).mid, err, 0.90);
        return;
      }
      const switchMate = this.teammates(p)
        .filter((m) => m !== p && m.role !== 'gk' && Math.sign(m.z || 1) !== Math.sign(p.z || 1) && Math.abs(m.z - p.z) > 10)
        .sort((a, b) => Math.abs(b.z) - Math.abs(a.z))[0];
      if (switchMate && distGoal > 22 && this.cpuAerialT > 2.4 && Math.random() < 0.22) {
        this.groundPass(p, { x: switchMate.x - p.x, z: switchMate.z - p.z, mag: 1 }, this.teamStats(p).mid, err, 0.78);
        this.cpuAerialT = 0;
        return;
      }
      const outlet = this.teammates(p)
        .filter((m) => m !== p && m.role !== 'gk')
        .map((m) => {
          const ahead = (m.x - p.x) * dir;
          const dist = len(m.x - p.x, m.z - p.z);
          const marked = this.opponents(p).some((o) => o.role !== 'gk' && len(o.x - m.x, o.z - m.z) < 2.0);
          const combo = dist > 5.4 && dist < 16.5 && Math.abs(ahead) < 12;
          return { m, ahead, dist, marked, combo };
        })
        .filter((row) => row.dist > 7.2 && row.dist < 18.5 && row.ahead > 1.6 && !row.marked)
        .sort((a, b) => ((b.combo ? 10 : 0) + b.ahead * 1.4 - b.dist * 0.10) - ((a.combo ? 10 : 0) + a.ahead * 1.4 - a.dist * 0.10))[0];
      if (pressure && heldAge > 0.46 && (progress < 6 || heldAge > 0.78)) {
        const runnerNow = this.teammates(p)
          .filter((m) => m !== p && m.role !== 'gk' && (m.x - p.x) * dir > 7)
          .sort((a, b) => ((b.x - p.x) * dir) - ((a.x - p.x) * dir))[0];
        if (runnerNow) {
          this.throughPass(p, { x: runnerNow.x - p.x, z: runnerNow.z - p.z, mag: 1 }, this.teamStats(p).mid, err, 0.88);
        } else if (outlet) {
          this.groundPass(p, { x: outlet.m.x - p.x, z: outlet.m.z - p.z, mag: 1 }, this.teamStats(p).mid, err, 0.62 + Math.random() * 0.12);
          this.beginCpuOneTwo(p, outlet.m);
        } else {
          p.shield = true;
          p.burstT = Math.max(p.burstT || 0, 0.40);
          p.sprinting = true;
        }
        return;
      }
      if (progress < 32 && heldAge < 0.86) {
        p.thinkT = 0.08 + Math.random() * 0.04;
        p.sprinting = true;
        p.burstT = Math.max(p.burstT || 0, 0.28);
        p.facing = Math.atan2(clamp(-p.z * 0.2, -0.4, 0.4), goalX - p.x);
        return;
      }
      if (outlet && progress > 20 && heldAge >= (pressure ? 0.48 : 0.78 + Math.random() * 0.16)) {
        this.groundPass(p, { x: outlet.m.x - p.x, z: outlet.m.z - p.z, mag: 1 }, this.teamStats(p).mid, err, 0.66 + Math.random() * 0.10);
        this.beginCpuOneTwo(p, outlet.m);
        return;
      }
      if (distGoal > 18.5 && heldAge < 0.92) {
        p.thinkT = 0.08 + Math.random() * 0.05;
        p.sprinting = true;
        const tzCarry = clamp(p.z * 0.55, -12, 12);
        p.facing = Math.atan2(tzCarry - p.z, goalX - p.x);
        return;
      }
      if (outlet && (heldAge >= 0.44 || Math.random() < 0.94)) {
        const target = outlet.m;
        if (outlet.ahead > 9 && distGoal < 34) {
          this.throughPass(p, { x: target.x - p.x, z: target.z - p.z, mag: 1 }, this.teamStats(p).mid, err, 0.82);
        } else {
          this.groundPass(p, { x: target.x - p.x, z: target.z - p.z, mag: 1 }, this.teamStats(p).mid, err, 0.66 + Math.random() * 0.10);
        }
        this.beginCpuOneTwo(p, target);
        return;
      }
      if (heldAge > 1.12) {
        this.forceCpuRelease(p);
        return;
      }
      p.thinkT = 0.14 + Math.random() * 0.08;
      p.sprinting = distGoal > 14 && !pressure;
      const tzCarry = clamp(p.z * 0.70, -16, 16);
      p.facing = Math.atan2(tzCarry - p.z, goalX - p.x);
      return;
    }
    if (distGoal < shootRange && sightOfGoal && Math.random() < shootChance) {
      const finesse = top && (Math.abs(p.z) > 4.2 || distGoal > 14) && Math.random() < 0.46;
      const power = finesse ? 0.62 + Math.random() * 0.08 : (inBox ? 0.74 + Math.random() * 0.16 : 0.70 + Math.random() * 0.18);
      this.shoot(p, power, this.teamStats(p).att, err, finesse);
      return;
    }
    if (!this.ball.owner && this.tryBicycleKick(p, this.teamStats(p).att)) return;
    if (!this.ball.owner && this.tryDivingHeader(p, this.teamStats(p).att)) return;
    if (!this.ball.owner && this.canVolley(p) && distGoal < 22) {
      this.volley(p, { x: dir, z: -p.z * 0.08, mag: 1 }, this.teamStats(p).att);
      return;
    }

    const runner = this.teammates(p)
      .filter((m) => m !== p && m.role !== 'gk')
      .map((m) => {
        const ahead = (m.x - p.x) * dir;
        const space = this.opponents(p).every((o) => o.role === 'gk' || len(o.x - m.x, o.z - m.z) > 2.4);
        return { m, ahead, space, wide: Math.abs(m.z) > 16 };
      })
      .filter((row) => row.ahead > 4.5 && row.space)
      .sort((a, b) => b.ahead - a.ahead)[0];

    if (top && runner && runner.ahead > 6 && distGoal < 46 && Math.random() < (pressure ? 0.58 : (distGoal < 32 ? 0.46 : 0.34))) {
      const axis = { x: runner.m.x - p.x, z: runner.m.z - p.z, mag: 1 };
      this.throughPass(p, axis, this.teamStats(p).mid, err, distGoal < 30 ? 0.90 : 0.84);
      return;
    }

    if (top && Math.abs(p.z) > 12.2 && distGoal < 38) {
      const trailer = this.teammates(p)
        .filter((m) => m !== p && m.role !== 'gk' && Math.abs(m.x - (this.oppGoalX(p.team) - dir * 11)) < 10)
        .sort((a, b) => Math.abs(a.z) - Math.abs(b.z))[0];
      if (Math.abs(p.z) > 17 && distGoal < 16 && trailer && Math.random() < 0.42) {
        this.lowCutback(p, { x: dir * 0.2, z: -Math.sign(p.z || 1), mag: 1 }, err);
        return;
      }
      if (this.cpuVsCpu || Math.random() < 0.72) {
        this.lobPass(p, { x: dir * 0.35, z: -Math.sign(p.z || 1), mag: 1 }, err, 0.78 + Math.random() * 0.14);
        return;
      }
      if (Math.random() < 0.58) {
        this.drivenLowCross(p, { x: dir * 0.35, z: -Math.sign(p.z || 1), mag: 1 }, err);
        return;
      }
    }

    if (top && pressure && Math.random() < 0.34) {
      const wall = this.teammates(p)
        .filter((m) => m !== p && m.role !== 'gk' && len(m.x - p.x, m.z - p.z) < 11)
        .sort((a, b) => len(a.x - p.x, a.z - p.z) - len(b.x - p.x, b.z - p.z))[0];
      if (wall) {
        this.groundPass(p, { x: wall.x - p.x, z: wall.z - p.z, mag: 1 }, this.teamStats(p).mid, err, 0.34 + Math.random() * 0.22);
        this.startOneTwo(p);
        return;
      }
    }

    const switchMate = this.teammates(p)
      .filter((m) => m !== p && m.role !== 'gk' && Math.sign(m.z || 1) !== Math.sign(p.z || 1) && Math.abs(m.z) > 12)
      .sort((a, b) => Math.abs(b.z) - Math.abs(a.z))[0];
    if (top && switchMate && (this.cpuVsCpu || Math.abs(p.z) > 8) && Math.random() < (this.cpuVsCpu ? 0.18 : 0.22)) {
      if (this.cpuVsCpu || Math.abs(switchMate.z - p.z) > 22) {
        this.lobPass(p, { x: switchMate.x - p.x, z: switchMate.z - p.z, mag: 1 }, err, 0.80 + Math.random() * 0.12);
      } else {
        this.groundPass(p, { x: switchMate.x - p.x, z: switchMate.z - p.z, mag: 1 }, this.teamStats(p).mid, err, 0.74 + Math.random() * 0.18);
      }
      return;
    }

    const passChance = this.cpuVsCpu ? 0.84 : (brain ? (diff.pass || 0.35) * 0.42 + (top ? 0.06 : 0) : 0.18);
    const carryOpen = laneClear && distGoal > 18 && !pressure;
    if (carryOpen && Math.random() < (this.cpuVsCpu ? 0.14 : 0.62)) {
      p.thinkT = this.cpuVsCpu ? (0.10 + Math.random() * 0.10) : (0.22 + Math.random() * 0.34);
      p.sprinting = distGoal > 22;
      const tzCarry = clamp(p.z * 0.78 + (Math.random() - 0.5) * 3.2, -18, 18);
      p.facing = Math.atan2(tzCarry - p.z, goalX - p.x);
      return;
    }
    if (pressure && Math.random() < 0.46) {
      p.close = true;
      p.thinkT = 0.22 + Math.random() * 0.38;
      const shieldZ = p.z + (p.z >= 0 ? 0.8 : -0.8);
      p.facing = Math.atan2(shieldZ - p.z, (goalX - p.x) * 0.35);
      return;
    }
    if (pressure || Math.random() < passChance) {
      const axis = { x: dir, z: (Math.random() - 0.5) * (this.cpuVsCpu ? 0.22 : 0.4), mag: 1 };
      if (this.cpuVsCpu) {
        const forward = this.teammates(p)
          .filter((m) => m !== p && m.role !== 'gk' && (m.x - p.x) * dir > 3.5)
          .sort((a, b) => ((b.x - p.x) * dir) - ((a.x - p.x) * dir))[0];
        if (forward) {
          this.groundPass(p, { x: forward.x - p.x, z: forward.z - p.z, mag: 1 }, this.teamStats(p).mid, err, 0.62 + Math.random() * 0.16);
          return;
        }
      }
      const passPower = this.cpuVsCpu ? (0.86 + Math.random() * 0.12) : (0.30 + Math.random() * 0.58);
      if (Math.abs(p.z) > 16 && distGoal < 32) {
        if (distGoal < 15 && Math.random() < 0.42) this.lowCutback(p, axis, err);
        else this.lobPass(p, axis, err, 0.76 + Math.random() * 0.16);
      } else this.groundPass(p, axis, this.teamStats(p).mid, err, passPower);
      return;
    }

    if (top && (p.feintCd || 0) <= 0 && (pressure || this.cpuVsCpu) && Math.random() < (this.cpuVsCpu ? 0.36 : 0.42)) {
      const skillAxis = { x: dir, z: p.z >= 0 ? -1 : 1, mag: 1 };
      const roll = Math.random();
      if (roll < 0.34) this.tryRoulette(p, skillAxis);
      else if (roll < 0.72) this.tryBodyFeint(p, skillAxis);
      else this.tryFeint(p, skillAxis);
    }
    const tz = clamp(p.z * 0.82 + (p.role === 'fwd' ? Math.sign(p.z || 1) * 1.4 : 0), -20, 20);
    p.facing = Math.atan2(tz - p.z, goalX - p.x);
    p.sprinting = distGoal > 16 && !pressure;
  }

  teamStats(p) {
    return p.team === 0 ? this.config.home.stats : this.config.away.stats;
  }

  updateGK(gk, dt) {
    if ((this.phase === 'restart' && this.message === 'PENALTY KICK') || this.phase === 'shootoutWait') {
      const goalX = this.ownGoalX(gk.team);
      if (gk.team !== this.penaltyTeam) {
        gk.x = goalX + this.attackDir(gk.team) * 0.55;
        gk.z *= 0.82;
      }
      this.drivePlayer(gk, 0, 0, false, dt, false);
      return;
    }
    const goalX = this.ownGoalX(gk.team);
    const dir = this.attackDir(gk.team);
    const depth = Math.max(0.4, Math.abs(this.ball.x - goalX));
    let tx = goalX + dir * (depth < 14 ? 1.05 : 1.85);
    let tz = clamp(this.ball.z * Math.min(1, 6.6 / depth), -3.2, 3.2);

    if (depth < 11 && Math.abs(this.ball.z) < 11 && this.ball.owner && this.ball.owner.team !== gk.team) {
      tx = goalX + dir * clamp(depth * 0.20, 0.65, 2.3);
    }

    const carrier = this.ball.owner;
    if (carrier && carrier.team !== gk.team && carrier.role !== 'gk') {
      const distGoal = Math.abs(carrier.x - goalX);
      const helpers = this.teammates(gk).filter((d) => d.role !== 'gk' && Math.abs(d.x - goalX) + 1.2 < distGoal && len(d.x - carrier.x, d.z - carrier.z) < 7.2);
      const oneVone = distGoal > 6.2 && distGoal < 24 && Math.abs(carrier.z) < 16.5 && helpers.length <= 1;
      const breakawayRush = (this.cpuVsCpu || !this.isHumanTeam(gk.team))
        && this.isClearBreakaway(carrier)
        && distGoal > 5.4
        && distGoal < 18.5
        && Math.abs(carrier.z) < 14.5;
      if (breakawayRush) {
        if (gk.team === 0) this.gkRushT = Math.max(this.gkRushT || 0, 0.34);
        else this.gkRushAwayT = Math.max(this.gkRushAwayT || 0, 0.34);
      }
      if (oneVone || breakawayRush) {
        const rush = gk.team === 1 ? (DIFF[this.diffKey()].rush || 0.58) : 0.62;
        const nx = carrier.x - goalX;
        const nz = carrier.z - 0;
        const nlen = len(nx, nz) || 1;
        const out = breakawayRush ? 2.4 + distGoal * 0.42 : 1.15 + distGoal * rush * 0.28;
        tx = goalX + (nx / nlen) * out;
        tz = clamp((nz / nlen) * out * 0.72, -4.4, 4.4);
      }
    }

    const towardGoal = (goalX - this.ball.x) * this.ball.vx > 0.4;
    const speed = len(this.ball.vx, this.ball.vz);
    if (!this.ball.owner && towardGoal && speed > 10 && depth < 26) {
      const sample = this.prediction.find((s) => Math.abs(s.x - goalX) < 1.2) || this.prediction[Math.min(48, this.prediction.length - 1)];
      const t = sample ? sample.t : Math.abs(this.ball.vx) > 0.1 ? (goalX - this.ball.x) / this.ball.vx : 0.4;
      if (t > 0 && t < 1.35) {
        if (gk.diveT <= 0 && (gk.diveLock || 0) <= 0) {
          const skill = this.cpuBrain(gk.team) ? (this.diffProfile().gkErr || 0.62) : 0.48;
          const aimZ = sample ? sample.z : this.ball.z + this.ball.vz * t;
          gk.diveZ = clamp(aimZ + (Math.random() - 0.5) * skill * 1.6, -3.55, 3.55);
          gk.diveY = sample ? sample.y : this.ball.y;
          const tip = (sample?.y || this.ball.y) > 1.68 || !!this.ball.knuckle || Math.abs(this.ball.curl || 0) > 3.1 || Math.abs(aimZ) > 2.05;
          gk.tipSave = tip;
          gk.diveT = tip ? 0.68 : 0.56;
          gk.diveLock = tip ? 0.82 : 0.72;
          gk.diveSide = (gk.diveZ ?? this.ball.z) >= gk.z ? 1 : -1;
        }
        tz = gk.diveZ ?? tz;
        tx = goalX + dir * 0.42;
      }
    } else if (gk.diveT > 0) {
      tz = gk.diveZ ?? tz;
      tx = goalX + dir * 0.55;
    }
    if (this.panenkaLive && gk.team !== this.penaltyTeam && (gk.diveT || 0) > 0) {
      gk.z += ((gk.diveZ || 0) - gk.z) * 0.42;
    }

    const ballDist = len(gk.x - this.ball.x, gk.z - this.ball.z);
    const shotSpeed = len(this.ball.vx, this.ball.vz);
    if (!this.ball.owner && shotSpeed < 9 && ballDist < 8.5 && depth < 12) {
      tx = this.ball.x;
      tz = this.ball.z;
    }

    if (this.ball.owner === gk) {
      if (!gk._held) this.beginKeeperHold(gk);
      const userKeeper = this.isHumanTeam(gk.team);
      gk.holdAge = (gk.holdAge || 0) + dt;
      const maxHold = userKeeper ? 6 : (gk.holdMax || 2.15);
      if ((!userKeeper && ((gk.holdT || 0) <= 0.02 || gk.holdAge >= maxHold))
        || (userKeeper && gk._held && gk.holdAge > 6)) {
        this.distributeKeeper(gk);
        return;
      }
      if (userKeeper) {
        this.clampKeeperBox(gk);
        return;
      }
      this.drivePlayer(gk, 0, 0, false, dt, false);
      return;
    }
    gk.holdAge = 0;
    gk._held = false;

    const rushing = (gk.team === 0 && (this.gkRushT || 0) > 0) || (gk.team === 1 && (this.gkRushAwayT || 0) > 0);
    if (rushing) {
      const carrier = this.ball.owner;
      if (carrier && carrier.team !== gk.team) {
        tx = carrier.x;
        tz = carrier.z;
        const close = len(gk.x - carrier.x, gk.z - carrier.z);
        if (close < 2.2 && (gk.diveT || 0) <= 0 && (gk.diveLock || 0) <= 0) {
          gk.diveT = 0.48;
          gk.diveLock = 0.62;
          gk.diveSide = carrier.z >= gk.z ? 1 : -1;
          gk.diveZ = carrier.z;
          gk.smotherT = 0.48;
        }
        if (close < 1.18 && this.ball.owner === carrier) {
          this.giveBall(gk);
          this.beginKeeperHold(gk);
          gk.perf = gk.perf || emptyPerf();
          gk.perf.saves += 1;
          this.audio.kick(0.28);
          this.showBanner('SMOTHER', 0.7);
          this.showCallout('GK RUSH', 0.9);
        }
      } else {
        tx = this.ball.x;
        tz = this.ball.z;
      }
    }

    const dx = tx - gk.x;
    const dz = tz - gk.z;
    const rush = gk.diveT > 0 || ballDist < 6.5 || (gk.team === 0 && (this.gkRushT || 0) > 0) || (gk.team === 1 && (this.gkRushAwayT || 0) > 0);
    this.drivePlayer(gk, dx * (rush ? 1 : 0.78), dz * (rush ? 0.95 : 0.7), rush, dt, false);

    const reach = gk.diveT > 0 ? (gk.tipSave ? 1.62 : 1.42) : (this.ball.knuckle ? 0.7 : 0.78);
    const panenkaBeat = this.panenkaLive && ((gk.diveT || 0) > 0.02 || Math.abs(gk.z) > 0.45 || this.ball.y > 1.2);
    const chipClearsRush = !!this.chipLive && this.ball.y > 2.18 && ((gk.team === 0 && (this.gkRushT || 0) > 0) || (gk.team === 1 && (this.gkRushAwayT || 0) > 0) || Math.abs(gk.x - this.ownGoalX(gk.team)) > 3.2);
    if (!this.ball.owner && ballDist < reach && this.ball.y < 2.72 && this.ball.cooldown <= 0 && !panenkaBeat && !chipClearsRush) {
      const knuckle = !!this.ball.knuckle;
      const beaten = (shotSpeed > 23 && ballDist > 1.12 && Math.random() < 0.22)
        || (knuckle && ballDist > 0.82 && Math.random() < 0.34);
      if (!beaten) {
        const wide = Math.abs(this.ball.z) > 2.05;
        const low = this.ball.y < 0.78;
        const cornerishShot = Math.abs(this.ball.z) > 1.85;
        const hardLow = low && shotSpeed > 13.4;
        const hardCorner = cornerishShot && shotSpeed > 13.0;
        const hard = shotSpeed > 15.2 || this.ball.y > 1.62 || wide || knuckle || hardLow || hardCorner;
        const barely = ballDist > reach * 0.58;
        const comfortable = shotSpeed < 12.6 && !wide && !cornerishShot && this.ball.y < 1.35 && ballDist < 1.08 && !knuckle && !hardLow;
        const routineCentral = shotSpeed < 11.4 && Math.abs(this.ball.z) < 1.15 && this.ball.y < 1.15 && !knuckle && !cornerishShot;
        const fingertip = !routineCentral && (!!gk.tipSave || this.ball.y > 1.78 || knuckle || Math.abs(this.ball.curl || 0) > 3.2 || (wide && this.ball.y > 1.35));
        const hardSweet = shotSpeed > 16.2 && barely;
        const edgeParry = hard && ballDist > reach * 0.58 && shotSpeed > 14.6;
        if (!routineCentral && ((hard && !comfortable) || fingertip || hardSweet || edgeParry)) {
          const out = Math.sign(goalX || 1);
          const cornerish = wide || Math.abs(this.ball.z) > 1.6 || barely;
          if (fingertip) {
            const overBar = this.ball.y > 1.92 || knuckle;
            this.ball.vx = -out * Math.max(5.6, Math.abs(this.ball.vx) * 0.24);
            this.ball.vz = (this.ball.z >= 0 ? 1 : -1) * (overBar ? 4.2 : 10.4) + (gk.z - this.ball.z) * 0.62;
            this.ball.vy = overBar ? Math.max(4.6, this.ball.vy * 0.18 + 5.4) : Math.max(2.2, this.ball.vy * -0.12 + 2.8);
            this.ball.wy = (this.ball.z >= gk.z ? 1 : -1) * (5.4 + shotSpeed * 0.06);
            gk.tipSave = true;
            gk.diveT = Math.max(gk.diveT || 0, 0.62);
            this.fingertipPillT = 1.25;
            this.audio.fingertip?.();
            this.showBanner('FINGERTIP SAVE!', 0.9);
            this.showCallout(overBar ? 'TIPPED OVER!' : 'CORNER KICK', 1.25);
            this.showCommentary(overBar ? 'Fingertip save! Tipped over the bar!' : 'Fingertip save! Tipped behind for a corner!', 2.15);
          } else {
            this.ball.vx = -out * Math.max(6.4, Math.abs(this.ball.vx) * 0.32);
            this.ball.vz = (this.ball.z >= gk.z ? 1 : -1) * (cornerish ? 10.2 : 6.4) + (gk.z - this.ball.z) * 1.05;
            this.ball.vy = Math.max(1.8, this.ball.vy * -0.18 + 2.4);
            this.ball.wy = (this.ball.z >= gk.z ? 1 : -1) * (4.6 + shotSpeed * 0.08);
            this.ball.wx += (gk.x - this.ball.x) * 0.35;
            this.ball.cooldown = 0.16;
            this.keeperParryReboundLive = Math.hypot(this.ball.vx, this.ball.vz) > 4.2 && !this.ball.owner;
            this.lastParryReboundSpeed = Math.hypot(this.ball.vx, this.ball.vz);
            this.audio.parry();
            this.keeperParries = (this.keeperParries || 0) + 1;
            this.showBanner(cornerish ? 'PARRY' : 'SAVE', 0.75);
            this.showCallout('SUPERB SAVE!', 1.2);
            this.showCommentary('What a save!', 2.0);
          }
          this.ball.cooldown = 0.16;
          this.ball.lastTeam = gk.team;
          this.ball.lastPlayer = gk;
          gk.perf = gk.perf || emptyPerf();
          gk.perf.saves += 1;
          this.resolveShot('save');
          this.crowdCheer(fingertip ? 0.96 : 0.88);
        } else {
          this.giveBall(gk);
          this.beginKeeperHold(gk);
          gk.perf = gk.perf || emptyPerf();
          gk.perf.saves += 1;
          this.keeperCatches = (this.keeperCatches || 0) + 1;
          this.audio.kick(0.3);
          this.showBanner('SAVE', 0.8);
          this.showCallout('SUPERB SAVE!', 1.2);
          this.showCommentary('What a save!', 2.0);
          this.resolveShot('save');
          this.crowdCheer(0.95);
        }
      }
    }
  }

  keeperRoll(gk) {
    if (!gk || this.ball.owner !== gk) return;
    const dir = this.attackDir(gk.team);
    const mates = this.teammates(gk)
      .filter((m) => m.role !== 'gk')
      .sort((a, b) => {
        const da = len(a.x - gk.x, a.z - gk.z) + (a.role === 'def' ? 0 : 4);
        const db = len(b.x - gk.x, b.z - gk.z) + (b.role === 'def' ? 0 : 4);
        return da - db;
      });
    const mate = mates[0];
    gk.facing = mate ? Math.atan2(mate.z - gk.z, mate.x - gk.x) : (dir > 0 ? 0 : Math.PI);
    if (mate) this.groundPass(gk, { x: mate.x - gk.x, z: mate.z - gk.z, mag: 1 }, 8, gk.team === 1, 0.42);
    else this.groundPass(gk, { x: dir, z: 0, mag: 1 }, 8, gk.team === 1, 0.4);
    gk.holdT = 0;
    gk._held = false;
    this.showBanner('ROLL', 0.55);
  }

  keeperPunt(gk, power = 0.78) {
    if (!gk || this.ball.owner !== gk) return;
    const dir = this.attackDir(gk.team);
    const used = clamp(power, 0.42, 1);
    gk.facing = dir > 0 ? 0 : Math.PI;
    gk.kickT = 0.34;
    this.lobPass(gk, { x: dir, z: (Math.random() - 0.5) * 0.22, mag: 1 }, gk.team === 1, used);
    gk.holdT = 0;
    gk._held = false;
    this.clearCharges();
    this.showBanner('PUNT', 0.6);
  }

  keeperThrow(gk) {
    if (!gk || this.ball.owner !== gk) return;
    const dir = this.attackDir(gk.team);
    const mates = this.teammates(gk)
      .filter((m) => m.role !== 'gk')
      .sort((a, b) => {
        const runA = Math.max(0, a.vx * dir) + (a.role === 'fwd' || a.role === 'mid' ? 3.4 : 0) + (Math.abs(a.z) > 12 ? 1.6 : 0);
        const runB = Math.max(0, b.vx * dir) + (b.role === 'fwd' || b.role === 'mid' ? 3.4 : 0) + (Math.abs(b.z) > 12 ? 1.6 : 0);
        const da = len(a.x - gk.x, a.z - gk.z) - runA * 1.8;
        const db = len(b.x - gk.x, b.z - gk.z) - runB * 1.8;
        return da - db;
      });
    const mate = mates[0];
    const tx = mate ? mate.x + mate.vx * 0.28 + dir * 2.4 : gk.x + dir * 18;
    const tz = mate ? mate.z + mate.vz * 0.28 : gk.z;
    const dx = tx - gk.x;
    const dz = tz - gk.z;
    const dist = len(dx, dz) || 1;
    gk.facing = Math.atan2(dz, dx);
    gk.kickT = 0.22;
    this.lastPasser = gk;
    this.passInFlight = gk.team;
    this.releaseBall(gk, (dx / dist) * 17.4, 2.55, (dz / dist) * 17.4);
    this.stats[gk.team].passes += 1;
    this.audio.kick(0.34, 'pass');
    gk.holdT = 0;
    gk._held = false;
    this.clearCharges();
    this.showBanner('THROW', 0.6);
    this.showCallout('COUNTER THROW', 0.9);
  }

  clampKeeperBox(gk) {
    if (!gk) return;
    const gx = this.ownGoalX(gk.team);
    const dir = this.attackDir(gk.team);
    const near = gx;
    const far = gx + dir * 16.2;
    gk.x = clamp(gk.x, Math.min(near, far), Math.max(near, far));
    gk.z = clamp(gk.z, -19.6, 19.6);
  }

  controlKeeperHold(gk, axis, buttons, dt) {
    if (!gk || this.ball.owner !== gk) return;
    this.clampKeeperBox(gk);
    if (buttons.pass) {
      this.keeperRoll(gk);
      return;
    }
    if (buttons.through) {
      this.keeperThrow(gk);
      return;
    }
    if (buttons.lob || buttons.shootPressed) {
      this.lobCharging = true;
      this.lobCharge = Math.max(this.lobCharge, 0.18);
    }
    if (this.lobCharging && (buttons.lobHeld || buttons.shootHeld)) {
      this.lobCharge = Math.min(1, this.lobCharge + dt * this.chargeRate());
    }
    if (this.lobCharging && (buttons.lobReleased || buttons.shootReleased)) {
      this.keeperPunt(gk, Math.max(0.46, this.lobCharge));
    }
  }

  tickOneTouch(dt) {
    this.oneTouch = this.oneTouch || [null, null];
    for (let team = 0; team < 2; team++) {
      const q = this.oneTouch[team];
      if (!q) continue;
      q.t = (q.t || 0) - dt;
      if (q.t <= 0) this.oneTouch[team] = null;
    }
  }

  passReceiver(team) {
    if (this.passInFlight !== team || !this.lastPasser || this.ball.owner) return null;
    let best = null;
    let bestScore = Infinity;
    const speed = Math.max(4, ballSpeed(this.ball));
    for (const p of this.players) {
      if (p.team !== team || p === this.lastPasser || !this.isOnPitch(p)) continue;
      const d = len(p.x - this.ball.x, p.z - this.ball.z);
      const toward = d > 0.05
        ? ((p.x - this.ball.x) * this.ball.vx + (p.z - this.ball.z) * this.ball.vz) / (d * speed)
        : 1;
      const score = d - toward * 3.2;
      if (score < bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best;
  }

  incomingPassFor(p) {
    if (!p || this.ball.owner || this.passInFlight !== p.team) return false;
    if (!this.lastPasser || this.lastPasser === p) return false;
    const d = len(p.x - this.ball.x, p.z - this.ball.z);
    const speed = Math.max(4, ballSpeed(this.ball));
    const eta = d / speed;
    return d < 12.5 && eta <= 0.55;
  }

  queueOneTouchIfIncoming(p, axis, buttons, team) {
    if (!this.incomingPassFor(p) && !(this.oneTouch?.[team] && !this.ball.owner)) return false;
    let action = null;
    if (buttons.pass) action = 'pass';
    else if (buttons.through) action = 'through';
    else if (buttons.lob) action = 'lob';
    else if (buttons.shootPressed) action = 'shoot';
    if (!action) return !!this.oneTouch?.[team];
    this.oneTouch = this.oneTouch || [null, null];
    this.oneTouch[team] = {
      action,
      axis: { x: axis.x, z: axis.z, mag: axis.mag },
      t: 0.42,
      playerId: p.id,
    };
    if (this.isHumanTeam(team)) this.setControlled(team, p.id);
    return true;
  }

  takeOneTouch(player) {
    if (!player || !this.isHumanTeam(player.team)) return null;
    const q = this.oneTouch?.[player.team];
    if (!q) return null;
    this.oneTouch[player.team] = null;
    return q;
  }

  executeOneTouch(player, queued) {
    if (!player || !queued || this.ball.owner !== player) return;
    const axis = queued.axis?.mag > 0.18
      ? queued.axis
      : (this.receiveIntent?.[player.team]?.axis || { x: Math.cos(player.facing), z: Math.sin(player.facing), mag: 1 });
    const stats = this.teamStats(player);
    player.kickT = 0.2;
    player.possessT = 0.06;
    this.showBanner('ONE-TOUCH', 0.55);
    if (queued.action === 'pass') {
      this.groundPass(player, axis, stats.mid, false, 0.52);
      this.lastPasser = player;
    } else if (queued.action === 'through') {
      this.throughPass(player, axis, stats.mid, false, 0.74);
    } else if (queued.action === 'lob') {
      this.lobPass(player, axis, false, 0.68);
    } else if (queued.action === 'shoot') {
      if ((queued.incomingY || 0) > 0.34) {
        this.ball.y = queued.incomingY;
        clearOwner(this.ball);
        this.ball.cooldown = 0;
        this.volley(player, axis, stats.att);
        player.volleyT = 0.24;
        player.kickT = 0.2;
      } else {
        this.shoot(player, 0.74, stats.att, false, false);
        player.kickT = 0.2;
      }
    }
  }

  cycleCameraMode() {
    const idx = Math.max(0, CAMERA_MODES.indexOf(this.cameraMode));
    const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    this.setCameraMode(next);
    const labels = { wide: 'WIDE', long: 'NORMAL LONG', dynamic: 'DYNAMIC' };
    this.cameraToast = `CAM: ${labels[next] || next.toUpperCase()}`;
    this.cameraToastT = 1.15;
    return next;
  }

  cameraModeLabel() {
    if (this.cameraMode === 'long') return 'NORMAL LONG';
    if (this.cameraMode === 'dynamic') return 'DYNAMIC';
    return 'WIDE';
  }

  canVolley(p) {
    if (!p || this.ball.owner || (this.ball.cooldown || 0) > 0) return false;
    const y = this.ball.y;
    if (y < 0.25 || y > 1.35) return false;
    return len(p.x - this.ball.x, p.z - this.ball.z) < 1.72;
  }

  volleyTiming(p) {
    const y = this.ball.y;
    const dist = p ? len(p.x - this.ball.x, p.z - this.ball.z) : 9;
    const drop = -(this.ball.vy || 0);
    const inZone = y >= 0.25 && y <= 1.35;
    const sweetHeight = y >= 0.42 && y <= 1.12;
    const sweetDrop = drop > -0.35 && drop < 4.8;
    const close = dist < 1.28;
    if (inZone && sweetHeight && sweetDrop && close) return 'sweet';
    if (y > 1.12 || drop < -0.2) return 'balloon';
    return 'scuff';
  }

  inBox(p) {
    return !!p && Math.abs(p.x) > 30 && Math.abs(p.z) < 24;
  }

  canDivingHeader(p) {
    if (!p || p.role === 'gk' || this.ball.owner || (this.ball.cooldown || 0) > 0) return false;
    if (!this.inBox(p) || (p.headerCd || 0) > 0) return false;
    const y = this.ball.y;
    if (y < 0.82 || y > 1.58) return false;
    const d = len(p.x - this.ball.x, p.z - this.ball.z);
    if (d > 1.92) return false;
    const ahead = (this.ball.x - p.x) * this.attackDir(p.team);
    return ahead > -0.12;
  }

  canBicycleKick(p) {
    if (!p || p.role === 'gk' || this.ball.owner || (this.ball.cooldown || 0) > 0) return false;
    if (!this.inBox(p) || (p.headerCd || 0) > 0) return false;
    const y = this.ball.y;
    if (y < 1.48 || y > 2.58) return false;
    const d = len(p.x - this.ball.x, p.z - this.ball.z);
    if (d > 2.05) return false;
    const behind = (this.ball.x - p.x) * this.attackDir(p.team);
    if (behind > 0.62) return false;
    const goalX = this.oppGoalX(p.team);
    const faceX = Math.cos(p.facing);
    return faceX * Math.sign(goalX || 1) < 0.32;
  }

  tryDivingHeader(p, att) {
    if (!this.canDivingHeader(p)) return false;
    this.divingHeader(p, att);
    return true;
  }

  tryBicycleKick(p, att) {
    if (!this.canBicycleKick(p)) return false;
    this.bicycleKick(p, att);
    return true;
  }

  divingHeader(p, att) {
    const ball = this.ball;
    const goalX = this.oppGoalX(p.team);
    let dx = goalX - ball.x;
    let dz = clamp(-p.z * 0.16, -2.4, 2.4) - ball.z;
    const dist = len(dx, dz) || 1;
    dx /= dist;
    dz /= dist;
    const speed = (16.8 + att * 0.24) * (p.formMul || 1);
    p.facing = Math.atan2(dz, dx);
    clearOwner(ball);
    ball.lastTeam = p.team;
    ball.lastPlayer = p;
    ball.vx = dx * speed;
    ball.vz = dz * speed;
    ball.vy = 0.85;
    ball.spin = -speed * 0.18;
    ball.cooldown = 0.2;
    p.diveHeaderT = 0.62;
    p.headerCd = 0.78;
    p.kickT = 0.22;
    p.recoverT = Math.max(p.recoverT || 0, 0.28);
    this.aerialLock = 0.32;
    this.lastShotT = 1.45;
    this.noteShot(p);
    this.stampShotTelemetry(p, 'header');
    this.stats[p.team].shots += 1;
    this.stats[p.team].onTarget += 1;
    p.perf = p.perf || emptyPerf();
    p.perf.sot += 1;
    this.audio.header(0.78);
    this.turf?.spawn(p.x, p.z, 8, 'shot');
    this.showBanner('DIVING HEADER', 1.05);
  }

  bicycleKick(p, att) {
    const ball = this.ball;
    const goalX = this.oppGoalX(p.team);
    let dx = goalX - ball.x;
    let dz = clamp(-p.z * 0.12, -2.2, 2.2) - ball.z;
    const dist = len(dx, dz) || 1;
    dx /= dist;
    dz /= dist;
    const speed = (19.6 + att * 0.28) * (p.formMul || 1);
    p.facing = Math.atan2(-dz, -dx);
    clearOwner(ball);
    ball.lastTeam = p.team;
    ball.lastPlayer = p;
    ball.vx = dx * speed;
    ball.vz = dz * speed;
    ball.vy = 2.15;
    ball.spin = -speed * 0.36;
    ball.cooldown = 0.22;
    p.bicycleT = 0.72;
    p.headerCd = 0.86;
    p.kickT = 0.3;
    p.volleyT = 0.3;
    this.aerialLock = 0.36;
    this.lastShotT = 1.55;
    this.noteShot(p);
    this.stampShotTelemetry(p, 'bicycle');
    this.stats[p.team].shots += 1;
    this.stats[p.team].onTarget += 1;
    p.perf = p.perf || emptyPerf();
    p.perf.sot += 1;
    this.audio.kick(0.78, 'volley');
    this.turf?.spawn(p.x, p.z, 10, 'shot');
    this.showBanner('BICYCLE KICK', 1.1);
  }

  volley(p, axis, att) {
    if (!this.canVolley(p)) return;
    const goalX = this.oppGoalX(p.team);
    const faceX = Math.cos(p.facing);
    let dx = goalX - this.ball.x;
    let dz = (Math.abs(p.z) > 7 ? (p.z > 0 ? -2.1 : 2.1) : 0) - this.ball.z;
    if (axis?.mag > 0.2) {
      dx = axis.x;
      dz = axis.z;
    } else if (faceX * Math.sign(goalX) < 0.12) {
      dx = faceX;
      dz = Math.sin(p.facing);
    }
    const dist = len(dx, dz) || 1;
    dx /= dist;
    dz /= dist;
    const half = this.ball.y < 0.62;
    const timing = this.volleyTiming(p);
    let speed;
    let vy;
    let topspin;
    if (timing === 'sweet') {
      speed = ((half ? 31.2 : 33.4) + att * 0.22) * (p.formMul || 1);
      speed = clamp(speed, 30, 36);
      vy = half ? 1.05 : 1.85;
      topspin = -speed * 0.62;
    } else if (timing === 'balloon') {
      speed = ((half ? 14.6 : 16.2) + att * 0.12) * (p.formMul || 1);
      vy = half ? 4.8 : 6.4;
      topspin = speed * 0.08;
    } else {
      speed = ((half ? 12.8 : 14.4) + att * 0.10) * (p.formMul || 1);
      vy = half ? 0.42 : 1.15;
      topspin = -speed * 0.12;
    }
    this.lastShotT = 1.45;
    this.noteShot(p);
    p.facing = Math.atan2(dz, dx);
    clearOwner(this.ball);
    this.ball.lastTeam = p.team;
    this.ball.lastPlayer = p;
    this.ball.vx = dx * speed;
    this.ball.vy = vy;
    this.ball.vz = dz * speed;
    this.ball.spin = topspin;
    this.ball.curl = 0;
    this.ball.cooldown = 0.18;
    setBallAngular(this.ball, timing === 'sweet' ? -12 - speed * 0.08 : timing === 'balloon' ? 8 : -2, 0);
    this.lastVolleySpeed = speed;
    this.lastVolleyTiming = timing;
    p.kickT = 0.32;
    p.volleyT = 0.32;
    this.stampShotTelemetry(p, 'volley');
    this.stats[p.team].shots += 1;
    this.audio.kick(timing === 'sweet' ? 0.78 : 0.52, 'volley');
    this.turf?.spawn(p.x, p.z, 10, 'shot');
    this.showBanner(timing === 'sweet' ? (half ? 'HALF VOLLEY' : 'VOLLEY') : timing === 'balloon' ? 'LOFTED VOLLEY' : 'SCUFFED VOLLEY', 0.7);
  }

  updateAerial() {
    const ball = this.ball;
    if (ball.owner || (this.aerialLock || 0) > 0 || (ball.cooldown || 0) > 0) return;
    if (ball.y < 1.18) return;
    const inBox = Math.abs(ball.x) > 30 && Math.abs(ball.z) < 24;
    if (!inBox && ball.y < 1.55) return;

    for (const p of this.players) {
      const keeperContest = p.role === 'gk' && this.keeperUp && p.team === this.keeperUp.team && !this.keeperUp.returning;
      if ((p.role === 'gk' && !keeperContest) || p.recoverT > 0) continue;
      const dNow = len(p.x - ball.x, p.z - ball.z);
      if (dNow < 4.4 && ball.y > 1.32 && (p.headerCd || 0) <= 0 && (p.headerT || 0) <= 0) {
        p.headerT = 0.52;
      }
    }

    if (ball.y < 1.42 || ball.y > 2.68) return;
    let winner = null;
    let best = -Infinity;
    for (const p of this.players) {
      if (this.isHumanTeam(p.team) && p.id === this.controlledId(p.team) && (this.canBicycleKick(p) || this.canDivingHeader(p))) continue;
      if ((p.headerT || 0) <= 0.04) continue;
      const d = len(p.x - ball.x, p.z - ball.z);
      if (d > 2.45) continue;
      const phase = 0.52 - p.headerT;
      const peak = 1 - Math.min(1, Math.abs(phase - 0.26) / 0.26);
      const score = (2.45 - d) * 2.4 + peak * 1.6 + (p.role === 'fwd' ? 0.3 : p.role === 'def' ? 0.18 : 0.1);
      if (score > best) {
        best = score;
        winner = p;
      }
    }
    if (winner) this.headerBall(winner);
  }

  headerBall(p) {
    const ball = this.ball;
    const dir = this.attackDir(p.team);
    const goalX = this.oppGoalX(p.team);
    const ownGoal = this.ownGoalX(p.team);
    const late = (p.headerT || 0) < 0.24;
    const keeperContest = p.role === 'gk' && this.keeperUp && p.team === this.keeperUp.team && !this.keeperUp.returning;
    const attacking = Math.abs(goalX - p.x) < 24 && (p.role !== 'gk' || keeperContest);
    const inOwnBox = Math.abs(p.x - ownGoal) < 16.8 && Math.abs(p.z) < 20.4;
    const pressured = this.opponents(p).some((o) => o.role !== 'gk' && len(o.x - p.x, o.z - p.z) < 3.4);
    const clearance = inOwnBox && pressured && !attacking;
    let tx;
    let tz;
    let vy;
    let speed;
    if (attacking && p.role !== 'def') {
      tx = goalX;
      tz = clamp(-p.z * 0.18, -2.5, 2.5);
      vy = late ? -1.55 : 2.65;
      speed = (late ? 13.4 : 11.2) * (p.formMul || 1);
    } else if (clearance) {
      tx = p.x + dir * 18;
      tz = p.z * 0.28;
      vy = late ? 2.4 : 4.8;
      speed = 13.2 * (p.formMul || 1);
    } else {
      const mate = this.teammates(p)
        .filter((m) => m !== p && m.role !== 'gk')
        .sort((a, b) => ((b.x - p.x) * dir) - ((a.x - p.x) * dir))[0];
      tx = mate ? mate.x : p.x + dir * 12;
      tz = mate ? mate.z : p.z * 0.55;
      vy = late ? 1.6 : 2.8;
      speed = 10.4 * (p.formMul || 1);
    }
    const dx = tx - ball.x;
    const dz = tz - ball.z;
    const dist = len(dx, dz) || 1;
    p.facing = Math.atan2(dz, dx);
    clearOwner(ball);
    ball.lastTeam = p.team;
    ball.lastPlayer = p;
    ball.vx = (dx / dist) * speed;
    ball.vz = (dz / dist) * speed;
    ball.vy = vy;
    ball.spin = late ? -speed * 0.2 : speed * 0.12;
    ball.cooldown = 0.2;
    p.headerCd = 0.72;
    p.kickT = 0.18;
    this.aerialLock = 0.28;
    if (attacking && p.role !== 'def') {
      this.lastShotT = 1.45;
      this.noteShot(p);
      this.stampShotTelemetry(p, 'header');
      this.stats[p.team].shots += 1;
    }
    this.audio.header(late ? 0.62 : 0.4);
    this.showBanner(clearance ? 'CLEARANCE' : 'HEADER', 0.65);
    if (keeperContest && this.keeperUp) this.keeperUp.returning = true;
  }

  holdCloseupPin(dt) {
    if ((this.closeupPinT || 0) <= 0 || !this.closeupPin) return;
    this.closeupPinT = Math.max(0, this.closeupPinT - dt);
    for (const pin of this.closeupPin) {
      pin.p.x = pin.x;
      pin.p.z = pin.z;
      pin.p.vx = pin.run ? (pin.vx || 5.6) : 0;
      pin.p.vz = pin.run ? (pin.vz || 0) : 0;
      pin.p.facing = pin.facing;
      pin.p.shield = false;
      pin.p.jostleT = 0;
      if (pin.p.mesh) pin.p.mesh.rotation.y = -pin.facing;
    }
  }

  integratePlayers(dt) {
    for (const p of this.players) {
      if (!this.isOnPitch(p)) continue;
      if (p.tackleT > 0) {
        p.x += Math.cos(p.facing) * 9 * dt;
        p.z += Math.sin(p.facing) * 9 * dt;
      }
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.x = clamp(p.x, -PITCH.halfL - 1.5, PITCH.halfL + 1.5);
      p.z = clamp(p.z, -PITCH.halfW - 1.5, PITCH.halfW + 1.5);
    }
  }

  separatePlayers() {
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        if (!this.isOnPitch(a) || !this.isOnPitch(b)) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = len(dx, dz) || 0.001;
        const sameTeam = a.team === b.team && a.role !== 'gk' && b.role !== 'gk';
        const minSep = this.cpuVsCpu && sameTeam && this.ball.owner && this.ball.owner.team === a.team ? 3.2 : 0.82;
        if (d < minSep) {
          const push = (minSep - d) * (minSep > 1 ? 0.18 : 0.4);
          const nx = dx / d;
          const nz = dz / d;
          const aCarry = this.ball.owner === a ? 0.25 : 0.5;
          const bCarry = this.ball.owner === b ? 0.25 : 0.5;
          a.x -= nx * push * aCarry * 2;
          a.z -= nz * push * aCarry * 2;
          b.x += nx * push * bCarry * 2;
          b.z += nz * push * bCarry * 2;
        }
        if (d < 0.80 && a.team !== b.team && a.role !== 'gk' && b.role !== 'gk') {
          const nx = dx / d;
          const nz = dz / d;
          const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
          const strA = 0.72 + (a.speedMul || 1) * 0.18 + (this.ball.owner === a ? 0.12 : 0);
          const strB = 0.72 + (b.speedMul || 1) * 0.18 + (this.ball.owner === b ? 0.12 : 0);
          const impulse = clamp(0.24 + Math.max(0, closing) * 0.12, 0.20, 0.86);
          a.vx -= nx * impulse * strB;
          a.vz -= nz * impulse * strB;
          b.vx += nx * impulse * strA;
          b.vz += nz * impulse * strA;
          const hip = clamp(0.018 + Math.max(0, closing) * 0.012, 0.016, 0.055);
          a.x -= nx * hip;
          a.z -= nz * hip;
          b.x += nx * hip;
          b.z += nz * hip;
          a.jostleT = closing > 2.2 ? 0.44 : 0.32;
          b.jostleT = closing > 2.2 ? 0.44 : 0.32;
          a.jostleSide = nz >= 0 ? 1 : -1;
          b.jostleSide = nz >= 0 ? -1 : 1;
          if (closing > 2.6) {
            a.stumbleT = Math.max(a.stumbleT || 0, 0.28);
            b.stumbleT = Math.max(b.stumbleT || 0, 0.28);
            a.recoverStepT = 0.22;
            b.recoverStepT = 0.22;
          }
        }
      }
    }
  }

  updateBall(dt) {
    const ball = this.ball;
    ball.cooldown = Math.max(0, ball.cooldown - dt);
    ball.claimLockT = Math.max(0, (ball.claimLockT || 0) - dt);
    ball.releaseLock = Math.max(0, (ball.releaseLock || 0) - dt);

    if (ball.owner && ball.attached) {
      if ((this.rouletteT || 0) > 0 || (this.bodyFeintT || 0) > 0) {
        ball.y = GROUND_Y;
        ball.carrier = ball.owner;
        return;
      }
      const p = ball.owner;
      const pace = len(p.vx, p.vz);
      const close = !!p.close;
      const sprint = !!p.sprinting || pace > 7.15;
      const lead = close ? 0.32 : sprint ? 0.60 : 0.578;
      const tx = p.x + Math.cos(p.facing) * lead;
      const tz = p.z + Math.sin(p.facing) * lead;
      ball.attachT = (ball.attachT || 0) + dt;
      const ballDir = Math.atan2(ball.z - p.z, ball.x - p.x);
      let cut = p.facing - ballDir;
      while (cut > Math.PI) cut -= Math.PI * 2;
      while (cut < -Math.PI) cut += Math.PI * 2;
      const sharpCut = Math.abs(cut) > (38 * Math.PI) / 180;
      const snap = close ? 16 : sharpCut ? 10 : 5.2;
      const blend = Math.min(1, snap * dt + Math.min(1, ball.attachT / 0.10) * 3.4 * dt);
      ball.x += (tx - ball.x) * Math.min(1, blend + (sharpCut || close ? 7.2 : 2.4) * dt);
      ball.z += (tz - ball.z) * Math.min(1, blend + (sharpCut || close ? 7.2 : 2.4) * dt);
      ball.y = GROUND_Y + (pace > 1 ? Math.abs(Math.sin(this.time * 12)) * 0.028 : 0);
      ball.vx = p.vx * 0.92;
      ball.vz = p.vz * 0.92;
      ball.vy = 0;
      ball.carrier = p;
      this.lastCloseControlDist = len(ball.x - p.x, ball.z - p.z);
      this.maybeReleaseTouch(p, dt);
      this.tryTackleSteal();
      return;
    }

    if (ball.carrier && ball.released) {
      const beforeVy = ball.vy;
      integrateFreeBall(ball, dt);
      if (beforeVy < -1.05 && ball.y <= GROUND_Y + 0.02) this.noteBounce();
      this.hitPosts();
      this.hitFreeKickWall();
      this.tryReattachOrLeash();
      if (ball.released) this.tryClaim(true);
      return;
    }

    const beforeVy = ball.vy;
    integrateFreeBall(ball, dt);
    if (this.cornerFlight) {
      const lat = Math.abs((ball.x - this.cornerFlight.x) * -this.cornerFlight.hz + (ball.z - this.cornerFlight.z) * this.cornerFlight.hx);
      this.cornerSwingLateralM = Math.max(this.cornerSwingLateralM || 0, lat);
    }
    if (ball.knuckle && this._knuckleFlight) {
      this._knuckleFlight.t += dt;
      const ballisticY = this._knuckleFlight.y + this._knuckleFlight.vy * this._knuckleFlight.t - 0.5 * 10.62 * this._knuckleFlight.t * this._knuckleFlight.t;
      this.knuckleballDipM = Math.max(this.knuckleballDipM || 0, ballisticY - ball.y, ball.knuckleDip || 0);
    }
    if (this.chipLive) this.chipShotApexM = Math.max(this.chipShotApexM || 0, ball.y);
    if (this.passInFlight && ball.y <= GROUND_Y + 0.04 && ballSpeed(ball) > 0.4) {
      const damp = Math.pow(0.968, dt * 60);
      ball.vx *= damp;
      ball.vz *= damp;
    }
    if (beforeVy < -1.05 && ball.y <= GROUND_Y + 0.02) {
      this.noteBounce();
      if (ball.loftedThrough && (ball.backspinCheck || 0) > 0.08) this.loftedThroughBackspinCheck = true;
    }
    this.hitPosts();
    this.hitFreeKickWall();
    this.tryClaim(false);
  }

  hitFreeKickWall() {
    const wall = this.wallPlayers || [];
    if (!wall.length || this.ball.owner || this.ball.cooldown > 0) return;
    const jumping = (this.wallJumpT || 0) > 0.08;
    for (const p of wall) {
      if (!p || !this.isOnPitch(p)) continue;
      const d = len(p.x - this.ball.x, p.z - this.ball.z);
      if (d > 0.62) continue;
      const y = this.ball.y;
      const blocked = jumping ? (y > 0.78 && y < 2.42) : (y < 1.82);
      if (!blocked) continue;
      this.ball.vx *= -0.28;
      this.ball.vz += (this.ball.z - p.z) * 1.4;
      this.ball.vy = Math.max(1.1, Math.abs(this.ball.vy) * 0.35 + 1.4);
      this.ball.cooldown = 0.12;
      this.ball.lastTeam = p.team;
      this.ball.lastPlayer = p;
      this.audio.kick(0.22, 'pass');
      this.showBanner(jumping ? 'WALL BLOCK' : 'WALL', 0.55);
      return;
    }
  }

  tickDefendWallJump(input) {
    if (!(this.wallPlayers || []).length) return;
    const defending = this.wallPlayers[0]?.team;
    if (defending == null || !this.isHumanTeam(defending)) return;
    const pad = defending === 1 && this.versus && input?.p2 ? input.p2() : input;
    const jump = !!(pad?.lobHeld?.() || pad?.passHeld?.() || input?.just?.('KeyA') || input?.just?.('KeyS') || input?.down?.('KeyA') || input?.down?.('KeyS'));
    if (jump) {
      this.wallJumpArmed = true;
      if ((this.wallJumpT || 0) <= 0.04) this.jumpWall();
    }
  }

  maybeReleaseTouch(p, dt) {
    const ball = this.ball;
    const pace = len(p.vx, p.vz);
    if (pace < 0.85 || p.role === 'gk') {
      ball.strideT = 0;
      return;
    }
    const ballDir = Math.atan2(ball.vz || p.vz, ball.vx || p.vx);
    let delta = p.facing - ballDir;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    let aimDelta = (p.aimFacing ?? p.facing) - p.facing;
    while (aimDelta > Math.PI) aimDelta -= Math.PI * 2;
    while (aimDelta < -Math.PI) aimDelta += Math.PI * 2;
    if (Math.abs(delta) > (50 * Math.PI) / 180 || Math.abs(aimDelta) > (28 * Math.PI) / 180) {
      ball.strideT = 0;
      return;
    }
    const sprint = !!p.sprinting || pace > 7.15;
    const strideLen = p.close ? 0.92 : sprint ? 1.62 : 1.24;
    const interval = Math.max(0.22, (p.close ? 1.15 : 1.55) * strideLen / Math.max(pace, 1.4));
    ball.strideT = (ball.strideT || 0) + dt;
    if (ball.strideT < interval) return;
    ball.strideT = 0;

    let touchDir = p.facing;
    if (sprint) {
      const cap = (22.5 * Math.PI) / 180;
      touchDir = ballDir + clamp(delta, -cap, cap);
    }
    const close = !!p.close;
    const tap = close ? 0.30 : sprint ? 0.58 : 0.54;
    const k = close ? 0.84 : sprint ? 1.46 : 1.22;
    const speed = Math.max(pace * k, close ? 1.35 : 2.8);
    detachBall(ball);
    ball.owner = p;
    ball.carrier = p;
    ball.releaseLock = close ? 0.10 : 0.18;
    ball.x = p.x + Math.cos(touchDir) * tap;
    ball.z = p.z + Math.sin(touchDir) * tap;
    ball.y = GROUND_Y;
    ball.vx = Math.cos(touchDir) * speed;
    ball.vz = Math.sin(touchDir) * speed;
    ball.vy = sprint && pace > 7.4 ? 0.22 : 0;
    ball.spin = speed * 0.22;
    p.kickT = Math.max(p.kickT, 0.14);
  }

  tryReattachOrLeash() {
    const ball = this.ball;
    const p = ball.carrier;
    if (!p) return;
    if ((p.dummyLockT || 0) > 0) return;
    const dist = len(p.x - ball.x, p.z - ball.z);
    const sprint = !!p.sprinting || len(p.vx, p.vz) > 7.15;
    const leash = p.close ? (sprint ? 2.35 : 1.72) : sprint ? 3.15 : 2.25;
    if (dist > leash || ball.y > 1.2) {
      clearOwner(ball);
      ball.cooldown = 0.04;
      return;
    }
    const ballDir = Math.atan2(ball.vz, ball.vx);
    let delta = p.facing - ballDir;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    const misaligned = Math.abs(delta) > (50 * Math.PI) / 180;
    const behind = (ball.x - p.x) * Math.cos(p.facing) + (ball.z - p.z) * Math.sin(p.facing) < -0.05;
    if ((misaligned || behind) && dist < leash && ball.y < 0.55) {
      this.giveBall(p);
      return;
    }
    if ((ball.releaseLock || 0) > 0) return;
    const closing = (p.vx * (ball.x - p.x) + p.vz * (ball.z - p.z)) > 0;
    const close = !!p.close;
    const reach = close ? (closing ? 1.02 : 0.88) : (closing ? 1.08 : 0.90);
    if (dist < reach && ball.y < 0.45) this.giveBall(p);
  }

  hitPosts() {
    const ball = this.ball;
    if (ball.owner) return;
    const alreadyIn = Math.abs(ball.x) > PITCH.halfL + 0.02
      && Math.abs(ball.z) <= PITCH.goalW / 2
      && ball.y <= PITCH.goalH
      && ball.y >= -0.02;
    if (alreadyIn) return;
    for (const sx of [-1, 1]) {
      const gx = sx * PITCH.halfL;
      let hit = null;
      let kind = '';
      for (const sz of [-1, 1]) {
        const pz = sz * (PITCH.goalW / 2);
        const postHit = collideBallCylinder(ball, gx, 0, pz, gx, PITCH.goalH, pz, 0.06, 0.74);
        if (postHit) {
          hit = postHit;
          kind = 'post';
          break;
        }
      }
      if (!hit) {
        const barHit = collideBallCylinder(
          ball,
          gx,
          PITCH.goalH,
          -PITCH.goalW / 2,
          gx,
          PITCH.goalH,
          PITCH.goalW / 2,
          0.06,
          0.7,
        );
        if (barHit) {
          hit = barHit;
          kind = 'bar';
        }
      }
      if (!hit || !hit.approaching) continue;
      this.audio.post();
      this.crowdCheer(0.9);
      this.camShakeT = 0.22;
      this.resolveShot('woodwork');
      this.boundGraceT = Math.max(this.boundGraceT || 0, 0.1);
      if (this.woodworkLock <= 0) {
        this.showCallout(kind === 'bar' ? 'OFF THE BAR!' : 'OFF THE POST!', 1.35);
        this.showCommentary(kind === 'bar' ? 'Off the crossbar!' : "It's off the post!", 2.1);
        this.woodworkLock = 1.1;
      }
    }
  }

  tryClaim(contestOnly) {
    const ball = this.ball;
    if (ball.cooldown > 0 || (ball.claimLockT || 0) > 0 || ball.y > 1.45) return;
    if (ball.owner && (ball.owner.possessT || 0) > 0.08) return;
    if (ball.y > 0.38 && ball.y < 1.24 && Math.abs(ball.vy) > 0.35 && ballSpeed(ball) > 6) return;
    let best = null;
    let bestD = 1.92;
    for (const p of this.players) {
      if (!this.isOnPitch(p) || p.recoverT > 0) continue;
      if ((p.dummyLockT || 0) > 0) continue;
      if (contestOnly && ball.carrier && p.team === ball.carrier.team) continue;
      const d = len(p.x - ball.x, p.z - ball.z);
      const speedNow = ballSpeed(ball);
      const close = !!p.close;
      let reach = p.role === 'gk' ? (speedNow > 12 ? 0.52 : 1.35) : contestOnly ? (close ? 0.96 : 0.82) : speedNow < 10 ? (close ? 1.42 : 1.28) : (close ? 1.28 : 1.18);
      if (this.cpuVsCpu && this.passInFlight === p.team && p.role !== 'gk') reach = Math.max(reach, 1.46);
      if (d < reach && d < bestD) {
        bestD = d;
        best = p;
      }
    }
    const speed = ballSpeed(ball);
    if (best && speed < 27.6) this.giveBall(best);
  }

  tryTackleSteal() {
    const owner = this.ball.owner;
    if (!owner || this.keeperIsHolding(owner)) return;
    if ((this.graceT || 0) > 0 || (owner.possessT || 0) > 0) return;
    for (const p of this.players) {
      if (!this.isOnPitch(p) || p.team === owner.team || (p.recoverT > 0 && p.tackleT <= 0)) continue;
      const d = len(p.x - owner.x, p.z - owner.z);
      const tackling = p.tackleT > 0;
      const slideReach = tackling && p.slide ? 1.85 : tackling ? 1.55 : 0.95;
      if ((tackling && d < slideReach) || (!tackling && d < (this.cpuVsCpu ? 0.62 : 0.95) && Math.random() < (this.cpuVsCpu ? 0.012 : 0.03))) {
        const def = this.teamStats(p).def;
        const press = this.cpuBrain(p.team) ? (this.diffProfile().press || 0.78) : 0.78;
        const easy = p.team === 1 && press < 0.6;
        let chance = tackling
          ? (p.slide ? 0.62 : 0.5) + def * 0.018 - (1 - press) * 0.22
          : 0.08 + press * 0.06;
        if (owner.shield && tackling && !p.slide) {
          const toOwnerX = owner.x - p.x;
          const toOwnerZ = owner.z - p.z;
          const approach = Math.atan2(toOwnerZ, toOwnerX);
          let behind = approach - owner.facing;
          while (behind > Math.PI) behind -= Math.PI * 2;
          while (behind < -Math.PI) behind += Math.PI * 2;
          if (Math.abs(behind) > 1.35) {
            chance *= 0.12;
            if (Math.random() < 0.42) {
              this.callFoul(owner, p, true, false);
              return;
            }
          } else {
            chance *= 0.55;
          }
        }
        if (Math.random() < chance) {
          const ballDist = len(p.x - this.ball.x, p.z - this.ball.z);
          const ballFirst = ballDist + 0.10 < d || ballDist < (p.slide ? 0.92 : 0.70);
          const late = tackling && d > 1.18;
          owner.recoverT = 0.35;
          clearOwner(this.ball);
          this.ball.cooldown = 0.08;
          this.ball.attached = false;
          this.ball.released = true;
          if (ballFirst && !late) {
            const pop = p.slide ? 9.6 : 7.4;
            this.ball.x = p.x + Math.cos(p.facing) * 0.55;
            this.ball.z = p.z + Math.sin(p.facing) * 0.55;
            this.ball.vx = Math.cos(p.facing) * pop + p.vx * 0.22;
            this.ball.vz = Math.sin(p.facing) * pop + p.vz * 0.22;
            this.ball.vy = p.slide ? 0.62 : 0.34;
            setBallAngular(this.ball, p.slide ? 2.6 : 1.4, (p.jostleSide || 1) * 1.8);
            owner.stumbleT = 0.22;
          } else {
            owner.stumbleT = 0.46;
            owner.vx += Math.cos(p.facing) * 2.6 + p.vx * 0.18;
            owner.vz += Math.sin(p.facing) * 2.6 + p.vz * 0.18;
            p.vx *= 0.52;
            p.vz *= 0.52;
            p.recoverT = Math.max(p.recoverT || 0, 0.44);
            this.ball.vx = Math.cos(p.facing) * 4.2 + (Math.random() - 0.5) * 1.4;
            this.ball.vz = Math.sin(p.facing) * 4.2 + (Math.random() - 0.5) * 1.4;
            this.ball.vy = 0.28;
          }
          p.perf = p.perf || emptyPerf();
          p.perf.tackles += 1;
          this.audio.kick(0.25, 'pass');
          return;
        }
        if (tackling) p.recoverT = p.slide ? 0.85 : 0.38;
        if (tackling && d < 1.55) {
          const toOwnerX = owner.x - p.x;
          const toOwnerZ = owner.z - p.z;
          const approach = Math.atan2(toOwnerZ, toOwnerX);
          let behind = approach - owner.facing;
          while (behind > Math.PI) behind -= Math.PI * 2;
          while (behind < -Math.PI) behind += Math.PI * 2;
          const fromBehind = Math.abs(behind) > 1.85;
          const fromSide = Math.abs(behind) > 1.05;
          if (p.slide && (fromBehind || fromSide || d < 1.28)) {
            const reckless = fromBehind && this.isClearBreakaway(owner);
            this.callFoul(owner, p, fromBehind || (p.slide && d < 1.12), reckless);
            return;
          }
        }
      }
    }
  }

  pickTarget(passer, axis, lofted, power = 0.55) {
    const dirX = axis.mag > 0.2 ? axis.x : Math.cos(passer.facing);
    const dirZ = axis.mag > 0.2 ? axis.z : Math.sin(passer.facing);
    const mag = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / mag;
    const nz = dirZ / mag;
    const wanted = lofted ? 14 + power * 16 : 8 + power * 15;
    const cone = Math.cos((60 * Math.PI) / 180);
    const leadT = lofted ? 0.46 : 0.36;
    let best = null;
    let bestScore = Infinity;
    for (const t of this.teammates(passer)) {
      if (t === passer || t.role === 'gk') continue;
      const px = t.x + t.vx * leadT;
      const pz = t.z + t.vz * leadT;
      const dx = px - passer.x;
      const dz = pz - passer.z;
      const dist = len(dx, dz);
      if (dist < 2.2 || dist > (lofted ? 44 : 36)) continue;
      const align = (dx / dist) * nx + (dz / dist) * nz;
      if (align < cone) continue;
      const angleGap = Math.acos(clamp(align, -1, 1));
      const distGap = Math.abs(dist - wanted);
      if (distGap > (lofted ? 14 : 12)) continue;
      let nearestOpp = 12;
      for (const opp of this.opponents(passer)) {
        nearestOpp = Math.min(nearestOpp, len(opp.x - px, opp.z - pz));
      }
      const forward = (px - passer.x) * this.attackDir(passer.team);
      const score = angleGap * 2.6 + distGap * 0.07 - nearestOpp * 0.08 - Math.max(0, forward) * 0.025;
      if (score < bestScore) {
        bestScore = score;
        best = t;
      }
    }
    return best;
  }

  angleDelta(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  footQuality(player, kickAng) {
    const foot = player?.foot || 'R';
    const rel = this.angleDelta(kickAng, player?.facing || 0);
    const gap = Math.abs(rel);
    const weakSide = foot === 'R' ? rel > 0.22 : rel < -0.22;
    const weak = weakSide || gap > 0.92;
    const awkward = gap > (60 * Math.PI) / 180;
    return {
      power: (weak ? 0.88 : 1) * (awkward ? 0.92 : 1),
      miss: (weak ? 1.18 : 1) * (awkward ? 1.22 : 1),
      curl: (weak ? 0.76 : 1) * (awkward ? 0.86 : 1),
      weak,
      awkward,
    };
  }

  pickBackheelTarget(passer, axis) {
    if (!passer) return null;
    if ((this.backheelCoolT || 0) > 0) return null;
    const face = passer.facing || 0;
    const goalX = this.oppGoalX(passer.team);
    const toGoal = Math.atan2(-passer.z * 0.08, goalX - passer.x);
    const backToGoal = Math.abs(this.angleDelta(face, toGoal));
    if (backToGoal < (118 * Math.PI) / 180) return null;
    const ownerProg = passer.x * this.attackDir(passer.team);
    if (this.cpuVsCpu && ownerProg < 18) return null;
    const aimX = axis?.mag > 0.2 ? axis.x : Math.cos(face);
    const aimZ = axis?.mag > 0.2 ? axis.z : Math.sin(face);
    const aimAng = Math.atan2(aimZ, aimX);
    let best = null;
    let bestScore = Infinity;
    for (const t of this.teammates(passer)) {
      if (t === passer || t.role === 'gk' || !this.isOnPitch(t)) continue;
      const dx = t.x - passer.x;
      const dz = t.z - passer.z;
      const dist = len(dx, dz);
      if (dist < 2.4 || dist > 8.4) continue;
      const toMate = Math.atan2(dz, dx);
      const behind = Math.abs(this.angleDelta(toMate, face));
      if (behind < (138 * Math.PI) / 180) continue;
      const trailing = (t.x - passer.x) * -Math.cos(face) + (t.z - passer.z) * -Math.sin(face);
      if (trailing < 1.6) continue;
      const closing = (t.vx || 0) * -Math.cos(face) + (t.vz || 0) * -Math.sin(face);
      if (closing < 0.35 && dist > 4.8) continue;
      const aimGap = Math.abs(this.angleDelta(toMate, aimAng));
      if (axis?.mag > 0.2 && aimGap > 0.92) continue;
      const score = dist * 0.22 + aimGap * 1.6 - Math.max(0, trailing) * 0.10;
      if (score < bestScore) {
        bestScore = score;
        best = t;
      }
    }
    return best;
  }

  backheelPass(passer, target, power = 0.42) {
    this.lastPasser = passer;
    this.passInFlight = passer.team;
    const tx = target.x + (target.vx || 0) * 0.18;
    const tz = target.z + (target.vz || 0) * 0.18;
    const dx = tx - passer.x;
    const dz = tz - passer.z;
    const dist = len(dx, dz) || 1;
    const speed = clamp(9.4 + dist * 0.38 + power * 3.2, 10.5, 16.5);
    passer.backheelT = 0.32;
    passer.kickT = 0.22;
    this.releaseBall(passer, (dx / dist) * speed, 0.28, (dz / dist) * speed);
    this.markOffsideFromPass(passer, tx, tz);
    this.stats[passer.team].passes += 1;
    this.audio.heelTap?.();
    this.backheelPillT = 1.15;
    this.backheelCoolT = this.cpuVsCpu ? 7.5 : 3.2;
    this.showCallout('BACKHEEL!', 0.9);
    this.showCommentary('A cheeky backheel flick finds the trailing runner!', 2.05);
    if (this.weather === 'rain') this.turf?.spawn(passer.x, passer.z, 6, 'splash');
  }

  wantsRabona(p) {
    if (!p || p.role === 'gk') return false;
    const tec = this.teamStats(p).tec || 7;
    if (tec < 8) return false;
    const goalX = this.oppGoalX(p.team);
    const distGoal = Math.hypot(goalX - p.x, p.z);
    if (distGoal < 7.2 || distGoal > 28.5) return false;
    if (Math.abs(p.z) < 7.2) return false;
    const attack = this.attackDir(p.team);
    const weakFlank = attack > 0 ? p.z < -7.2 : p.z > 7.2;
    if (!weakFlank) return false;
    const toGoal = Math.atan2(-p.z * 0.12, goalX - p.x);
    const cut = Math.abs(this.angleDelta(p.facing, toGoal));
    return cut > 0.42;
  }

  maybeRabona(passer, kind = 'cross') {
    if (!this.wantsRabona(passer)) return false;
    passer.rabonaT = 0.46;
    passer.kickT = Math.max(passer.kickT || 0, 0.28);
    this.rabonaPillT = 1.2;
    this.showCallout('RABONA!', 0.95);
    this.audio.gasp?.();
    this.crowdCheer(0.55);
    this.showCommentary(kind === 'shot'
      ? 'Rabona! He wraps the standing leg and whips a finesse strike!'
      : 'Rabona cross! The wrapped standing foot whips it into the box!', 2.2);
    return true;
  }

  groundPass(passer, axis, mid, err, power = 0.55) {
    const backheel = this.pickBackheelTarget(passer, axis);
    if (backheel) {
      this.backheelPass(passer, backheel, power);
      return;
    }
    this.lastPasser = passer;
    this.passInFlight = passer.team;
    const target = this.pickTarget(passer, axis, false, power);
    const dirX = axis.mag > 0.2 ? axis.x : Math.cos(passer.facing);
    const dirZ = axis.mag > 0.2 ? axis.z : Math.sin(passer.facing);
    const mag = Math.hypot(dirX, dirZ) || 1;
    let tx;
    let tz;
    if (target) {
      const dist = len(target.x - passer.x, target.z - passer.z) || 1;
      const speedGuess = clamp(9.6 + dist * 0.42 + power * 5.6, 10.2, 22);
      const travel = clamp(dist / speedGuess, 0.14, 0.70);
      const px = target.x + target.vx * travel;
      const pz = target.z + target.vz * travel;
      const dist2 = len(px - passer.x, pz - passer.z) || 1;
      const travel2 = clamp(dist2 / speedGuess, 0.14, 0.70);
      tx = target.x + target.vx * travel2;
      tz = target.z + target.vz * travel2;
    } else {
      const reach = 8 + power * 14;
      tx = passer.x + (dirX / mag) * reach;
      tz = passer.z + (dirZ / mag) * reach;
    }
    const fatigue = this.fatigueSpread(passer);
    const passAng = Math.atan2(tz - passer.z, tx - passer.x);
    const bodyGap = Math.abs(this.angleDelta(passAng, passer.facing));
    const behind = bodyGap > (120 * Math.PI) / 180;
    const offBalance = behind ? 1 : clamp((bodyGap - 0.55) / 1.6, 0, 1);
    const spinning = Math.abs(this.angleDelta(passer.aimFacing ?? passer.facing, passer.facing)) > 0.55;
    const feet = this.footQuality(passer, passAng);
    if (err) {
      tx += (Math.random() - 0.5) * 3.2;
      tz += (Math.random() - 0.5) * 3.2;
    } else {
      const miss = this.cpuVsCpu
        ? ((10 - mid) * 0.03 + fatigue * 0.4 + offBalance * 0.28) * feet.miss
        : ((10 - mid) * 0.08 + fatigue + offBalance * (behind ? 0.42 : 1.15) + (spinning ? 0.55 : 0)) * feet.miss;
      tx += (Math.random() - 0.5) * miss;
      tz += (Math.random() - 0.5) * miss;
      if (behind) {
        const sign = Math.random() < 0.5 ? -1 : 1;
        const errAng = sign * ((12.4 + Math.random() * 2.8) * Math.PI) / 180;
        const px = tx - passer.x;
        const pz = tz - passer.z;
        tx = passer.x + px * Math.cos(errAng) - pz * Math.sin(errAng);
        tz = passer.z + px * Math.sin(errAng) + pz * Math.cos(errAng);
      }
    }
    const dx = tx - passer.x;
    const dz = tz - passer.z;
    const dist = len(dx, dz) || 1;
    let speed = clamp(9.4 + dist * 0.42 + power * 6.4, 10.2, 22.0);
    if (this.cpuVsCpu) speed = clamp(Math.max(speed, 19.8 + power * 5.2), 19.8, 25.2);
    speed *= (1 - offBalance * (this.cpuVsCpu ? 0.06 : 0.16) - (spinning ? 0.08 : 0)) * feet.power;
    if (this.weather === 'rain') speed *= RAIN_SKID_FACTOR;
    if (err) speed *= 0.78 + (this.diffProfile().tempo || 1) * 0.2;
    passer.facing = Math.atan2(dz, dx);
    passer.kickT = 0.32;
    const hop = this.cpuVsCpu ? 0.16 : (speed > 17.5 ? 0.42 : 0.28);
    this._releaseBackspin = speed > 16.4 ? -7.4 : -3.6;
    this.releaseBall(passer, (dx / dist) * speed, hop, (dz / dist) * speed);
    this.markOffsideFromPass(passer, tx, tz);
    this.stats[passer.team].passes += 1;
    this.audio.kick(0.28 + power * 0.22, 'pass');
    if (this.weather === 'rain') this.turf?.spawn(passer.x, passer.z, 6, 'splash');
  }

  lobPass(passer, axis, err, power = 0.7) {
    this.lastPasser = passer;
    this.passInFlight = passer.team;
    const target = this.pickTarget(passer, axis, true, power);
    const dir = this.attackDir(passer.team);
    let tx;
    let tz;
    if (target) {
      tx = target.x + dir * 3.5;
      tz = target.z;
    } else {
      tx = passer.x + dir * 16;
      tz = passer.z * 0.4;
    }
    if (Math.abs(passer.z) > 16 && Math.abs(this.oppGoalX(passer.team) - passer.x) < 30) {
      tx = this.oppGoalX(passer.team) - dir * 8;
      tz = (Math.random() - 0.5) * 8;
    }
    if (err) {
      tx += (Math.random() - 0.5) * 4;
      tz += (Math.random() - 0.5) * 4;
    }
    const dx = tx - passer.x;
    const dz = tz - passer.z;
    const dist = len(dx, dz) || 1;
    const speed = clamp(10 + dist * 0.38 + power * 3.2, 12, 22);
    const vy = clamp(5.2 + dist * 0.12 + power * 1.6, 6, 11);
    passer.facing = Math.atan2(dz, dx);
    this._releaseCurl = (Math.abs(passer.z) > 16 ? -Math.sign(passer.z || 1) : 0) * (Math.sign(this.oppGoalX(passer.team)) || 1) * 5.2;
    this._releaseBackspin = 4.4;
    this.releaseBall(passer, (dx / dist) * speed, vy, (dz / dist) * speed);
    this.lastCrossT = 1.35;
    this.markOffsideFromPass(passer, tx, tz);
    this.stats[passer.team].passes += 1;
    this.audio.kick(0.42 + power * 0.28, 'loft');
    this.maybeRabona(passer, 'cross');
  }

  lobThroughPass(passer, axis, mid, err, power = 0.82) {
    this.lastPasser = passer;
    this.passInFlight = passer.team;
    const target = this.pickTarget(passer, axis, false, power);
    const dir = this.attackDir(passer.team);
    let tx = passer.x + dir * 16;
    let tz = passer.z;
    if (target) {
      const run = Math.max(0, target.vx * dir);
      const lead = 7.2 + run * 0.7;
      tx = target.x + dir * lead + target.vx * 0.46;
      tz = target.z + target.vz * 0.38;
      target.possessT = 0;
      target.runT = Math.max(target.runT || 0, 1.45);
    }
    if (err) {
      tx += (Math.random() - 0.5) * 3.2;
      tz += (Math.random() - 0.5) * 3.2;
    } else {
      const miss = (10 - mid) * 0.06 + this.fatigueSpread(passer);
      tx += (Math.random() - 0.5) * miss;
      tz += (Math.random() - 0.5) * miss;
    }
    const dx = tx - passer.x;
    const dz = tz - passer.z;
    const dist = len(dx, dz) || 1;
    const speed = clamp(11.4 + dist * 0.34 + power * 2.8, 12.5, 20.5);
    const vy = clamp(5.6 + dist * 0.11 + power * 1.35, 6.1, 9.4);
    passer.facing = Math.atan2(dz, dx);
    this._releaseBackspin = 16.4;
    this.releaseBall(passer, (dx / dist) * speed, vy, (dz / dist) * speed);
    this.ball.loftedThrough = true;
    this.markOffsideFromPass(passer, tx, tz);
    this.stats[passer.team].passes += 1;
    this.audio.kick(0.4 + power * 0.24, 'loft');
    this.showBanner('LOB THROUGH', 0.85);
    this.showCommentary('A perfectly weighted lobbed through ball!', 2.2);
    if (this.weather === 'rain') this.turf?.spawn(passer.x, passer.z, 7, 'splash');
  }

  earlyCross(passer, axis, err, power = 0.7) {
    this.lastPasser = passer;
    this.passInFlight = passer.team;
    const dir = this.attackDir(passer.team);
    const goalX = this.oppGoalX(passer.team);
    let tx = goalX - dir * 11.0;
    let tz = clamp((axis?.mag > 0.2 ? axis.z * 1.6 : 0), -3.4, 3.4);
    if (err) {
      tx += (Math.random() - 0.5) * 2.6;
      tz += (Math.random() - 0.5) * 2.6;
    }
    const dx = tx - passer.x;
    const dz = tz - passer.z;
    const dist = len(dx, dz) || 1;
    const speed = clamp(12.2 + dist * 0.28 + power * 3.1, 13.5, 22);
    const vy = clamp(5.8 + dist * 0.08 + power * 1.4, 6.2, 9.6);
    passer.facing = Math.atan2(dz, dx);
    this._releaseCurl = -Math.sign(passer.z || 1) * (Math.sign(goalX) || 1) * 6.4;
    this._releaseBackspin = 5.6;
    this.releaseBall(passer, (dx / dist) * speed, vy, (dz / dist) * speed);
    this.lastCrossT = 1.35;
    this.markOffsideFromPass(passer, tx, tz);
    this.stats[passer.team].passes += 1;
    this.audio.kick(0.46 + power * 0.26, 'loft');
    this.showBanner('EARLY CROSS', 0.85);
    this.showCommentary('Early ball whipped into the box!', 2.15);
  }

  chipShot(passer, power, att) {
    const goalX = this.oppGoalX(passer.team);
    const keeper = this.players.find((pl) => pl.team !== passer.team && pl.role === 'gk');
    let aimZ = keeper ? clamp(-keeper.z * 0.35, -1.6, 1.6) : 0;
    let dx = goalX - passer.x;
    let dz = aimZ - passer.z;
    const dist = len(dx, dz) || 1;
    dx /= dist;
    dz /= dist;
    const used = clamp(power, 0.22, 0.62);
    const speed = (12.8 + used * 5.8 + att * 0.1) * (passer.formMul || 1);
    const vy = 8.55 + used * 2.35;
    this.lastShotT = 1.45;
    this.noteShot(passer);
    passer.facing = Math.atan2(dz, dx);
    this._releaseBackspin = 18.4;
    this._releaseCurl = (passer.z >= 0 ? -1 : 1) * (Math.sign(goalX) || 1) * 1.15;
    this.releaseBall(passer, dx * speed, vy, dz * speed);
    this.chipLive = true;
    this.chipShotBackspin = (this.ball.spin || 0) > 0.4;
    this.chipShotApexM = Math.max(this.chipShotApexM || 0, this.ball.y);
    this.stampShotTelemetry(passer, this.penaltyLive ? 'penalty' : 'shot');
    passer.kickT = 0.38;
    this.stats[passer.team].shots += 1;
    passer.perf = passer.perf || emptyPerf();
    this.stats[passer.team].onTarget += 1;
    passer.perf.sot += 1;
    this.audio.kick(0.28 + used * 0.18, 'chip');
    this.turf?.spawn(passer.x, passer.z, 7, 'shot');
    this.showBanner('CHIP SHOT', 0.7);
    this.showCommentary('A delicate chip over the rushing keeper!', 2.05);
    this.chipPillT = 0.95;
    this.finessePillT = 0;
    this.clearOffside();
    this.clearCharges();
  }

  shoot(passer, power, att, err, finesse = false) {
    const goalX = this.oppGoalX(passer.team);
    const keeper = this.players.find((pl) => pl.team !== passer.team && pl.role === 'gk');
    const openCorner = keeper && keeper.z >= 0 ? -3.18 : 3.18;
    let aimZ = openCorner;
    if (Math.abs(passer.z) > 8) aimZ = passer.z > 0 ? -3.08 : 3.08;
    if (finesse) aimZ = passer.z >= 0 ? -3.28 : 3.28;
    let dx = goalX - passer.x;
    let dz = aimZ - passer.z;
    const faceX = Math.cos(passer.facing);
    if (faceX * Math.sign(goalX) < 0.15) {
      dx = faceX;
      dz = Math.sin(passer.facing);
    } else {
      const dist = len(dx, dz) || 1;
      dx = (dx / dist) * 0.9 + faceX * 0.1;
      dz = (dz / dist) * 0.9 + Math.sin(passer.facing) * 0.1;
    }
    const dist = len(dx, dz) || 1;
    dx /= dist;
    dz /= dist;
    const shotAng = Math.atan2(dz, dx);
    const bodyGap = Math.abs(this.angleDelta(shotAng, passer.facing));
    const offBalance = clamp((bodyGap - 0.42) / 1.5, 0, 1);
    const feet = this.footQuality(passer, shotAng);
    let spread = ((10 - att) * 0.05 + (power > 0.90 ? 0.10 : 0) + this.fatigueSpread(passer) * 0.045 + offBalance * 0.12) * feet.miss;
    if (err) spread += 0.05 + (this.diffProfile().shotSpread || 0.08);
    if (finesse) spread *= 0.35;
    const used = finesse ? Math.min(power, 0.68) : power;
    const range = Math.hypot(goalX - passer.x, passer.z);
    const knuckle = !finesse && !this.penaltyLive && used >= 0.78 && used <= 0.95 && range >= 21;
    const sweet = !finesse && !this.chipShotArmed && used >= 0.55 && used <= 0.75;
    const overcharge = !finesse && used > 0.90;
    if (knuckle) spread *= 0.42;
    if (sweet) spread *= 0.88;
    dz += (Math.random() - 0.5) * spread;
    const driven = used < 0.38;
    const speed = ((finesse ? 16.8 : knuckle ? 23.4 : driven ? 21.6 : 20.8) + used * (finesse ? 10.2 : 16.8) + att * 0.22) * (passer.formMul || 1) * (1 - offBalance * 0.10) * feet.power;
    this.lastShotT = 1.45;
    this.noteShot(passer);
    const overhit = Math.max(0, used - 0.75);
    const cornerLift = Math.abs(aimZ) > 2.85 ? 0.38 : 0;
    const vy = finesse
      ? 0.86 + used * 1.02 + cornerLift
      : knuckle
        ? 3.05 + used * 0.95
        : driven
          ? 0.78 + used * 0.72
          : sweet
            ? 1.52 + used * 2.12 + cornerLift
            : 1.34 + used * 1.62 + cornerLift + overhit * overhit * 36 + (overcharge ? 2.6 : 0) + offBalance * 1.4;
    passer.facing = Math.atan2(dz, dx);
    if (finesse) {
      const attack = Math.sign(goalX) || 1;
      this._releaseCurl = (aimZ >= 0 ? 1 : -1) * attack * 10.4 * feet.curl;
      this._releaseBackspin = 8.6;
      this.ball.setPieceSwing = used >= 0.55;
    } else if (sweet) {
      const attack = Math.sign(goalX) || 1;
      this._releaseCurl = (aimZ >= 0 ? 1 : -1) * attack * 4.2 * feet.curl;
      this._releaseBackspin = knuckle ? 0.15 : -(11.5 + used * 8.4);
    } else {
      this._releaseBackspin = knuckle ? 0.15 : -(13.8 + used * 10.6);
      this._releaseCurl = 0;
    }
    this.releaseBall(passer, dx * speed, vy, dz * speed);
    if (finesse && used >= 0.55) this.ball.setPieceSwing = true;
    if (knuckle) {
      this.ball.knuckle = true;
      this.ball.knuckleT = 0;
      this.ball.knucklePhase = Math.random() * Math.PI * 2;
      this.ball.knuckleDip = 0;
      this.ball.curl = 0;
      this.ball.wy *= 0.12;
      this._knuckleFlight = { y: this.ball.y, vy: this.ball.vy, t: 0 };
    }
    this.stampShotTelemetry(passer, this.penaltyLive || this.message === 'PENALTY KICK' ? 'penalty' : knuckle ? 'knuckle' : 'shot');
    passer.kickT = 0.46;
    this.stats[passer.team].shots += 1;
    passer.perf = passer.perf || emptyPerf();
    if (Math.abs(aimZ) < 4 && used < 0.9) {
      this.stats[passer.team].onTarget += 1;
      passer.perf.sot += 1;
    }
    this.audio.kick(finesse ? 0.32 + used * 0.28 : 0.38 + used * 0.42, finesse ? 'finesse' : knuckle ? 'knuckle' : 'shot');
    this.turf?.spawn(passer.x, passer.z, used > 0.7 ? 14 : 8, used > 0.78 ? 'dirt' : 'shot');
    if (used > 0.62) this.turf?.spawn(passer.x, passer.z, 10, 'chalk');
    if (sweet) {
      this.sweetSpotT = 0.95;
      this.sweetSpotGlowT = 0.85;
      this.showCallout('SWEET SPOT!', 0.95);
    }
    if (finesse) {
      this.showBanner('FINESSE', 0.7);
      this.showCommentary('A placed finesse curl toward the far corner!', 2.05);
      this.finessePillT = 0.95;
      this.chipPillT = 0;
      this.knucklePillT = 0;
      this.maybeRabona(passer, 'shot');
    } else if (knuckle) {
      this.showBanner('KNUCKLEBALL', 0.8);
      this.showCommentary('A dipping knuckleball with almost no spin!', 2.15);
      this.knucklePillT = 1.15;
      this.chipPillT = 0;
      this.finessePillT = 0;
    }
    this.clearOffside();
    this.clearCharges();
  }

  tryFeint(p, axis) {
    if (!p || (p.feintCd || 0) > 0 || this.ball.owner !== p) return;
    this.tryBodyFeint(p, axis);
  }

  startOneTwo(passer) {
    if (!passer) return;
    passer.runT = 3.0;
    passer.oneTwoRun = true;
    passer.feintT = Math.max(passer.feintT || 0, 0.22);
    passer.burstT = 0.55;
    passer.stamina = Math.max(0, (passer.stamina ?? 1) - 0.04);
    const dir = this.attackDir(passer.team);
    passer.vx = dir * 8.35;
    passer.vz *= 0.28;
    this.giveAndGoBurstSpeedMs = Math.hypot(passer.vx, passer.vz);
    this.oneTwoWindow = 0;
    this.oneTwoRunner = passer;
    this.showBanner('ONE-TWO', 0.7);
    this.showCommentary('A lovely one-two!', 1.9);
  }

  isClearBreakaway(victim) {
    if (!victim) return false;
    const dir = this.attackDir(victim.team);
    const distGoal = Math.abs(this.oppGoalX(victim.team) - victim.x);
    if (distGoal > 38) return false;
    const ahead = this.opponents(victim).filter((o) => o.role !== 'gk' && (o.x - victim.x) * dir > 0.6);
    return ahead.length === 0 && Math.abs(victim.z) < 22;
  }

  inAttackingZone(team, x) {
    return x * this.attackDir(team) > -6;
  }

  canPlayAdvantage(victim, offender, yellow, reckless, penalty, red) {
    if (!victim || this.training || this.shootout?.active) return false;
    if (penalty || red || reckless) return false;
    if (this.advantage) return false;
    const attacking = this.inAttackingZone(victim.team, victim.x) || this.inAttackingZone(victim.team, this.ball.x);
    if (!attacking) return false;
    const owner = this.ball.owner;
    const retains = owner && owner.team === victim.team;
    const looseNear = !owner && len(this.ball.x - victim.x, this.ball.z - victim.z) < 6.5;
    return !!(retains || looseNear || yellow);
  }

  startAdvantage(victim, offender, yellow) {
    this.advantage = {
      team: victim.team,
      x: victim.x,
      z: victim.z,
      yellow: !!yellow,
      offender,
      victim,
      t: 3.0,
    };
    this.advantagePlayTriggered = true;
    if (offender) offender.recoverT = Math.max(offender.recoverT || 0, 0.42);
    victim.recoverT = Math.max(victim.recoverT || 0, 0.18);
    if (!this.ball.owner) this.giveBall(victim);
    this.message = 'PLAY ON';
    this.showBanner('ADVANTAGE', 0.85);
  }

  clearAdvantage() {
    this.advantage = null;
    if (this.message === 'PLAY ON') this.message = '';
  }

  pullBackAdvantage() {
    const adv = this.advantage;
    if (!adv) return;
    this.advantage = null;
    const victim = adv.victim;
    const offender = adv.offender;
    this.clearCharges();
    clearOwner(this.ball);
    this.ball.x = adv.x;
    this.ball.z = adv.z;
    this.ball.y = 0.13;
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
    if (victim) victim.recoverT = 0.9;
    if (offender) offender.recoverT = 1.05;
    const yellow = !!adv.yellow;
    this.pendingFoul = { team: adv.team, x: adv.x, z: adv.z, yellow, red: false, offender, penalty: false };
    this.yellowCard = yellow && offender ? { name: offender.name, team: offender.team } : null;
    this.redCard = null;
    if (yellow && offender) offender.yellow = true;
    this.phase = 'foul';
    this.phaseT = yellow ? 2.05 : 1.35;
    this.message = 'FOUL';
    this.showBanner(yellow ? 'FOUL   YELLOW CARD' : 'FOUL', yellow ? 1.9 : 1.2);
    this.audio.whistle(true);
    this.noteStoppageEvent(yellow ? 'card' : 'foul');
  }

  updateAdvantage(dt) {
    if (!this.advantage || this.phase !== 'play') return;
    this.advantage.t -= dt;
    const team = this.advantage.team;
    const owner = this.ball.owner;
    const shotAway = !owner && this.ball.lastTeam === team && (this.lastShotT || 0) > 0.85
      && Math.hypot(this.ball.vx, this.ball.vz) > 11;
    if (shotAway) {
      this.clearAdvantage();
      return;
    }
    if (owner && owner.team !== team) {
      this.pullBackAdvantage();
      return;
    }
    if (!owner) {
      const mateNear = this.players.some((p) => p.team === team && this.isOnPitch(p)
        && len(p.x - this.ball.x, p.z - this.ball.z) < 3.4);
      if (!mateNear && this.advantage.t < 2.15) {
        const oppNear = this.players.some((p) => p.team !== team && this.isOnPitch(p)
          && len(p.x - this.ball.x, p.z - this.ball.z) < 1.6);
        if (oppNear) {
          this.pullBackAdvantage();
          return;
        }
      }
    }
    if (this.advantage.t <= 0) this.clearAdvantage();
  }

  callFoul(victim, offender, yellow, reckless = false) {
    if (!victim || this.phase !== 'play') return;
    const penalty = !!(offender && this.inPenaltyBox(offender.team, victim.x, victim.z));
    const secondYellow = !!(yellow && offender?.yellow);
    const red = !!(offender && (secondYellow || reckless));
    if (this.canPlayAdvantage(victim, offender, yellow, reckless, penalty, red)) {
      this.startAdvantage(victim, offender, yellow && !red);
      return;
    }
    this.clearCharges();
    clearOwner(this.ball);
    this.ball.x = victim.x;
    this.ball.z = victim.z;
    this.ball.y = 0.13;
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
    victim.recoverT = 0.9;
    if (offender) offender.recoverT = 1.05;
    this.pendingFoul = { team: victim.team, x: victim.x, z: victim.z, yellow: !!yellow && !red, red, offender, penalty };
    this.yellowCard = yellow && !red && offender ? { name: offender.name, team: offender.team } : null;
    this.redCard = red && offender ? { name: offender.name, team: offender.team } : null;
    if (red && offender) {
      offender.red = true;
      offender.yellow = true;
    } else if (yellow && offender) {
      offender.yellow = true;
    }
    this.phase = 'foul';
    this.phaseT = penalty ? 1.55 : red ? 2.25 : yellow ? 2.05 : 1.35;
    this.message = penalty ? 'PENALTY' : 'FOUL';
    this.showBanner(penalty ? 'PENALTY!' : red ? 'FOUL   RED CARD' : yellow ? 'FOUL   YELLOW CARD' : 'FOUL', penalty ? 1.5 : red ? 2.1 : yellow ? 1.9 : 1.2);
    if (penalty) this.showCallout('PENALTY!', 1.45);
    if (red && offender) {
      this.showCallout(`RED CARD  ${offender.name}`, 1.85);
      this.showCommentary(`${offender.name} is sent off!`, 2.3);
    }
    this.audio.whistle(true);
    this.noteStoppageEvent(red || yellow ? 'card' : 'foul');
  }

  sendOff(player) {
    if (!player || player.sentOff) return;
    player.sentOff = true;
    player.red = true;
    player.hidden = true;
    player.vx = 0;
    player.vz = 0;
    player.x = 92;
    player.z = 92;
    if (player.mesh) player.mesh.visible = false;
    this.redCards[player.team] = (this.redCards[player.team] || 0) + 1;
    if (this.ball.owner === player) clearOwner(this.ball);
    if (this.controlledId(player.team) === player.id) {
      const next = this.players.find((p) => p.team === player.team && this.isOnPitch(p) && p.role !== 'gk');
      if (next) this.setControlled(player.team, next.id);
    }
    for (const p of this.players) {
      if (p.team !== player.team || !this.isOnPitch(p)) continue;
      const role = this.slotDef(p.team, p.slot);
      p.role = role.role;
      p.pos = role.pos;
      if (this.phase === 'restart' || this.phase === 'kickoff' || this.paused) {
        const spot = this.formationSpot(p, this.phase === 'kickoff');
        p.x = spot.x;
        p.z = spot.z;
      }
    }
    this.showBanner('10 MEN', 1.15);
  }

  throughPass(passer, axis, mid, err, power = 0.82) {
    this.lastPasser = passer;
    this.passInFlight = passer.team;
    const target = this.pickTarget(passer, axis, false, power);
    const dir = this.attackDir(passer.team);
    let tx = passer.x + dir * 14;
    let tz = passer.z;
    if (target) {
      const run = Math.max(0, target.vx * dir);
      const lead = this.cpuVsCpu ? 4.4 + run * 0.42 : 7.6 + run * 0.74;
      tx = target.x + dir * lead + target.vx * 0.58;
      tz = target.z + target.vz * 0.50;
      target.possessT = 0;
      target.runT = Math.max(target.runT || 0, 1.2);
    }
    const fatigue = this.fatigueSpread(passer);
    if (err) {
      tx += (Math.random() - 0.5) * 3.4;
      tz += (Math.random() - 0.5) * 3.4;
    } else {
      const miss = (10 - mid) * 0.07 + fatigue;
      tx += (Math.random() - 0.5) * miss;
      tz += (Math.random() - 0.5) * miss;
    }
    const dx = tx - passer.x;
    const dz = tz - passer.z;
    const dist = len(dx, dz) || 1;
    const speed = clamp(13 + dist * 0.42 + power * 3.4, 14, this.cpuVsCpu ? 26.2 : 23);
    passer.facing = Math.atan2(dz, dx);
    this.releaseBall(passer, (dx / dist) * speed, 0.35, (dz / dist) * speed);
    this.markOffsideFromPass(passer, tx, tz);
    this.stats[passer.team].passes += 1;
    this.audio.kick(0.34 + power * 0.22, 'through');
    if (this.weather === 'rain') this.turf?.spawn(passer.x, passer.z, 7, 'splash');
  }

  shotFake(passer, axis) {
    this.clearCharges();
    passer.kickT = 0.18;
    passer.feintT = 0.36;
    passer.feintCd = 0.5;
    passer.burstT = 0.32;
    passer.fakeShotT = 0.34;
    const attack = this.attackDir(passer.team);
    const inside = passer.z >= 0 ? -1 : 1;
    const dirX = axis.mag > 0.2 ? axis.x : attack * 0.74;
    const dirZ = axis.mag > 0.2 ? axis.z : inside * 0.68;
    const mag = Math.hypot(dirX, dirZ) || 1;
    passer.facing = Math.atan2(dirZ, dirX);
    passer.fakeCut = Math.sign(dirZ || inside) || 1;
    passer.vx = (dirX / mag) * 7.6;
    passer.vz = (dirZ / mag) * 7.6;
    this.giveBall(passer);
    this.fakeShotT = 0.72;
    this.fakeShotPlayer = passer;
    for (const d of this.opponents(passer)) {
      if (len(d.x - passer.x, d.z - passer.z) > 4.2) continue;
      d.recoverT = Math.max(d.recoverT || 0, 0.45);
      d.stumbleT = 0.45;
      d.vx = -(dirX / mag) * 3.4;
      d.vz = -(dirZ / mag) * 3.4;
      d.thinkT = Math.max(d.thinkT || 0, 0.42);
    }
    this.turf?.spawn(passer.x, passer.z, 10, 'cut');
    this.audio.scuff?.();
    this.showBanner('FAKE SHOT', 0.55);
  }

  tackle(p, slide) {
    if (p.recoverT > 0 || p.tackleT > 0) return;
    if (this.keeperIsHolding()) return;
    p.tackleT = slide ? 0.52 : 0.26;
    p.slide = !!slide;
    p.recoverT = slide ? 0.95 : 0.34;
    const wet = this.weather === 'rain';
    const burst = (slide ? 10.2 : 6.4) * (slide && wet ? 1.14 : 1);
    p.vx = Math.cos(p.facing) * burst;
    p.vz = Math.sin(p.facing) * burst;
    if (slide) {
      p.tackleT = wet ? 0.62 : 0.52;
      p.stamina = Math.max(0, (p.stamina ?? 1) - 0.09);
    }
    this.stats[p.team].tackles += 1;
    this.audio.kick(slide ? 0.28 : 0.18, 'pass');
    if (slide) {
      this.turf?.spawn(p.x, p.z, 24, 'slide');
      this.turf?.spawn(p.x, p.z, 16, 'blade');
      this.turf?.spawn(p.x, p.z, 12, 'dirt');
      this.turf?.spawnDivot?.(p.x, p.z, -p.facing, 1.25);
      if (wet) this.turf?.spawn(p.x, p.z, 20, 'splash');
      p._divotT = 0.05;
    }
  }

  checkBounds() {
    if (this.phase !== 'play') return;
    if ((this.boundGraceT || 0) > 0) return;
    if (this.training) {
      const b = this.ball;
      const out = Math.abs(b.x) > PITCH.halfL + 0.08 || Math.abs(b.z) > PITCH.halfW + 0.08;
      if (out) {
        const inMouth = Math.abs(b.z) <= PITCH.goalW / 2 + 0.08;
        const inGoal = Math.abs(b.x) > PITCH.halfL + 0.08 && inMouth && b.y <= PITCH.goalH + 0.08 && b.y >= -0.05;
        if (inGoal) this.awardGoal(b.x > 0 ? 0 : 1);
        else this.resetTraining();
      }
      return;
    }
    const b = this.ball;
    const outX = Math.abs(b.x) > PITCH.halfL + 0.08;
    const outZ = Math.abs(b.z) > PITCH.halfW + 0.08;
    if (outX) {
      const homeAttacksRight = (this.half % 2) === 1;
      const scoringTeam = b.x > 0 ? (homeAttacksRight ? 0 : 1) : (homeAttacksRight ? 1 : 0);
      const inMouth = Math.abs(b.z) <= PITCH.goalW / 2 + 0.08;
      const inGoal = inMouth && b.y <= PITCH.goalH + 0.08 && b.y >= -0.05;
      if (inGoal) {
        this.awardGoal(scoringTeam);
        return;
      }
      const defendingTeam = b.x > 0 ? (homeAttacksRight ? 1 : 0) : (homeAttacksRight ? 0 : 1);
      if (Math.abs(b.z) < PITCH.goalW / 2 + 3.4) this.crowdCheer(0.7);
      if (this.penaltyLive || this.shootout?.active) {
        this.resolvePenaltyMiss(inMouth ? 'OFF TARGET' : 'WIDE');
        return;
      }
      const nearMiss = Math.abs(b.z) < PITCH.goalW / 2 + 2.35 && b.y < PITCH.goalH + 1.35;
      if (nearMiss && (this.lastShotT > 0 || ballSpeed(b) > 13) && this.closeCallT <= 0) {
        this.showCallout('CLOSE!', 1.2);
        this.showCommentary('Ohh, just wide!', 1.9);
        this.closeCallT = 1.4;
        this.audio.ooh();
      }
      this.resolveShot(this.pendingShot?.outcome === 'woodwork' ? 'woodwork' : 'miss');
      if (b.lastTeam === defendingTeam) this.corner(b.x > 0 ? 1 : -1, b.z >= 0 ? 1 : -1);
      else this.goalKick(defendingTeam);
      return;
    }
    if (outZ) {
      if (this.penaltyLive || this.shootout?.active) {
        this.resolvePenaltyMiss('WIDE');
        return;
      }
      this.throwIn(b.z > 0 ? 1 : -1);
    }
  }

  awardGoal(team) {
    if (!this.shootout?.active) this.score[team] += 1;
    this.noteStoppageEvent('goal');
    this.scoreFlashTeam = team;
    this.goalReplayBuf = this.replayBuf.slice();
    this.captureGoalTelemetry();
    this.recordMatchGoal(team);
    this.instantReplay = false;
    this.phase = 'goal';
    this.phaseT = this.cpuVsCpu ? 2.15 : 4.0;
    this.crowdCheer(1);
    this.cameraFlashT = this.shootout?.active ? 0 : 2.15;
    this.crowdWaveT = this.shootout?.active ? 0 : 2.4;
    this.replayGoal = this.ball.x >= 0 ? 1 : -1;
    this.replayLabel = false;
    const scoredGoal = this.world.goals[this.ball.x > 0 ? 1 : 0];
    if (scoredGoal) {
      impactGoalNet(scoredGoal, this.ball.z, this.ball.y, Math.min(1.9, 0.62 + ballSpeed(this.ball) / 16), {
        x: this.ball.vx, y: this.ball.vy, z: this.ball.vz,
      });
      this.netRippleTriggered = true;
    }
    clearOwner(this.ball);
    this.goalNetHit = false;
    if (Math.abs(this.ball.vx) < 8) this.ball.vx = Math.sign(this.ball.x || 1) * 11.5;
    this.ball.vx *= 0.92;
    this.ball.vz *= 0.72;
    if (this.ball.lastPlayer) {
      this.ball.lastPlayer.perf = this.ball.lastPlayer.perf || emptyPerf();
      this.ball.lastPlayer.perf.goals += 1;
      const assist = this.lastPasser;
      if (assist && assist !== this.ball.lastPlayer && assist.team === this.ball.lastPlayer.team) {
        assist.perf = assist.perf || emptyPerf();
        assist.perf.assists += 1;
      }
    }
    const scorer = this.ball.lastPlayer ? this.ball.lastPlayer.name : 'GOAL';
    const tag = this.positionTag(this.ball.lastPlayer);
    const styles = ['kneeslide', 'fist', 'airplane'];
    if (this.ball.lastPlayer) {
      this.ball.lastPlayer.celebStyle = styles[(this.ball.lastPlayer.slot + this.score[team]) % 3];
      this.ball.lastPlayer.celebSlide = false;
    }
    const huddleScorer = this.ball.lastPlayer;
    if (huddleScorer) {
      const mates = this.players
        .filter((p) => p !== huddleScorer && p.team === huddleScorer.team && p.role !== 'gk')
        .sort((a, b) => len(a.x - huddleScorer.x, a.z - huddleScorer.z) - len(b.x - huddleScorer.x, b.z - huddleScorer.z))
        .slice(0, 3);
      mates.forEach((p, i) => {
        const ang = Math.atan2(p.z - huddleScorer.z, p.x - huddleScorer.x) || (i - 1) * 0.7;
        const dist = 13.4 + i * 1.5;
        p.x = clamp(huddleScorer.x + Math.cos(ang) * dist, -PITCH.halfL + 2.2, PITCH.halfL - 2.2);
        p.z = clamp(huddleScorer.z + Math.sin(ang) * dist, -PITCH.halfW + 2.2, PITCH.halfW - 2.2);
      });
    }
    for (const p of this.players) {
      p.celebArm = 0.32 + ((p.slot * 13) % 7) * 0.11;
      p.celebPace = 4.8 + (p.slot % 4) * 0.9;
      p.celebDelay = p === this.ball.lastPlayer ? 0 : 0.42 + (p.slot % 3) * 0.1;
      p.celebPhase = p.slot * 0.7;
      if (p !== this.ball.lastPlayer) p.celebStyle = 'mate';
    }
    this.goalLowerT = 3.2;
    this.showBanner(`${tag}   ${scorer}      Goals today  ${this.score[team]}`, 2.4);
    if ((this.ball.lastPlayer?.perf?.goals || 0) >= 3) this.showCallout('HAT-TRICK!', 1.55);
    else if (ballSpeed(this.ball) > 16 || Math.abs(this.ball.lastPlayer?.x || 0) < 28) this.showCallout('WHAT A STRIKE!', 1.4);
    this.showCommentary(`GOAL! ${scorer} scores!`, 2.4);
    this.jumboGoalT = 2.4;
    this.resolveShot('goal');
    this.audio.goal(team === 0);
    if (this.shootout?.active) {
      this.recordShootoutKick(true);
      this.phase = 'shootoutWait';
      this.phaseT = 1.55;
      this.penaltyLive = false;
    } else if (this.penaltyLive) {
      this.penaltyLive = false;
    }
  }

  snapshotReplay() {
    return {
      ball: {
        x: this.ball.x, y: this.ball.y, z: this.ball.z,
        vx: this.ball.vx, vy: this.ball.vy, vz: this.ball.vz,
      },
      players: this.players.map((p) => ({
        x: p.x, z: p.z, facing: p.facing, vx: p.vx, vz: p.vz,
        kickT: p.kickT || 0, tackleT: p.tackleT || 0, slide: !!p.slide,
        diveT: p.diveT || 0, diveSide: p.diveSide || 1, holdT: p.holdT || 0,
        throwT: p.throwT || 0, headerT: p.headerT || 0, volleyT: p.volleyT || 0,
        diveHeaderT: p.diveHeaderT || 0, bicycleT: p.bicycleT || 0,
      })),
    };
  }

  matchMinuteLabel() {
    const halfCap = this.half === 1 ? 45 : this.half === 2 ? 90 : this.half === 3 ? 105 : 120;
    let matchSeconds;
    if (this.half >= 3) {
      const etElapsed = Math.max(0, this.elapsed - this.duration);
      const rawEt = Math.floor((etElapsed / Math.max(1, this.etHalf * 2)) * 30 * 60);
      matchSeconds = this.stoppage ? halfCap * 60 : Math.min(120 * 60 - 1, 90 * 60 + rawEt);
    } else {
      const rawSeconds = Math.floor((this.elapsed / Math.max(1, this.duration)) * 90 * 60);
      matchSeconds = this.stoppage ? halfCap * 60 : Math.min(90 * 60 - 1, rawSeconds);
    }
    if (this.stoppage) {
      const addedNow = Math.max(1, Math.min(this.stoppage.added || 1, Math.ceil(((this.elapsed - (this.halfClockEnd() || 0)) / Math.max(0.4, ((this.stoppage.added || 1) / 90) * this.duration)) * (this.stoppage.added || 1))));
      return `${halfCap}+${addedNow}'`;
    }
    return `${Math.floor(matchSeconds / 60)}'`;
  }

  recordMatchGoal(team) {
    if (this.shootout?.active) return;
    const scorer = this.ball.lastPlayer;
    const want = Math.ceil(3.5 * REPLAY_HZ);
    const frames = (this.goalReplayBuf && this.goalReplayBuf.length ? this.goalReplayBuf : this.replayBuf).slice(-want);
    this.goalLog = this.goalLog || [];
    this.goalLog.push({
      team,
      name: scorer?.name || 'GOAL',
      number: scorer?.number ?? ((scorer?.slot ?? 0) + 1),
      minute: this.matchMinuteLabel(),
      penalty: !!this.penaltyLive,
      telemetry: this.lastGoalTelemetry ? { ...this.lastGoalTelemetry } : null,
      frames: frames.length ? frames : [this.snapshotReplay()],
    });
  }

  captureGoalTelemetry() {
    const shot = this.pendingShot;
    const scorer = this.ball.lastPlayer;
    const team = scorer?.team ?? 0;
    const goalX = this.oppGoalX(team);
    const dist = shot?.dist || Math.max(1, Math.round(Math.hypot(goalX - (scorer?.x || this.ball.x), scorer?.z || this.ball.z)));
    const kmh = shot?.kmh || Math.max(1, Math.round(ballSpeed(this.ball) * 3.6));
    let kind = shot?.kind || 'shot';
    if (scorer?.bicycleT > 0) kind = 'bicycle';
    else if (scorer?.diveHeaderT > 0 || scorer?.headerT > 0) kind = 'header';
    else if (scorer?.volleyT > 0) kind = 'volley';
    this.lastGoalTelemetry = {
      kmh,
      dist,
      kind,
      penalty: !!(shot?.penalty || this.penaltyLive),
    };
    this.replayTelemetry = { ...this.lastGoalTelemetry };
  }

  scorerLines(team) {
    return (this.goalLog || [])
      .filter((g) => g.team === team)
      .map((g) => `${g.minute} ${g.name}${g.penalty ? ' (P)' : ''}`);
  }

  recordReplay(dt) {
    if (this.phase === 'replay' || this.phase === 'halftime' || this.phase === 'fulltime' || this.phase === 'lineup') return;
    this.replayAcc = (this.replayAcc || 0) + dt;
    if (this.replayAcc < 1 / REPLAY_HZ) return;
    this.replayAcc = 0;
    this.replayBuf.push(this.snapshotReplay());
    const max = Math.ceil(REPLAY_SECONDS * REPLAY_HZ);
    if (this.replayBuf.length > max) this.replayBuf.shift();
  }

  wantsReplaySkip(input) {
    if (!input) return false;
    return !!(input.just?.('Enter') || input.just?.('Escape') || input.just?.('KeyR') || input.just?.('KeyP'));
  }

  replayPlaybackSpeed() {
    return this.replaySlow ? 0.35 : REPLAY_SPEED;
  }

  replayCamLabel() {
    const cam = REPLAY_CAMS.find((item) => item.id === (this.replayCam || 1)) || REPLAY_CAMS[0];
    return `CAM ${cam.id} ${cam.label}`;
  }

  replayVcrLabel() {
    const speed = this.replaySlow ? '0.35x' : `${REPLAY_SPEED.toFixed(2)}x`;
    return `● REPLAY · ${this.replayCamLabel()} · ${speed} · 1-3 CAM · SPACE SLOW-MO`;
  }

  handleReplayControls(input) {
    if (!input) return;
    if (input.just?.('Digit1')) this.replayCam = 1;
    if (input.just?.('Digit2')) this.replayCam = 2;
    if (input.just?.('Digit3')) this.replayCam = 3;
    if (input.just?.('Space')) {
      this.replaySlow = !this.replaySlow;
      const duration = (this.replayFrames?.length || 0) / REPLAY_HZ;
      const remain = Math.max(0.08, duration - (this.replayClock || 0));
      this.phaseT = remain / this.replayPlaybackSpeed() + 0.12;
    }
  }

  replayCamPose() {
    const cam = this.replayCam || 1;
    const g = this.replayGoal || 1;
    const ball = this.ball;
    if (cam === 2) {
      return {
        tx: g * (PITCH.halfL + 7.15),
        ty: 5.4,
        tz: clamp((ball.z || 0) * 0.16, -0.85, 0.85),
        lookX: g * (PITCH.halfL - 2.15),
        lookY: 0.48,
        lookZ: (ball.z || 0) * 0.28,
        fov: 35.6,
      };
    }
    if (cam === 3) {
      const side = (ball.z || 0) >= 0 ? 1 : -1;
      return {
        tx: ball.x - g * 5.4,
        ty: 1.16,
        tz: side * (PITCH.halfW - 2.2),
        lookX: ball.x + g * 1.6,
        lookY: 0.82,
        lookZ: ball.z * 0.72,
        fov: 36.2,
      };
    }
    return {
      tx: ball.x * 0.28,
      ty: 16.6,
      tz: 28.8,
      lookX: ball.x,
      lookY: 1.08,
      lookZ: (ball.z || 0) * 0.22,
      fov: 31.8,
    };
  }

  captureLiveState() {
    return {
      phase: this.phase,
      phaseT: this.phaseT,
      elapsed: this.elapsed,
      half: this.half,
      score: this.score.slice(),
      controlled: this.controlled,
      message: this.message,
      ball: { ...this.ball, owner: this.ball.owner, carrier: this.ball.carrier, lastPlayer: this.ball.lastPlayer },
      players: this.players.map((p) => ({
        x: p.x, z: p.z, facing: p.facing, vx: p.vx, vz: p.vz,
        kickT: p.kickT || 0, tackleT: p.tackleT || 0, slide: !!p.slide,
        diveT: p.diveT || 0, holdT: p.holdT || 0, stamina: p.stamina,
      })),
    };
  }

  restoreLiveState(saved) {
    if (!saved) return;
    this.phase = saved.phase;
    this.phaseT = saved.phaseT;
    this.elapsed = saved.elapsed;
    this.half = saved.half;
    this.score = saved.score.slice();
    this.controlled = saved.controlled;
    this.message = saved.message;
    Object.assign(this.ball, saved.ball);
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      const s = saved.players[i];
      if (!s) continue;
      p.x = s.x;
      p.z = s.z;
      p.facing = s.facing;
      p.vx = s.vx;
      p.vz = s.vz;
      p.kickT = s.kickT;
      p.tackleT = s.tackleT;
      p.slide = s.slide;
      p.diveT = s.diveT;
      p.holdT = s.holdT;
      if (s.stamina != null) p.stamina = s.stamina;
    }
  }

  startInstantReplay() {
    if (this.mode !== 'match') return;
    if (this.phase === 'replay' || this.phase === 'lineup' || this.phase === 'halftime' || this.phase === 'fulltime') return;
    this.instantReplay = true;
    this.replayResume = this.captureLiveState();
    this.replayGoal = this.ball.x >= 0 ? 1 : -1;
    this.goalReplayBuf = null;
    this.startReplay();
  }

  tryPlayNetImpact() {
    if (this.phase !== 'play' || this.ball.owner) return;
    const ball = this.ball;
    const xSign = ball.x >= 0 ? 1 : -1;
    if (Math.abs(ball.x) < PITCH.halfL - 0.04) return;
    if (Math.abs(ball.z) > PITCH.goalW / 2 + 0.18 || ball.y > PITCH.goalH + 0.16) return;
    const goal = this.world.goals[xSign > 0 ? 1 : 0];
    if (!goal) return;
    const backX = xSign * (PITCH.halfL + 2.02);
    const hitBack = xSign > 0 ? ball.x >= backX - 0.18 : ball.x <= backX + 0.18;
    const hitSide = Math.abs(ball.z) > PITCH.goalW / 2 - 0.12 && Math.abs(ball.x) > PITCH.halfL + 0.12;
    if (!hitBack && !hitSide) return;
    impactGoalNet(goal, ball.z, ball.y, Math.min(2.0, 0.72 + ballSpeed(ball) / 12), {
      x: ball.vx, y: ball.vy, z: ball.vz,
    });
    this.netRippleTriggered = true;
  }

  simulateGoalNetBall(dt) {
    const ball = this.ball;
    integrateFreeBall(ball, dt);
    const xSign = ball.x >= 0 ? 1 : -1;
    const goal = this.world.goals[xSign > 0 ? 1 : 0];
    const backX = xSign * (PITCH.halfL + 2.02);
    const inMouth = Math.abs(ball.z) < PITCH.goalW / 2 + 0.12 && ball.y < PITCH.goalH + 0.12;
    if (!inMouth || !goal) {
      ball.vx *= 0.96;
      ball.vz *= 0.96;
      return;
    }
    const hitBack = xSign > 0 ? ball.x >= backX - 0.14 : ball.x <= backX + 0.14;
    if (hitBack) {
      const hitVx = ball.vx;
      const hitVy = ball.vy;
      const hitVz = ball.vz;
      ball.x = backX - xSign * 0.14;
      ball.vx = -xSign * Math.min(3.4, Math.abs(ball.vx) * 0.22);
      ball.vz *= 0.62;
      ball.vy *= 0.4;
      if (!this.goalNetHit) {
        impactGoalNet(goal, ball.z, ball.y, Math.min(2.1, 0.78 + Math.hypot(hitVx, hitVy, hitVz) / 9), {
          x: hitVx, y: hitVy, z: hitVz,
        });
        this.goalNetHit = true;
        this.netRippleTriggered = true;
        this.audio.net?.();
      }
    }
    const sideZ = PITCH.goalW / 2 - 0.08;
    if (Math.abs(ball.z) > sideZ && Math.abs(ball.x) > PITCH.halfL - 0.2) {
      ball.z = Math.sign(ball.z) * sideZ;
      ball.vz *= -0.28;
      impactGoalNet(goal, ball.z, ball.y, 0.86, { x: ball.vx, y: ball.vy, z: ball.vz });
      this.netRippleTriggered = true;
    }
  }

  applyReplayFrame(clock) {
    const frames = this.replayFrames || [];
    if (!frames.length) return;
    const idx = clamp(clock * REPLAY_HZ, 0, frames.length - 1);
    const i0 = Math.floor(idx);
    const i1 = Math.min(frames.length - 1, i0 + 1);
    const t = idx - i0;
    const a = frames[i0];
    const b = frames[i1];
    const lerp = (u, v) => u + (v - u) * t;
    clearOwner(this.ball);
    this.ball.x = lerp(a.ball.x, b.ball.x);
    this.ball.y = lerp(a.ball.y, b.ball.y);
    this.ball.z = lerp(a.ball.z, b.ball.z);
    this.ball.vx = lerp(a.ball.vx, b.ball.vx);
    this.ball.vy = lerp(a.ball.vy, b.ball.vy);
    this.ball.vz = lerp(a.ball.vz, b.ball.vz);
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      const pa = a.players[i];
      const pb = b.players[i];
      if (!pa || !pb) continue;
      p.x = lerp(pa.x, pb.x);
      p.z = lerp(pa.z, pb.z);
      p.vx = lerp(pa.vx, pb.vx);
      p.vz = lerp(pa.vz, pb.vz);
      let df = pb.facing - pa.facing;
      while (df > Math.PI) df -= Math.PI * 2;
      while (df < -Math.PI) df += Math.PI * 2;
      p.facing = pa.facing + df * t;
      p.kickT = lerp(pa.kickT, pb.kickT);
      p.tackleT = lerp(pa.tackleT, pb.tackleT);
      p.slide = t < 0.5 ? pa.slide : pb.slide;
      p.diveT = lerp(pa.diveT, pb.diveT);
      p.diveSide = pa.diveSide;
      p.holdT = lerp(pa.holdT, pb.holdT);
      p.throwT = lerp(pa.throwT || 0, pb.throwT || 0);
      p.headerT = lerp(pa.headerT || 0, pb.headerT || 0);
      p.volleyT = lerp(pa.volleyT || 0, pb.volleyT || 0);
      p.diveHeaderT = lerp(pa.diveHeaderT || 0, pb.diveHeaderT || 0);
      p.bicycleT = lerp(pa.bicycleT || 0, pb.bicycleT || 0);
    }
  }

  startReplay() {
    this.phase = 'replay';
    this.replayLabel = true;
    this.banner = '';
    this.replaySkipLock = 0.28;
    this.replayClock = 0;
    this.replayCam = 1;
    this.replaySlow = false;
    const want = Math.ceil((this.instantReplay ? REPLAY_SECONDS : (this.cpuVsCpu ? 2.05 : REPLAY_PLAYBACK)) * REPLAY_HZ);
    const src = (this.goalReplayBuf && this.goalReplayBuf.length) ? this.goalReplayBuf : this.replayBuf;
    this.replayFrames = src.slice(-want);
    if (!this.replayFrames.length) this.replayFrames = [this.snapshotReplay()];
    this.phaseT = (this.replayFrames.length / REPLAY_HZ) / this.replayPlaybackSpeed() + 0.12;
    if (this.instantReplay) this.replayTelemetry = null;
    else if (!this.replayTelemetry && this.lastGoalTelemetry) this.replayTelemetry = { ...this.lastGoalTelemetry };
    this.applyReplayFrame(0);
  }

  startGoalReel() {
    if (!(this.goalLog || []).length) return false;
    this.goalReel = { active: true, index: 0 };
    this.paused = false;
    this.playGoalReelClip(0);
    return true;
  }

  playGoalReelClip(index) {
    const goal = this.goalLog?.[index];
    if (!goal) {
      this.finishGoalReel();
      return;
    }
    this.goalReel = { active: true, index };
    this.instantReplay = false;
    this.replayResume = null;
    this.goalReplayBuf = (goal.frames || []).slice();
    this.replayGoal = goal.team === 0 ? this.attackDir(0) : this.attackDir(1);
    this.replayTelemetry = goal.telemetry ? { ...goal.telemetry } : (this.lastGoalTelemetry ? { ...this.lastGoalTelemetry } : null);
    this.startReplay();
    this.showBanner(`${goal.minute}  ${goal.number} ${goal.name}${goal.penalty ? ' (P)' : ''}`, 1.1);
  }

  finishGoalReel() {
    this.goalReel = null;
    this.replayLabel = false;
    this.replayFrames = [];
    this.goalReplayBuf = [];
    this.phase = 'fulltime';
    this.banner = '';
    this.callout = '';
  }

  finishReplay() {
    this.replayLabel = false;
    this.replayFrames = [];
    if (this.goalReel?.active) {
      const next = (this.goalReel.index || 0) + 1;
      if (next < (this.goalLog || []).length) this.playGoalReelClip(next);
      else this.finishGoalReel();
      return;
    }
    if (this.instantReplay) {
      this.instantReplay = false;
      this.restoreLiveState(this.replayResume);
      this.replayResume = null;
      return;
    }
    this.replayBuf = [];
    this.goalReplayBuf = [];
    if (this.shootout?.active) {
      this.advanceShootout();
      return;
    }
    if (this.training) {
      this.resetTraining();
      return;
    }
    const conceding = this.scoreFlashTeam === 0 ? 1 : 0;
    this.setupKickoff(conceding);
    this.audio.whistle(false);
  }

  setPieceRatings(p) {
    const stats = this.teamStats(p) || {};
    const wide = p.pos === 'LM' || p.pos === 'RM' || p.pos === 'LW' || p.pos === 'RW' || p.slot === 7 || p.slot === 8;
    const pwr = clamp(Math.round((stats.att || 7) * 0.72 + (p.slot === 9 ? 2.5 : p.role === 'fwd' ? 1.9 : 1.15)), 5, 10);
    const curl = clamp(Math.round((stats.tec || stats.mid || 7) * 0.7 + (wide ? 2.7 : p.slot === 9 ? 2.15 : 1.2)), 5, 10);
    return { pwr, curl };
  }

  setPieceSpecialists(team) {
    return this.players
      .filter((p) => p.team === team && p.role !== 'gk' && this.isOnPitch(p))
      .map((p) => {
        const ratings = this.setPieceRatings(p);
        const score = ratings.pwr * 1.05 + ratings.curl * 1.15 + (p.slot === 9 ? 1.4 : 0) + (p.role === 'fwd' ? 0.4 : 0);
        return { p, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((row) => row.p);
  }

  canSwitchSetPieceTaker() {
    if (this.phase !== 'restart' || !this.ball.owner) return false;
    if (!this.isHumanTeam(this.ball.owner.team)) return false;
    return this.message === 'FREE KICK' || this.message === 'INDIRECT FREE KICK' || this.message === 'CORNER KICK';
  }

  placeSetPieceTaker(taker) {
    if (!taker) return;
    if (this.message === 'CORNER KICK' && this.cornerSide) {
      const xSide = this.cornerSide.x;
      const zSide = this.cornerSide.z;
      taker.x = xSide * (PITCH.halfL + 0.78);
      taker.z = zSide * (PITCH.halfW + 0.52);
      taker.facing = Math.atan2(-zSide * 8.4, -xSide * 16);
    } else {
      const goalX = this.oppGoalX(taker.team);
      taker.facing = Math.atan2(-taker.z * 0.18, goalX - taker.x);
    }
    taker.vx = 0;
    taker.vz = 0;
    this.giveBall(taker);
    this.setControlled(taker.team, taker.id);
    taker.possessT = 0;
  }

  cycleSetPieceTaker() {
    if (!this.canSwitchSetPieceTaker()) return false;
    const team = this.ball.owner.team;
    const specialists = this.setPieceSpecialists(team);
    if (specialists.length < 2) return false;
    const current = this.ball.owner;
    let idx = specialists.findIndex((p) => p.id === current.id);
    idx = (idx + 1) % specialists.length;
    const next = specialists[idx];
    if (!next || next.id === current.id) return false;
    const spotX = this.message === 'CORNER KICK' && this.cornerBall ? current.x : current.x;
    const spotZ = current.z;
    current.x = clamp(spotX - this.attackDir(team) * 3.4, -PITCH.halfL + 1.6, PITCH.halfL - 1.6);
    current.z = clamp(spotZ + (spotZ >= 0 ? -2.4 : 2.4), -PITCH.halfW + 1.6, PITCH.halfW - 1.6);
    current.vx = 0;
    current.vz = 0;
    if (this.message !== 'CORNER KICK') {
      next.x = spotX;
      next.z = spotZ;
    }
    this.setPieceTakerIndex = idx;
    this.placeSetPieceTaker(next);
    this.showBanner(`${next.number} ${next.name}`, 0.7);
    return true;
  }

  awardFreeKick(team, x, z) {
    const nearest = this.nearestRestartTaker(team, x, z);
    const specialists = this.setPieceSpecialists(team);
    const taker = specialists[0] || nearest;
    if (nearest && taker && nearest !== taker) {
      nearest.x = clamp(x - this.attackDir(team) * 3.2, -PITCH.halfL + 2, PITCH.halfL - 2);
      nearest.z = clamp(z + 2.2, -PITCH.halfW + 2, PITCH.halfW - 2);
    }
    taker.x = clamp(x, -PITCH.halfL + 2, PITCH.halfL - 2);
    taker.z = clamp(z, -PITCH.halfW + 2, PITCH.halfW - 2);
    const goalX = this.oppGoalX(team);
    taker.facing = Math.atan2(-taker.z * 0.18, goalX - taker.x);
    this.giveBall(taker);
    this.phase = 'restart';
    this.message = 'FREE KICK';
    this.setPieceT = 0;
    this.setPieceTeam = team;
    this.setPieceTakerIndex = 0;
    this.indirectFk = false;
    this.fkCurl = 0;
    this.clearOffside();
    this.freeKickDist = Math.round(Math.abs(goalX - taker.x));
    this.fkDip = 0;
    this.quickFk = this.freeKickDist > 35;
    this.directFkCam = !this.quickFk && this.freeKickDist <= 34 && Math.abs(taker.z) < 24;
    this.phaseT = this.quickFk ? 0.18 : 1.15;
    if (this.quickFk) this.wallPlayers = [];
    else this.placeFreeKickWall(team, taker);
    this.showBanner(this.quickFk ? `QUICK FREE KICK   ${this.freeKickDist}M` : `FREE KICK   ${this.freeKickDist}M`, 1.1);
    this.audio.whistle(false);
    taker.possessT = 0;
    if (this.isHumanTeam(team)) this.setControlled(team, taker.id);
    this.placeFkFoam();
  }

  placeFreeKickWall(attacking, taker) {
    const goalX = this.oppGoalX(attacking);
    const dx = goalX - taker.x;
    const dz = 0 - taker.z;
    const dist = len(dx, dz) || 1;
    const nx = dx / dist;
    const nz = dz / dist;
    const wallDist = Math.min(9.15, Math.max(6.4, dist - 4.2));
    const cx = taker.x + nx * wallDist;
    const cz = taker.z + nz * wallDist;
    const px = -nz;
    const pz = nx;
    const defenders = this.players
      .filter((p) => p.team !== attacking && p.role !== 'gk' && this.isOnPitch(p))
      .sort((a, b) => (a.role === 'def' ? 0 : 1) - (b.role === 'def' ? 0 : 1));
    const wallCount = dist < 28 ? 4 : 3;
    this.wallPlayers = [];
    for (let i = 0; i < wallCount; i++) {
      const p = defenders[i];
      if (!p) break;
      const offset = (i - (wallCount - 1) / 2) * 0.72;
      p.x = clamp(cx + px * offset, -PITCH.halfL + 1.4, PITCH.halfL - 1.4);
      p.z = clamp(cz + pz * offset, -PITCH.halfW + 1.4, PITCH.halfW - 1.4);
      p.vx = 0;
      p.vz = 0;
      p.facing = Math.atan2(taker.z - p.z, taker.x - p.x);
      p.wallHoldT = 0;
      p.wallJumpT = 0;
      this.wallPlayers.push(p);
    }
    const attackers = this.players.filter((p) => p.team === attacking && p.role !== 'gk' && p !== taker && this.isOnPitch(p));
    attackers.slice(0, 4).forEach((p, i) => {
      p.x = clamp(goalX - Math.sign(goalX) * (7.2 + i * 1.6), -PITCH.halfL + 2, PITCH.halfL - 2);
      p.z = clamp((i - 1.5) * 3.4, -16, 16);
      p.vx = 0;
      p.vz = 0;
      p.facing = Math.atan2(-p.z, goalX - p.x);
    });
    const gk = this.players.find((p) => p.team !== attacking && p.role === 'gk');
    if (gk) {
      gk.x = goalX - Math.sign(goalX) * 1.2;
      gk.z = clamp(taker.z * 0.12, -2.2, 2.2);
      gk.facing = Math.sign(goalX) > 0 ? Math.PI : 0;
      gk.vx = 0;
      gk.vz = 0;
    }
  }

  jumpWall() {
    this.wallJumpT = 0.58;
    this.wallJumpPillT = 0.85;
    for (const p of this.wallPlayers || []) {
      p.wallJumpT = 0.58;
      p.wallHoldT = 0.62;
      p.diveT = 0.48;
    }
  }

  beginRestart(message, banner, hold = 1.35) {
    this.phase = 'restart';
    this.phaseT = hold;
    this.setPieceT = 0;
    this.message = message;
    this.setPieceTeam = this.ball.owner ? this.ball.owner.team : 0;
    this.clearOffside();
    this.passInFlight = null;
    this.offsideKickExempt = offsideRestartExempt(message);
    this.clearCharges();
    this.showBanner(banner, 1.15);
    this.audio.whistle(false);
    if (this.ball.owner) this.ball.owner.possessT = 0;
  }

  throwIn(side) {
    const last = this.ball.lastTeam === 1 ? 1 : 0;
    const team = last === 0 ? 1 : 0;
    const spotX = clamp(this.ball.x, -PITCH.halfL + 1, PITCH.halfL - 1);
    const taker = this.nearestRestartTaker(team, spotX, side * (PITCH.halfW - 0.4));
    taker.x = spotX;
    taker.z = side * (PITCH.halfW + 0.42);
    taker.facing = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    taker.vx = 0;
    taker.vz = 0;
    taker.throwT = 0;
    this.throwLong = false;
    this.ball.x = spotX;
    this.ball.z = side * PITCH.halfW;
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
    this.giveBall(taker);
    const mate = this.teammates(taker)
      .filter((p) => p !== taker && p.role !== 'gk')
      .sort((a, b) => len(a.x - taker.x, a.z - taker.z) - len(b.x - taker.x, b.z - taker.z))[0];
    this.throwMate = mate || null;
    if (mate) {
      mate.x = clamp(spotX + 4.2, -PITCH.halfL + 2, PITCH.halfL - 2);
      mate.z = side * (PITCH.halfW - 5.1);
      mate.vx = 0;
      mate.vz = -side * 1.6;
      mate.facing = Math.atan2(taker.z - mate.z, taker.x - mate.x);
      mate.runT = 1.8;
    }
    this.beginRestart('THROW IN', 'THROW IN', 1.45);
  }

  packCornerBox(attacking, xSide, zSide) {
    const goalX = xSide * PITCH.halfL;
    const inward = -xSide;
    const attackZones = [
      { x: goalX + inward * 6.1, z: zSide * 3.5 },
      { x: goalX + inward * 11.0, z: 0.15 },
      { x: goalX + inward * 6.4, z: -zSide * 4.4 },
      { x: goalX + inward * 16.1, z: zSide * 1.8 },
      { x: goalX + inward * 13.6, z: -zSide * 8.2 },
    ];
    const defendZones = [
      { x: goalX + inward * 4.5, z: zSide * 2.5 },
      { x: goalX + inward * 5.1, z: -zSide * 3.3 },
      { x: goalX + inward * 9.3, z: 0.2 },
      { x: goalX + inward * 10.6, z: zSide * 5.8 },
      { x: goalX + inward * 14.4, z: -zSide * 1.2 },
      { x: goalX + inward * 15.6, z: zSide * 8.4 },
    ];
    const attackers = this.players.filter((p) => p.team === attacking && p.role !== 'gk' && p !== this.ball.owner && this.isOnPitch(p));
    const defenders = this.players.filter((p) => p.team !== attacking && p.role !== 'gk' && this.isOnPitch(p));
    attackers.sort((a, b) => (a.role === 'fwd' ? 0 : 1) - (b.role === 'fwd' ? 0 : 1));
    defenders.sort((a, b) => (a.role === 'def' ? 0 : 1) - (b.role === 'def' ? 0 : 1));
    if ((this.mentality[attacking] ?? 2) >= 4 && this.lateMatch()) {
      const cb = this.tallestCenterBack(attacking);
      if (cb && cb !== this.ball.owner) {
        cb.x = clamp(goalX + inward * 8.6, -PITCH.halfL + 1.4, PITCH.halfL - 1.4);
        cb.z = clamp(zSide * 1.4, -PITCH.halfW + 1.4, PITCH.halfW - 1.4);
        cb.vx = 0;
        cb.vz = 0;
        cb.facing = Math.atan2(-cb.z, goalX - cb.x);
      }
    }
    attackZones.forEach((spot, i) => {
      const p = attackers[i];
      if (!p) return;
      p.x = clamp(spot.x, -PITCH.halfL + 1.4, PITCH.halfL - 1.4);
      p.z = clamp(spot.z, -PITCH.halfW + 1.4, PITCH.halfW - 1.4);
      p.vx = 0;
      p.vz = 0;
      p.facing = Math.atan2(zSide * 0.2 - p.z, goalX - p.x);
    });
    defendZones.forEach((spot, i) => {
      const p = defenders[i];
      if (!p) return;
      p.x = clamp(spot.x, -PITCH.halfL + 1.4, PITCH.halfL - 1.4);
      p.z = clamp(spot.z, -PITCH.halfW + 1.4, PITCH.halfW - 1.4);
      p.vx = 0;
      p.vz = 0;
      p.facing = Math.atan2(-spot.z, -inward);
    });
    const gk = this.players.find((p) => p.team !== attacking && p.role === 'gk');
    if (gk) {
      gk.x = goalX + inward * 1.15;
      gk.z = zSide * 0.35;
      gk.facing = inward > 0 ? 0 : Math.PI;
      gk.vx = 0;
      gk.vz = 0;
    }
    if (this.keeperUp && this.keeperUp.team === attacking && !this.keeperUp.returning) {
      const upGk = this.players.find((p) => p.team === attacking && p.role === 'gk' && this.isOnPitch(p));
      if (upGk) {
        upGk.x = clamp(goalX + inward * 8.8, -PITCH.halfL + 1.4, PITCH.halfL - 1.4);
        upGk.z = clamp(-zSide * 1.1, -PITCH.halfW + 1.4, PITCH.halfW - 1.4);
        upGk.vx = 0;
        upGk.vz = 0;
        upGk.facing = Math.atan2(-upGk.z, goalX - upGk.x);
      }
    }
  }

  corner(xSide, zSide) {
    const attacking = xSide > 0 ? ((this.half % 2) === 1 ? 0 : 1) : ((this.half % 2) === 1 ? 1 : 0);
    const taker = this.players.find((p) => p.team === attacking && p.pos === 'LM' && this.isOnPitch(p))
      || this.players.find((p) => p.team === attacking && p.role === 'mid' && this.isOnPitch(p))
      || this.players.find((p) => p.team === attacking && p.role !== 'gk' && this.isOnPitch(p));
    taker.x = xSide * (PITCH.halfL + 0.78);
    taker.z = zSide * (PITCH.halfW + 0.52);
    taker.facing = Math.atan2(-zSide * 8.4, -xSide * 16);
    taker.vx = 0;
    taker.vz = 0;
    this.cornerBall = {
      x: xSide * (PITCH.halfL - 0.22),
      z: zSide * (PITCH.halfW - 0.22),
    };
    this.cornerAim = taker.facing;
    this.cornerSide = { x: xSide, z: zSide };
    this.cornerCurl = 0;
    this.cornerZone = 'spot';
    this.shortCornerMate = null;
    this.giveBall(taker);
    this.stats[attacking].corners += 1;
    this.beginKeeperUp(attacking);
    this.packCornerBox(attacking, xSide, zSide);
    this.beginRestart('CORNER KICK', 'CORNER KICK', 1.5);
    if (this.keeperUp && this.keeperUp.team === attacking) {
      this.showBanner('KEEPER COMES UP!', 1.45);
      this.showCallout('KEEPER COMES UP!', 1.55);
    }
    const specialists = this.setPieceSpecialists(attacking);
    const specialist = specialists[0];
    if (specialist && specialist !== taker) {
      taker.x = clamp(specialist.x, -PITCH.halfL + 1.6, PITCH.halfL - 1.6);
      taker.z = clamp(specialist.z, -PITCH.halfW + 1.6, PITCH.halfW - 1.6);
      this.placeSetPieceTaker(specialist);
    } else if (this.isHumanTeam(attacking)) {
      this.setControlled(attacking, taker.id);
    }
    this.setPieceTakerIndex = 0;
  }

  goalKick(team) {
    const gk = this.players.find((p) => p.team === team && p.role === 'gk' && this.isOnPitch(p));
    if (!gk) return;
    gk.x = this.ownGoalX(team) + this.attackDir(team) * 5.5;
    gk.z = 0;
    gk.facing = this.attackDir(team) > 0 ? 0 : Math.PI;
    gk.vx = 0;
    gk.vz = 0;
    gk.holdT = 0;
    gk._held = false;
    this.giveBall(gk);
    if (this.isHumanTeam(team)) {
      this.beginKeeperHold(gk);
      this.phase = 'play';
      this.message = '';
      this.setControlled(team, gk.id);
      this.showBanner('GOAL KICK', 1.2);
      this.audio.whistle(false);
      return;
    }
    this.beginRestart('GOAL KICK', 'GOAL KICK', 1.45);
  }

  updateSetPiece(dt, buttonsIn, input, buttonsP2 = null) {
    const taker = this.ball.owner;
    if (!taker) {
      if (this.phaseT <= 0) this.phase = 'play';
      return;
    }
    const human = this.isHumanTeam(taker.team);
    const useP2 = this.versus && taker.team === 1;
    const buttons = useP2 ? (buttonsP2 || buttonsIn) : buttonsIn;
    const pad = useP2 && input?.p2 ? input.p2() : input;
    if (human && this.message === 'PENALTY KICK') {
      const axis = pad?.axis?.() || { x: 0, z: 0, mag: 0 };
      if (axis.mag > 0.18) {
        this.penaltyAim = clamp((this.penaltyAim || 0) + axis.z * dt * 1.55, -1, 1);
        if (Math.abs(axis.x) > 0.35) this.penaltyAim = clamp(this.penaltyAim + Math.sign(axis.x) * dt * 0.35, -1, 1);
      }
      taker.facing = Math.atan2((this.penaltyAim || 0) * 2.4, this.oppGoalX(taker.team) - taker.x);
      const closeHeld = useP2 ? !!pad?.closeControl?.() : !!input?.closeControl?.();
      if (closeHeld && (buttons.shootPressed || buttons.shootReleased)) {
        this.takePanenka(taker);
        return;
      }
    }
    const freeKick = this.message === 'FREE KICK' || this.message === 'INDIRECT FREE KICK';
    if (human && (this.message === 'CORNER KICK' || this.message === 'THROW IN' || freeKick)) {
      const axis = pad?.axis?.() || { x: 0, z: 0, mag: 0 };
      if (freeKick) {
        const lat = -Math.sin(taker.facing) * axis.x + Math.cos(taker.facing) * axis.z;
        if (this.lobCharging || buttons.shootHeld || buttons.lobHeld) {
          this.fkCurl = clamp((this.fkCurl || 0) + lat * dt * 1.9, -1, 1);
          this.fkDip = clamp((this.fkDip || 0) + (-axis.z) * dt * 1.75, -1, 1);
        } else if (axis.mag > 0.22) {
          taker.facing = Math.atan2(axis.z, axis.x);
        }
      } else if (this.message === 'CORNER KICK') {
        const charging = this.lobCharging || buttons.shootHeld || buttons.lobHeld;
        const lat = -Math.sin(taker.facing) * axis.x + Math.cos(taker.facing) * axis.z;
        if (buttons.skill) this.cycleCornerTactic(taker);
        if (charging && Math.abs(lat) > 0.18) {
          this.cornerCurl = clamp((this.cornerCurl || 0) + lat * dt * 1.55, -1, 1);
        } else if (axis.mag > 0.22) {
          taker.facing = Math.atan2(axis.z, axis.x);
        }
      } else if (axis.mag > 0.22) {
        taker.facing = Math.atan2(axis.z, axis.x);
      }
    }
    if (human) {
      if (this.message === 'THROW IN') {
        if (buttons.lob || buttons.lobReleased) {
          this.throwLong = true;
          this.takeSetPiece(taker, 0.88);
          return;
        }
        if (buttons.pass || buttons.passReleased) {
          this.throwLong = false;
          this.takeSetPiece(taker, 0.42);
          return;
        }
      }
      if (this.message === 'PENALTY KICK' || this.message === 'CORNER KICK' || this.message === 'GOAL KICK' || freeKick) {
        if (buttons.lob || buttons.shootPressed) {
          this.lobCharging = true;
          this.lobCharge = Math.max(this.lobCharge, 0.16);
        }
        if (this.lobCharging && (buttons.lobHeld || buttons.shootHeld)) {
          this.lobCharge = Math.min(1, this.lobCharge + dt * this.chargeRate());
        }
        if ((this.lobCharging && (buttons.lobReleased || buttons.shootReleased)) || (this.message !== 'PENALTY KICK' && buttons.pass)) {
          if (this.message === 'CORNER KICK' && this.cornerZone === 'short' && buttons.pass) {
            this.takeShortCorner(taker);
            return;
          }
          this.takeSetPiece(taker, buttons.pass ? (this.quickFk ? 0.46 : 0.4) : Math.max(0.45, this.lobCharge));
          return;
        }
      } else if (buttons.pass || buttons.shootReleased) {
        this.takeSetPiece(taker, 0.5);
        return;
      }
    }
    const setPieceWait = this.message === 'CORNER KICK' || this.message === 'THROW IN' ? 1.25 : 1.05;
    const aiReady = !human && this.setPieceT >= (this.message === 'PENALTY KICK' ? 1.15 : setPieceWait);
    const humanHold = this.message === 'CORNER KICK' || this.message === 'THROW IN' ? 5.6 : 3.4;
    const humanTimeout = human && this.setPieceT >= (this.message === 'PENALTY KICK' ? 4.2 : humanHold);
    if (aiReady || humanTimeout || this.phaseT <= -0.2) {
      if (this.message === 'PENALTY KICK' && !human) {
        this.penaltyAim = (Math.random() * 1.6) - 0.8;
      }
      if (!human && this.message === 'CORNER KICK') this.aimAiCorner(taker);
      if (!human && this.message === 'THROW IN') this.aimAiThrow(taker);
      this.takeSetPiece(taker, this.message === 'CORNER KICK' || this.message === 'PENALTY KICK' ? 0.72 : 0.55);
    }
  }

  jostleCornerBox() {
    if (!this.cornerSide) return;
    const t = this.time || 0;
    for (const p of this.players) {
      if (p.role === 'gk' || p === this.ball.owner) continue;
      if (Math.abs(p.x) < 30 || Math.abs(p.z) > 22) continue;
      p.x += Math.sin(t * 2.4 + p.slot) * 0.012;
      p.z += Math.cos(t * 2.1 + p.slot * 0.7) * 0.014;
    }
  }

  aimAiCorner(taker) {
    const goalX = this.oppGoalX(taker.team);
    const box = this.teammates(taker)
      .filter((p) => p.role !== 'gk' && Math.abs(goalX - p.x) < 16)
      .sort((a, b) => (a.role === 'fwd' ? 0 : 1) - (b.role === 'fwd' ? 0 : 1));
    const target = box[0] || { x: goalX - this.attackDir(taker.team) * 8.4, z: 0 };
    taker.facing = Math.atan2(target.z - taker.z, target.x - taker.x);
    const side = this.cornerSide || { x: Math.sign(taker.x) || 1, z: Math.sign(taker.z) || 1 };
    this.cornerCurl = 0;
  }

  aimAiThrow(taker) {
    const mate = this.throwMate
      || this.teammates(taker).find((p) => p !== taker && p.role !== 'gk');
    if (mate) taker.facing = Math.atan2(mate.z - taker.z, mate.x - taker.x);
    this.throwLong = mate ? len(mate.x - taker.x, mate.z - taker.z) > 12 : false;
  }

  takeSetPiece(taker, power = 0.55) {
    if (!taker) {
      this.phase = 'play';
      return;
    }
    const axis = { x: Math.cos(taker.facing), z: Math.sin(taker.facing), mag: 1 };
    this.phase = 'play';
    this.clearCharges();
    this.boundGraceT = 0.42;
    const restartMsg = this.message;
    if (restartMsg === 'FREE KICK' || restartMsg === 'INDIRECT FREE KICK') this.beginFkFoamFade();
    if (this.message === 'THROW IN') {
      const long = !!this.throwLong || power > 0.7;
      const mate = this.pickTarget(taker, axis, long, long ? 0.7 : 0.38)
        || this.throwMate
        || this.teammates(taker).find((p) => p !== taker && p.role !== 'gk');
      if (mate) {
        const blend = long ? 0.42 : 0.62;
        axis.x = axis.x * (1 - blend) + (mate.x - taker.x) * blend;
        axis.z = axis.z * (1 - blend) + (mate.z - taker.z) * blend;
        axis.mag = 1;
      }
      const mag = Math.hypot(axis.x, axis.z) || 1;
      taker.facing = Math.atan2(axis.z, axis.x);
      taker.throwT = long ? 0.46 : 0.38;
      this.throwSwingT = taker.throwT;
      const speed = long ? 16.4 : 10.6;
      const vy = long ? 5.8 : 3.15;
      this.lastPasser = taker;
      this.passInFlight = taker.team;
      this.releaseBall(taker, (axis.x / mag) * speed, vy, (axis.z / mag) * speed);
      this.ball.x = clamp(this.ball.x, -PITCH.halfL + 0.4, PITCH.halfL - 0.4);
      this.ball.z = clamp(this.ball.z, -PITCH.halfW + 0.35, PITCH.halfW - 0.35);
      this.ball.y = 1.92;
      this.stats[taker.team].passes += 1;
      this.audio.kick(long ? 0.38 : 0.24, long ? 'loft' : 'pass');
      this.throwMate = null;
      this.throwLong = false;
      return;
    }
    if (this.message === 'CORNER KICK') {
      this.takeCornerKick(taker, power);
      return;
    }
    if (this.message === 'GOAL KICK') {
      axis.x = this.attackDir(taker.team);
      axis.z = (Math.random() - 0.5) * 0.4;
      axis.mag = 1;
      this.lobPass(taker, axis, taker.team === 1, 0.78);
      return;
    }
    if (this.message === 'FREE KICK' || this.message === 'INDIRECT FREE KICK') {
      this.takeFreeKick(taker, power);
      return;
    }
    if (this.message === 'PENALTY KICK') {
      this.takePenalty(taker, power);
      return;
    }
    this.groundPass(taker, axis, 7, taker.team === 1, power);
  }

  cornerZoneLabel() {
    if (this.cornerZone === 'short') return 'SHORT CORNER';
    if (this.cornerZone === 'near') return 'NEAR POST';
    if (this.cornerZone === 'far') return 'FAR POST';
    return 'PENALTY SPOT';
  }

  cornerTargetSpot(taker) {
    const side = this.cornerSide || { x: Math.sign(taker?.x) || 1, z: Math.sign(taker?.z) || 1 };
    const goalX = side.x * PITCH.halfL;
    const inward = -side.x;
    if (this.cornerZone === 'near') return { x: goalX + inward * 5.4, z: side.z * 3.15 };
    if (this.cornerZone === 'far') return { x: goalX + inward * 6.2, z: -side.z * 3.55 };
    if (this.cornerZone === 'short' && this.shortCornerMate) return { x: this.shortCornerMate.x, z: this.shortCornerMate.z };
    return { x: goalX + inward * 11.0, z: 0.12 };
  }

  cycleCornerTactic(taker) {
    const order = ['spot', 'short', 'near', 'far'];
    const idx = Math.max(0, order.indexOf(this.cornerZone || 'spot'));
    this.cornerZone = order[(idx + 1) % order.length];
    if (this.cornerZone === 'short') this.callShortCorner(taker);
    else this.shortCornerMate = this.shortCornerMate;
    this.showBanner(this.cornerZoneLabel(), 0.7);
  }

  callShortCorner(taker) {
    const side = this.cornerSide || { x: Math.sign(taker.x) || 1, z: Math.sign(taker.z) || 1 };
    const mate = this.teammates(taker)
      .filter((p) => p !== taker && p.role !== 'gk' && this.isOnPitch(p))
      .sort((a, b) => len(a.x - taker.x, a.z - taker.z) - len(b.x - taker.x, b.z - taker.z))[0];
    if (!mate) return;
    mate.x = clamp(side.x * (PITCH.halfL - 8.4), -PITCH.halfL + 2, PITCH.halfL - 2);
    mate.z = clamp(side.z * (PITCH.halfW - 7.6), -PITCH.halfW + 2, PITCH.halfW - 2);
    mate.vx = 0;
    mate.vz = 0;
    mate.facing = Math.atan2(taker.z - mate.z, taker.x - mate.x);
    mate.runT = 1.6;
    this.shortCornerMate = mate;
  }

  takeShortCorner(taker) {
    const mate = this.shortCornerMate;
    this.phase = 'play';
    this.clearCharges();
    this.boundGraceT = 0.42;
    this.cornerBall = null;
    if (!mate) {
      this.takeCornerKick(taker, 0.42);
      return;
    }
    const dx = mate.x - taker.x;
    const dz = mate.z - taker.z;
    const dist = len(dx, dz) || 1;
    taker.facing = Math.atan2(dz, dx);
    this.lastPasser = taker;
    this.passInFlight = taker.team;
    this.releaseBall(taker, (dx / dist) * 11.4, 0.18, (dz / dist) * 11.4);
    this.stats[taker.team].passes += 1;
    this.audio.kick(0.28, 'pass');
    this.showBanner('SHORT CORNER', 0.7);
    this.shortCornerMate = null;
    this.cornerZone = 'spot';
  }

  takeCornerKick(taker, power = 0.7) {
    const goalX = this.oppGoalX(taker.team);
    const dir = this.attackDir(taker.team);
    const ratings = this.setPieceRatings(taker);
    const used = clamp(power * (0.86 + ratings.pwr * 0.02), 0.42, 1);
    let tx = taker.x + Math.cos(taker.facing) * (14 + used * 10);
    let tz = taker.z + Math.sin(taker.facing) * (14 + used * 10);
    const target = this.pickTarget(taker, { x: Math.cos(taker.facing), z: Math.sin(taker.facing), mag: 1 }, true, used);
    const aimZ = Math.sin(taker.facing);
    const zone = this.cornerTargetSpot(taker);
    tx = zone.x;
    tz = zone.z;
    if (this.cornerZone === 'spot' || !this.cornerZone) {
      tx = goalX - dir * (7.6 + used * 2.4);
      tz = clamp(aimZ * 8.5, -7.2, 7.2);
      if (target && Math.abs(target.z) < 12) tz = tz * 0.45 + target.z * 0.55;
    }
    if (taker.team === 1) {
      tx += (Math.random() - 0.5) * 1.6;
      tz += (Math.random() - 0.5) * 1.6;
    }
    tz = clamp(tz, -8.2, 8.2);
    const dx = tx - taker.x;
    const dz = tz - taker.z;
    const dist = len(dx, dz) || 1;
    const speed = clamp(11.2 + dist * 0.2 + used * 3.4, 13, 19.5) * (taker.formMul || 1);
    const vy = clamp(5.2 + used * 1.35, 5.6, 7.8);
    taker.facing = Math.atan2(dz, dx);
    this.cornerBall = null;
    this.lastPasser = taker;
    this.passInFlight = taker.team;
    const swing = Math.abs(this.cornerCurl || 0) > 0.08
      ? this.cornerCurl
      : (this.cornerSide?.z || 1) * (taker.team === 0 ? -0.82 : 0.82);
    this._releaseCurl = swing * 8.6;
    this._releaseBackspin = 5.2;
    this.releaseBall(taker, (dx / dist) * speed, vy, (dz / dist) * speed);
    this.ball.setPieceSwing = true;
    this.ball.x = clamp(this.ball.x, -PITCH.halfL + 0.45, PITCH.halfL - 0.45);
    this.ball.z = clamp(this.ball.z, -PITCH.halfW + 0.45, PITCH.halfW - 0.45);
    this.ball.y = 0.28;
    this.cornerFlight = {
      x: this.ball.x,
      z: this.ball.z,
      hx: dx / dist,
      hz: dz / dist,
    };
    this.stats[taker.team].passes += 1;
    this.audio.kick(0.46 + used * 0.28, 'loft');
    this.crowdCheer(0.42);
    this.ball.curl *= 0.78 + ratings.curl * 0.032;
    this.cornerZone = 'spot';
    this.shortCornerMate = null;
    if (this.cornerRing) this.cornerRing.visible = false;
  }

  takeFreeKick(taker, power = 0.62) {
    const goalX = this.oppGoalX(taker.team);
    const dist = Math.abs(goalX - taker.x);
    const defending = taker.team === 0 ? 1 : 0;
    if (!this.isHumanTeam(defending) || this.wallJumpArmed) this.jumpWall();
    this.wallJumpArmed = false;
    const ratings = this.setPieceRatings(taker);
    const pwrMul = 0.86 + ratings.pwr * 0.02;
    const curlMul = 0.78 + ratings.curl * 0.032;
    if (this.indirectFk) {
      const axis = { x: Math.cos(taker.facing), z: Math.sin(taker.facing), mag: 1 };
      this.groundPass(taker, axis, this.teamStats(taker).mid, taker.team === 1, Math.max(0.42, power));
      this.indirectFk = false;
      this.quickFk = false;
      return;
    }
    if (this.quickFk || dist > 35) {
      const axis = { x: Math.cos(taker.facing), z: Math.sin(taker.facing), mag: 1 };
      this.groundPass(taker, axis, this.teamStats(taker).mid, taker.team === 1, Math.max(0.42, power * pwrMul));
      this.quickFk = false;
      this.directFkCam = false;
      this.showBanner('QUICK FREE KICK', 0.7);
      return;
    }
    if (dist < 34 && Math.abs(taker.z) < 24) {
      const finesse = Math.abs(this.fkCurl || 0) > 0.12 || taker.team === 1;
      this.shoot(taker, Math.max(0.52, power * pwrMul), this.teamStats(taker).att, taker.team === 1, finesse);
      const attack = Math.sign(goalX) || 1;
      const curlAmt = taker.team === 1
        ? (this.fkCurl || (taker.z >= 0 ? -0.55 : 0.55))
        : (this.fkCurl || 0);
      const dip = this.fkDip || 0;
      this.ball.curl = curlAmt * attack * 7.4 * curlMul;
      this.ball.setPieceSwing = true;
      setBallAngular(this.ball, dip > 0.08 ? -10 - dip * 8 : dip < -0.08 ? 14 + Math.abs(dip) * 6 : 6.4, curlAmt * attack * 9.4 * curlMul);
      if (dip > 0.08) this.ball.vy *= 0.62 - dip * 0.12;
      else if (dip < -0.08) this.ball.vy += 2.1 + Math.abs(dip) * 1.6;
      this.fkCurl = 0;
      this.fkDip = 0;
      this.directFkCam = false;
      this.quickFk = false;
      return;
    }
    const axis = { x: Math.cos(taker.facing), z: Math.sin(taker.facing), mag: 1 };
    this.lobPass(taker, axis, taker.team === 1, Math.max(0.55, power * pwrMul));
    this.quickFk = false;
  }

  nearestRestartTaker(team, x, z) {
    return this.players
      .filter((p) => p.team === team && p.role !== 'gk' && this.isOnPitch(p))
      .sort((a, b) => len(a.x - x, a.z - z) - len(b.x - x, b.z - z))[0];
  }

  updatePossessionStats() {
    if (this.ball.owner) this.stats[this.ball.owner.team].poss += 1;
    else if (this.ball.lastTeam === 0 || this.ball.lastTeam === 1) this.stats[this.ball.lastTeam].poss += 0.35;
  }

  updateReferee(dt) {
    if (!this.ref) return;
    const tx = this.ball.x - Math.sign(this.ball.x || 1) * 6;
    const tz = this.ball.z + (this.ball.z >= 0 ? -7 : 7);
    const dx = tx - this.ref.x;
    const dz = tz - this.ref.z;
    const dist = len(dx, dz) || 1;
    const speed = dist > 8 ? 7.2 : 4.6;
    if (dist > 0.6) {
      this.ref.x += (dx / dist) * speed * dt;
      this.ref.z += (dz / dist) * speed * dt;
      this.ref.facing = Math.atan2(dz, dx);
      this.ref.vx = (dx / dist) * speed;
      this.ref.vz = (dz / dist) * speed;
    } else {
      this.ref.vx = 0;
      this.ref.vz = 0;
    }
    this.ref.x = clamp(this.ref.x, -PITCH.halfL + 2, PITCH.halfL - 2);
    this.ref.z = clamp(this.ref.z, -PITCH.halfW + 2, PITCH.halfW - 2);
  }

  updateLinesmen(dt) {
    if (!this.linesmen?.length) return;
    const signal = this.linesmanSignal();
    for (const ar of this.linesmen) {
      const defendTeam = ar.half > 0
        ? (this.attackDir(0) > 0 ? 1 : 0)
        : (this.attackDir(0) > 0 ? 0 : 1);
      const opponents = this.players.filter((p) => p.team === defendTeam && this.isOnPitch(p));
      const lineX = secondLastLineX(opponents, this.attackDir(defendTeam === 0 ? 1 : 0));
      const trackX = clamp(
        Math.abs(this.ball.x - lineX) < 18 ? lineX : this.ball.x,
        ar.half < 0 ? -PITCH.halfL + 1.2 : 0.6,
        ar.half < 0 ? -0.6 : PITCH.halfL - 1.2,
      );
      const dx = trackX - ar.x;
      const dist = Math.abs(dx);
      const speed = dist > 6 ? 7.4 : 4.8;
      if (dist > 0.35) {
        ar.x += Math.sign(dx) * speed * dt;
        ar.vx = Math.sign(dx) * speed;
        ar.facing = dx >= 0 ? 0 : Math.PI;
      } else {
        ar.vx = 0;
        ar.facing = Math.PI / 2;
      }
      ar.z = -(PITCH.halfW + 1.42);
      ar.vz = 0;
      const raise = !!signal && (signal.half == null || signal.half === ar.half || signal.all);
      if (raise || ar.flagHold) ar.flagT = Math.max(ar.flagT || 0, 0.35);
      else ar.flagT = Math.max(0, (ar.flagT || 0) - dt);
    }
  }

  linesmanSignal() {
    if (this.phase === 'offside') {
      const x = this.pendingOffside?.x ?? this.ball.x;
      return { kind: 'offside', half: x >= 0 ? 1 : -1 };
    }
    if (this.phase === 'restart' && this.message === 'CORNER KICK') {
      const x = this.cornerSide?.x ?? (Math.sign(this.ball.x) || 1);
      return { kind: 'corner', half: x >= 0 ? 1 : -1 };
    }
    if (this.phase === 'restart' && this.message === 'THROW IN') {
      return { kind: 'throw', half: this.ball.x >= 0 ? 1 : -1, all: Math.abs(this.ball.z) > 0 };
    }
    return null;
  }

  placeFkFoam() {
    if (!this.fkFoam) return;
    const taker = this.ball.owner;
    if (!taker || (this.message !== 'FREE KICK' && this.message !== 'INDIRECT FREE KICK') || this.quickFk) {
      this.fkFoam.visible = false;
      this.fkFoamLive = false;
      return;
    }
    const goalX = this.oppGoalX(taker.team);
    const dx = goalX - taker.x;
    const dz = 0 - taker.z;
    const dist = len(dx, dz) || 1;
    const nx = dx / dist;
    const nz = dz / dist;
    this.fkFoam.position.set(0, 0, 0);
    this.fkFoam.rotation.set(0, 0, 0);
    const arc = this.fkFoam.userData.arc;
    if (arc) {
      arc.position.set(taker.x, 0.035, taker.z);
      arc.rotation.set(Math.PI / 2, 0, Math.atan2(nz, nx) - Math.PI * 0.78);
    }
    const wall = this.fkFoam.userData.wall;
    if (wall) {
      wall.position.set(taker.x + nx * 9.15, 0.04, taker.z + nz * 9.15);
      wall.rotation.set(-Math.PI / 2, 0, Math.atan2(nz, nx));
    }
    this.fkFoam.visible = true;
    this.fkFoamLive = true;
    this.fkFoamT = 0;
    this.setFkFoamOpacity(0.94);
  }

  setFkFoamOpacity(opacity) {
    if (!this.fkFoam) return;
    if (this.fkFoam.userData.arc) this.fkFoam.userData.arc.material.opacity = opacity;
    if (this.fkFoam.userData.wall) this.fkFoam.userData.wall.material.opacity = opacity * 0.92;
  }

  beginFkFoamFade() {
    if (!this.fkFoamLive) return;
    this.fkFoamT = 8;
  }

  updateFkFoam(dt) {
    if (!this.fkFoam) return;
    if (this.phase === 'restart' && (this.message === 'FREE KICK' || this.message === 'INDIRECT FREE KICK') && !this.quickFk) {
      if (!this.fkFoamLive) this.placeFkFoam();
      this.fkFoam.visible = true;
      this.setFkFoamOpacity(0.94);
      return;
    }
    if ((this.fkFoamT || 0) > 0) {
      this.fkFoamT = Math.max(0, this.fkFoamT - dt);
      const fade = this.fkFoamT / 8;
      this.fkFoam.visible = fade > 0.02;
      this.setFkFoamOpacity(0.94 * fade);
      if (this.fkFoamT <= 0) this.fkFoamLive = false;
      return;
    }
    if (this.fkFoamLive && this.phase !== 'restart') this.beginFkFoamFade();
    if (!this.fkFoamLive) this.fkFoam.visible = false;
  }

  syncMeshes(dt) {
    const celebrating = this.phase === 'goal';
    for (const p of this.players) {
      const mesh = p.mesh;
      if (!this.isOnPitch(p)) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      mesh.position.set(p.x, 0, p.z);
      const targetYaw = -p.facing;
      let yawDelta = targetYaw - mesh.rotation.y;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      if (celebrating || this.phase === 'trophy') mesh.rotation.y = targetYaw;
      else mesh.rotation.y += yawDelta * Math.min(1, 9 * dt);
      const speed = len(p.vx, p.vz);
      p.throwT = Math.max(0, (p.throwT || 0) - dt);
      const throwHold = this.phase === 'restart' && this.message === 'THROW IN' && this.ball.owner === p;
      const trophyLive = this.phase === 'trophy' && this.trophyCeremony;
      animatePlayer(mesh, {
        speed: throwHold ? 0 : speed,
        kickT: p.kickT,
        backheelT: p.backheelT || 0,
        rabonaT: p.rabonaT || 0,
        shot: (p.kickT || 0) > 0.16,
        volley: (p.volleyT || 0) > 0,
        tackleT: p.tackleT,
        slide: !!p.slide && p.tackleT > 0,
        stepOverT: p.stepOverT || 0,
        rouletteT: p.rouletteT || 0,
        rouletteSide: this.rouletteSide || 1,
        bodyFeintT: p.bodyFeintT || 0,
        bodyFeintSide: this.bodyFeintSide || 1,
        shield: !!p.shield && this.phase === 'play',
        fakeShotT: p.fakeShotT || 0,
        fakeCut: p.fakeCut || 1,
        trophyLift: !!(trophyLive && p === this.trophyCeremony.captain),
        clapJump: !!(trophyLive && p.team === this.trophyCeremony.team && p !== this.trophyCeremony.captain && p.role !== 'gk'),
        time: this.time,
        diveT: p.role === 'gk' ? p.diveT : (p.wallJumpT || 0),
        diveSide: p.diveSide || 1,
        keeperDive: p.role === 'gk' && ((p.diveT || 0) > 0 || (p.gkRollT || 0) > 0),
        gkRollT: p.role === 'gk' ? (p.gkRollT || 0) : 0,
        tipSave: p.role === 'gk' && !!p.tipSave && (p.diveT || 0) > 0,
        headerT: p.headerT || 0,
        diveHeaderT: p.diveHeaderT || 0,
        bicycleT: p.bicycleT || 0,
        trapT: p.trapT || 0,
        wallJumpT: p.wallJumpT || 0,
        hold: p.role === 'gk' && p.holdT > 0,
        throwIn: throwHold || (p.throwT || 0) > 0,
        throwSwing: throwHold ? 0 : (p.throwT || 0) > 0 ? 1 - (p.throwT / 0.38) : 0,
        hasBall: this.ball.owner === p,
        sprint: speed > 6.15,
        backpedal: !!p.jockeying || (!!this.ball.owner && this.ball.owner.team !== p.team && speed > 0.4 && ((Math.cos(p.facing) * p.vx + Math.sin(p.facing) * p.vz) < -0.35)),
        jostle: (p.jostleT || 0) > 0 ? Math.min(1, (p.jostleT || 0) / 0.22) : 0,
        jostleSide: p.jostleSide || 1,
        jockey: !!p.jockeying,
        foot: p.foot || 'R',
        stumbleT: p.stumbleT || 0,
        brakeT: p.brakeT || 0,
        cutPlant: p.cutPlantT || 0,
        cutSide: p.cutSide || 1,
        hipDrop: p.hipDropT || p.cutPlantT || 0,
        charge: this.ball.owner === p ? this.gaugePower() : 0,
        celebrate: (celebrating && p.team === this.scoreFlashTeam && p.role !== 'gk')
          || !!(trophyLive && p.team === this.trophyCeremony.team && p.role !== 'gk'),
        celebStyle: trophyLive && p === this.trophyCeremony.captain
          ? 'trophy'
          : trophyLive && p.team === this.trophyCeremony.team
            ? 'mate'
            : celebrating ? (p === this.celebrationScorer() ? (p.celebStyle || 'fist') : 'mate') : '',
        celebSlide: celebrating && p === this.celebrationScorer() && !!p.celebSlide,
        celebArm: p.celebArm || 0.6,
        celebPhase: p.celebPhase || 0,
        slotBob: 0.015 + (p.slot % 4) * 0.008,
        embrace: '',
        huddle: false,
        concede: celebrating && p.team !== this.scoreFlashTeam && p.role === 'gk',
        turn: yawDelta,
      }, dt);
      const showName = this.mode === 'match' && this.isHumanTeam(p.team) && p.id === this.controlledId(p.team) && this.phase !== 'goal' && this.phase !== 'replay' && this.phase !== 'trophy';
      const camDist = this.camera.position.distanceTo(mesh.position);
      const closeCam = camDist < 11.5;
      const plate = closeCam ? clamp(0.58 + camDist * 0.028, 0.62, 0.9) : 1;
      mesh.userData.arrow.visible = showName;
      mesh.userData.ring.visible = showName;
      if (mesh.userData.cursor) {
        mesh.userData.cursor.visible = showName;
        mesh.userData.cursor.scale.setScalar(plate);
        mesh.userData.cursor.position.y = 2.02;
        if (mesh.userData.cursor.material?.color) {
          mesh.userData.cursor.material.color.set(
            this.versus
              ? (p.team === 1 ? 0xff9f1a : 0xf0c14b)
              : (p.team === 1 ? 0xd23b32 : 0x2f6fe0),
          );
        }
      }
      if (mesh.userData.cursorNum) {
        mesh.userData.cursorNum.visible = showName;
        mesh.userData.cursorNum.scale.set(0.26 * plate, 0.26 * plate, 1);
        mesh.userData.cursorNum.position.y = 2.16;
      }
      if (mesh.userData.runCue) {
        mesh.userData.runCue.visible = (p.runT || 0) > 0 && this.phase === 'play';
        mesh.userData.runCue.scale.setScalar(p.oneTwoRun ? plate * 1.18 : plate);
      }
      const pressing = this.presserFor(p.team) === p && this.phase === 'play';
      if (mesh.userData.pressCue) {
        mesh.userData.pressCue.visible = pressing;
        mesh.userData.pressCue.scale.setScalar(plate);
      }
      if (mesh.userData.pressRing) {
        mesh.userData.pressRing.visible = pressing;
      }
      if (mesh.userData.shadow) {
        mesh.userData.shadow.rotation.y = -mesh.rotation.y;
        mesh.userData.shadow.rotation.z = 0.22;
        mesh.userData.shadow.material.opacity = this.timeOfDay === 'night' ? 0.78 : this.timeOfDay === 'evening' ? 0.86 : 0.94;
      }
      if (mesh.userData.umbra) {
        mesh.userData.umbra.rotation.y = -mesh.rotation.y;
        mesh.userData.umbra.rotation.z = 0.18;
        mesh.userData.umbra.material.opacity = this.timeOfDay === 'night' ? 0.58 : this.timeOfDay === 'evening' ? 0.68 : 0.78;
      }
      if (mesh.userData.footShadowL) mesh.userData.footShadowL.material.opacity = 0.96;
      if (mesh.userData.footShadowR) mesh.userData.footShadowR.material.opacity = 0.96;
      if (mesh.userData.nameSprite) {
        mesh.userData.nameSprite.visible = showName;
        mesh.userData.nameSprite.scale.set(1.18 * plate, 0.3 * plate, 1);
        mesh.userData.nameSprite.position.y = closeCam ? 2.78 : 2.64;
        if (showName && mesh.userData.nameLabel !== p.name) {
          mesh.userData.setName(p.name.charAt(0) + p.name.slice(1).toLowerCase());
        }
      }
    }
    if (this.ref) {
      this.ref.mesh.position.set(this.ref.x, 0, this.ref.z);
      this.ref.mesh.rotation.y = -this.ref.facing;
      if (this.ref.mesh.userData.shadow) {
        this.ref.mesh.userData.shadow.rotation.y = -this.ref.mesh.rotation.y;
        this.ref.mesh.userData.shadow.rotation.z = 0.22;
      }
      const raising = this.phase === 'foul' && !!(this.yellowCard || this.redCard);
      setRefereeCard(this.ref.mesh, raising ? (this.redCard ? '#ef4444' : '#facc15') : null);
      animatePlayer(this.ref.mesh, { speed: raising ? 0 : len(this.ref.vx, this.ref.vz), cardRaise: raising }, dt);
    }
    for (const ar of this.linesmen || []) {
      ar.mesh.position.set(ar.x, 0, ar.z);
      ar.mesh.rotation.y = -ar.facing;
      if (ar.mesh.userData.shadow) {
        ar.mesh.userData.shadow.rotation.y = -ar.mesh.rotation.y;
        ar.mesh.userData.shadow.rotation.z = 0.22;
      }
      const flagUp = (ar.flagT || 0) > 0;
      const flag = ar.mesh.userData.linesmanFlag;
      if (flag) {
        flag.visible = flagUp;
        flag.position.set(0.34, 1.18, 0.04);
        flag.rotation.z = flagUp ? -0.18 : 0.9;
      }
      animatePlayer(ar.mesh, {
        speed: flagUp ? 0 : len(ar.vx, ar.vz),
        cardRaise: flagUp,
      }, dt);
    }
    updateStadiumAtmosphere(this.world, this.time, this.crowdPulse || 0, this.timeOfDay === 'night' || this.timeOfDay === 'evening', this.crowdWaveT || 0);
    this.updateConfetti(dt);
    this.syncTrophyMesh();
    updateGoalFlashes(this.world, this.time, this.cameraFlashT || 0, this.replayGoal || 1, this.timeOfDay, this.stadium);
    this.rain?.update(dt, this.camPos.x, this.camPos.z);
    if (this.offsideLine) this.offsideLine.visible = this.phase === 'offside';
    setGoalNetOpacity(this.world, this.phase === 'replay' && (this.replayCam || 1) === 2 ? 0.2 : 1);
    if (this.world.goals) {
      for (const goal of this.world.goals) rippleGoalNet(goal, dt);
    }
    if (this.mode === 'match' && this.config) {
      const clock = this.hud().clock;
      updateStadiumScoreboard(this.world, {
        home: this.config.home?.code || 'BRA',
        away: this.config.away?.code || 'ITA',
        score: this.score || [0, 0],
        clock,
        night: this.timeOfDay === 'night',
      });
      updateStadiumJumbotron(this.world, {
        home: this.config.home?.code || 'BRA',
        away: this.config.away?.code || 'ITA',
        score: this.score || [0, 0],
        clock,
        goalFlash: this.jumboGoalT || 0,
        visible: this.mode === 'match',
      });
    }
    this.updateCornerRing();
    this.updatePassTargetRing();
    const b = this.ball;
    this.world.ball.position.set(b.x, b.y, b.z);
    this.spinBallMesh(dt);
    this.world.ballShadow.position.set(b.x, 0.025, b.z);
    const shadowScale = clamp(1.15 - b.y * 0.12, 0.45, 1.15);
    this.world.ballShadow.scale.setScalar(shadowScale);
    this.turf?.update(dt);
    this.updateAimIndicator();
  }

  updateCornerRing() {
    const ring = this.cornerRing;
    if (!ring) return;
    const show = this.phase === 'restart' && this.message === 'CORNER KICK' && this.ball.owner && this.isHumanTeam(this.ball.owner.team);
    ring.visible = !!show;
    if (!show) return;
    const spot = this.cornerTargetSpot(this.ball.owner);
    ring.position.set(spot.x, 0.05, spot.z);
    const pulse = 1 + Math.sin((this.time || 0) * 4.2) * 0.06;
    ring.scale.set(pulse, pulse, pulse);
    if (ring.material) ring.material.opacity = this.cornerZone === 'short' ? 0.42 : 0.32;
  }

  updatePassTargetRing() {
    const ring = this.passTargetRing;
    if (!ring) return;
    const owner = this.ball.owner;
    const skill = !!(owner && (this.skillHeldLive?.[owner.team] || this.forceSkillPreview));
    const lobThrough = !!(owner && this.throughCharging && skill && this.isHumanTeam(owner.team) && this.phase === 'play');
    const early = !!(owner && this.lobCharging && skill && this.onDeepFlank(owner) && this.isHumanTeam(owner.team) && this.phase === 'play');
    const show = lobThrough || early;
    ring.visible = !!show;
    if (!show) return;
    const spot = this.projectedPassTarget(owner, early ? 'early' : 'lob');
    if (!spot) {
      ring.visible = false;
      return;
    }
    ring.position.set(spot.x, 0.055, spot.z);
    const pulse = 1 + Math.sin((this.time || 0) * 5.1) * 0.05;
    ring.scale.set(pulse * 1.18, pulse * 1.18, pulse * 1.18);
    if (ring.material) {
      ring.material.color.set(0xd7f6ff);
      ring.material.opacity = 0.62 + Math.min(0.18, (early ? this.lobCharge : this.throughCharge) * 0.18);
    }
  }

  updateAimIndicator() {
    const aim = this.world.aim;
    if (!aim) return;
    const show = this.phase === 'restart' && (this.message === 'CORNER KICK' || this.message === 'THROW IN' || this.message === 'FREE KICK' || this.message === 'INDIRECT FREE KICK' || this.message === 'PENALTY KICK') && this.ball.owner && this.isHumanTeam(this.ball.owner.team);
    aim.visible = !!show;
    if (!show) {
      updateCurlTrajectory(this.world, null);
      return;
    }
    const taker = this.ball.owner;
    const freeKick = this.message === 'FREE KICK' || this.message === 'INDIRECT FREE KICK';
    const lead = this.message === 'CORNER KICK' || this.message === 'THROW IN' ? 1.85 : freeKick ? 1.15 : 0.2;
    aim.position.set(
      this.ball.x + Math.cos(taker.facing) * lead,
      0.05,
      this.ball.z + Math.sin(taker.facing) * lead,
    );
    const curl = this.message === 'CORNER KICK' ? (this.cornerCurl || 0) : freeKick ? (this.fkCurl || 0) : 0;
    aim.rotation.y = -taker.facing + Math.PI / 2 - curl * 0.28;
    const reach = this.message === 'CORNER KICK' ? 1.55 + this.gaugePower() * 0.4 : this.message === 'THROW IN' ? (this.throwLong ? 1.35 : 1.05) : freeKick ? 1.35 + this.gaugePower() * 0.35 : 1;
    aim.scale.set(reach, 1, reach);
    if (aim.userData.curl) {
      aim.userData.curl.material.opacity = (this.message === 'CORNER KICK' || freeKick) ? 0.28 + Math.abs(curl) * 0.42 : 0;
      aim.userData.curl.rotation.z = curl * 0.8;
    }
    const humanSetPiece = (this.message === 'CORNER KICK' || freeKick) && !this.quickFk;
    if (humanSetPiece) {
      const power = Math.max(0.28, this.gaugePower() || 0.42);
      updateCurlTrajectory(this.world, {
        x: this.ball.x,
        z: this.ball.z,
        facing: taker.facing,
        curl,
        dip: freeKick ? (this.fkDip || 0) : 0,
        loft: this.message === 'CORNER KICK' ? 0.72 + power * 0.55 : 0.38 + power * 0.42 - (this.fkDip || 0) * 0.18,
        range: this.message === 'CORNER KICK' ? 18 + power * 10 : 14 + power * 12,
      });
    } else {
      updateCurlTrajectory(this.world, null);
    }
  }

  updateCamera(dt) {
    if (this.mode !== 'match') {
      this.menuAngle += dt * 0.11;
      this.camera.position.set(Math.cos(this.menuAngle) * 64, 27, Math.sin(this.menuAngle) * 64);
      this.camera.lookAt(0, 1.2, 0);
      this.scene.background.set(this.timeOfDay === 'night' ? 0x071224 : this.timeOfDay === 'evening' ? 0xe08a3c : 0x9ec4de);
      if (this.world.sky) this.world.sky.visible = true;
      if (this.world.stands) {
        for (const stand of this.world.stands) stand.visible = true;
      }
      if (this.world.ads) this.world.ads.visible = true;
      if (this.world.nearAds) this.world.nearAds.visible = true;
      if (this.world.extras) {
        for (const extra of this.world.extras) extra.visible = true;
      }
      if (this.world.stadiumDeco) {
        for (const item of this.world.stadiumDeco) item.visible = true;
      }
      this.setCelebrationWorld(false, null, null);
      return;
    }
    const celebrating = this.phase === 'goal';
    const trophyCam = this.phase === 'trophy';
    const scorer = celebrating
      ? (this.ball.lastPlayer && this.ball.lastPlayer.team === this.scoreFlashTeam
        ? this.ball.lastPlayer
        : this.players.find((p) => p.team === this.scoreFlashTeam && p.role !== 'gk'))
      : null;
    const nearBox = Math.abs(this.ball.x) > 32;
    const owner = this.ball.owner;
    const trailer = owner || this.ball.lastPlayer;
    const sep = trailer ? len(this.ball.x - trailer.x, this.ball.z - trailer.z) : 0;
    const ballBias = owner ? 0.88 : sep > 5 ? 0.98 : 0.94;
    const focusX = trailer ? trailer.x * (1 - ballBias) + this.ball.x * ballBias : this.ball.x;
    const focusZ = trailer ? trailer.z * (1 - ballBias) + this.ball.z * ballBias : this.ball.z;
    const ballSpeed = Math.hypot(this.ball.vx, this.ball.vz);
    const counterAttack = !owner && ballSpeed > 9.2;
    const drivenThrough = !owner && ballSpeed > 12.4;
    const leadX = clamp(this.ball.vx * (counterAttack || drivenThrough ? 0.14 : 0.07), -2.6, 2.6);
    const looseWide = !owner && sep > 4;
    const sliding = this.players.some((p) => p.slide && p.tackleT > 0);
    const closeCeleb = celebrating && scorer;
    const replaying = this.phase === 'replay';
    const offsideCam = this.phase === 'offside';
    const penaltyCam = (this.phase === 'restart' && this.message === 'PENALTY KICK') || this.penaltyLive || this.phase === 'shootoutWait';
    const cornerCam = this.phase === 'restart' && this.message === 'CORNER KICK';
    const throwCam = this.phase === 'restart' && this.message === 'THROW IN';
    const directFkCam = this.phase === 'restart' && this.message === 'FREE KICK' && !!this.directFkCam;
    const setPiece = this.phase === 'restart' && (this.message === 'CORNER KICK' || this.message === 'FREE KICK' || this.message === 'INDIRECT FREE KICK' || this.message === 'GOAL KICK' || this.message === 'THROW IN' || this.message === 'PENALTY KICK');
    const shot = closeCeleb ? this.celebrationShot(scorer) : null;
    const celebX = shot ? shot.x : 0;
    const celebZ = shot ? shot.z : 0;
    const kick = this.phase === 'kickoff';
    const nearAmt = clamp((focusZ - 5.5) / 20.5, 0, 1);
    const nearEase = nearAmt * nearAmt * (3 - 2 * nearAmt);
    const bottomThird = clamp((focusZ - PITCH.halfW * 0.28) / (PITCH.halfW * 0.62), 0, 1);
    const bottomEase = bottomThird * bottomThird * (3 - 2 * bottomThird);
    const camMode = CAMERA_MODES.includes(this.cameraMode) ? this.cameraMode : 'wide';
    const longCam = camMode === 'long';
    const dynCam = camMode === 'dynamic';
    const attackTeam = owner ? owner.team : (this.ball.lastTeam === 0 || this.ball.lastTeam === 1 ? this.ball.lastTeam : 0);
    const dynLead = dynCam ? this.attackDir(attackTeam) * 2.35 : 0;
    const wideBylineAmt = camMode === 'wide' && !closeCeleb && !trophyCam && !kick && this.phase !== 'lineup'
      ? clamp((Math.abs(this.ball.x) - 34) / 16, 0, 1)
      : 0;
    const wideFarAmt = camMode === 'wide' && !closeCeleb && !trophyCam && !kick && this.phase !== 'lineup'
      ? clamp((-Math.min(this.ball.z, focusZ) - 8) / 20, 0, 1)
      : 0;
    const wideLead = camMode === 'wide' && !closeCeleb && !trophyCam && (!setPiece || throwCam)
      ? clamp(this.ball.vx * (drivenThrough ? 0.24 : counterAttack ? 0.18 : 0.12), wideBylineAmt > 0.15 ? -6.0 : -4.6, wideBylineAmt > 0.15 ? 6.0 : 4.6)
      : 0;
    let tx = trophyCam ? 0 : closeCeleb ? celebX : focusX * 0.99 + leadX + dynLead * 0.42 + wideLead * 0.55;
    let ty = trophyCam ? 3.55 : closeCeleb ? 1.22 : kick ? 12.4 : sliding ? 18.72 : nearBox ? 18.62 : 18.78;
    if (!closeCeleb && !trophyCam) ty += nearEase * 0.55 + bottomEase * 0.28;
    if (!closeCeleb && !trophyCam && longCam) ty -= 0.85;
    const rail = (kick ? 20.4 : nearBox ? 22.2 : sliding ? 22.0 : 22.7) + nearEase * 0.6 + bottomEase * 1.1 - (longCam ? 1.35 : 0);
    let rawZ = closeCeleb ? celebZ : clamp(Math.max(rail, focusZ + 10.6), 21.8, 28.6);
    let tz = trophyCam ? 8.8 : closeCeleb ? rawZ : Math.max(rawZ, kick ? 19.6 : 22.0);
    if (!closeCeleb && !trophyCam && bottomEase > 0.02) {
      ty = Math.min(ty, 19.2 + bottomEase * 0.12);
      tz = clamp(Math.max(tz, focusZ + 10.0, 22.4), 21.8, 28.8);
    }
    if (trophyCam) {
      tx = 0.1;
      ty = 3.55;
      tz = 8.8;
    } else if (replaying) {
      const pose = this.replayCamPose();
      tx = pose.tx;
      ty = pose.ty;
      tz = pose.tz;
    } else if (offsideCam) {
      const lineX = this.pendingOffside?.lineX ?? this.ball.x;
      tx = lineX - Math.sign(lineX || 1) * 7.4;
      ty = 17.6;
      tz = 23.8;
    } else if (penaltyCam) {
      const taker = this.ball.owner
        || (this.ball.lastPlayer && this.ball.lastPlayer.team === this.penaltyTeam ? this.ball.lastPlayer : null)
        || this.players.find((p) => p.team === this.penaltyTeam && p.slot === 9)
        || this.players.find((p) => p.team === this.penaltyTeam && p.role !== 'gk');
      const goalX = this.oppGoalX(this.penaltyTeam || 0);
      const face = taker ? taker.facing : (goalX > 0 ? 0 : Math.PI);
      const px = taker ? taker.x : this.ball.x;
      const pz = taker ? taker.z : this.ball.z;
      tx = px - Math.cos(face) * 6.4;
      ty = 2.42;
      tz = pz - Math.sin(face) * 6.4;
    } else if (cornerCam && this.ball.owner) {
      const taker = this.ball.owner;
      const side = this.cornerSide || { x: Math.sign(taker.x) || 1, z: Math.sign(taker.z) || 1 };
      tx = taker.x + side.x * 2.15;
      ty = 1.46;
      tz = taker.z + side.z * 2.55;
    } else if (directFkCam && this.ball.owner) {
      const taker = this.ball.owner;
      tx = taker.x - Math.cos(taker.facing) * 6.15;
      ty = 1.34;
      tz = taker.z - Math.sin(taker.facing) * 6.15;
    } else if (setPiece && !throwCam && this.ball.owner) {
      const taker = this.ball.owner;
      tx = taker.x - Math.cos(taker.facing) * 4.6;
      ty = 2.15;
      tz = taker.z - Math.sin(taker.facing) * 4.6 + 1.4;
    }
    const k = 1 - Math.pow(0.001, dt);
    const lineup = this.phase === 'lineup';
    if (lineup) {
      const t = 1 - clamp((this.phaseT || 0) / 2.5, 0, 1);
      const ease = t * t * (3 - 2 * t);
      if (t < 0.38) {
        const u = t / 0.38;
        const e = u * u * (3 - 2 * u);
        tx = THREE.MathUtils.lerp(-28, -8, e);
        ty = THREE.MathUtils.lerp(26.5, 18.4, e);
        tz = THREE.MathUtils.lerp(38, 30.5, e);
      } else if (t < 0.72) {
        const u = (t - 0.38) / 0.34;
        const e = u * u * (3 - 2 * u);
        tx = THREE.MathUtils.lerp(-8, 10, e);
        ty = THREE.MathUtils.lerp(18.4, 13.2, e);
        tz = THREE.MathUtils.lerp(30.5, 24.2, e);
      } else {
        const u = (t - 0.72) / 0.28;
        const e = u * u * (3 - 2 * u);
        tx = THREE.MathUtils.lerp(10, 0, e);
        ty = THREE.MathUtils.lerp(13.2, 11.4, e);
        tz = THREE.MathUtils.lerp(24.2, 22.4, e);
      }
      void ease;
    }
    if ((this.holdCamT || 0) > 0) {
      this.holdCamT = Math.max(0, this.holdCamT - dt);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.look);
      this.camera.fov = 28.4;
      this.camera.updateProjectionMatrix();
      return;
    }
    this.camera.fov = (trophyCam ? 32.8 : replaying ? this.replayCamPose().fov : offsideCam ? 34.2 : penaltyCam ? 34.8 : directFkCam ? 33.4 : cornerCam ? 36.8 : throwCam ? 26.2 : setPiece ? 32.5 : closeCeleb ? 38.4 : lineup ? 28.4 : kick ? 24.2 : sliding ? 25.42 : looseWide ? 25.72 : nearBox ? 25.32 : 25.46) + (replaying || offsideCam || (setPiece && !throwCam) || closeCeleb || kick || penaltyCam || lineup || trophyCam ? 0 : nearEase * 0.08 + bottomEase * 0.28) + (longCam && !replaying && !offsideCam && !setPiece && !closeCeleb && !kick && !penaltyCam && !lineup && !trophyCam ? -1.15 : 0) + (replaying || offsideCam || (setPiece && !throwCam) || closeCeleb || kick || penaltyCam || lineup || trophyCam ? 0 : wideFarAmt * 0.62 + wideBylineAmt * 0.34);
    const night = this.timeOfDay === 'night';
    const evening = this.timeOfDay === 'evening';
    if (this.scene.fog) {
      this.scene.fog.color.set(this.weather === 'rain' ? (night ? 0x142436 : evening ? 0xc48a52 : 0x8aa0b4) : (night ? 0x0c1c34 : evening ? 0xe8b06a : 0xc5d4e4));
      this.scene.fog.near = closeCeleb || replaying || trophyCam ? 28 : this.weather === 'rain' ? 72 : night ? 98 : evening ? 108 : 120;
      this.scene.fog.far = closeCeleb || replaying || trophyCam ? 140 : this.weather === 'rain' ? 210 : night ? 245 : evening ? 255 : 260;
    }
    const raining = this.weather === 'rain';
    const dayBg = this.stadium === 'maracana' ? 0x9fd0e4 : this.stadium === 'oldtrafford' ? 0x8aa4bc : 0x8eb7d8;
    const eveningBg = 0xe08a3c;
    this.scene.background.set(raining ? (night ? 0x101c2e : evening ? 0xb56a38 : 0x6f8eaa) : (night ? 0x071224 : evening ? eveningBg : dayBg));
    if (this.world.sky) this.world.sky.visible = !kick || lineup;
    if (this.world.stands) {
      for (const stand of this.world.stands) stand.visible = !kick || lineup;
    }
    if (this.world.nearStand) this.world.nearStand.visible = false;
    if (this.world.ads) this.world.ads.visible = (!kick || lineup) && !replaying;
    if (this.world.nearAds) this.world.nearAds.visible = false;
    this.setCelebrationWorld(false, scorer, closeCeleb ? this.celebrationMate(scorer) : null);
    if (kick && !lineup) {
      if (this.world.stands) {
        for (const stand of this.world.stands) stand.visible = false;
      }
      if (this.world.ads) this.world.ads.visible = false;
      if (this.world.extras) {
        for (const extra of this.world.extras) extra.visible = false;
      }
      if (this.world.stadiumDeco) {
        for (const item of this.world.stadiumDeco) item.visible = false;
      }
      this.scene.background.set(0x4f7a34);
    } else if (this.world.extras) {
      for (const extra of this.world.extras) extra.visible = !extra.userData?.nearSide;
    }
    if (this.world.stadiumDeco && !(kick && !lineup)) {
      for (const item of this.world.stadiumDeco) item.visible = !item.userData?.nearSide;
    }
    this.camera.updateProjectionMatrix();
    const leadHold = 1 - bottomEase * 0.78;
    let lookX = trophyCam ? 0 : closeCeleb ? scorer.x : focusX + leadX * 0.22 + dynLead + wideLead * 0.74 * leadHold;
    let lookY = trophyCam ? 1.85 : closeCeleb ? 0.72 : nearBox ? 0.46 : 0.42;
    if (!closeCeleb && !trophyCam) lookY += clamp((this.ball.y || 0) * 0.10, 0, 0.42);
    lookY += nearEase * 0.03 + bottomEase * 0.08;
    let lookZ = trophyCam ? 0.2 : closeCeleb ? scorer.z : (kick || lineup) ? focusZ - 0.6 : clamp(focusZ - 1.15, -6.4, focusZ + 1.6);
    if (!kick && !closeCeleb && !lineup && !trophyCam) lookZ = lookZ * (1 - nearEase * 0.35) + (focusZ - 0.6) * nearEase * 0.35;
    if (!kick && !closeCeleb && !lineup && !trophyCam && bottomEase > 0) lookZ = clamp(focusZ - 0.8, focusZ - 2.4, focusZ + 0.4);
    const farAmt = (!kick && !closeCeleb && !lineup && !trophyCam && !replaying && !offsideCam && !(setPiece && !throwCam))
      ? clamp((-focusZ - 4) / 18, 0, 1)
      : 0;
    if (farAmt > 0) {
      lookZ = Math.max(lookZ, Math.min(focusZ + 2.4, -1.2 + farAmt * 1.4));
      ty += farAmt * 0.82;
      tz = Math.max(tz, 23.4 + farAmt * 1.2);
      lookY -= farAmt * 0.06;
    }
    if (!kick && !closeCeleb && !lineup && !trophyCam && !replaying && !offsideCam && !(setPiece && !throwCam) && camMode === 'wide') {
      const farBallZ = Math.min(this.ball.z, focusZ);
      // Midfield stays pitch-locked. Far-flank and byline balls ease lookZ just
      // enough to stay inside the top of the frame without filling it with stands.
      const lookFloor = (wideFarAmt > 0.04 || wideBylineAmt > 0.18)
        ? clamp(farBallZ + 2.4, -14.2, -4.8)
        : -4.8;
      lookZ = clamp(Math.max(lookZ, lookFloor), lookFloor, Math.max(lookFloor, -2.4));
      ty = Math.max(ty, 18.42 + wideFarAmt * 1.05 + wideBylineAmt * 0.28);
      tz = Math.max(tz, 22.2 + wideFarAmt * 1.15);
      if (wideFarAmt > 0.02 || this.ball.z < -10 || focusZ < -10) {
        const farK = Math.max(wideFarAmt, clamp((-Math.min(this.ball.z, focusZ) - 8) / 18, 0, 1));
        lookZ = Math.max(lookZ, -6.4);
        lookY = Math.min(lookY, 0.32);
        ty = Math.max(ty, 21.15 + farK * 0.55);
        tz = Math.max(tz, 25.4 + farK * 0.4);
      }
      lookX = lookX * 0.62 + this.ball.x * 0.38;
      tx = tx * 0.78 + this.ball.x * 0.22;
      const ballSpeedNow = Math.hypot(this.ball.vx, this.ball.vz);
      const looseBall = !this.ball.owner;
      if (looseBall || ballSpeedNow > 11.5 || (this.ball.y || 0) > 1.4) {
        const chase = ballSpeedNow > 14 ? 0.64 : 0.48;
        lookX = lookX * (1 - chase) + this.ball.x * chase + clamp(this.ball.vx * 0.08, -2.2, 2.2);
        lookZ = clamp(lookZ * 0.58 + this.ball.z * 0.42, Math.max(lookFloor, this.ball.z < -10 ? -6.6 : lookFloor), Math.max(this.ball.z + 0.6, -4.8));
        tx = tx * (1 - chase) + (this.ball.x + clamp(this.ball.vx * 0.10, -2.6, 2.6)) * chase;
        if (this.ball.z < -6) {
          ty = Math.max(ty, 20.15);
          tz = Math.max(tz, 25.4);
          lookZ = Math.max(lookZ, -5.4);
        }
        if ((this.ball.y || 0) > 2.2) {
          ty = Math.max(ty, 19.18);
          lookY = Math.max(lookY, 0.62);
        }
      }
      if (wideBylineAmt > 0) {
        const side = Math.sign(this.ball.x) || 1;
        tx += side * wideBylineAmt * 2.2;
        lookX = lookX * (1 - wideBylineAmt * 0.42) + this.ball.x * (wideBylineAmt * 0.42);
      }
    }
    if (lineup) {
      lookX = 0;
      lookY = 1.05;
      lookZ = -0.4;
    }
    if (offsideCam) {
      lookX = this.pendingOffside?.lineX ?? this.ball.x;
      lookY = 0.18;
      lookZ = 0;
    }
    if (replaying) {
      const pose = this.replayCamPose();
      lookX = pose.lookX;
      lookY = pose.lookY;
      lookZ = pose.lookZ;
    } else if (penaltyCam) {
      lookX = this.oppGoalX(this.penaltyTeam || 0) - Math.sign(this.oppGoalX(this.penaltyTeam || 0) || 1) * 1.4;
      lookY = 1.18;
      lookZ = (this.penaltyAim || 0) * 1.6;
    } else if (cornerCam && this.ball.owner) {
      const side = this.cornerSide || { x: Math.sign(this.ball.owner.x) || 1, z: Math.sign(this.ball.owner.z) || 1 };
      lookX = side.x * (PITCH.halfL - 10.2);
      lookY = 1.18;
      lookZ = side.z * 5.8 + (this.cornerCurl || 0) * 1.2;
    } else if (directFkCam && this.ball.owner) {
      const goalX = this.oppGoalX(this.ball.owner.team);
      lookX = goalX - Math.sign(goalX || 1) * 1.15;
      lookY = 1.22;
      lookZ = this.ball.owner.z * 0.18 + (this.fkCurl || 0) * 1.4;
    } else if (setPiece && !throwCam && this.ball.owner) {
      lookX = this.ball.owner.x + Math.cos(this.ball.owner.facing) * 12;
      lookY = 1.15;
      lookZ = this.ball.owner.z + Math.sin(this.ball.owner.facing) * 8;
    }
    if (replaying || offsideCam || (setPiece && !throwCam) || penaltyCam || trophyCam) {
      this.camPos.set(tx, ty, tz);
      this.look.set(lookX, lookY, lookZ);
      this.camVelX = this.camVelY = this.camVelZ = 0;
      this.lookVelX = this.lookVelY = this.lookVelZ = 0;
      this._celebSnap = false;
    } else if (closeCeleb) {
      if (!this._celebSnap) {
        this.camPos.set(tx, ty, tz);
        this.look.set(lookX, lookY, lookZ);
        this._celebSnap = true;
      }
      this.camPos.x += (tx - this.camPos.x) * Math.min(1, 5.6 * dt);
      this.camPos.y += (ty - this.camPos.y) * Math.min(1, 4.8 * dt);
      this.camPos.z += (tz - this.camPos.z) * Math.min(1, 5.6 * dt);
      this.look.x += (lookX - this.look.x) * Math.min(1, 6.8 * dt);
      this.look.y += (lookY - this.look.y) * Math.min(1, 5.2 * dt);
      this.look.z += (lookZ - this.look.z) * Math.min(1, 6.2 * dt);
    } else {
      this._celebSnap = false;
      this.camVelX = this.camVelX || 0;
      this.camVelY = this.camVelY || 0;
      this.camVelZ = this.camVelZ || 0;
      this.lookVelX = this.lookVelX || 0;
      this.lookVelY = this.lookVelY || 0;
      this.lookVelZ = this.lookVelZ || 0;
      const chasingBall = camMode === 'wide' && (!this.ball.owner || Math.hypot(this.ball.vx, this.ball.vz) > 12);
      const horizCap = throwCam ? 7.4 : chasingBall ? 9.55 : 8.8;
      const [nx, nvx] = dampCritically(this.camPos.x, this.camVelX, tx, dt, 5.4, horizCap);
      const [nz, nvz] = dampCritically(this.camPos.z, this.camVelZ, tz, dt, 5.0, horizCap);
      const horiz = Math.hypot(nvx, nvz);
      const scale = horiz > horizCap ? horizCap / horiz : 1;
      this.camPos.x = this.camPos.x + (nx - this.camPos.x) * scale;
      this.camPos.z = this.camPos.z + (nz - this.camPos.z) * scale;
      this.camVelX = nvx * scale;
      this.camVelZ = nvz * scale;
      const [ny, nvy] = dampCritically(this.camPos.y, this.camVelY, ty, dt, 3.4, 8);
      this.camPos.y = ny;
      this.camVelY = nvy;
      const [lx, lvx] = dampCritically(this.look.x, this.lookVelX, lookX, dt, 5.4, 12.5);
      const [ly, lvy] = dampCritically(this.look.y, this.lookVelY, lookY, dt, 3.6, 6);
      const [lz, lvz] = dampCritically(this.look.z, this.lookVelZ, lookZ, dt, 4.6, 9.2);
      this.look.set(lx, ly, lz);
      this.lookVelX = lvx;
      this.lookVelY = lvy;
      this.lookVelZ = lvz;
      void k;
    }
    this.camera.position.copy(this.camPos);
    if ((this.camShakeT || 0) > 0) {
      const k = this.camShakeT / 0.22;
      this.camera.position.x += Math.sin(this.time * 64) * 0.15 * k;
      this.camera.position.y += Math.cos(this.time * 73) * 0.09 * k;
      this.camera.position.z += Math.sin(this.time * 51) * 0.07 * k;
    }
    this.camera.lookAt(this.look);
    if (this.cameraMode === 'wide' && this.phase === 'play') {
      this.clampWideFarTop();
    }
  }

  clampWideFarTop() {
    const farPlay = this.ball.z < -8 || this.look.z < -8;
    if (!farPlay) return;
    this.look.z = Math.max(this.look.z, -6.2);
    this.camPos.y = Math.max(this.camPos.y, 21.1);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    const farZ = -PITCH.halfW + 0.4;
    const samples = [-40, -20, 0, 20, 40];
    this.camPos.y = Math.min(this.camPos.y, 22.4);
    let guard = 0;
    while (guard < 6) {
      let topHit = false;
      for (const x of samples) {
        const board = this.projectToScreen(x, 1.05, farZ - 1.2);
        if (board.y > -8 && board.y < 64) {
          topHit = true;
          break;
        }
      }
      if (!topHit) break;
      this.camPos.y = Math.min(22.4, this.camPos.y + 0.18);
      this.look.z = Math.min(-3.4, this.look.z + 0.36);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.look);
      guard += 1;
    }
    const ballScr = this.projectToScreen(this.ball.x, this.ball.y || 0.2, this.ball.z);
    if (ballScr.x < 48 || ballScr.x > 1232) {
      this.look.x = this.look.x * 0.7 + this.ball.x * 0.3;
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.look);
    }
    guard = 0;
    while (guard < 10) {
      const ballNow = this.projectToScreen(this.ball.x, this.ball.y || 0.2, this.ball.z);
      let boardHit = false;
      for (const x of samples) {
        const board = this.projectToScreen(x, 1.05, farZ - 1.2);
        if (board.y > -4 && board.y < 28) {
          boardHit = true;
          break;
        }
      }
      if (ballNow.y >= 64 && !boardHit) break;
      if (ballNow.y < 52) this.look.z -= 0.28;
      else if (boardHit) this.look.z += 0.22;
      this.look.z = Math.max(-8.3, Math.min(-4.6, this.look.z));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.look);
      guard += 1;
    }
  }

  projectToScreen(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  render(dt) {
    this.updateCamera(dt);
    if (this.mode !== 'match') {
      this.world.ball.position.set(0, 0.13, 0);
      this.world.ballShadow.position.set(0, 0.025, 0);
    }
    this.renderer.render(this.scene, this.camera);
  }

  updateCameraFlashes(dt) {
    this.cameraFlashT = Math.max(0, (this.cameraFlashT || 0) - dt);
    this.crowdWaveT = Math.max(0, (this.crowdWaveT || 0) - dt);
    updateGoalFlashes(this.world, this.time, this.cameraFlashT || 0, this.replayGoal || 1, this.timeOfDay, this.stadium);
    updateStadiumAtmosphere(this.world, this.time, this.crowdPulse || 0, this.timeOfDay === 'night' || this.timeOfDay === 'evening', this.crowdWaveT || 0);
  }

  celebrationScorer() {
    if (this.ball.lastPlayer && this.ball.lastPlayer.team === this.scoreFlashTeam) return this.ball.lastPlayer;
    return this.players.find((p) => p.team === this.scoreFlashTeam && p.role !== 'gk') || null;
  }

  celebrationMate(scorer) {
    if (!scorer) return null;
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p === scorer || p.team !== scorer.team || p.role === 'gk') continue;
      const d = len(p.x - scorer.x, p.z - scorer.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  setCelebrationWorld(close, scorer, mate) {
    void close;
    void scorer;
    void mate;
    if (this.world.goals) {
      for (const goal of this.world.goals) goal.visible = true;
    }
    if (this.world.flags) {
      for (const flag of this.world.flags) flag.visible = true;
    }
    if (this.world.ball) this.world.ball.visible = true;
    if (this.world.ballShadow) this.world.ballShadow.visible = true;
    if (this.world.surround) this.world.surround.visible = true;
    if (this.world.track) this.world.track.visible = true;
    if (this.world.apron) this.world.apron.visible = true;
    if (this.world.roofShadow) this.world.roofShadow.visible = true;
    if (this.badges) {
      for (const badge of this.badges) badge.visible = true;
    }
    for (const p of this.players) p.mesh.visible = this.isOnPitch(p);
    if (this.ref) this.ref.mesh.visible = true;
  }

  celebrationCorner(scorer) {
    const dir = this.attackDir(scorer.team);
    const zSign = scorer.z >= 0 ? 1 : -1;
    return {
      x: dir * (PITCH.halfL - 3.1),
      z: zSign * (PITCH.halfW - 3.2),
    };
  }

  celebrationShot(scorer) {
    const dir = this.attackDir(scorer.team);
    const inZ = scorer.z >= 0 ? -1 : 1;
    const x = clamp(scorer.x - dir * 6.4, -PITCH.halfL + 1.4, PITCH.halfL - 1.4);
    const z = clamp(scorer.z + inZ * 4.6, -PITCH.halfW + 1.6, PITCH.halfW - 1.6);
    return { x, z };
  }

  inSweetSpot(power) {
    const p = Number(power) || 0;
    return p >= 0.65 && p <= 0.82;
  }

  matchMinute() {
    const halfCap = this.half === 1 ? 45 * 60 : this.half === 2 ? 90 * 60 : this.half === 3 ? 105 * 60 : 120 * 60;
    let matchSeconds;
    if (this.half >= 3) {
      const etElapsed = Math.max(0, this.elapsed - this.duration);
      const rawEt = Math.floor((etElapsed / Math.max(1, this.etHalf * 2)) * 30 * 60);
      matchSeconds = this.stoppage ? halfCap : Math.min(120 * 60 - 1, 90 * 60 + rawEt);
    } else {
      const rawSeconds = Math.floor((this.elapsed / Math.max(1, this.duration)) * 90 * 60);
      matchSeconds = this.stoppage ? halfCap : Math.min(90 * 60 - 1, rawSeconds);
    }
    return Math.floor(matchSeconds / 60);
  }

  statsTickerLabel() {
    const possTotal = this.stats[0].poss + this.stats[1].poss || 1;
    const p0 = Math.round((this.stats[0].poss / possTotal) * 100);
    const p1 = Math.round((this.stats[1].poss / possTotal) * 100);
    return `POSSESSION ${p0}% - ${p1}% · SHOTS (ON TARGET) ${this.stats[0].shots} (${this.stats[0].onTarget}) - ${this.stats[1].shots} (${this.stats[1].onTarget})`;
  }

  showStatsTicker() {
    this.statsTicker = this.statsTickerLabel();
    this.statsTickerT = 3.5;
  }

  updateStatsTicker(dt) {
    if (this.statsTickerT > 0) {
      this.statsTickerT -= dt;
      if (this.statsTickerT <= 0) {
        this.statsTickerT = 0;
        this.statsTicker = '';
      }
    }
    if (this.training || this.shootout?.active) return;
    const minute = this.matchMinute();
    this.statsTickerShown = this.statsTickerShown || { 30: false, 60: false };
    if (minute >= 30 && !this.statsTickerShown[30]) this.statsTickerPending = 30;
    if (minute >= 60 && !this.statsTickerShown[60]) this.statsTickerPending = this.statsTickerPending || 60;
    if (!this.statsTickerPending) return;
    const busy = !!(this.banner || this.callout || this.subGraphic || this.phase === 'goal' || this.phase === 'replay' || this.phase === 'lineup' || this.phase === 'offside');
    const stoppageReady = this.phase === 'restart' || this.phase === 'kickoff' || this.message === 'GOAL KICK' || !!this.stoppage;
    const liveReady = this.phase === 'play' && !busy;
    if (busy) return;
    if (!(liveReady || stoppageReady)) return;
    this.statsTickerShown[this.statsTickerPending] = true;
    if (this.statsTickerPending === 30 && minute >= 60) this.statsTickerShown[60] = false;
    this.statsTickerPending = 0;
    this.showStatsTicker();
  }

  forceStatsTicker() {
    this.stats[0].shots = Math.max(this.stats[0].shots, 6);
    this.stats[0].onTarget = Math.max(this.stats[0].onTarget, 4);
    this.stats[1].shots = Math.max(this.stats[1].shots, 2);
    this.stats[1].onTarget = Math.max(this.stats[1].onTarget, 1);
    this.stats[0].poss = Math.max(this.stats[0].poss, 58);
    this.stats[1].poss = Math.max(this.stats[1].poss, 42);
    this.banner = '';
    this.bannerT = 0;
    this.callout = '';
    this.calloutT = 0;
    this.showStatsTicker();
  }

  forceSweetSpotCharge() {
    this.skipToPlay();
    const shooter = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    const dir = this.attackDir(0);
    shooter.x = this.oppGoalX(0) - dir * 16.4;
    shooter.z = 1.1;
    shooter.facing = dir > 0 ? 0 : Math.PI;
    this.giveBall(shooter);
    this.controlled = shooter.id;
    this.clearCharges();
    this.charging = true;
    this.charge = 0.74;
    this.chargeAge = 0.28;
    return shooter;
  }

  fireSweetSpotShot() {
    const shooter = this.ball.owner || this.forceSweetSpotCharge();
    this.charging = true;
    this.charge = 0.74;
    this.shoot(shooter, 0.74, 8, false, false);
    this.clearCharges();
    return true;
  }

  positionTag(p) {
    if (!p) return '';
    if (p.pos) return p.pos;
    if (p.role === 'gk') return 'GK';
    if (p.role === 'fwd') return 'CF';
    if (p.role === 'def') return 'CB';
    return 'CM';
  }

  offscreenRunnerHint() {
    if (this.phase !== 'play' || !this.ball.owner || this.ball.owner.team !== 0) return null;
    const owner = this.ball.owner;
    const dir = this.attackDir(0);
    let best = null;
    let bestScore = -Infinity;
    for (const mate of this.teammates(owner)) {
      if (mate === owner || mate.role === 'gk') continue;
      const ahead = (mate.x - owner.x) * dir;
      if (ahead < 1.2) continue;
      const marked = this.opponents(mate).some((opp) => opp.role !== 'gk' && len(opp.x - mate.x, opp.z - mate.z) < 3.4);
      const score = ahead * 1.15 + (mate.role === 'fwd' ? 6 : mate.role === 'mid' ? 2.4 : 0) - (marked ? 8 : 0) - Math.abs(mate.z) * 0.04;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return null;
    const screen = this.projectToScreen(best.x, 1.15, best.z);
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 720;
    const margin = 36;
    const onScreen = screen.x > margin && screen.x < w - margin && screen.y > margin && screen.y < h - margin;
    if (onScreen) return null;
    const cx = w * 0.5;
    const cy = h * 0.5;
    let dx = screen.x - cx;
    let dy = screen.y - cy;
    if (Math.abs(dx) + Math.abs(dy) < 0.001) {
      dx = dir;
      dy = 0;
    }
    const scale = Math.min(
      (w * 0.5 - 28) / Math.max(0.001, Math.abs(dx)),
      (h * 0.5 - 28) / Math.max(0.001, Math.abs(dy)),
    );
    const x = cx + dx * scale;
    const y = cy + dy * scale;
    const number = best.number ?? (best.slot + 1);
    return {
      x,
      y,
      angle: Math.atan2(dy, dx),
      label: `${number} ${this.positionTag(best)}`,
      id: best.id,
    };
  }

  opponentFocus() {
    if (this.ball.owner && this.ball.owner.team === 1) return this.ball.owner;
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== 1 || !this.isOnPitch(p)) continue;
      const d = len(p.x - this.ball.x, p.z - this.ball.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  gaugePower() {
    if (this.charging) return this.charge;
    if (this.passCharging) return this.passCharge;
    if (this.lobCharging) return this.lobCharge;
    if (this.throughCharging) return this.throughCharge;
    return 0;
  }

  hud() {
    const p = this.userPlayer();
    const opp = this.versus ? this.userPlayer(1) : this.opponentFocus();
    const halfCap = this.half === 1 ? 45 * 60 : this.half === 2 ? 90 * 60 : this.half === 3 ? 105 * 60 : 120 * 60;
    let matchSeconds;
    if (this.half >= 3) {
      const etElapsed = Math.max(0, this.elapsed - this.duration);
      const rawEt = Math.floor((etElapsed / Math.max(1, this.etHalf * 2)) * 30 * 60);
      matchSeconds = this.stoppage ? halfCap : Math.min(120 * 60 - 1, 90 * 60 + rawEt);
    } else {
      const rawSeconds = Math.floor((this.elapsed / Math.max(1, this.duration)) * 90 * 60);
      matchSeconds = this.stoppage ? halfCap : Math.min(90 * 60 - 1, rawSeconds);
    }
    const minute = Math.floor(matchSeconds / 60);
    const second = matchSeconds % 60;
    const possTotal = this.stats[0].poss + this.stats[1].poss || 1;
    return {
      phase: this.phase,
      phaseT: this.phaseT,
      half: this.half,
      minute,
      clock: this.training ? 'TRAIN' : `${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`,
      score: this.score,
      banner: this.banner,
      replay: this.phase === 'replay' || !!this.replayLabel,
      replaySkip: this.phase === 'replay',
      player: p ? p.name : '',
      playerPos: this.positionTag(p),
      playerForm: p ? formCard(p) : formCard(null),
      stamina: p ? p.stamina : 1,
      subPulse: !!(p && (p.stamina ?? 1) < 0.25 && this.matchMinute() >= 65 && this.phase !== 'lineup'),
      keeperUp: !!(this.keeperUp && !this.keeperUp.returning),
      passTarget: !!(this.passTargetRing && this.passTargetRing.visible),
      power: this.gaugePower(),
      charging: this.gaugePower() > 0.02,
      sweetSpot: this.inSweetSpot(this.gaugePower()),
      sweetHit: (this.sweetSpotGlowT || 0) > 0,
      timed: this.charging && this.inSweetSpot(this.charge),
      statsTicker: this.statsTickerT > 0 ? this.statsTicker : '',
      finesse: !!this.finesseShot && this.charging,
      chip: !!this.chipShotArmed && this.charging,
      superCancel: ((this.superCancelT || 0) > 0 || this.superCancelActive) && this.phase === 'play',
      chipPill: (this.chipPillT || 0) > 0 && this.phase === 'play',
      finessePill: (this.finessePillT || 0) > 0 && this.phase === 'play',
      knucklePill: (this.knucklePillT || 0) > 0 && this.phase === 'play',
      mentalityPill: (this.mentalityPillT || 0) > 0 ? this.mentalityPillLabel() : '',
      fingertipPill: (this.fingertipPillT || 0) > 0,
      cornerZone: this.phase === 'restart' && this.message === 'CORNER KICK' ? this.cornerZoneLabel() : '',
      wallJumpPill: (this.wallJumpPillT || 0) > 0,
      roulettePill: (this.roulettePillT || 0) > 0,
      knockOnPill: (this.knockOnPillT || 0) > 0,
      backheelPill: (this.backheelPillT || 0) > 0,
      rabonaPill: (this.rabonaPillT || 0) > 0,
      drivenCrossPill: (this.drivenCrossPillT || 0) > 0,
      cutbackPill: (this.cutbackPillT || 0) > 0,
      offsideChyron: this.phase === 'offside' && this.pendingOffside
        ? `OFFSIDE · ${Number(this.pendingOffside.margin || 0).toFixed(1)}m`
        : '',
      offsideMeta: this.phase === 'offside' && this.pendingOffside
        ? `#${this.pendingOffside.number} ${this.pendingOffside.name} · ${Number(this.pendingOffside.margin || 0).toFixed(1)}m`
        : '',
      lineupCards: this.phase === 'lineup' ? this.lineupCards() : null,
      replayCam: this.replayCam || 1,
      replaySlow: !!this.replaySlow,
      replayVcr: this.phase === 'replay' ? this.replayVcrLabel() : '',
      tiredStarters: this.tiredStarters(),
      teamPress: !!(this.secondPresser || this.secondPresserAway) && this.phase === 'play',
      runnerHint: this.offscreenRunnerHint(),
      stoppage: this.stoppage ? this.stoppage.added : 0,
      fourthOfficial: (this.fourthBoardT || 0) > 0 && !!this.stoppage,
      lineup: this.phase === 'lineup',
      intro: this.phase === 'lineup',
      introTitle: `${(this.config?.home?.name || 'HOME').toUpperCase()} vs ${(this.config?.away?.name || 'AWAY').toUpperCase()}`,
      introMeta: `${({ sansiro: 'SAN SIRO', maracana: 'MARACANA', oldtrafford: 'OLD TRAFFORD' }[this.stadium] || 'SAN SIRO')} · ${(this.timeOfDay || 'day').toUpperCase()} · ${(this.weather || 'clear').toUpperCase()}`,
      fakeShot: (this.fakeShotT || 0) > 0 && this.phase === 'play',
      secondPresser: this.secondPresser,
      yellowCard: this.yellowCard,
      redCard: this.redCard,
      redCards: this.redCards || [0, 0],
      gkRush: !!(this.gkRushHold || this.gkRushAwayHold),
      offsideTrap: (this.offsideTrapT || 0) > 0,
      strategy: this.strategyLabel(),
      homeStrategy: this.strategyLabel(0),
      awayStrategy: this.strategyLabel(1),
      advantage: !!(this.advantage && this.phase === 'play'),
      oneTwo: !!(this.oneTwoRunner && (this.oneTwoRunner.runT || 0) > 0 && this.phase === 'play'),
      shield: !!this.shielding && this.phase === 'play',
      trophy: this.phase === 'trophy',
      trophyDone: !!this.trophyCeremony?.done,
      trophyLabel: this.trophyCeremony ? `CHAMPIONS! · ${this.trophyCeremony.teamName}` : '',
      training: !!this.training,
      trainingWall: !!this.trainingWall,
      directFk: this.phase === 'restart' && this.message === 'FREE KICK' && !!this.directFkCam,
      quickFk: this.phase === 'restart' && this.message === 'FREE KICK' && !!this.quickFk,
      setPieceTaker: this.setPieceTakerHud(),
      foul: this.phase === 'foul',
      callout: this.callout && this.callout !== this.banner ? this.callout : '',
      commentary: this.commentaryOn ? this.commentary : '',
      commentaryOn: !!this.commentaryOn,
      penalty: this.message === 'PENALTY KICK' || !!this.penaltyLive,
      penaltyAim: this.penaltyAim || 0,
      shootout: this.shootout,
      opponent: opp ? opp.name : '',
      opponentPos: this.positionTag(opp),
      opponentForm: opp ? formCard(opp) : formCard(null),
      opponentStamina: opp ? opp.stamina : 1,
      setPiece: this.phase === 'restart' ? this.message : '',
      cornerCurl: this.cornerCurl || 0,
      formation: this.formationId,
      mentality: this.mentality?.[0] ?? 2,
      awayMentality: this.mentality?.[1] ?? 2,
      weather: this.weather,
      cameraMode: this.cameraMode,
      cameraToast: this.cameraToastT > 0 ? this.cameraToast : '',
      gkHold: !!(this.ball.owner && this.ball.owner.role === 'gk' && this.isHumanTeam(this.ball.owner.team) && (this.phase === 'play' || this.message === 'GOAL KICK')),
      replayTelemetry: this.phase === 'replay' && !this.instantReplay ? this.telemetryLabel(this.replayTelemetry) : '',
      stadium: this.stadium,
      versus: !!this.versus,
      cpuVsCpu: !!this.cpuVsCpu,
      goalLower: (this.phase === 'goal' || (this.goalLowerT || 0) > 0) ? this.goalLowerThirdLabel() : '',
      dummyLetThrough: !!this.dummyLetThroughTriggered,
      shieldHoldUp: !!this.shieldHoldUpActive && this.phase === 'play',
      extraTime: !!this.extraTime,
      halfLabel: this.halfLabel(),
      subsLeft: this.subsLeft?.[0] ?? MAX_SUBS,
      subGraphic: this.subGraphic,
      motm: this.manOfTheMatch(),
      ratings: this.matchRatings(),
      shotLog: this.shotLog || [],
      scorers: [this.scorerLines(0), this.scorerLines(1)],
      goalCount: (this.goalLog || []).length,
      goalReel: !!this.goalReel?.active,
      offside: this.phase === 'offside',
      ball: this.ball,
      camX: this.look.x,
      camZ: this.look.z,
      players: this.pitchPlayers(),
      stats: this.stats,
      poss: [Math.round((this.stats[0].poss / possTotal) * 100), Math.round((this.stats[1].poss / possTotal) * 100)],
    };
  }

  result() {
    return {
      score: this.score,
      stats: this.stats,
      poss: this.hud().poss,
      motm: this.manOfTheMatch(),
    };
  }

  squadCards(team = 0) {
    return this.players
      .filter((p) => p.team === team && !p.sentOff)
      .sort((a, b) => a.slot - b.slot)
      .map((p) => ({
        id: p.id,
        slot: p.slot,
        name: p.name,
        number: p.number ?? (p.slot + 1),
        pos: this.positionTag(p),
        stamina: p.stamina ?? 1,
        yellow: !!p.yellow,
        red: !!p.red,
        ...formCard(p),
      }));
  }

  benchCards(team = 0) {
    return (this.benches?.[team] || []).map((p, idx) => ({
      idx,
      name: p.name,
      number: p.number,
      pos: p.pos,
      role: p.role,
      stamina: p.stamina ?? 1,
      used: !!p.used,
      ...formCard(p),
    }));
  }

  applySubstitution(team, slot, benchIdx) {
    if (this.mode !== 'match') return { ok: false, reason: 'NO MATCH' };
    if ((this.subsLeft?.[team] ?? 0) <= 0) return { ok: false, reason: 'NO SUBS LEFT' };
    const starter = this.players.find((p) => p.team === team && p.slot === slot);
    const bench = this.benches?.[team]?.[benchIdx];
    if (!starter || starter.sentOff || !bench || bench.used) return { ok: false, reason: 'INVALID SUB' };
    this.retired.push({
      team,
      name: starter.name,
      number: starter.number ?? (starter.slot + 1),
      pos: this.positionTag(starter),
      perf: { ...(starter.perf || emptyPerf()) },
    });
    const outName = starter.name;
    const outNumber = starter.number ?? (starter.slot + 1);
    bench.used = true;
    starter.name = bench.name;
    starter.number = bench.number;
    starter.stamina = 1;
    starter.yellow = false;
    starter.perf = emptyPerf();
    applyCondition(starter, bench.form || 'normal');
    starter.recoverT = 0;
    starter.feintT = 0;
    starter.runT = 0;
    starter.stamina = 1;
    this.subsLeft[team] = Math.max(0, (this.subsLeft[team] ?? MAX_SUBS) - 1);
    restylePlayer(starter.mesh, starter.kit || starter.mesh?.userData?.kit, starter.number, starter.name);
    this.pendingRunOns = this.pendingRunOns || [];
    this.pendingRunOns.push({
      player: starter,
      team,
      tx: starter.x,
      tz: starter.z,
    });
    this.subGraphic = {
      outNumber,
      outName,
      inNumber: starter.number,
      inName: starter.name,
    };
    this.subGraphicT = 0;
    this.subGraphicPending = true;
    this.showBanner('SUBSTITUTION', 1.1);
    this.noteStoppageEvent('sub');
    return { ok: true, graphic: this.subGraphic };
  }

  dugoutSpot(team = 0) {
    return {
      x: team === 0 ? -18.5 : 18.5,
      z: -PITCH.halfW - 2.15,
    };
  }

  refreshPendingRunOnTargets() {
    for (const item of this.pendingRunOns || []) {
      const p = item.player;
      if (!p) continue;
      const spot = this.formationSpot(p, true);
      item.tx = spot.x;
      item.tz = spot.z;
    }
  }

  armPendingRunOns() {
    if (!(this.pendingRunOns || []).length) return;
    if (this.paused) return;
    if (this.phase !== 'play' && this.phase !== 'kickoff' && this.phase !== 'restart') return;
    for (const item of this.pendingRunOns) {
      const p = item.player;
      if (!p || !this.isOnPitch(p)) continue;
      const dugout = this.dugoutSpot(item.team ?? p.team);
      p.x = dugout.x;
      p.z = dugout.z;
      p.subTx = item.tx;
      p.subTz = item.tz;
      p.subRunT = 3.4;
      p.stamina = 1;
      p.vx = 0;
      p.vz = 0;
    }
    this.pendingRunOns = [];
    if (this.subGraphicPending && this.subGraphic) {
      this.subGraphicT = 3.5;
      this.subGraphicPending = false;
    }
  }

  tickSubRunOn(dt) {
    for (const p of this.players) {
      if ((p.subRunT || 0) <= 0) continue;
      p.subRunT = Math.max(0, p.subRunT - dt);
      const dx = (p.subTx ?? p.x) - p.x;
      const dz = (p.subTz ?? p.z) - p.z;
      if (len(dx, dz) < 0.55 || p.subRunT <= 0) {
        p.subRunT = 0;
        p.x = p.subTx ?? p.x;
        p.z = p.subTz ?? p.z;
      } else {
        this.drivePlayer(p, dx, dz, true, dt, false);
      }
    }
  }

  autoSubs(team = 1) {
    if ((this.subsLeft?.[team] ?? 0) <= 0) return;
    const tired = this.players
      .filter((p) => p.team === team && p.role !== 'gk' && this.isOnPitch(p) && (p.stamina ?? 1) < 0.48)
      .sort((a, b) => (a.stamina ?? 1) - (b.stamina ?? 1));
    for (const p of tired) {
      if ((this.subsLeft?.[team] ?? 0) <= 0) break;
      const idx = (this.benches?.[team] || []).findIndex((b) => !b.used && b.role === p.role);
      const fallback = (this.benches?.[team] || []).findIndex((b) => !b.used && b.role !== 'gk');
      const pick = idx >= 0 ? idx : fallback;
      if (pick >= 0) this.applySubstitution(team, p.slot, pick);
    }
  }

  manOfTheMatch() {
    const cards = [];
    for (const p of this.players) {
      cards.push({
        team: p.team,
        name: p.name,
        number: p.number ?? (p.slot + 1),
        pos: this.positionTag(p),
        perf: p.perf || emptyPerf(),
        rating: playerRating(p.perf),
      });
    }
    for (const r of this.retired || []) {
      cards.push({
        team: r.team,
        name: r.name,
        number: r.number,
        pos: r.pos,
        perf: r.perf || emptyPerf(),
        rating: playerRating(r.perf),
      });
    }
    cards.sort((a, b) => b.rating - a.rating || (b.perf.goals - a.perf.goals) || (b.perf.assists - a.perf.assists));
    return cards[0] || null;
  }

  matchRatings() {
    const cards = [];
    for (const p of this.players) {
      cards.push({
        team: p.team,
        name: p.name,
        number: p.number ?? (p.slot + 1),
        pos: this.positionTag(p),
        rating: playerRating(p.perf),
      });
    }
    for (const r of this.retired || []) {
      cards.push({
        team: r.team,
        name: r.name,
        number: r.number,
        pos: r.pos,
        rating: playerRating(r.perf),
      });
    }
    cards.sort((a, b) => b.rating - a.rating || a.number - b.number);
    return cards.slice(0, 6);
  }

  setCameraMode(mode) {
    this.cameraMode = CAMERA_MODES.includes(mode) ? mode : 'wide';
    return this.cameraMode;
  }

  setStadium(id) {
    this.stadium = applyStadium(this.world, this.scene, id);
    applyTimeOfDay(this.world, this.scene, this.renderer, this.timeOfDay);
    applyStadium(this.world, this.scene, this.stadium);
    return this.stadium;
  }

  setMenuMode() {
    this.mode = 'menu';
    this.paused = false;
    this.clearPlayers();
    this.resetIdleBall();
    this.banner = '';
    this.timeOfDay = 'day';
    this.weather = 'clear';
    this.shielding = false;
    this.clearTrophyCeremony();
    this.cameraMode = 'wide';
    this.versus = false;
    this.cpuVsCpu = false;
    this.onlineRole = '';
    this.extraTime = false;
    this.subGraphic = null;
    this.subGraphicT = 0;
    this.applyWeather();
    this.clearOffside();
    this.yellowCard = null;
    this.redCard = null;
    this.training = false;
    this.trainingWall = false;
    this.directFkCam = false;
    this.quickFk = false;
    this.panenkaLive = false;
    this.setPieceTakerIndex = 0;
    this.pendingFoul = null;
    this.crowdPulse = 0;
    this.callout = '';
    this.calloutT = 0;
    this.penaltyLive = false;
    this.shootout = null;
    this.mentality = [2, 2];
    this.strategy = null;
    this.strategies = [null, null];
    this.keeperUp = null;
    this.skillHeldLive = [false, false];
    this.forceSkillPreview = false;
    applyTimeOfDay(this.world, this.scene, this.renderer, 'day');
    if (this.world.aim) this.world.aim.visible = false;
    updateCurlTrajectory(this.world, null);
    if (this.cornerRing) this.cornerRing.visible = false;
    if (this.passTargetRing) this.passTargetRing.visible = false;
    if (this.world.jumbotron) this.world.jumbotron.visible = false;
  }

  penaltySpot(attackingTeam) {
    const goalX = this.oppGoalX(attackingTeam);
    return { x: goalX - Math.sign(goalX || 1) * 11, z: 0, goalX };
  }

  placePenaltyPlayers(attackingTeam, taker) {
    const { x: spotX, z: spotZ, goalX } = this.penaltySpot(attackingTeam);
    const inward = -Math.sign(goalX || 1);
    taker.x = spotX + inward * 1.15;
    taker.z = spotZ;
    taker.facing = Math.atan2(0, goalX - taker.x);
    taker.vx = 0;
    taker.vz = 0;
    const others = this.players.filter((p) => p !== taker);
    let ai = 0;
    let di = 0;
    for (const p of others) {
      p.vx = 0;
      p.vz = 0;
      if (p.role === 'gk' && p.team !== attackingTeam) {
        p.x = goalX + inward * 0.55;
        p.z = 0;
        p.facing = inward > 0 ? 0 : Math.PI;
        continue;
      }
      if (p.role === 'gk') {
        p.x = this.ownGoalX(p.team) + this.attackDir(p.team) * 8;
        p.z = 0;
        continue;
      }
      const side = p.team === attackingTeam ? ai++ : di++;
      const row = p.team === attackingTeam ? 18.6 : 20.4;
      p.x = goalX + inward * row;
      p.z = ((side % 5) - 2) * 3.4;
      p.facing = Math.atan2(-p.z, goalX - p.x);
    }
    clearOwner(this.ball);
    this.ball.x = spotX;
    this.ball.z = spotZ;
    this.ball.y = 0.13;
    this.ball.vx = this.ball.vy = this.ball.vz = 0;
    this.giveBall(taker);
  }

  awardPenalty(team) {
    const taker = this.players.find((p) => p.team === team && p.slot === 9)
      || this.nearestRestartTaker(team, this.penaltySpot(team).x, 0);
    this.penaltyTeam = team;
    this.penaltyAim = 0;
    this.penaltyLive = false;
    this.replayLabel = false;
    this.replayFrames = [];
    this.placePenaltyPlayers(team, taker);
    this.phase = 'restart';
    this.phaseT = 1.2;
    this.message = 'PENALTY KICK';
    this.setPieceT = 0;
    this.setPieceTeam = team;
    this.setControlled(team, taker.id);
    this.showBanner('PENALTY KICK', 1.15);
    this.showCallout('PENALTY!', 1.35);
    this.audio.whistle(false);
    this.audio.swellCrowd(0.55);
    taker.possessT = 0;
  }

  takePenalty(taker, power = 0.7) {
    if (!taker) {
      this.phase = 'play';
      return;
    }
    const goalX = this.oppGoalX(taker.team);
    const aim = clamp(this.penaltyAim || 0, -1, 1);
    const used = clamp(power, 0.28, 1);
    const targetZ = aim * 3.15;
    const targetY = 0.42 + used * 1.35 + (Math.abs(aim) > 0.72 ? 0.18 : 0);
    const dx = goalX - this.ball.x;
    const dz = targetZ - this.ball.z;
    const dist = len(dx, dz) || 1;
    const speed = 16.5 + used * 10.5;
    const gk = this.players.find((p) => p.team !== taker.team && p.role === 'gk');
    if (gk) {
      const guess = (Math.random() * 2.4) - 1.2;
      gk.diveZ = clamp(guess * 3.1, -3.4, 3.4);
      gk.diveY = 0.7 + Math.random() * 0.8;
      gk.diveT = 0.62;
      gk.diveLock = 0.8;
      gk.diveSide = gk.diveZ >= 0 ? 1 : -1;
    }
    taker.facing = Math.atan2(dz, dx);
    this.phase = 'play';
    this.clearCharges();
    this.releaseBall(taker, (dx / dist) * speed, 0.55 + used * 1.4, (dz / dist) * speed);
    this.ball.y = 0.22;
    this.ball.vy = 0.7 + used * 1.8;
    void targetY;
    taker.kickT = 0.42;
    this.noteShot(taker);
    this.stampShotTelemetry(taker, 'penalty');
    this.stats[taker.team].shots += 1;
    this.stats[taker.team].onTarget += 1;
    this.audio.kick(0.42 + used * 0.4, 'shot');
    this.penaltyLive = true;
    this.panenkaLive = false;
    this.penaltyFlightT = 0;
    this.penaltyTeam = taker.team;
    this.message = 'PENALTY KICK';
  }

  takePanenka(taker) {
    if (!taker) {
      this.phase = 'play';
      return;
    }
    const goalX = this.oppGoalX(taker.team);
    const dx = goalX - this.ball.x;
    const dz = 0 - this.ball.z;
    const dist = len(dx, dz) || 1;
    const gk = this.players.find((p) => p.team !== taker.team && p.role === 'gk');
    if (gk) {
      const side = gk.z >= 0 ? -1 : 1;
      gk.diveZ = side * 3.25;
      gk.diveY = 0.52;
      gk.diveT = 0.72;
      gk.diveLock = 0.88;
      gk.diveSide = side;
    }
    taker.facing = Math.atan2(0, goalX - taker.x);
    this.phase = 'play';
    this.clearCharges();
    this._releaseBackspin = 12.4;
    const dir = Math.sign(goalX) || 1;
    this.releaseBall(taker, dir * 11.2, 6.85, 0);
    this.ball.x = taker.x + dir * 0.7;
    this.ball.z = 0;
    this.ball.y = 0.24;
    this.ball.vx = dir * 11.2;
    this.ball.vy = 6.85;
    this.ball.vz = 0;
    this.ball.curl = 0;
    taker.kickT = 0.42;
    this.noteShot(taker);
    this.stampShotTelemetry(taker, 'penalty');
    this.stats[taker.team].shots += 1;
    this.stats[taker.team].onTarget += 1;
    this.audio.kick(0.28, 'shot');
    this.penaltyLive = true;
    this.panenkaLive = true;
    this.penaltyFlightT = 0;
    this.penaltyTeam = taker.team;
    this.message = 'PENALTY KICK';
    this.showCallout('PANENKA!', 1.45);
    this.showCommentary('A cheeky Panenka chip down the middle!', 2.2);
  }

  updatePenaltyLive(dt) {
    if (!this.penaltyLive) return;
    if (this.panenkaLive && !this.ball.owner) {
      this.ball.vz *= 0.12;
      this.ball.z *= 0.78;
      this.ball.curl = 0;
    }
    this.penaltyFlightT = (this.penaltyFlightT || 0) + dt;
    const gk = this.players.find((p) => p.team !== this.penaltyTeam && p.role === 'gk');
    if (gk && this.ball.owner === gk) {
      this.resolvePenaltyMiss('SAVED');
      return;
    }
    const inMouth = Math.abs(this.ball.z) <= PITCH.goalW / 2 + 0.08 && this.ball.y <= PITCH.goalH + 0.08;
    const pastLine = Math.abs(this.ball.x) > PITCH.halfL + 0.08;
    if (this.panenkaLive && pastLine && inMouth) return;
    if (this.penaltyFlightT > 2.6 && ballSpeed(this.ball) < 4.2) {
      this.resolvePenaltyMiss('SAVED');
    }
  }

  resolvePenaltyMiss(reason = 'SAVED') {
    if (!this.penaltyLive && !this.shootout?.active) return;
    this.penaltyLive = false;
    if (reason === 'SAVED') this.showCallout('SUPERB SAVE!', 1.25);
    else this.showCallout(reason, 1.1);
    this.audio.gasp();
    if (this.shootout?.active) {
      this.recordShootoutKick(false);
      this.phase = 'shootoutWait';
      this.phaseT = 1.35;
      clearOwner(this.ball);
      this.ball.vx = this.ball.vy = this.ball.vz = 0;
      return;
    }
    const defending = this.penaltyTeam === 0 ? 1 : 0;
    this.goalKick(defending);
  }

  shootoutScore(team) {
    return (this.shootout?.kicks?.[team] || []).filter(Boolean).length;
  }

  startShootout(fromKickoff = false) {
    this.shootout = this.shootout?.active
      ? this.shootout
      : { active: true, kicks: [[], []], order: 0, sudden: false, done: false };
    this.shootout.active = true;
    this.shootout.done = false;
    this.half = 2;
    this.paused = false;
    this.penaltyLive = false;
    this.replayLabel = false;
    this.replayFrames = [];
    this.phase = 'play';
    this.showBanner(fromKickoff ? 'PENALTY SHOOTOUT' : 'PENALTY SHOOTOUT', 1.5);
    this.showCallout('PENALTY SHOOTOUT', 1.4);
    this.audio.whistle(true);
    this.prepareShootoutKick();
  }

  prepareShootoutKick() {
    if (!this.shootout?.active) return;
    const team = this.shootout.order % 2;
    this.awardPenalty(team);
    this.showBanner(`PENALTY SHOOTOUT   ${this.shootoutScore(0)} - ${this.shootoutScore(1)}`, 1.2);
  }

  recordShootoutKick(scored) {
    if (!this.shootout?.active) return;
    const team = this.shootout.order % 2;
    this.shootout.kicks[team].push(!!scored);
    this.shootout.order += 1;
  }

  shootoutDecided() {
    const a = this.shootout.kicks[0];
    const b = this.shootout.kicks[1];
    const sa = this.shootoutScore(0);
    const sb = this.shootoutScore(1);
    if (a.length < 5 || b.length < 5) {
      const remainA = 5 - a.length;
      const remainB = 5 - b.length;
      if (sa > sb + remainB) return 0;
      if (sb > sa + remainA) return 1;
      return -1;
    }
    if (a.length === b.length && sa !== sb) return sa > sb ? 0 : 1;
    this.shootout.sudden = true;
    return -1;
  }

  advanceShootout() {
    if (!this.shootout?.active) return;
    const winner = this.shootoutDecided();
    if (winner === 0 || winner === 1) {
      this.shootout.active = false;
      this.shootout.done = true;
      this.shootout.winner = winner;
      this.phase = 'fulltime';
      this.showBanner('FULL TIME', 1.6);
      this.audio.whistle('triple');
      return;
    }
    this.prepareShootoutKick();
  }

  setPieceTakerHud() {
    if (this.phase !== 'restart' || !this.ball.owner) return null;
    if (this.message !== 'FREE KICK' && this.message !== 'INDIRECT FREE KICK' && this.message !== 'CORNER KICK') return null;
    if (!this.isHumanTeam(this.ball.owner.team)) return null;
    const taker = this.ball.owner;
    const ratings = this.setPieceRatings(taker);
    return { name: taker.name, number: taker.number, pwr: ratings.pwr, curl: ratings.curl, id: taker.id };
  }

  stageDirectFreeKick(dist = 23.8) {
    this.skipToPlay();
    const team = 0;
    const goalX = this.oppGoalX(team);
    const x = goalX - this.attackDir(team) * dist;
    this.awardFreeKick(team, x, 2.1);
    this.fkCurl = 0.42;
    this.fkDip = 0.28;
    this.setPieceT = 0.2;
    this.phaseT = 8;
    this.controlled = this.ball.owner ? this.ball.owner.id : this.controlled;
  }

  stageQuickFreeKick() {
    this.skipToPlay();
    this.awardFreeKick(0, 0, 2.2);
    this.setPieceT = 0.2;
    this.phaseT = 8;
  }

  stagePenalty() {
    this.skipToPlay();
    this.awardPenalty(0);
    this.setPieceT = 0.4;
  }

  stagePanenka() {
    this.stagePenalty();
    const taker = this.ball.owner;
    if (taker) this.takePanenka(taker);
  }

  clearSceneHud() {
    this.callout = '';
    this.calloutT = 0;
    this.banner = '';
    this.bannerT = 0;
    this.commentary = '';
    this.commentaryT = 0;
    this.backheelPillT = 0;
    this.backheelCoolT = 0;
    this.rabonaPillT = 0;
    this.drivenCrossPillT = 0;
    this.cutbackPillT = 0;
    this.roulettePillT = 0;
    this.knockOnPillT = 0;
    this.subGraphic = null;
    this.subGraphicT = 0;
    this.subGraphicPending = false;
  }

  skipToPlay() {
    this.closeupPinT = 0;
    this.closeupPin = null;
    this.phase = 'play';
    this.phaseT = 0;
    this.graceT = 0;
    this.offsideKickExempt = false;
    this.message = 'PLAY';
    this.passInFlight = null;
    this.stoppage = null;
    this.forceSecondMan = false;
    this.secondPresser = null;
    this.secondPresserAway = null;
    this.knucklePillT = 0;
    this.fingertipPillT = 0;
    this.wallJumpPillT = 0;
    this.wallJumpArmed = false;
    this.roulettePillT = 0;
    this.knockOnPillT = 0;
    this.backheelPillT = 0;
    this.backheelCoolT = 0;
    this.rabonaPillT = 0;
    this.drivenCrossPillT = 0;
    this.cutbackPillT = 0;
    this.rouletteT = 0;
    this.roulettePlayer = null;
    this.bodyFeintT = 0;
    this.bodyFeintPlayer = null;
    this.sprintTapT = [0, 0];
    this.cornerZone = 'spot';
    this.clearOffside();
    this.shortCornerMate = null;
    if (this.cornerRing) this.cornerRing.visible = false;
    if (this.passTargetRing) this.passTargetRing.visible = false;
    this.keeperUp = null;
    this.keeperParries = this.keeperParries || 0;
    this.keeperCatches = this.keeperCatches || 0;
    this.forceSkillPreview = false;
    if (this.fkFoam) {
      this.fkFoam.visible = false;
      this.fkFoamLive = false;
      this.fkFoamT = 0;
    }
    if (this.ball) {
      this.ball.knuckle = false;
      this.ball.knuckleT = 0;
    }
    this.advantage = null;
    this.pendingFoul = null;
    this.oneTwoRunner = null;
    this.cameraFlashT = 0;
    this.crowdWaveT = 0;
    this.quickFk = false;
    updateCurlTrajectory(this.world, null);
    this.panenkaLive = false;
    this.replayLabel = false;
  }

  parkIdlePlayers() {
    for (const p of this.players) {
      p.vx = 0;
      p.vz = 0;
      p.kickT = 0;
      p.jostleT = 0;
    }
  }

  stageV47Closeup() {
    this.stageV46Closeup();
    const carrier = this.userPlayer();
    const press = this.players.find((p) => p.team === 1 && p.role !== 'gk');
    if (carrier) {
      carrier.facing = Math.PI - 0.35;
      carrier.x = -0.62;
      carrier.z = 5.28;
    }
    if (press) {
      press.facing = Math.PI + 0.40;
      press.x = 0.68;
      press.z = 5.40;
    }
    this.closeupPinT = 8;
    this.closeupPin = [carrier, press].filter(Boolean).map((p) => ({
      p,
      x: p.x,
      z: p.z,
      facing: p.facing,
    }));
    this.camPos.set(0.00, 1.14, 1.62);
    this.look.set(0.02, 1.02, 5.34);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 33;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
  }

  stageV49Closeup() {
    this.stageV48Closeup();
    this.camPos.set(0.02, 1.30, 2.42);
    this.look.set(0.01, 1.20, 5.24);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 31;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
  }

  stageV49Touchline() {
    this.stageV48Touchline();
  }

  stageV50Closeup() {
    this.stageV49Closeup();
    this.camPos.set(0.02, 1.26, 2.48);
    this.look.set(0.01, 1.12, 5.24);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 32;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
  }

  stageV50Touchline() {
    this.stageV49Touchline();
  }

  stageV51Closeup() {
    this.stageV50Closeup();
    const italy = this.players.find((p) => p.team === 1 && p.role !== 'gk' && this.isOnPitch(p));
    const brazil = this.players.find((p) => p.team === 0 && p.role !== 'gk' && this.isOnPitch(p));
    if (italy) {
      italy.facing = -Math.PI / 2;
      italy.x = 0.54;
      italy.z = 5.24;
      if (italy.mesh) italy.mesh.rotation.y = Math.PI / 2;
    }
    if (brazil) {
      brazil.facing = Math.PI / 2;
      brazil.x = -0.52;
      brazil.z = 5.24;
      if (brazil.mesh) brazil.mesh.rotation.y = -Math.PI / 2;
    }
    this.closeupPinT = 8;
    this.closeupPin = [italy, brazil].filter(Boolean).map((p) => ({
      p,
      x: p.x,
      z: p.z,
      facing: p.facing,
    }));
    this.camPos.set(0.02, 1.16, 1.88);
    this.look.set(0.01, 0.98, 5.24);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 36;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
  }

  stageV51Touchline() {
    this.stageV50Touchline();
  }

  stageV52Closeup() {
    this.stageV51Closeup();
    const italy = this.players.find((p) => p.team === 1 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 1 && p.role !== 'gk' && this.isOnPitch(p));
    const brazil = this.players.find((p) => p.team === 0 && p.slot === 3 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 0 && p.role !== 'gk' && this.isOnPitch(p));
    if (brazil) {
      brazil.facing = Math.PI / 2;
      brazil.x = -0.58;
      brazil.z = 5.24;
      if (brazil.mesh) brazil.mesh.rotation.y = -Math.PI / 2;
    }
    if (italy) {
      italy.facing = -Math.PI / 2;
      italy.x = 0.50;
      italy.z = 5.24;
      if (italy.mesh) italy.mesh.rotation.y = Math.PI / 2;
    }
    this.closeupPin = [italy, brazil].filter(Boolean).map((p) => ({
      p,
      x: p.x,
      z: p.z,
      facing: p.facing,
    }));
    this.camPos.set(0.02, 1.18, 1.42);
    this.look.set(0.01, 1.00, 5.24);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 38;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
  }

  stageV52Touchline() {
    this.stageV51Touchline();
  }

  stageV53Closeup() {
    this.stageV52Closeup();
  }

  stageV53Touchline() {
    this.stageV52Touchline();
  }

  stageV54Closeup() {
    this.stageV53Closeup();
  }

  stageV54Touchline() {
    this.stageV53Touchline();
  }

  stageV55Closeup() {
    this.stageV54Closeup();
  }

  stageV55Touchline() {
    this.stageV54Touchline();
  }

  stageV58Closeup() {
    this.stageV57Closeup();
  }

  stageV58Touchline() {
    this.stageV57Touchline();
  }

  stageV59Closeup() {
    this.stageV58Closeup();
  }

  stageV59Touchline() {
    this.stageV58Touchline();
  }

  stageV60Closeup() {
    this.stageV59Closeup();
  }

  stageV60Touchline() {
    this.stageV59Touchline();
  }

  stageV61Closeup() {
    this.stageV60Closeup();
  }

  stageV61Touchline() {
    this.stageV60Touchline();
  }

  stageV62Closeup() {
    this.stageV61Closeup();
  }

  stageV62Touchline() {
    this.stageV61Touchline();
  }

  stageV64Closeup() {
    this.stageV64FrontCloseup();
  }

  stageV64Touchline() {
    this.stageV63Touchline();
  }

  stageV65Closeup() {
    this.stageV65FrontCloseup();
  }

  stageV65Touchline() {
    this.stageV64Touchline();
  }

  stageV66Closeup() {
    this.stageV66FrontCloseup();
  }

  stageV66Touchline() {
    this.stageV65Touchline();
  }

  stageV66FrontCloseup() {
    this.stageV65FrontCloseup();
    const faceCam = -Math.PI / 2;
    const pins = [];
    for (const team of [1, 0]) {
      const p = this.players.find((pl) => pl.team === team && pl.slot === 9 && this.isOnPitch(pl))
        || this.players.find((pl) => pl.team === team && pl.role !== 'gk' && this.isOnPitch(pl));
      if (!p) continue;
      p.x = team === 1 ? 0.50 : -0.50;
      p.z = 5.22;
      p.facing = faceCam;
      p.aimFacing = faceCam;
      p.vx = 0;
      p.vz = 0;
      p.kickT = 0;
      p.shield = false;
      p.jostleT = 0;
      p.jostle = 0;
      if (p.mesh) p.mesh.rotation.y = -p.facing;
      pins.push({ p, x: p.x, z: p.z, facing: p.facing });
    }
    this.closeupPinT = 12;
    this.closeupPin = pins;
    this.camPos.set(0.00, 1.48, 2.55);
    this.look.set(0.00, 1.46, 5.22);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 32;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 12;
  }

  stageV65FrontCloseup() {
    this.stageV64FrontCloseup();
    const italy = this.players.find((p) => p.team === 1 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 1 && p.role !== 'gk' && this.isOnPitch(p));
    const brazil = this.players.find((p) => p.team === 0 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 0 && p.role !== 'gk' && this.isOnPitch(p));
    const faceCam = -Math.PI / 2;
    if (italy) {
      italy.x = 0.52;
      italy.z = 5.22;
      italy.facing = faceCam;
      italy.vx = 0;
      italy.vz = 0;
      italy.kickT = 0;
      if (italy.mesh) italy.mesh.rotation.y = -italy.facing;
    }
    if (brazil) {
      brazil.x = -0.50;
      brazil.z = 5.24;
      brazil.facing = faceCam;
      brazil.vx = 0;
      brazil.vz = 0;
      brazil.kickT = 0;
      if (brazil.mesh) brazil.mesh.rotation.y = -brazil.facing;
    }
    this.closeupPinT = 8;
    this.closeupPin = [italy, brazil].filter(Boolean).map((p) => ({
      p,
      x: p.x,
      z: p.z,
      facing: p.facing,
    }));
    this.camPos.set(0.00, 1.54, 3.18);
    this.look.set(0.00, 1.56, 5.22);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 30;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
  }

  stageV64FrontCloseup() {
    this.stageV63FrontCloseup();
    const italy = this.players.find((p) => p.team === 1 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 1 && p.role !== 'gk' && this.isOnPitch(p));
    const brazil = this.players.find((p) => p.team === 0 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 0 && p.role !== 'gk' && this.isOnPitch(p));
    this.camPos.set(0.00, 1.50, 3.62);
    this.look.set(0.00, 1.52, 5.20);
    if (italy) {
      italy.x = 0.48;
      italy.z = 5.18;
      italy.facing = -Math.PI / 2 - 0.08;
      italy.vx = 0;
      italy.vz = 0;
      if (italy.mesh) italy.mesh.rotation.y = -italy.facing;
    }
    if (brazil) {
      brazil.x = -0.42;
      brazil.z = 5.22;
      brazil.facing = -Math.PI / 2 + 0.42;
      brazil.vx = 0;
      brazil.vz = 0;
      if (brazil.mesh) brazil.mesh.rotation.y = -brazil.facing;
    }
    this.closeupPinT = 8;
    this.closeupPin = [italy, brazil].filter(Boolean).map((p) => ({
      p,
      x: p.x,
      z: p.z,
      facing: p.facing,
    }));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 32;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
  }

  stageV63Closeup() {
    this.stageV63FrontCloseup();
  }

  stageV63Touchline() {
    this.stageV62Touchline();
  }

  stageV63FrontCloseup() {
    this.stageV62FrontCloseup();
    const italy = this.players.find((p) => p.team === 1 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 1 && p.role !== 'gk' && this.isOnPitch(p));
    const brazil = this.players.find((p) => p.team === 0 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 0 && p.role !== 'gk' && this.isOnPitch(p));
    const faceCam = -Math.PI / 2;
    if (italy) {
      italy.x = 0.46;
      italy.z = 5.20;
      italy.facing = faceCam - 0.10;
      italy.vx = 0;
      italy.vz = 0;
      italy.kickT = 0;
      if (italy.mesh) italy.mesh.rotation.y = -italy.facing;
    }
    if (brazil) {
      brazil.x = -0.28;
      brazil.z = 5.20;
      brazil.facing = faceCam - 0.10 + Math.PI / 2;
      brazil.vx = 0;
      brazil.vz = 0;
      brazil.kickT = 0;
      if (brazil.mesh) brazil.mesh.rotation.y = -brazil.facing;
    }
    this.closeupPinT = 8;
    this.closeupPin = [italy, brazil].filter(Boolean).map((p) => ({
      p,
      x: p.x,
      z: p.z,
      facing: p.facing,
    }));
    this.camPos.set(0.00, 1.48, 3.78);
    this.look.set(0.00, 1.54, 5.20);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 34;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
  }

  stageV62FrontCloseup() {
    this.stageV61FrontCloseup();
    const faceCam = Math.atan2(this.camPos.z - 5.18, this.camPos.x - 0.0);
    const italy = this.players.find((p) => p.team === 1 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 1 && p.role !== 'gk' && this.isOnPitch(p));
    const brazil = this.players.find((p) => p.team === 0 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 0 && p.role !== 'gk' && this.isOnPitch(p));
    if (italy) {
      italy.x = 0.58;
      italy.z = 5.22;
      italy.facing = Math.atan2(this.camPos.z - italy.z, this.camPos.x - italy.x);
      italy.vx = 0;
      italy.vz = 0;
      if (italy.mesh) italy.mesh.rotation.y = -italy.facing;
    }
    if (brazil) {
      brazil.x = -0.58;
      brazil.z = 5.22;
      brazil.facing = Math.atan2(this.camPos.z - brazil.z, this.camPos.x - brazil.x);
      brazil.vx = 0;
      brazil.vz = 0;
      if (brazil.mesh) brazil.mesh.rotation.y = -brazil.facing;
    }
    this.closeupPinT = 8;
    this.closeupPin = [italy, brazil].filter(Boolean).map((p) => ({
      p,
      x: p.x,
      z: p.z,
      facing: p.facing,
    }));
    this.camPos.set(0.10, 1.52, 2.36);
    this.look.set(0.00, 1.58, 5.22);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 28;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
    void faceCam;
  }

  stageV61FrontCloseup() {
    this.stageV57Closeup();
    const italy = this.players.find((p) => p.team === 1 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 1 && p.role !== 'gk' && this.isOnPitch(p));
    const brazil = this.players.find((p) => p.team === 0 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 0 && p.role !== 'gk' && this.isOnPitch(p));
    if (italy) {
      italy.x = 0.62;
      italy.z = 5.18;
      italy.facing = Math.PI * 1.42;
      italy.vx = 0;
      italy.vz = 0;
      if (italy.mesh) italy.mesh.rotation.y = -italy.facing;
    }
    if (brazil) {
      brazil.x = -0.62;
      brazil.z = 5.18;
      brazil.facing = Math.PI * 1.42;
      brazil.vx = 0;
      brazil.vz = 0;
      if (brazil.mesh) brazil.mesh.rotation.y = -brazil.facing;
    }
    this.closeupPinT = 8;
    this.closeupPin = [italy, brazil].filter(Boolean).map((p) => ({
      p,
      x: p.x,
      z: p.z,
      facing: p.facing,
    }));
    this.camPos.set(0.22, 1.42, 2.55);
    this.look.set(0.00, 1.34, 5.18);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 32;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
  }

  stageV57Closeup() {
    this.stageV56Closeup();
    const italy = this.players.find((p) => p.team === 1 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 1 && p.role !== 'gk' && this.isOnPitch(p));
    const brazil = this.players.find((p) => p.team === 0 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 0 && p.role !== 'gk' && this.isOnPitch(p));
    const runner = this.players.find((p) => p.team === 0 && p.slot === 10 && this.isOnPitch(p))
      || this.players.find((p) => p !== italy && p !== brazil && p.role !== 'gk' && this.isOnPitch(p));
    if (italy) {
      italy.x = 1.05;
      italy.z = 5.35;
      italy.facing = Math.PI * 1.5;
      italy.vx = 0;
      italy.vz = 0;
      italy.kickT = 0;
      italy.diveT = 0;
      italy.headerT = 0;
      if (italy.mesh) italy.mesh.rotation.y = -italy.facing;
    }
    if (brazil) {
      brazil.x = -1.05;
      brazil.z = 5.35;
      brazil.facing = Math.PI / 2;
      brazil.vx = 0;
      brazil.vz = 0;
      brazil.kickT = 0;
      brazil.diveT = 0;
      brazil.headerT = 0;
      if (brazil.mesh) brazil.mesh.rotation.y = -brazil.facing;
    }
    if (runner) {
      runner.x = 0.02;
      runner.z = 6.85;
      runner.facing = 0;
      runner.vx = 5.6;
      runner.vz = 0;
      runner.sprinting = false;
      if (runner.mesh) runner.mesh.rotation.y = -runner.facing;
    }
    this.closeupPinT = 8;
    this.closeupPin = [italy, brazil, runner].filter(Boolean).map((p) => ({
      p,
      x: p.x,
      z: p.z,
      facing: p.facing,
      run: p === runner,
      vx: p === runner ? 5.6 : 0,
      vz: 0,
    }));
    this.camPos.set(0.02, 1.42, 0.18);
    this.look.set(0.01, 1.12, 5.55);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 36;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
  }

  stageV57Touchline() {
    this.stageV56Touchline();
  }

  stageV56Closeup() {
    this.stageV55Closeup();
    const italy = this.players.find((p) => p.team === 1 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 1 && p.role !== 'gk' && this.isOnPitch(p));
    const brazil = this.players.find((p) => p.team === 0 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 0 && p.role !== 'gk' && this.isOnPitch(p));
    if (italy) {
      italy.x = 0.78;
      italy.z = 5.24;
      italy.facing = Math.PI * 1.5;
      italy.vx = 0;
      italy.vz = 0;
      if (italy.mesh) italy.mesh.rotation.y = -italy.facing;
    }
    if (brazil) {
      brazil.x = -0.78;
      brazil.z = 5.24;
      brazil.facing = Math.PI / 2;
      brazil.vx = 0;
      brazil.vz = 0;
      if (brazil.mesh) brazil.mesh.rotation.y = -brazil.facing;
    }
    this.closeupPinT = 8;
    this.closeupPin = [italy, brazil].filter(Boolean).map((p) => ({
      p,
      x: p.x,
      z: p.z,
      facing: p.facing,
    }));
    this.camPos.set(0.02, 1.22, 2.08);
    this.look.set(0.01, 1.14, 5.24);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 31;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
  }

  stageV56Touchline() {
    this.stageV55Touchline();
  }

  stageV48Closeup() {
    this.stageV47Closeup();
    const italy = this.players.find((p) => p.team === 1 && p.role !== 'gk' && this.isOnPitch(p));
    const brazil = this.players.find((p) => p.team === 0 && p.role !== 'gk' && this.isOnPitch(p));
    for (const p of this.players) {
      if (p === italy || p === brazil) continue;
      p.x = p.team === 0 ? -30 - p.slot : 30 + p.slot;
      p.z = -24;
      p.vx = 0;
      p.vz = 0;
    }
    const settle = (p) => {
      if (!p) return;
      p.vx = 0;
      p.vz = 0;
      p.jostleT = 0;
      p.kickT = 0;
      p.tackleT = 0;
      p.stumbleT = 0;
      p.trapT = 0;
      p.slide = false;
    };
    settle(italy);
    settle(brazil);
    if (italy) {
      italy.facing = -Math.PI / 2;
      italy.x = 0.52;
      italy.z = 5.24;
      if (italy.mesh) italy.mesh.rotation.y = Math.PI / 2;
    }
    if (brazil) {
      brazil.facing = Math.PI / 2;
      brazil.x = -0.50;
      brazil.z = 5.24;
      if (brazil.mesh) brazil.mesh.rotation.y = -Math.PI / 2;
    }
    this.closeupPinT = 8;
    this.closeupPin = [italy, brazil].filter(Boolean).map((p) => ({
      p,
      x: p.x,
      z: p.z,
      facing: p.facing,
    }));
    this.camPos.set(0.02, 1.24, 2.58);
    this.look.set(0.01, 1.12, 5.24);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 32;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
  }

  stageV48Touchline() {
    this.stageV47Touchline();
  }

  stageV47Touchline() {
    this.stageV46Touchline();
  }

  stageV46Closeup() {
    this.stageV45Closeup();
    const carrier = this.userPlayer();
    const press = this.players.find((p) => p.team === 1 && p.role !== 'gk');
    if (carrier) {
      carrier.facing = -Math.PI / 2 + 0.18;
      carrier.x = -0.62;
      carrier.z = 5.35;
    }
    if (press) {
      press.facing = -Math.PI / 2 - 0.22;
      press.x = 0.70;
      press.z = 5.48;
    }
    this.closeupPinT = 8;
    this.closeupPin = [carrier, press].filter(Boolean).map((p) => ({
      p,
      x: p.x,
      z: p.z,
      facing: p.facing,
    }));
    this.camPos.set(0.08, 1.22, 1.55);
    this.look.set(0.02, 0.96, 5.42);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 34;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
  }

  stageV46Touchline() {
    this.stageV45Touchline();
  }

  stageV45Closeup() {
    this.stageV44Closeup();
    const carrier = this.userPlayer();
    const press = this.players.find((p) => p.team === 1 && p.role !== 'gk');
    if (carrier) {
      carrier.facing = -Math.PI / 2 + 0.18;
      carrier.x = -0.85;
      carrier.z = 5.55;
    }
    if (press) {
      press.facing = -Math.PI / 2 - 0.22;
      press.x = 0.55;
      press.z = 5.72;
    }
    this.closeupPinT = 6;
    this.closeupPin = [carrier, press].filter(Boolean).map((p) => ({
      p,
      x: p.x,
      z: p.z,
      facing: p.facing,
    }));
    this.camPos.set(-0.05, 1.46, 2.05);
    this.look.set(-0.10, 1.10, 5.62);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 30;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 8;
  }

  stageV45Touchline() {
    this.stageV44Touchline();
  }

  stageV44Closeup() {
    this.stageV43Closeup();
    const carrier = this.userPlayer();
    const press = this.players.find((p) => p.team === 1 && p.role !== 'gk');
    this.closeupPinT = 4.2;
    this.closeupPin = [carrier, press].filter(Boolean).map((p) => ({
      p,
      x: p.x,
      z: p.z,
      facing: p.facing,
    }));
  }

  stageV44Touchline() {
    this.stageV43Touchline();
  }

  stageV44SprintCutStrike(kind = 'sprint') {
    this.stageV43SprintCutStrike(kind);
    if (kind === 'cut') {
      const carrier = this.userPlayer();
      if (carrier) {
        carrier.cutPlantT = 0.28;
        carrier.cutSide = 1;
        carrier.brakeT = 0.28;
        this.turf?.spawn(carrier.x, carrier.z, 12, 'cut');
      }
    }
  }

  stageV43Closeup() {
    this.skipToPlay();
    this.parkIdlePlayers();
    const carrier = this.userPlayer();
    const press = this.players.find((p) => p.team === 1 && p.role !== 'gk');
    const mate = this.players.find((p) => p.team === 0 && p !== carrier && p.role !== 'gk');
    carrier.x = -1.15;
    carrier.z = 5.4;
    carrier.facing = 0.55;
    carrier.vx = 0.15;
    carrier.vz = 0.05;
    carrier.sprinting = false;
    carrier.jostleT = 2.4;
    carrier.jostleSide = 1;
    carrier.kickT = 0;
    if (press) {
      press.x = -0.42;
      press.z = 5.95;
      press.facing = Math.PI + 0.42;
      press.vx = -0.12;
      press.vz = -0.04;
      press.jostleT = 2.4;
      press.jostleSide = -1;
    }
    if (mate) {
      mate.x = 8.4;
      mate.z = 1.2;
      mate.facing = 0.1;
    }
    for (const p of this.players) {
      if (p === carrier || p === mate || p === press) continue;
      p.x = p.team === 0 ? -22 - p.slot : 22 + p.slot;
      p.z = -18 + (p.slot % 6) * 2.1;
    }
    this.giveBall(carrier);
    this.ball.x = (carrier.x + (press?.x || carrier.x)) * 0.5 + 0.08;
    this.ball.z = (carrier.z + (press?.z || carrier.z)) * 0.5;
    this.ball.attached = false;
    this.ball.released = true;
    this.ball.carrier = carrier;
    this.ball.owner = carrier;
    this.camPos.set(carrier.x + 2.85, 1.28, carrier.z - 3.15);
    this.look.set(carrier.x + 0.12, 0.78, carrier.z + 0.22);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 36;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 3.6;
  }

  stageV43Touchline() {
    this.stageV42Touchline();
  }

  stageV43SprintCutStrike(kind = 'sprint') {
    this.skipToPlay();
    this.parkIdlePlayers();
    const carrier = this.userPlayer();
    const mate = this.players.find((p) => p.team === 0 && p !== carrier && (p.role === 'fwd' || p.role === 'mid'))
      || this.players.find((p) => p.team === 0 && p !== carrier && p.role !== 'gk');
    const press = this.players.find((p) => p.team === 1 && p.role !== 'gk');
    carrier.x = -6.2;
    carrier.z = 1.8;
    carrier.facing = 0.08;
    carrier.vx = 8.1;
    carrier.vz = 0.2;
    carrier.sprinting = true;
    if (mate) {
      mate.x = 3.4;
      mate.z = -2.2;
      mate.vx = 5.1;
      mate.facing = 0.04;
    }
    if (press) {
      press.x = 1.2;
      press.z = 3.4;
      press.facing = Math.PI;
    }
    this.giveBall(carrier);
    if (kind === 'cut') {
      carrier.brakeT = 0.28;
      carrier.facing = Math.PI;
      carrier.vx = -3.4;
      carrier.vz = 0.4;
      this.turf?.spawn(carrier.x, carrier.z, 10, 'cut');
    } else if (kind === 'strike') {
      carrier.x = 26.8;
      carrier.z = 1.4;
      carrier.facing = 0.02;
      carrier.vx = 7.4;
      carrier.sprinting = true;
      this.giveBall(carrier);
      carrier.kickT = 0.22;
      this.shoot(carrier, 0.66, 8, false, true);
    } else if (kind === 'pass') {
      this.groundPass(carrier, { x: 1, z: -0.22, mag: 1 }, 8, false, 0.7);
      this.ball.y = 0.85;
      this.ball.vy = -3.4;
    } else if (kind === 'tackle' && press) {
      press.x = carrier.x + 0.72;
      press.z = carrier.z + 0.18;
      press.facing = Math.PI;
      this.tackle(press, true);
      this.tryTackleSteal();
    } else {
      this.ball.attached = false;
      this.ball.released = true;
      this.ball.owner = carrier;
      this.ball.carrier = carrier;
      this.ball.x = carrier.x + 0.88;
      this.ball.z = carrier.z + 0.06;
      this.ball.vx = 8.2;
      this.ball.vz = 0.2;
    }
    this.camPos.set(carrier.x - 4.6, 4.4, carrier.z + 8.6);
    this.look.set(carrier.x + 2.4, 0.95, carrier.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 38;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 1.1;
  }

  stageV42Closeup() {
    this.skipToPlay();
    this.parkIdlePlayers();
    const carrier = this.userPlayer();
    const mate = this.players.find((p) => p.team === 0 && p !== carrier && p.role !== 'gk');
    const press = this.players.find((p) => p.team === 1 && p.role !== 'gk');
    const extra = this.players.find((p) => p.team === 1 && p.role !== 'gk' && p !== press);
    carrier.x = -2.4;
    carrier.z = 6.2;
    carrier.facing = 0.18;
    carrier.vx = 5.4;
    carrier.vz = 0.6;
    carrier.sprinting = false;
    if (mate) {
      mate.x = 4.8;
      mate.z = 3.4;
      mate.facing = 0.1;
    }
    if (press) {
      press.x = -1.85;
      press.z = 6.55;
      press.facing = Math.PI;
      press.vx = -2.2;
      press.jostleT = 0.28;
      press.jostleSide = -1;
    }
    if (extra) {
      extra.x = 1.6;
      extra.z = 8.4;
      extra.facing = Math.PI * 0.92;
    }
    for (const p of this.players) {
      if (p === carrier || p === mate || p === press || p === extra) continue;
      p.x = p.team === 0 ? -18 - p.slot : 18 + p.slot;
      p.z = -16 + (p.slot % 6) * 2.2;
    }
    this.giveBall(carrier);
    this.ball.x = carrier.x + 0.78;
    this.ball.z = carrier.z + 0.12;
    this.ball.attached = false;
    this.ball.released = true;
    this.ball.carrier = carrier;
    this.ball.owner = carrier;
    this.camPos.set(carrier.x - 2.6, 1.72, carrier.z + 3.55);
    this.look.set(carrier.x + 0.15, 0.92, carrier.z + 0.08);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.camera.fov = 34;
    this.camera.updateProjectionMatrix();
    this.holdCamT = 3.2;
  }

  stageV42Touchline() {
    this.skipToPlay();
    this.parkIdlePlayers();
    const carrier = this.userPlayer();
    const press = this.players.find((p) => p.team === 1 && p.role === 'def')
      || this.players.find((p) => p.team === 1 && p.role !== 'gk');
    const mate = this.players.find((p) => p.team === 0 && p !== carrier && p.role !== 'gk');
    carrier.x = 6.4;
    carrier.z = PITCH.halfW - 1.15;
    carrier.facing = 0.08;
    carrier.vx = 6.1;
    carrier.vz = 0.15;
    if (press) {
      press.x = 8.1;
      press.z = PITCH.halfW - 1.55;
      press.facing = Math.PI;
      press.vx = -3.4;
    }
    if (mate) {
      mate.x = 12.8;
      mate.z = PITCH.halfW - 4.6;
      mate.facing = 0.2;
    }
    this.giveBall(carrier);
    this.ball.x = carrier.x + 0.82;
    this.ball.z = carrier.z;
    this.camPos.set(carrier.x - 1.2, 17.4, PITCH.halfW + 11.6);
    this.look.set(carrier.x + 1.4, 1.12, carrier.z - 2.6);
    this.holdCamT = 0;
  }

  stageV42PassShoot(kind = 'dribble') {
    this.skipToPlay();
    this.parkIdlePlayers();
    const carrier = this.userPlayer();
    const mate = this.players.find((p) => p.team === 0 && p !== carrier && (p.role === 'fwd' || p.role === 'mid'))
      || this.players.find((p) => p.team === 0 && p !== carrier && p.role !== 'gk');
    carrier.x = -8.5;
    carrier.z = 2.4;
    carrier.facing = 0.12;
    carrier.vx = 6.4;
    carrier.vz = 0.4;
    if (mate) {
      mate.x = 4.6;
      mate.z = -1.8;
      mate.vx = 4.2;
      mate.facing = 0.05;
    }
    this.giveBall(carrier);
    if (kind === 'pass' && mate) {
      this.groundPass(carrier, { x: 1, z: -0.18, mag: 1 }, 8, false, 0.62);
    } else if (kind === 'shoot') {
      carrier.x = 28.4;
      carrier.z = 1.6;
      carrier.facing = 0.04;
      this.giveBall(carrier);
      carrier.kickT = 0.34;
      this.shoot(carrier, 0.68, 8, false, false);
    } else {
      this.ball.attached = false;
      this.ball.released = true;
      this.ball.owner = carrier;
      this.ball.carrier = carrier;
      this.ball.x = carrier.x + 0.86;
      this.ball.z = carrier.z + 0.08;
      this.ball.vx = 7.4;
      this.ball.vz = 0.3;
      carrier.kickT = 0.18;
    }
    this.camPos.set(carrier.x - 6.2, 7.4, carrier.z + 12.8);
    this.look.set(carrier.x + 3.4, 1.05, carrier.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.holdCamT = kind === 'dribble' ? 0.8 : 1.2;
  }

  spinBallMesh(dt) {
    const b = this.ball;
    const mesh = this.world.ball;
    if (!mesh) return;
    let wx = b.wx || 0;
    let wy = b.wy || 0;
    let wz = b.wz || 0;
    if (Math.hypot(wx, wy, wz) < 0.05) {
      wx = (b.vz || 0) / 0.13;
      wz = -(b.vx || 0) / 0.13;
    }
    const omega = Math.hypot(wx, wy, wz);
    if (omega < 0.001) return;
    const axis = new THREE.Vector3(wx / omega, wy / omega, wz / omega);
    const q = new THREE.Quaternion().setFromAxisAngle(axis, omega * dt);
    mesh.quaternion.premultiply(q);
  }

  stageCross() {
    this.skipToPlay();
    const dir = this.attackDir(0);
    const goalX = this.oppGoalX(0);
    const taker = this.players.find((p) => p.team === 0 && (p.pos === 'RW' || p.pos === 'RM' || p.slot === 8))
      || this.players.find((p) => p.team === 0 && p.role !== 'gk');
    const box = this.players.filter((p) => p.team === 0 && p.role !== 'gk' && p !== taker)
      .sort((a, b) => (a.role === 'fwd' ? 0 : 1) - (b.role === 'fwd' ? 0 : 1));
    taker.x = goalX - dir * 20;
    taker.z = 26.2;
    taker.facing = Math.atan2(-20, goalX - taker.x);
    const landX = goalX - dir * 7.2;
    box.slice(0, 4).forEach((p, i) => {
      p.x = landX - dir * (i % 2) * 1.1;
      p.z = 8.6 + i * 1.15;
      p.vx = 0;
      p.vz = 0;
      p.facing = Math.atan2(-p.z, goalX - p.x);
    });
    this.players.filter((p) => p.team === 1 && p.role !== 'gk').slice(0, 4).forEach((p, i) => {
      p.x = landX + dir * 0.7;
      p.z = 9.1 + i * 1.05;
      p.facing = Math.atan2(taker.z - p.z, taker.x - p.x);
    });
    clearOwner(this.ball);
    this.ball.x = taker.x;
    this.ball.z = taker.z;
    this.ball.y = 0.28;
    this.ball.vx = dir * 13.6;
    this.ball.vy = 6.9;
    this.ball.vz = -16.4;
    this.ball.cooldown = 0.08;
    this.ball.lastTeam = 0;
    this.ball.lastPlayer = taker;
    this.controlled = box[0]?.id ?? taker.id;
    this.camPos.set(this.ball.x + dir * 6, 14.4, 26.2);
    this.look.set(this.ball.x + dir * 8, 1.1, 8);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.lastCrossT = 1.35;
    this.showBanner('CROSS', 0.7);
  }

  stageVolley() {
    this.skipToPlay();
    const striker = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    const dir = this.attackDir(0);
    striker.x = this.oppGoalX(0) - dir * 12.5;
    striker.z = 1.2;
    striker.facing = dir > 0 ? 0 : Math.PI;
    striker.vx = 0;
    striker.vz = 0;
    clearOwner(this.ball);
    this.ball.x = striker.x + dir * 0.7;
    this.ball.z = striker.z;
    this.ball.y = 0.78;
    this.ball.vx = 0.4;
    this.ball.vy = -1.6;
    this.ball.vz = 0.1;
    this.ball.cooldown = 0;
    this.controlled = striker.id;
    this.volley(striker, { x: dir, z: -0.08, mag: 1 }, 8);
  }

  stageShot(wide = true) {
    this.skipToPlay();
    const dir = this.attackDir(0);
    const shooter = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    shooter.x = this.oppGoalX(0) - dir * 16;
    shooter.z = wide ? 3.4 : 0.4;
    shooter.facing = Math.atan2((wide ? -2.6 : 0.2) - shooter.z, this.oppGoalX(0) - shooter.x);
    this.giveBall(shooter);
    this.shoot(shooter, 0.78, 8, false, false);
    if (wide) {
      this.ball.vz = (this.ball.z >= 0 ? 1 : -1) * 5.6;
      this.ball.vx = Math.sign(this.oppGoalX(0) || 1) * Math.max(18, Math.abs(this.ball.vx));
    }
    this.camPos.set(this.ball.x + dir * 8, 8.6, 18.4);
    this.look.set(this.oppGoalX(0) - dir * 2, 1.2, 0.4);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageOffside() {
    this.skipToPlay();
    this.half = 1;
    const dir = this.attackDir(0);
    const passer = this.players.find((p) => p.team === 0 && p.slot === 6) || this.userPlayer();
    const runner = this.players.find((p) => p.team === 0 && p.slot === 9);
    const defs = this.players.filter((p) => p.team === 1 && p.role === 'def');
    passer.x = dir * 8;
    passer.z = -2.2;
    passer.facing = dir > 0 ? 0 : Math.PI;
    passer.vx = 0;
    passer.vz = 0;
    if (runner) {
      runner.x = dir * 28.5;
      runner.z = 1.4;
      runner.facing = passer.facing;
      runner.vx = dir * 4.2;
      runner.vz = 0;
    }
    defs.forEach((p, i) => {
      p.x = dir * (18.4 + (i % 2) * 0.6);
      p.z = -10 + i * 6.4;
      p.vx = 0;
      p.vz = 0;
    });
    const gk = this.players.find((p) => p.team === 1 && p.role === 'gk');
    if (gk) {
      gk.x = this.ownGoalX(1) + this.attackDir(1) * 2.2;
      gk.z = 0;
    }
    this.giveBall(passer);
    this.throughPass(passer, { x: dir, z: 0.08, mag: 1 }, 8, false, 0.78);
    if (runner) this.callOffside(runner);
    this.camPos.set(dir * 18, 13.6, 24.8);
    this.look.set(dir * 22, 1.05, 0.4);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageCelebration(style = 'airplane') {
    this.skipToPlay();
    const scorer = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    const dir = this.attackDir(0);
    scorer.x = this.oppGoalX(0) - dir * 9.2;
    scorer.z = -7.4;
    scorer.facing = dir > 0 ? 0 : Math.PI;
    this.ball.lastPlayer = scorer;
    this.ball.lastTeam = 0;
    this.ball.x = this.oppGoalX(0) - dir * 0.4;
    this.ball.z = 0.2;
    this.ball.y = 1.1;
    this.score[0] = Math.max(1, this.score[0] || 0);
    this.callout = '';
    this.calloutT = 0;
    this.noteShot(scorer);
    this.ball.vx = dir * 28.4;
    this.ball.vy = 1.1;
    this.ball.vz = 0.2;
    this.stampShotTelemetry(scorer, 'shot');
    this.awardGoal(0);
    scorer.celebStyle = style === 'airplane' ? 'airplane' : style === 'fist' ? 'fist' : 'kneeslide';
    this.phaseT = 2.15;
    this.cameraFlashT = 2.15;
    this.crowdWaveT = 2.4;
  }

  setWeather(weather) {
    this.weather = weather === 'rain' ? 'rain' : 'clear';
    this.applyWeather();
  }

  setTimeOfDay(timeOfDay) {
    this.timeOfDay = normalizeTimeOfDay(timeOfDay);
    applyTimeOfDay(this.world, this.scene, this.renderer, this.timeOfDay);
    this.applyWeather();
  }

  stageNightBreakaway() {
    this.skipToPlay();
    this.setTimeOfDay('night');
    const dir = this.attackDir(0);
    const shooter = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    shooter.x = this.oppGoalX(0) - dir * 16.8;
    shooter.z = 0.6;
    shooter.facing = dir > 0 ? 0 : Math.PI;
    shooter.vx = dir * 7.4;
    shooter.vz = 0;
    this.giveBall(shooter);
    this.controlled = shooter.id;
    const gk = this.players.find((p) => p.team === 1 && p.role === 'gk');
    if (gk) {
      gk.x = this.ownGoalX(1) + this.attackDir(1) * 3.4;
      gk.z = 2.85;
    }
    for (const d of this.players) {
      if (d.team === 1 && d.role !== 'gk') {
        d.x = clamp(d.x - dir * 10, -48, 48);
      }
    }
    this.releaseBall(shooter, dir * 23.5, 1.15, -0.12);
    this.ball.lastPlayer = shooter;
    this.ball.lastTeam = 0;
    this.camPos.set(shooter.x + dir * 8.2, 8.4, 18.2);
    this.look.set(this.oppGoalX(0) - dir * 1.2, 1.4, 0.1);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageFakeShot() {
    this.skipToPlay();
    const p = this.players.find((pl) => pl.team === 0 && pl.slot === 9) || this.userPlayer();
    const dir = this.attackDir(0);
    p.x = dir * 6.4;
    p.z = -1.2;
    p.facing = dir > 0 ? 0 : Math.PI;
    this.giveBall(p);
    this.controlled = p.id;
    this.charging = true;
    this.charge = 0.62;
    const marker = this.players.find((pl) => pl.team === 1 && pl.role === 'def');
    if (marker) {
      marker.x = p.x + dir * 2.1;
      marker.z = p.z + 0.4;
    }
    this.shotFake(p, { x: dir, z: 0.55, mag: 1 });
  }

  stageFullTime() {
    this.skipToPlay();
    const scorer = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    const helper = this.players.find((p) => p.team === 0 && p.slot === 8);
    this.lastPasser = helper || scorer;
    this.ball.lastPlayer = scorer;
    this.ball.lastTeam = 0;
    this.score[0] = Math.max(2, this.score[0] || 0);
    this.score[1] = Math.max(1, this.score[1] || 0);
    scorer.perf = scorer.perf || emptyPerf();
    scorer.perf.goals = Math.max(2, scorer.perf.goals);
    scorer.perf.sot = Math.max(3, scorer.perf.sot);
    this.stats[0].shots = Math.max(5, this.stats[0].shots);
    this.stats[0].onTarget = Math.max(3, this.stats[0].onTarget);
    this.stats[1].shots = Math.max(3, this.stats[1].shots);
    this.stats[1].onTarget = Math.max(2, this.stats[1].onTarget);
    if (helper) {
      helper.perf = helper.perf || emptyPerf();
      helper.perf.assists = Math.max(1, helper.perf.assists);
      helper.perf.passes = Math.max(18, helper.perf.passes || 0);
    }
    const gk = this.players.find((p) => p.team === 0 && p.role === 'gk');
    if (gk) {
      gk.perf = gk.perf || emptyPerf();
      gk.perf.saves = Math.max(2, gk.perf.saves);
    }
    scorer.perf.passes = Math.max(12, scorer.perf.passes || 0);
    if ((this.shotLog || []).length < 4) {
      this.shotLog = [
        ...(this.shotLog || []),
        { team: 0, x: 38.4, z: -2.1, outcome: 'goal', name: scorer.name },
        { team: 0, x: 41.2, z: 3.4, outcome: 'save', name: scorer.name },
        { team: 0, x: 29.6, z: -8.2, outcome: 'woodwork', name: helper?.name || scorer.name },
        { team: 0, x: 22.8, z: 6.5, outcome: 'miss', name: helper?.name || scorer.name },
        { team: 0, x: 44.1, z: 0.6, outcome: 'goal', name: helper?.name || scorer.name },
        { team: 1, x: -36.5, z: 1.8, outcome: 'goal', name: this.players.find((p) => p.team === 1 && p.slot === 9)?.name || 'ROSSI' },
        { team: 1, x: -33.2, z: -4.4, outcome: 'save', name: 'ROSSI' },
        { team: 1, x: -27.4, z: 7.1, outcome: 'miss', name: 'ROSSI' },
      ];
    }
    if ((this.goalLog || []).length < 3) {
      const want = Math.ceil(3.5 * REPLAY_HZ);
      const frames = this.replayBuf.length ? this.replayBuf.slice(-want) : [this.snapshotReplay()];
      const seeded = [
        { team: 0, name: scorer.name, number: scorer.number ?? 10, minute: "18'", penalty: false, frames, telemetry: { kmh: 104, dist: 21, kind: 'shot', penalty: false } },
        { team: 0, name: helper?.name || scorer.name, number: helper?.number ?? 9, minute: "64'", penalty: true, frames, telemetry: { kmh: 86, dist: 11, kind: 'penalty', penalty: true } },
        { team: 1, name: this.players.find((p) => p.team === 1 && p.slot === 9)?.name || 'ROSSI', number: 10, minute: "90+2'", penalty: false, frames, telemetry: { kmh: 97, dist: 16, kind: 'volley', penalty: false } },
      ];
      this.goalLog = [...(this.goalLog || []), ...seeded].slice(0, 3);
    }
    this.phase = 'fulltime';
    this.showBanner('FULL TIME', 1.6);
  }

  tiredStarters() {
    return this.players
      .filter((p) => p.team === 0 && this.isOnPitch(p) && (p.stamina ?? 1) < 0.38)
      .sort((a, b) => (a.stamina ?? 1) - (b.stamina ?? 1))
      .slice(0, 4)
      .map((p) => ({ name: p.name, number: p.number, stamina: p.stamina ?? 1 }));
  }

  stageHalfTime() {
    this.skipToPlay();
    this.half = 1;
    this.elapsed = this.duration / 2;
    this.score = [1, 0];
    this.stats[0] = { shots: 8, onTarget: 4, passes: 92, passOk: 78, poss: 640, tackles: 13, corners: 3, offsides: 1 };
    this.stats[1] = { shots: 5, onTarget: 2, passes: 71, passOk: 54, poss: 410, tackles: 10, corners: 2, offsides: 2 };
    const tired = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    if (tired) tired.stamina = 0.27;
    const tired2 = this.players.find((p) => p.team === 0 && p.slot === 7);
    if (tired2) tired2.stamina = 0.31;
    this.phase = 'halftime';
    this.showBanner('HALF TIME', 1.6);
    this.audio.whistle('double');
  }

  stageKnockOn() {
    this.skipToPlay();
    this.setTimeOfDay('night');
    const dir = this.attackDir(0);
    const p = this.players.find((pl) => pl.team === 0 && (pl.pos === 'RW' || pl.pos === 'RM' || pl.slot === 7))
      || this.players.find((pl) => pl.team === 0 && pl.slot === 9)
      || this.userPlayer();
    p.x = dir * 8.4;
    p.z = 22.4;
    p.facing = dir > 0 ? 0.08 : Math.PI - 0.08;
    p.sprinting = true;
    this.giveBall(p);
    this.controlled = p.id;
    this.tryKnockOn(p, { x: dir, z: 0.04, mag: 1 });
  }

  stageLinesmanFoam() {
    this.stageDirectFreeKick(22.8);
    this.placeFkFoam();
    this.updateLinesmen(1 / 60);
    const ar = (this.linesmen || []).find((item) => item.half === Math.sign(this.ball.x) || 1) || this.linesmen?.[1];
    if (ar) {
      ar.flagT = 2.4;
      ar.flagHold = true;
      ar.x = clamp(this.ball.x, 4, PITCH.halfL - 4);
    }
  }

  stageLinesmanOffside() {
    this.skipToPlay();
    const runner = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    const dir = this.attackDir(0);
    runner.x = dir * 28;
    runner.z = -6;
    const lineX = runner.x - dir * 0.6;
    this.pendingOffside = {
      team: 1,
      x: runner.x,
      z: runner.z,
      lineX,
      name: runner.name,
      number: runner.number ?? (runner.slot + 1),
      margin: 0.6,
      attackDir: dir,
    };
    this.phase = 'offside';
    this.phaseT = 2.0;
    this.offsideSkipLock = 0.08;
    this.message = 'OFFSIDE';
    this.showBanner('', 0);
    this.showCallout('', 0);
    this.commentary = '';
    this.commentaryT = 0;
    this.placeOffsideLine(lineX, dir);
    this.updateLinesmen(1 / 60);
    this.updateCamera(1 / 60);
  }

  stageDrivenCross() {
    this.stageLowCross();
    const dir = this.attackDir(0);
    const crosser = this.ball.lastPlayer || this.userPlayer();
    this.drivenCross(crosser, { x: dir * 0.35, z: -Math.sign(crosser.z || 1), mag: 1 }, false);
  }

  stageLowCutback() {
    this.skipToPlay();
    const dir = this.attackDir(0);
    const crosser = this.players.find((p) => p.team === 0 && (p.pos === 'RM' || p.pos === 'RW' || p.slot === 7))
      || this.players.find((p) => p.team === 0 && p.role !== 'gk');
    const striker = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    if (!crosser) return;
    crosser.x = this.oppGoalX(0) - dir * 8.4;
    crosser.z = 18.8;
    crosser.facing = dir > 0 ? -1.35 : Math.PI + 1.35;
    this.giveBall(crosser);
    this.controlled = crosser.id;
    if (striker) {
      striker.x = this.oppGoalX(0) - dir * 11.2;
      striker.z = 0.4;
      striker.facing = dir > 0 ? 0 : Math.PI;
    }
    this.lowCutback(crosser, { x: dir * 0.2, z: -Math.sign(crosser.z), mag: 1 }, false);
  }

  stageLowCross() {
    this.skipToPlay();
    const dir = this.attackDir(0);
    const crosser = this.players.find((p) => p.team === 0 && (p.pos === 'RM' || p.pos === 'RW' || p.slot === 7))
      || this.players.find((p) => p.team === 0 && p.role !== 'gk');
    const striker = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    if (!crosser) return;
    crosser.x = this.oppGoalX(0) - dir * 16.4;
    crosser.z = 24.6;
    crosser.facing = dir > 0 ? -1.15 : Math.PI + 1.15;
    this.giveBall(crosser);
    this.controlled = crosser.id;
    if (striker) {
      striker.x = this.oppGoalX(0) - dir * 7.2;
      striker.z = 1.1;
      striker.facing = dir > 0 ? 0 : Math.PI;
    }
    this.drivenLowCross(crosser, { x: dir * 0.35, z: -Math.sign(crosser.z), mag: 1 }, false);
    this.camPos.set(crosser.x - dir * 2.4, 8.8, 26.4);
    this.look.set(this.oppGoalX(0) - dir * 6.2, 0.9, 2.2);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageDivingHeader() {
    this.skipToPlay();
    const dir = this.attackDir(0);
    const striker = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    striker.x = this.oppGoalX(0) - dir * 8.6;
    striker.z = 0.6;
    striker.facing = dir > 0 ? 0 : Math.PI;
    this.controlled = striker.id;
    clearOwner(this.ball);
    this.ball.x = striker.x + dir * 0.85;
    this.ball.z = striker.z + 0.12;
    this.ball.y = 1.18;
    this.ball.vx = -dir * 1.4;
    this.ball.vy = -0.4;
    this.ball.vz = 0;
    this.ball.cooldown = 0;
    this.divingHeader(striker, this.teamStats(striker).att);
    this.camPos.set(striker.x - dir * 3.2, 4.6, 16.8);
    this.look.set(striker.x + dir * 2.4, 1.15, striker.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageBicycleKick() {
    this.skipToPlay();
    const dir = this.attackDir(0);
    const striker = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    striker.x = this.oppGoalX(0) - dir * 9.4;
    striker.z = -0.4;
    striker.facing = dir > 0 ? Math.PI : 0;
    this.controlled = striker.id;
    clearOwner(this.ball);
    this.ball.x = striker.x - dir * 0.35;
    this.ball.z = striker.z + 0.18;
    this.ball.y = 1.92;
    this.ball.vx = dir * 0.6;
    this.ball.vy = -1.1;
    this.ball.vz = 0;
    this.ball.cooldown = 0;
    this.bicycleKick(striker, this.teamStats(striker).att);
    this.ball.vx *= 0.42;
    this.ball.vy = Math.min(this.ball.vy, 1.35);
    this.camPos.set(striker.x - dir * 2.8, 5.2, 15.6);
    this.look.set(striker.x + dir * 1.6, 1.45, striker.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageFirstTouch(sprint = false) {
    this.skipToPlay();
    const passer = this.players.find((p) => p.team === 0 && p.slot === 6) || this.userPlayer();
    const receiver = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    passer.x = -4;
    passer.z = -2;
    receiver.x = 6.2;
    receiver.z = 1.4;
    receiver.facing = 0;
    this.giveBall(passer);
    this.passInFlight = 0;
    this.lastPasser = passer;
    this.receiveIntent[0] = { axis: { x: 0.2, z: 1, mag: 1 }, sprint: !!sprint };
    this.giveBall(receiver);
    this.controlled = receiver.id;
  }

  stageKeeperHold() {
    this.skipToPlay();
    const gk = this.players.find((p) => p.team === 0 && p.role === 'gk');
    gk.x = this.ownGoalX(0) + this.attackDir(0) * 2.2;
    gk.z = 0.4;
    this.giveBall(gk);
    this.beginKeeperHold(gk);
    this.controlled = gk.id;
    this.camPos.set(gk.x + this.attackDir(0) * 8.4, 6.2, 16.4);
    this.look.set(gk.x + this.attackDir(0) * 4.2, 1.1, gk.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageOneTouch() {
    this.skipToPlay();
    const passer = this.players.find((p) => p.team === 0 && p.slot === 6) || this.userPlayer();
    const receiver = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    const dir = this.attackDir(0);
    passer.x = dir * -2.4;
    passer.z = -1.6;
    receiver.x = dir * 8.6;
    receiver.z = 1.2;
    receiver.facing = dir > 0 ? 0 : Math.PI;
    this.giveBall(passer);
    this.groundPass(passer, { x: receiver.x - passer.x, z: receiver.z - passer.z, mag: 1 }, 8, false, 0.5);
    this.lastPasser = passer;
    this.passInFlight = 0;
    this.controlled = receiver.id;
    this.oneTouch = [null, null];
  }

  stageOneTouchShot() {
    this.skipToPlay();
    const passer = this.players.find((p) => p.team === 0 && p.slot === 6) || this.userPlayer();
    const receiver = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    const dir = this.attackDir(0);
    passer.x = this.oppGoalX(0) - dir * 24.5;
    passer.z = -3.4;
    receiver.x = this.oppGoalX(0) - dir * 13.8;
    receiver.z = 0.6;
    receiver.facing = dir > 0 ? 0 : Math.PI;
    this.giveBall(passer);
    this.groundPass(passer, { x: receiver.x - passer.x, z: receiver.z - passer.z, mag: 1 }, 8, false, 0.48);
    this.lastPasser = passer;
    this.passInFlight = 0;
    this.controlled = receiver.id;
    this.oneTouch = [null, null];
    const gk = this.players.find((p) => p.team === 1 && p.role === 'gk');
    if (gk) {
      gk.x = this.ownGoalX(1) + this.attackDir(1) * 1.4;
      gk.z = 2.6;
    }
  }

  stageGoalReplayTelemetry() {
    this.skipToPlay();
    const scorer = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    const dir = this.attackDir(0);
    scorer.x = this.oppGoalX(0) - dir * 18.4;
    scorer.z = -1.1;
    scorer.facing = dir > 0 ? 0 : Math.PI;
    this.giveBall(scorer);
    this.controlled = scorer.id;
    this.shoot(scorer, 0.86, this.teamStats(scorer).att, false, false);
    this.ball.x = this.oppGoalX(0) - dir * 0.35;
    this.ball.z = 0.18;
    this.ball.y = 1.05;
    this.awardGoal(0);
    this.phaseT = 0.02;
  }

  stageLineup() {
    this.startLineup();
    this.phaseT = 3.2;
  }

  stageSecondMan() {
    this.skipToPlay();
    const carrier = this.players.find((p) => p.team === 1 && p.slot === 9) || this.players.find((p) => p.team === 1 && p.role !== 'gk');
    const user = this.players.find((p) => p.team === 0 && p.slot === 6) || this.userPlayer();
    const presser = this.players.find((p) => p.team === 0 && p.slot === 5) || this.players.find((p) => p.team === 0 && p.role === 'mid' && p !== user);
    carrier.x = 2.4;
    carrier.z = -1.2;
    carrier.facing = Math.PI;
    this.giveBall(carrier);
    user.x = 0.2;
    user.z = -3.4;
    user.facing = 0.4;
    if (presser) {
      presser.x = 4.8;
      presser.z = 1.6;
      presser.facing = Math.PI;
    }
    this.controlled = user.id;
    this.secondPresser = presser;
    this.forceSecondMan = true;
    this.secondManHoldT = 0.4;
    this.camPos.set(2.2, 13.4, 24.6);
    this.look.set(2.2, 1.05, -0.4);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.showBanner('TEAM PRESS', 0.9);
  }

  stageKnuckleball() {
    this.skipToPlay();
    const dir = this.attackDir(0);
    const shooter = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    shooter.x = this.oppGoalX(0) - dir * 24.6;
    shooter.z = 0.35;
    shooter.facing = dir > 0 ? 0 : Math.PI;
    this.giveBall(shooter);
    this.controlled = shooter.id;
    const gk = this.players.find((p) => p.team === 1 && p.role === 'gk');
    if (gk) {
      gk.x = this.ownGoalX(1) + this.attackDir(1) * 1.15;
      gk.z = 2.35;
    }
    this.shoot(shooter, 0.86, this.teamStats(shooter).att, false, false);
    this.ball.x = shooter.x + dir * 0.7;
    this.ball.z = 0.05;
    this.ball.vx = dir * 24.2;
    this.ball.vy = 3.7;
    this.ball.vz = 0;
    this.ball.knuckle = true;
    this.ball.knuckleT = 0;
    this.ball.knucklePhase = 0.2;
    this.camPos.set(shooter.x + dir * 8.2, 6.6, 16.8);
    this.look.set(this.oppGoalX(0) - dir * 4.2, 1.55, 0.2);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageChip() {
    this.skipToPlay();
    const dir = this.attackDir(0);
    const shooter = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    shooter.x = this.oppGoalX(0) - dir * 14.5;
    shooter.z = 1.1;
    shooter.facing = dir > 0 ? 0 : Math.PI;
    this.giveBall(shooter);
    this.controlled = shooter.id;
    const gk = this.players.find((p) => p.team === 1 && p.role === 'gk');
    if (gk) {
      gk.x = this.ownGoalX(1) + this.attackDir(1) * 5.4;
      gk.z = 0.2;
    }
    this.chipShot(shooter, 0.42, 8);
    this.camPos.set(shooter.x + dir * 7.5, 7.8, 17.6);
    this.look.set(this.oppGoalX(0) - dir * 1.4, 1.35, 0.2);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageRoulette() {
    this.skipToPlay();
    const p = this.players.find((pl) => pl.team === 0 && pl.slot === 9) || this.userPlayer();
    const dir = this.attackDir(0);
    p.x = dir * 4.2;
    p.z = -0.6;
    p.facing = dir > 0 ? 0 : Math.PI;
    this.giveBall(p);
    this.controlled = p.id;
    const marker = this.players.find((pl) => pl.team === 1 && pl.role === 'def');
    if (marker) {
      marker.x = p.x + dir * 1.8;
      marker.z = p.z + 0.3;
    }
    this.setTimeOfDay(this.timeOfDay === 'day' ? 'night' : this.timeOfDay);
    this.tryRoulette(p, { x: dir, z: 0.2, mag: 1 });
  }

  stageBackheel() {
    this.skipToPlay();
    this.clearSceneHud();
    const passer = this.players.find((pl) => pl.team === 0 && pl.slot === 9) || this.userPlayer();
    const mate = this.players.find((pl) => pl.team === 0 && pl.slot === 8)
      || this.players.find((pl) => pl.team === 0 && pl.role !== 'gk' && pl !== passer);
    const dir = this.attackDir(0);
    passer.x = dir * 6.4;
    passer.z = -1.2;
    passer.facing = dir > 0 ? 0 : Math.PI;
    if (mate) {
      mate.x = passer.x - dir * 5.6;
      mate.z = passer.z + 0.8;
      mate.facing = passer.facing;
    }
    this.giveBall(passer);
    this.controlled = passer.id;
    this.groundPass(passer, { x: -Math.cos(passer.facing), z: -Math.sin(passer.facing), mag: 1 }, 8, false, 0.42);
    this.backheelPillT = 1.4;
    this.callout = 'BACKHEEL!';
    this.calloutT = 1.2;
  }

  stageRabona() {
    this.skipToPlay();
    this.clearSceneHud();
    const dir = this.attackDir(0);
    const crosser = this.players.find((p) => p.team === 0 && (p.pos === 'LW' || p.pos === 'LM' || p.slot === 6))
      || this.players.find((p) => p.team === 0 && p.slot === 9)
      || this.userPlayer();
    crosser.x = this.oppGoalX(0) - dir * 16.4;
    crosser.z = dir > 0 ? -18.6 : 18.6;
    crosser.facing = dir > 0 ? -0.92 : Math.PI + 0.92;
    this.giveBall(crosser);
    this.controlled = crosser.id;
    this.lobPass(crosser, { x: dir * 0.35, z: dir > 0 ? 0.82 : -0.82, mag: 1 }, false, 0.72);
    this.rabonaPillT = 1.4;
    this.callout = 'RABONA!';
    this.calloutT = 1.2;
  }

  stageSubstitution() {
    this.skipToPlay();
    this.clearSceneHud();
    this.paused = false;
    const starter = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    const benchIdx = (this.benches?.[0] || []).findIndex((b) => !b.used && b.role !== 'gk');
    if (starter && benchIdx >= 0) this.applySubstitution(0, starter.slot, benchIdx);
    this.armPendingRunOns();
    this.subGraphicT = 3.5;
    this.subGraphicPending = false;
  }

  stageBehindGoalReplay() {
    this.skipToPlay();
    this.clearSceneHud();
    this.pendingRunOns = [];
    for (const p of this.players) p.subRunT = 0;
    const dir = this.attackDir(0);
    const goalX = this.oppGoalX(0);
    const scorer = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    scorer.x = goalX - dir * 14.2;
    scorer.z = -1.4;
    scorer.facing = dir > 0 ? 0 : Math.PI;
    this.giveBall(scorer);
    this.controlled = scorer.id;
    this.goalReplayBuf = [];
    for (let i = 0; i < 48; i++) {
      const t = i / 47;
      this.ball.x = goalX - dir * (12.4 * (1 - t)) + dir * 0.62 * t;
      this.ball.y = 0.42 + Math.sin(t * Math.PI) * 0.72;
      this.ball.z = -1.1 + t * 1.28;
      this.ball.vx = dir * 22;
      this.ball.vy = 0.4;
      this.ball.vz = 1.1;
      scorer.x = goalX - dir * (16.8 - t * 2.2);
      this.goalReplayBuf.push(this.snapshotReplay());
    }
    this.ball.x = goalX + dir * 0.42;
    this.ball.y = 0.92;
    this.ball.z = 0.22;
    this.lastGoalTelemetry = { kmh: 108, dist: 14, kind: 'shot', penalty: false };
    this.replayGoal = dir;
    this.instantReplay = false;
    this.goalReel = null;
    this.startReplay();
    this.replayCam = 2;
    this.replaySlow = true;
    this.replaySkipLock = 12;
    this.replayClock = 1.42;
    this.phaseT = 8;
    this.applyReplayFrame(this.replayClock);
    this.ball.x = goalX + dir * 0.62;
    this.ball.y = 0.88;
    this.ball.z = 0.18;
    const goal = this.world?.goals?.[dir > 0 ? 1 : 0];
    if (goal) impactGoalNet(goal, this.ball.z, this.ball.y, 1.45, { x: dir * 18, y: 0.4, z: 0.6 });
    this.cameraFlashT = 0.4;
    this.crowdWaveT = 1.6;
    this.clearSceneHud();
  }

  stageStoppage(added = 2) {
    this.skipToPlay();
    this.half = 1;
    this.elapsed = this.duration / 2;
    this.stoppageEvents = Math.max(0, added - 1);
    this.halfStoppage = { goals: Math.max(0, added - 1), fouls: 1, cards: 0, subs: 0 };
    this.beginStoppage();
    this.stoppage.added = added;
    this.raiseFourthOfficial(added);
    const p = this.players.find((pl) => pl.team === 0 && pl.slot === 9) || this.userPlayer();
    p.x = this.attackDir(0) * 18;
    p.z = 2.2;
    this.giveBall(p);
    this.controlled = p.id;
    this.showBanner(`+${added}`, 1.4);
  }

  lineupCards() {
    const pack = (team) => this.players
      .filter((p) => p.team === team)
      .sort((a, b) => a.slot - b.slot)
      .map((p) => ({
        slot: p.slot,
        number: p.number ?? (p.slot + 1),
        name: p.name,
        pos: this.positionTag(p),
        ...formCard(p),
      }));
    return {
      homeForm: this.formationId,
      awayForm: this.awayFormationId,
      home: pack(0),
      away: pack(1),
    };
  }

  seedBroadcastStats() {
    this.stats[0] = { shots: 9, onTarget: 5, passes: 84, passOk: 71, poss: 620, tackles: 14, corners: 4, offsides: 2 };
    this.stats[1] = { shots: 6, onTarget: 3, passes: 67, passOk: 52, poss: 410, tackles: 11, corners: 3, offsides: 1 };
  }

  hideOffPitch(p) {
    p.hidden = true;
    p.vx = 0;
    p.vz = 0;
    p.x = 90;
    p.z = 90;
    if (p.mesh) p.mesh.visible = false;
  }

  showOnPitch(p) {
    p.hidden = false;
    if (p.mesh) p.mesh.visible = true;
  }

  startTraining() {
    this.training = true;
    this.trainingWall = false;
    this.phase = 'play';
    this.phaseT = 0;
    this.message = 'FREE TRAINING';
    this.elapsed = 0;
    this.stoppage = null;
    for (const p of this.players) {
      const keepHome = p.team === 0 && (p.slot === 8 || p.slot === 9 || p.slot === 10);
      const keepAwayGk = p.team === 1 && p.role === 'gk';
      if (keepHome || keepAwayGk) this.showOnPitch(p);
      else this.hideOffPitch(p);
    }
    this.resetTraining();
    this.showBanner('FREE TRAINING', 1.2);
  }

  resetTraining() {
    this.trainingWall = false;
    this.directFkCam = false;
    this.phase = 'play';
    this.message = 'FREE TRAINING';
    this.clearCharges();
    this.wallPlayers = [];
    const dir = this.attackDir(0);
    const goalX = this.oppGoalX(0);
    const attackers = this.players.filter((p) => p.team === 0 && this.isOnPitch(p));
    attackers.forEach((p, i) => {
      p.x = dir * (16.5 - i * 3.4);
      p.z = (i - 1) * 5.4;
      p.vx = 0;
      p.vz = 0;
      p.facing = dir > 0 ? 0 : Math.PI;
      p.recoverT = 0;
    });
    const gk = this.players.find((p) => p.team === 1 && p.role === 'gk');
    if (gk) {
      this.showOnPitch(gk);
      gk.x = goalX - dir * 1.35;
      gk.z = 0;
      gk.vx = 0;
      gk.vz = 0;
      gk.facing = dir > 0 ? Math.PI : 0;
      gk.holdT = 0;
      gk.diveT = 0;
    }
    for (const p of this.players) {
      if (p.team === 1 && p.role !== 'gk') this.hideOffPitch(p);
    }
    const striker = this.players.find((p) => p.team === 0 && p.slot === 9 && this.isOnPitch(p))
      || attackers[0];
    if (striker) {
      this.giveBall(striker);
      this.controlled = striker.id;
    }
    this.boundGraceT = 0.35;
    this.showBanner('RESET', 0.55);
  }

  toggleTrainingWall() {
    if (!this.training) return;
    this.trainingWall = !this.trainingWall;
    if (!this.trainingWall) {
      this.resetTraining();
      return;
    }
    const wallSlots = [1, 2, 3, 4];
    for (const p of this.players) {
      if (p.team === 1 && wallSlots.includes(p.slot)) this.showOnPitch(p);
    }
    const taker = this.players.find((p) => p.team === 0 && p.slot === 9 && this.isOnPitch(p))
      || this.userPlayer();
    const goalX = this.oppGoalX(0);
    const dir = this.attackDir(0);
    this.awardFreeKick(0, goalX - dir * 24.5, 1.4);
    this.setPieceT = 0.15;
    this.phaseT = 8;
    this.controlled = this.ball.owner ? this.ball.owner.id : this.controlled;
    this.showBanner('FREE KICK PRACTICE', 1.05);
    void taker;
  }

  stageAdvantage(pullBack = false) {
    this.skipToPlay();
    for (const p of this.players) {
      p.yellow = false;
      p.red = false;
    }
    this.yellowCard = null;
    this.redCard = null;
    const victim = this.players.find((p) => p.team === 0 && p.slot === 9 && this.isOnPitch(p)) || this.userPlayer();
    const offender = this.players.find((p) => p.team === 1 && p.role === 'def' && this.isOnPitch(p));
    if (!victim || !offender) return;
    const dir = this.attackDir(0);
    victim.x = dir * 16.5;
    victim.z = 1.2;
    victim.facing = dir > 0 ? 0 : Math.PI;
    victim.possessT = 3.2;
    offender.x = victim.x - dir * 1.1;
    offender.z = victim.z + 0.4;
    offender.slide = true;
    for (const opp of this.players) {
      if (opp.team === 1 && this.isOnPitch(opp)) opp.recoverT = Math.max(opp.recoverT || 0, 2.4);
    }
    this.giveBall(victim);
    this.controlled = victim.id;
    this.callFoul(victim, offender, true, false);
    if (pullBack) {
      const thief = this.players.find((p) => p.team === 1 && p.slot === 9 && this.isOnPitch(p))
        || this.players.find((p) => p.team === 1 && p.role === 'fwd');
      if (thief) {
        thief.recoverT = 0;
        thief.x = victim.x + dir * 2.4;
        thief.z = victim.z - 0.6;
        this.giveBall(thief);
      }
      this.updateAdvantage(0.05);
    }
    this.camPos.set(victim.x - dir * 6.5, 8.4, 22.4);
    this.look.set(victim.x + dir * 2.2, 1.1, victim.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageYellowCard(team = 1, slot = 2) {
    this.skipToPlay();
    const offender = this.players.find((p) => p.team === team && p.slot === slot && this.isOnPitch(p))
      || this.players.find((p) => p.team === team && p.role === 'def' && this.isOnPitch(p));
    const victim = this.players.find((p) => p.team !== team && p.slot === 9 && this.isOnPitch(p))
      || this.userPlayer();
    if (!offender || !victim) return;
    offender.slide = true;
    victim.x = this.attackDir(victim.team) * -16;
    victim.z = 1.4;
    this.giveBall(victim);
    this.callFoul(victim, offender, true, false);
    if (this.ref) {
      this.ref.x = victim.x - 1.6;
      this.ref.z = victim.z + 2.4;
      this.ref.facing = Math.atan2(victim.z - this.ref.z, victim.x - this.ref.x);
    }
    this.camPos.set(victim.x, 9.6, 24.8);
    this.look.set(victim.x, 1.1, victim.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageGkRush() {
    this.skipToPlay();
    const carrier = this.players.find((p) => p.team === 1 && p.slot === 9 && this.isOnPitch(p))
      || this.players.find((p) => p.team === 1 && p.role === 'fwd');
    const gk = this.players.find((p) => p.team === 0 && p.role === 'gk');
    if (carrier) {
      carrier.x = this.ownGoalX(0) + this.attackDir(0) * 16.5;
      carrier.z = 1.1;
      this.giveBall(carrier);
    }
    if (gk) {
      gk.x = this.ownGoalX(0) + this.attackDir(0) * 2.2;
      gk.z = 0.2;
    }
    this.gkRushHold = true;
    this.gkRushT = 1.4;
    this.showBanner('GK RUSH', 1.1);
    this.setControlled(0, this.players.find((p) => p.team === 0 && p.role === 'def')?.id || this.controlled);
    const focusX = carrier ? carrier.x : -28;
    this.camPos.set(focusX, 10.4, 28.4);
    this.look.set(focusX, 0.94, 0.4);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageOffsideTrap() {
    this.skipToPlay();
    const carrier = this.players.find((p) => p.team === 1 && p.slot === 9) || this.userPlayer(1);
    if (carrier) {
      carrier.x = 6;
      carrier.z = 0.4;
      this.giveBall(carrier);
    }
    this.triggerOffsideTrap(0);
  }

  stageRedCard(team = 1, slot = 2) {
    this.skipToPlay();
    const offender = this.players.find((p) => p.team === team && p.slot === slot && this.isOnPitch(p))
      || this.players.find((p) => p.team === team && p.role === 'def' && this.isOnPitch(p));
    const victim = this.players.find((p) => p.team !== team && p.slot === 9 && this.isOnPitch(p))
      || this.userPlayer();
    if (!offender || !victim) return;
    offender.yellow = true;
    offender.slide = true;
    victim.x = this.attackDir(victim.team) * 22;
    victim.z = 1.2;
    this.giveBall(victim);
    this.callFoul(victim, offender, true, true);
  }

  stageCornerKick(xSide = 1, zSide = 1) {
    this.skipToPlay();
    this.ball.lastTeam = 1;
    this.ball.x = xSide * (PITCH.halfL + 0.2);
    this.ball.z = zSide * 8;
    this.corner(xSide, zSide);
    this.setPieceT = 0.2;
    this.phaseT = 8;
    this.controlled = this.ball.owner ? this.ball.owner.id : this.controlled;
  }

  stageTacticalCorner(zone = 'near') {
    this.stageCornerKick(1, 1);
    const taker = this.ball.owner;
    this.cornerZone = zone === 'short' || zone === 'far' || zone === 'spot' ? zone : 'near';
    if (this.cornerZone === 'short' && taker) this.callShortCorner(taker);
    this.updateCornerRing();
  }

  stageFingertipSave() {
    this.skipToPlay();
    const dir = this.attackDir(0);
    const goalX = this.ownGoalX(1);
    const shooter = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    shooter.x = goalX - dir * 14.2;
    shooter.z = -3.6;
    shooter.facing = dir > 0 ? 0.08 : Math.PI - 0.08;
    this.controlled = shooter.id;
    for (const p of this.players) {
      if (p.role === 'gk' || p === shooter) continue;
      p.x = clamp(p.x, -18, 18);
      p.z = clamp(p.z + (p.z >= 0 ? 8 : -8), -PITCH.halfW + 3, PITCH.halfW - 3);
      p.headerT = 0;
      p.headerCd = 1.2;
    }
    const gk = this.players.find((p) => p.team === 1 && p.role === 'gk');
    if (gk) {
      gk.x = goalX + this.attackDir(1) * 0.72;
      gk.z = 0.35;
      gk.diveT = 0.34;
      gk.diveLock = 0.9;
      gk.diveSide = 1;
      gk.diveZ = 2.45;
      gk.tipSave = true;
    }
    this.ball.owner = null;
    this.ball.x = goalX - dir * 0.18;
    this.ball.y = 2.48;
    this.ball.z = 2.62;
    this.ball.vx = -dir * 2.6;
    this.ball.vy = 4.4;
    this.ball.vz = 1.35;
    this.ball.curl = dir * 4.6;
    this.ball.lastTeam = 1;
    this.ball.lastPlayer = gk || shooter;
    this.finessePillT = 0;
    this.chipPillT = 0;
    this.fingertipPillT = 2.2;
    this.banner = '';
    this.bannerT = 0;
    this.showBanner('FINGERTIP SAVE!', 1.8);
    this.showCallout('TIPPED OVER!', 1.8);
    this.showCommentary('Fingertip save! Tipped over the bar!', 2.1);
    this.camPos.set(goalX - dir * 7.6, 2.9, 6.8);
    this.look.set(goalX - dir * 0.6, 1.9, 1.7);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageWallJump() {
    this.stageDirectFreeKick(22.4);
    this.fingertipPillT = 0;
    this.callout = '';
    this.calloutT = 0;
    this.commentary = '';
    this.commentaryT = 0;
    this.jumpWall();
  }

  stageMentalityJumbotron(level = 4) {
    this.skipToPlay();
    this.mentality[0] = Math.max(0, Math.min(4, Number(level) || 0));
    this.mentalityPill = mentalityByLevel(this.mentality[0]).name;
    this.mentalityPillT = 2.4;
    const carrier = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    carrier.x = 6.4;
    carrier.z = -1.2;
    carrier.facing = 0;
    this.giveBall(carrier);
    this.controlled = carrier.id;
    const tackler = this.players.find((p) => p.team === 0 && p.role === 'def')
      || this.players.find((p) => p.team === 0 && p.role !== 'gk');
    if (tackler) {
      tackler.x = 3.1;
      tackler.z = 1.4;
      tackler.facing = 0.15;
      this.tackle(tackler, true);
    }
    this.turf?.clearDivots?.();
    for (let k = 0; k < 9; k++) {
      this.turf?.spawnDivot?.(-8.4 + k * 0.52, 1.55 - k * 0.05, 0.18, 1.28);
      this.turf?.spawnDivot?.(-2.6 + k * 0.48, -1.15 + k * 0.04, -0.22, 1.22);
    }
    this.camPos.set(2.4, 11.8, 22.4);
    this.look.set(-1.2, 4.6, -18.5);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageThrowIn(side = 1) {
    this.skipToPlay();
    this.ball.lastTeam = 1;
    this.ball.x = 6.4;
    this.ball.z = side * (PITCH.halfW + 0.2);
    this.throwIn(side);
    this.setPieceT = 0.2;
    this.phaseT = 8;
    this.controlled = this.ball.owner ? this.ball.owner.id : this.controlled;
  }

  stageNetClearance() {
    this.skipToPlay();
    this.ball.x = 53.15;
    this.ball.y = 0.92;
    this.ball.z = 0.28;
    this.ball.vx = 16.2;
    this.ball.vy = 0.35;
    this.ball.vz = 0.08;
    this.ball.lastTeam = 0;
    this.ball.lastPlayer = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    this.awardGoal(0);
    this.callout = '';
    this.calloutT = 0;
    this.banner = 'GOAL';
  }

  stageLobThrough() {
    this.skipToPlay();
    const dir = this.attackDir(0);
    const passer = this.players.find((p) => p.team === 0 && p.slot === 8) || this.userPlayer();
    const runner = this.players.find((p) => p.team === 0 && p.slot === 9) || passer;
    passer.x = dir * 6.2;
    passer.z = -1.4;
    passer.facing = dir > 0 ? 0 : Math.PI;
    passer.vx = 0;
    passer.vz = 0;
    runner.x = dir * 18.6;
    runner.z = 2.2;
    runner.facing = passer.facing;
    runner.vx = dir * 6.4;
    runner.vz = 0.2;
    runner.runT = 1.8;
    const defs = this.players.filter((p) => p.team === 1 && p.role === 'def');
    defs.forEach((p, i) => {
      p.x = dir * (14.8 + (i % 2) * 0.35);
      p.z = -6.6 + i * 4.2;
      p.vx = 0;
      p.vz = 0;
      p.facing = dir > 0 ? Math.PI : 0;
    });
    const gk = this.players.find((p) => p.team === 1 && p.role === 'gk');
    if (gk) {
      gk.x = this.ownGoalX(1) + this.attackDir(1) * 2.4;
      gk.z = 0.2;
    }
    for (const opp of this.players.filter((p) => p.team === 1)) {
      opp.recoverT = Math.max(opp.recoverT || 0, 1.6);
      opp.headerCd = Math.max(opp.headerCd || 0, 1.6);
    }
    this.giveBall(passer);
    this.controlled = passer.id;
    this.lobThroughPass(passer, { x: dir, z: 0.12, mag: 1 }, 8, false, 0.8);
    this.commentaryOn = true;
    this.showBanner('LOB THROUGH', 2.2);
    this.showCommentary('A perfectly weighted lobbed through ball!', 2.4);
    this.camPos.set(passer.x - dir * 4.8, 7.4, 17.2);
    this.look.set(passer.x + dir * 8.4, 2.1, passer.z + 0.6);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageWoodwork(kind = 'bar') {
    this.skipToPlay();
    this.banner = '';
    this.bannerT = 0;
    this.callout = '';
    this.calloutT = 0;
    const dir = this.attackDir(0);
    const shooter = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    const gx = this.oppGoalX(0);
    shooter.x = gx - dir * 14.2;
    shooter.z = kind === 'bar' ? 0.4 : 2.6;
    shooter.facing = dir > 0 ? 0 : Math.PI;
    clearOwner(this.ball);
    this.ball.lastTeam = 0;
    this.ball.lastPlayer = shooter;
    this.ball.cooldown = 0.04;
    this.noteShot(shooter);
    this.lastShotT = 1.45;
    if (kind === 'bar') {
      this.ball.x = gx - dir * 0.11;
      this.ball.y = 2.35;
      this.ball.z = 0.12;
      this.ball.vx = dir * 16.4;
      this.ball.vy = 2.15;
      this.ball.vz = 0.04;
    } else {
      this.ball.x = gx - dir * 0.1;
      this.ball.y = 1.12;
      this.ball.z = (PITCH.goalW / 2) - 0.1;
      this.ball.vx = dir * 15.8;
      this.ball.vy = 0.35;
      this.ball.vz = 1.55;
    }
    this.hitPosts();
    this.commentaryOn = true;
    this.camPos.set(gx - dir * 8.6, 4.8, 11.4);
    this.look.set(gx - dir * 0.4, kind === 'bar' ? 2.2 : 1.2, kind === 'bar' ? 0.1 : 3.2);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageEarlyCross() {
    this.skipToPlay();
    const dir = this.attackDir(0);
    const crosser = this.players.find((p) => p.team === 0 && (p.pos === 'RM' || p.pos === 'RW' || p.slot === 7))
      || this.userPlayer();
    crosser.x = dir * 18.4;
    crosser.z = 24.6;
    crosser.facing = dir > 0 ? 0 : Math.PI;
    this.giveBall(crosser);
    this.controlled = crosser.id;
    this.earlyCross(crosser, { x: dir, z: -0.4, mag: 1 }, false, 0.74);
    this.camPos.set(crosser.x - dir * 5.2, 8.2, 18.6);
    this.look.set(crosser.x + dir * 10, 2.0, 8);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  setMatchMinute(minute = 89) {
    const m = Math.max(0, Math.min(90, Number(minute) || 0));
    this.half = m >= 45 ? 2 : 1;
    this.elapsed = (this.duration || 180) * (Math.min(m, 89.6) / 90);
    this.stoppage = null;
  }

  stageChargedTarget(kind = 'through') {
    this.skipToPlay();
    const dir = this.attackDir(0);
    if (kind === 'early') {
      const crosser = this.players.find((p) => p.team === 0 && (p.pos === 'RM' || p.pos === 'RW' || p.slot === 7))
        || this.userPlayer();
      crosser.x = dir * 18.4;
      crosser.z = 24.6;
      crosser.facing = dir > 0 ? 0 : Math.PI;
      this.giveBall(crosser);
      this.controlled = crosser.id;
      this.lobCharging = true;
      this.lobCharge = 0.62;
      this.skillHeldLive = [true, false];
      this.forceSkillPreview = true;
      this.receiveIntent[0] = { axis: { x: dir, z: -0.35, mag: 1 }, sprint: false };
      this.updatePassTargetRing();
      this.camPos.set(crosser.x - dir * 6.4, 9.4, 20.2);
      this.look.set(crosser.x + dir * 12, 1.4, 8);
    } else {
      const passer = this.players.find((p) => p.team === 0 && p.slot === 8) || this.userPlayer();
      const runner = this.players.find((p) => p.team === 0 && p.slot === 9) || passer;
      passer.x = dir * 6.2;
      passer.z = -2.4;
      passer.facing = dir > 0 ? 0 : Math.PI;
      runner.x = dir * 18.6;
      runner.z = 1.8;
      runner.vx = dir * 6.4;
      this.giveBall(passer);
      this.controlled = passer.id;
      this.throughCharging = true;
      this.throughCharge = 0.7;
      this.skillHeldLive = [true, false];
      this.forceSkillPreview = true;
      this.receiveIntent[0] = { axis: { x: dir, z: 0.12, mag: 1 }, sprint: false };
      this.updatePassTargetRing();
      this.camPos.set(passer.x - dir * 5.6, 8.6, 18.4);
      this.look.set(passer.x + dir * 12, 1.2, 0.4);
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.holdCamT = 1.35;
  }

  stageKeeperUpCorner({ finish = false } = {}) {
    this.skipToPlay();
    this.setMatchMinute(89);
    this.score = [0, 1];
    this.half = 2;
    const dir = this.attackDir(0);
    const xSide = dir > 0 ? 1 : -1;
    this.corner(xSide, 1);
    const gk = this.players.find((p) => p.team === 0 && p.role === 'gk');
    this.camPos.set((gk?.x || 30) - dir * 8.8, 6.6, 14.2);
    this.look.set(gk?.x || 34, 1.45, gk?.z || 0);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    this.holdCamT = finish ? 0.4 : 1.6;
    if (!finish) return;
    const taker = this.ball.owner;
    if (taker) this.takeSetPiece(taker, 0.78);
    const oppGk = this.players.find((p) => p.team === 1 && p.role === 'gk');
    if (oppGk) {
      oppGk.recoverT = 2.4;
      oppGk.diveT = 0;
      oppGk.x = this.ownGoalX(1) + this.attackDir(1) * 1.1;
      oppGk.z = 3.4;
    }
    if (gk) {
      const goalX = this.oppGoalX(0);
      gk.x = goalX - dir * 6.4;
      gk.z = 0.35;
      gk.headerT = 0.28;
      this.ball.x = gk.x + dir * 0.35;
      this.ball.z = gk.z;
      this.ball.y = 1.88;
      this.ball.vx = dir * 1.4;
      this.ball.vy = -0.2;
      this.ball.vz = 0;
      this.ball.cooldown = 0;
      this.aerialLock = 0;
      this.headerBall(gk);
      this.camPos.set(gk.x - dir * 7.4, 5.8, 12.6);
      this.look.set(goalX - dir * 1.2, 1.4, 0.2);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.look);
      this.holdCamT = 1.1;
    }
  }

  stageOneTwoPass() {
    this.skipToPlay();
    const dir = this.attackDir(0);
    const passer = this.players.find((p) => p.team === 0 && p.slot === 8) || this.userPlayer();
    const mate = this.players.find((p) => p.team === 0 && p.slot === 9) || passer;
    passer.x = dir * 8.4;
    passer.z = -1.6;
    passer.facing = dir > 0 ? 0 : Math.PI;
    mate.x = dir * 16.8;
    mate.z = 2.4;
    mate.facing = passer.facing;
    this.giveBall(passer);
    this.controlled = passer.id;
    this.groundPass(passer, { x: dir, z: 0.18, mag: 1 }, 8, false, 0.42);
    this.lastPasser = passer;
    this.startOneTwo(passer);
    this.camPos.set(passer.x - dir * 6.4, 6.8, 16.4);
    this.look.set(passer.x + dir * 4.2, 1.2, passer.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageExtraTime() {
    this.extraTime = true;
    this.score = [1, 1];
    this.elapsed = this.duration;
    this.stoppage = null;
    this.startExtraTime();
    this.skipToPlay();
    const home = this.userPlayer(0);
    const away = this.userPlayer(1);
    if (home) {
      home.x = -4.2;
      home.z = 1.4;
      this.giveBall(home);
    }
    if (away) {
      away.x = 5.6;
      away.z = -2.2;
    }
    this.showBanner('EXTRA TIME', 1.6);
    this.showCallout('ET 1st', 1.4);
  }

  stageVersusPlay() {
    this.versus = true;
    this.skipToPlay();
    const home = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer(0);
    const away = this.players.find((p) => p.team === 1 && p.slot === 9) || this.userPlayer(1);
    if (home) {
      home.x = -3.4;
      home.z = 2.1;
      this.giveBall(home);
      this.setControlled(0, home.id);
    }
    if (away) {
      away.x = 4.8;
      away.z = -1.6;
      this.setControlled(1, away.id);
    }
  }

  stageStepOver() {
    this.skipToPlay();
    const dir = this.attackDir(0);
    const carrier = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    carrier.x = dir * 4.2;
    carrier.z = -0.6;
    carrier.facing = dir > 0 ? 0 : Math.PI;
    carrier.vx = dir * 4.8;
    carrier.vz = 0;
    this.giveBall(carrier);
    this.controlled = carrier.id;
    const marker = this.players.find((p) => p.team === 1 && p.role === 'def');
    if (marker) {
      marker.x = carrier.x + dir * 2.05;
      marker.z = carrier.z + 0.35;
      marker.facing = dir > 0 ? Math.PI : 0;
      marker.vx = -dir * 3.2;
    }
    this.tryStepOver(carrier, { x: dir, z: 0.8, mag: 1 });
    this.camPos.set(carrier.x - dir * 5.4, 5.6, 14.8);
    this.look.set(carrier.x + dir * 1.6, 1.05, carrier.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageRainBounce() {
    this.skipToPlay();
    this.callout = '';
    this.calloutT = 0;
    this.commentary = '';
    this.commentaryT = 0;
    this.banner = '';
    this.bannerT = 0;
    this.setWeather('rain');
    this.setTimeOfDay('night');
    const dir = this.attackDir(0);
    const passer = this.players.find((p) => p.team === 0 && p.slot === 8) || this.userPlayer();
    passer.x = dir * 2.4;
    passer.z = 1.1;
    clearOwner(this.ball);
    this.ball.lastTeam = 0;
    this.ball.lastPlayer = passer;
    this.ball.x = passer.x + dir * 3.2;
    this.ball.z = passer.z;
    this.ball.y = 1.85;
    this.ball.vx = dir * 11.4;
    this.ball.vy = -4.6;
    this.ball.vz = 0.12;
    this.ball.bounceCount = 0;
    this.ball.cooldown = 0.2;
    const tackler = this.players.find((p) => p.team === 1 && p.role === 'mid') || this.players.find((p) => p.team === 1 && p.role !== 'gk');
    if (tackler) {
      tackler.x = this.ball.x + dir * 1.4;
      tackler.z = this.ball.z + 0.8;
      tackler.facing = dir > 0 ? Math.PI : 0;
      this.tackle(tackler, true);
    }
    this.camPos.set(this.ball.x - dir * 4.2, 4.8, 13.6);
    this.look.set(this.ball.x + dir * 2.2, 0.4, this.ball.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  nearestPresser(owner, range = 2.2) {
    if (!owner) return null;
    let best = null;
    let bestD = range;
    for (const d of this.opponents(owner)) {
      if (d.role === 'gk') continue;
      const dist = len(d.x - owner.x, d.z - owner.z);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best;
  }

  updateBallShield(p, axis, sprint, dt) {
    if (!p) return;
    p.shield = false;
    if (this.ball.owner !== p || p.role === 'gk' || this.phase !== 'play') {
      const owner = this.ball.owner;
      if (!owner || (!this.isHumanTeam(owner.team))) this.shielding = false;
      return;
    }
    const pace = len(p.vx, p.vz);
    const jogging = !sprint && pace < 5.45 && (axis?.mag || 0) < 0.92;
    const presser = this.nearestPresser(p, 2.2);
    const holdUp = !!p.close && !!presser && (jogging || (p.possessT || 0) > 0.04);
    const want = holdUp;
    p.shield = want;
    this.shielding = want;
    this.shieldHoldUpActive = want;
    this.shieldCallT = Math.max(0, (this.shieldCallT || 0) - dt);
    if (!want) return;
    const away = Math.atan2(p.z - presser.z, p.x - presser.x);
    let delta = away - p.facing;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    p.facing += clamp(delta, -8.2 * dt, 8.2 * dt);
    p.vx *= 0.62;
    p.vz *= 0.62;
    presser.vx *= 0.86;
    presser.vz *= 0.86;
    this.ball.x = p.x + Math.cos(p.facing) * 0.34;
    this.ball.z = p.z + Math.sin(p.facing) * 0.34;
    if (this.shieldCallT <= 0) {
      this.showCallout('SHIELD', 0.85);
      this.showCommentary('He shields the ball and holds the defender off.', 1.7);
      this.shieldCallT = 2.4;
    }
    for (const mate of this.teammates(p)) {
      if (mate === p || mate.role === 'gk') continue;
      const wide = mate.pos === 'LB' || mate.pos === 'RB' || mate.pos === 'LWB' || mate.pos === 'RWB'
        || mate.pos === 'LM' || mate.pos === 'RM' || mate.pos === 'LW' || mate.pos === 'RW';
      if (!wide) continue;
      if (len(mate.x - p.x, mate.z - p.z) > 18) continue;
      mate.runT = Math.max(mate.runT || 0, 1.15);
      mate.burstT = Math.max(mate.burstT || 0, 0.35);
    }
  }

  clearTrophyCeremony() {
    if (this.trophyMesh) {
      this.trophyMesh.parent?.remove(this.trophyMesh);
      this.trophyMesh.traverse((obj) => {
        obj.geometry?.dispose?.();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose?.());
        else obj.material?.dispose?.();
      });
      this.trophyMesh = null;
    }
    if (this.confetti) this.confetti.visible = false;
    this.trophyCeremony = null;
  }

  startTrophyCeremony(team = 0, teamName = 'CHAMPIONS') {
    if (this.mode !== 'match') return false;
    this.clearTrophyCeremony();
    const side = team === 1 ? 1 : 0;
    const captain = this.players.find((p) => p.team === side && p.slot === 4 && this.isOnPitch(p))
      || this.players.find((p) => p.team === side && p.role === 'def' && this.isOnPitch(p))
      || this.players.find((p) => p.team === side && p.role !== 'gk' && this.isOnPitch(p));
    if (!captain) return false;
    const mates = this.players
      .filter((p) => p.team === side && p !== captain && p.role !== 'gk' && this.isOnPitch(p))
      .slice(0, 8);
    captain.x = 0;
    captain.z = 0.15;
    captain.facing = Math.PI / 2;
    if (captain.mesh) captain.mesh.rotation.y = -Math.PI / 2;
    captain.vx = 0;
    captain.vz = 0;
    mates.forEach((p, i) => {
      const t = mates.length <= 1 ? 0.5 : i / (mates.length - 1);
      const ang = Math.PI * 0.12 + t * Math.PI * 0.76;
      p.x = Math.cos(ang) * 3.35;
      p.z = -1.55 - Math.sin(ang) * 2.55;
      p.facing = Math.atan2(captain.z - p.z, captain.x - p.x);
      p.vx = 0;
      p.vz = 0;
      p.celebPhase = i * 0.7;
    });
    for (const p of this.players) {
      if (p.team !== side || p === captain || mates.includes(p)) {
        if (p.team !== side) {
          p.vx = 0;
          p.vz = 0;
        }
      }
    }
    clearOwner(this.ball);
    this.ball.x = 18;
    this.ball.z = 18;
    this.ball.y = 0.13;
    this.trophyMesh = makeTrophyMesh();
    captain.mesh.add(this.trophyMesh);
    this.trophyMesh.position.set(0, 1.92, 0.06);
    const kit = side === 0 ? this.config?.homeKit : this.config?.awayKit;
    const teamColor = kit?.shirt ? new THREE.Color(kit.shirt) : new THREE.Color(0xf0c14b);
    if (this.confetti) {
      this.confetti.visible = true;
      const bits = this.confetti.userData.bits || [];
      bits.forEach((bit, i) => {
        bit.x = (Math.random() - 0.5) * 18;
        bit.y = 6.2 + Math.random() * 7.5;
        bit.z = (Math.random() - 0.5) * 14;
        bit.color = i % 2 === 0 ? 0xf0c14b : teamColor.getHex();
        this.confetti.setColorAt(i, new THREE.Color(bit.color));
      });
      if (this.confetti.instanceColor) this.confetti.instanceColor.needsUpdate = true;
    }
    if (this.ref) {
      this.ref.x = 11.5;
      this.ref.z = 9.4;
      this.ref.vx = 0;
      this.ref.vz = 0;
      this.ref.facing = Math.PI;
    }
    for (const p of this.players) {
      if (p.team === side) continue;
      p.x = clamp(p.x, -PITCH.halfL + 4, PITCH.halfL - 4);
      if (len(p.x, p.z) < 8.5) {
        p.x = (p.team === 0 ? -1 : 1) * (12 + (p.slot % 5) * 1.4);
        p.z = -8 - (p.slot % 4) * 1.6;
      }
      p.vx = 0;
      p.vz = 0;
    }
    this.phase = 'trophy';
    this.phaseT = 99;
    this.message = 'CHAMPIONS';
    this.trophyCeremony = {
      team: side,
      teamName: String(teamName || 'CHAMPIONS').toUpperCase(),
      captain,
      skipLock: 0.35,
      done: false,
    };
    this.banner = '';
    this.crowdCheer(1);
    this.audio.fanfare?.();
    this.showCommentary(`${this.trophyCeremony.teamName} lift the trophy!`, 2.6);
    this.camPos.set(0.1, 3.55, 8.8);
    this.look.set(0, 1.85, 0.05);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
    return true;
  }

  updateTrophyCeremony(dt, input) {
    const cer = this.trophyCeremony;
    if (!cer) {
      this.phase = 'fulltime';
      return;
    }
    cer.skipLock = Math.max(0, (cer.skipLock || 0) - dt);
    this.crowdPulse = Math.max(this.crowdPulse || 0, 0.82);
    const captain = cer.captain;
    if (captain) {
      captain.vx = 0;
      captain.vz = 0;
      captain.x = 0;
      captain.z = 0.15;
      captain.facing = Math.PI / 2;
      if (captain.mesh) captain.mesh.rotation.y = -Math.PI / 2;
    }
    for (const p of this.players) {
      p.vx *= 0.8;
      p.vz *= 0.8;
    }
    this.syncMeshes(dt);
    const skip = cer.skipLock <= 0 && (
      input?.just?.('Enter') || input?.just?.('Space') || input?.just?.('Escape') || input?.just?.('KeyP')
      || input?.down?.('Enter') || input?.down?.('Space') || input?.down?.('Escape')
    );
    if (skip) cer.done = true;
  }

  updateConfetti(dt) {
    const mesh = this.confetti;
    if (!mesh?.visible) return;
    const bits = mesh.userData.bits || [];
    const dummy = mesh.userData.dummy;
    for (let i = 0; i < bits.length; i++) {
      const bit = bits[i];
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.z += bit.vz * dt;
      bit.rx += bit.spin * dt;
      bit.ry += bit.spin * 0.7 * dt;
      if (bit.y < 0.08) {
        bit.y = 8 + Math.random() * 6;
        bit.x = (Math.random() - 0.5) * 26;
        bit.z = (Math.random() - 0.5) * 20;
      }
      dummy.position.set(bit.x, bit.y, bit.z);
      dummy.rotation.set(bit.rx, bit.ry, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  syncTrophyMesh() {
    if (!this.trophyMesh || this.phase !== 'trophy') {
      if (this.trophyMesh) this.trophyMesh.visible = this.phase === 'trophy';
      return;
    }
    this.trophyMesh.visible = true;
    this.trophyMesh.rotation.y = Math.sin(this.time * 1.6) * 0.18;
    const cap = this.trophyCeremony?.captain;
    const bones = cap?.mesh?.userData?.bones;
    if (cap?.mesh && bones?.palmL && bones?.palmR) {
      cap.mesh.updateMatrixWorld(true);
      cap.mesh.traverse((obj) => obj.skeleton?.update());
      const left = bones.palmL.getWorldPosition(new THREE.Vector3());
      const right = bones.palmR.getWorldPosition(new THREE.Vector3());
      const mid = left.add(right).multiplyScalar(0.5);
      cap.mesh.worldToLocal(mid);
      const bob = Math.abs(Math.sin(this.time * 4.6)) * 0.03;
      this.trophyMesh.position.set(mid.x, mid.y - 0.28 + bob, mid.z);
      return;
    }
    this.trophyMesh.position.y = 1.92 + Math.abs(Math.sin(this.time * 4.6)) * 0.03;
  }

  stageShielding() {
    this.skipToPlay();
    this.setTimeOfDay(this.timeOfDay === 'day' ? 'evening' : this.timeOfDay);
    const carrier = this.players.find((p) => p.team === 0 && p.slot === 9) || this.userPlayer();
    const presser = this.players.find((p) => p.team === 1 && p.role === 'def')
      || this.players.find((p) => p.team === 1 && p.role !== 'gk');
    carrier.x = 2.4;
    carrier.z = 1.1;
    carrier.facing = Math.PI;
    carrier.vx = 0;
    carrier.vz = 0;
    carrier.close = true;
    this.giveBall(carrier);
    this.controlled = carrier.id;
    if (presser) {
      presser.x = carrier.x + 1.28;
      presser.z = carrier.z + 0.08;
      presser.facing = Math.PI;
      presser.vx = 0;
      presser.vz = 0;
    }
    this.updateBallShield(carrier, { x: 0, z: 0, mag: 0 }, false, 1 / 60);
    this.camPos.set(carrier.x - 6.4, 5.6, 13.6);
    this.look.set(carrier.x + 0.55, 1.35, carrier.z - 0.4);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.look);
  }

  stageTrophyCeremony(teamName = 'BRAZIL') {
    this.skipToPlay();
    this.startTrophyCeremony(0, teamName);
  }
}
