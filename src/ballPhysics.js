const GRAVITY = 10.37;
const ROLL_KEEP = 0.9827;
const ROLL_KEEP_WET = 0.9914;
const AIR_DRAG = 0.0048;
const GROUND_Y = 0.13;

let wetPitch = false;

export function setWetPitch(on) {
  wetPitch = !!on;
}

export function isWetPitch() {
  return wetPitch;
}

function hypot2(x, z) {
  return Math.hypot(x, z);
}

function clampBend(v) {
  return Math.max(-0.085, Math.min(0.085, v));
}

export function createBallState() {
  return {
    x: 0,
    y: GROUND_Y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    curl: 0,
    wx: 0,
    wy: 0,
    wz: 0,
    owner: null,
    carrier: null,
    attached: false,
    lastTeam: 0,
    lastPlayer: null,
    cooldown: 0,
    strideT: 0,
    attachT: 0,
    released: false,
  };
}

export function ballSpeed(ball) {
  return hypot2(ball.vx, ball.vz);
}

export function attachBall(ball, player) {
  ball.owner = player;
  ball.carrier = player;
  ball.attached = true;
  ball.released = false;
  ball.attachT = 0;
  ball.lastTeam = player.team;
  ball.lastPlayer = player;
  ball.cooldown = 0;
  ball.vy = 0;
  ball.spin = 0;
  ball.curl = 0;
  ball.wx = 0;
  ball.wy = 0;
  ball.wz = 0;
  ball.y = GROUND_Y;
}

export function detachBall(ball) {
  ball.attached = false;
  ball.released = true;
}

export function clearOwner(ball) {
  ball.owner = null;
  ball.carrier = null;
  ball.attached = false;
  ball.released = false;
}

export function setBallAngular(ball, backspin = 0, sidespin = 0) {
  const horiz = ballSpeed(ball);
  const invR = 1 / 0.13;
  const rollX = horiz > 0.05 ? (ball.vz / Math.max(horiz, 0.05)) * horiz * invR : 0;
  const rollZ = horiz > 0.05 ? -(ball.vx / Math.max(horiz, 0.05)) * horiz * invR : 0;
  const sideX = horiz > 0.05 ? -(ball.vz / horiz) : 0;
  const sideZ = horiz > 0.05 ? ball.vx / horiz : 1;
  ball.wx = rollX + sideX * backspin;
  ball.wz = rollZ + sideZ * backspin;
  ball.wy = sidespin;
  ball.spin = backspin * 0.08;
  ball.curl = sidespin * 0.42;
}

function applyAir(ball, dt) {
  const horiz = ballSpeed(ball);
  const sidespin = (ball.wy || 0) + (ball.curl || 0) * 2.15;
  if (Math.abs(sidespin) > 0.08 && horiz > 0.4) {
    const dir = Math.atan2(ball.vz, ball.vx);
    const magnus = sidespin * horiz * 0.018;
    const bend = clampBend((horiz * dt) / Math.max(1.85, 7.4 / Math.max(0.35, Math.abs(sidespin) * 0.22)));
    const next = dir + Math.sign(sidespin) * bend + magnus * dt * 0.012;
    ball.vx = Math.cos(next) * horiz;
    ball.vz = Math.sin(next) * horiz;
    ball.curl = sidespin * 0.42;
  }
  const lift = (ball.spin || 0) * horiz * horiz * 0.00055 + Math.max(0, -(ball.wx * ball.vz - ball.wz * ball.vx)) * 0.00018;
  ball.vy -= (GRAVITY - lift) * dt;
  ball.wx *= Math.max(0, 1 - 0.18 * dt);
  ball.wy *= Math.max(0, 1 - 0.12 * dt);
  ball.wz *= Math.max(0, 1 - 0.18 * dt);
  const total = Math.hypot(horiz, ball.vy);
  if (total > 0.001) {
    const drag = AIR_DRAG * total * (total > 20.7 ? 0.72 : 1);
    const scale = Math.max(0, 1 - drag * dt);
    ball.vx *= scale;
    ball.vz *= scale;
    ball.vy *= scale;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
}

function applyBounce(ball) {
  const incoming = Math.abs(ball.vy);
  const horiz = ballSpeed(ball);
  const rest = (wetPitch ? 0.46 : 0.53) + Math.min(0.10, horiz * 0.004);
  ball.y = GROUND_Y;
  ball.vy = incoming * rest;
  let loss = 0.08 + Math.min(0.10, horiz * 0.003);
  if (incoming > 5.5) loss += Math.min(0.18, (incoming - 5.5) * 0.03);
  ball.vx *= 1 - loss;
  ball.vz *= 1 - loss;
  ball.spin *= 0.72;
  ball.wx *= 0.72;
  ball.wy *= 0.78;
  ball.wz *= 0.72;
  if (ball.curl) ball.curl += 0.35;
  if (ball.vy < 1.15) {
    ball.vy = 0;
  }
}

function applyRoll(ball, dt) {
  ball.y = GROUND_Y;
  ball.vy = 0;
  const frames = dt * 60;
  const keep = (wetPitch ? ROLL_KEEP_WET : ROLL_KEEP) ** frames;
  ball.vx *= keep;
  ball.vz *= keep;
  const speed = ballSpeed(ball);
  if (speed > 0.01) {
    const drop = Math.min(speed, (wetPitch ? 0.11 : 0.22) * dt);
    const scale = (speed - drop) / speed;
    ball.vx *= scale;
    ball.vz *= scale;
  }
  ball.spin += (ballSpeed(ball) - ball.spin) * Math.min(1, 4 * dt);
  const rollSpeed = ballSpeed(ball);
  if (rollSpeed > 0.05) {
    ball.wx += ((ball.vz / 0.13) - ball.wx) * Math.min(1, 8 * dt);
    ball.wz += ((-ball.vx / 0.13) - ball.wz) * Math.min(1, 8 * dt);
  }
  ball.wy *= Math.max(0, 1 - 1.6 * dt);
  ball.x += ball.vx * dt;
  ball.z += ball.vz * dt;
  if (ballSpeed(ball) < 0.24) {
    ball.vx = 0;
    ball.vz = 0;
    ball.spin = 0;
    ball.wx = 0;
    ball.wy = 0;
    ball.wz = 0;
  }
}

export function integrateFreeBall(ball, dt) {
  if (ball.y > GROUND_Y + 0.01 || ball.vy > 0.15) {
    applyAir(ball, dt);
    if (ball.y <= GROUND_Y) {
      if (ball.vy < -1.05) applyBounce(ball);
      else {
        ball.y = GROUND_Y;
        ball.vy = 0;
      }
    }
  } else {
    applyRoll(ball, dt);
  }
}

export function predictTrajectory(ball, steps = 96, dt = 1 / 60) {
  const ghost = {
    x: ball.x,
    y: ball.y,
    z: ball.z,
    vx: ball.vx,
    vy: ball.vy,
    vz: ball.vz,
    spin: ball.spin || 0,
    curl: ball.curl || 0,
    wx: ball.wx || 0,
    wy: ball.wy || 0,
    wz: ball.wz || 0,
  };
  const path = [];
  for (let i = 0; i < steps; i++) {
    integrateFreeBall(ghost, dt);
    path.push({ x: ghost.x, y: ghost.y, z: ghost.z, vx: ghost.vx, vz: ghost.vz, t: (i + 1) * dt });
  }
  return path;
}

export function interceptPoint(path, fromX, fromZ, speed) {
  let best = path[0] || { x: fromX, z: fromZ, t: 0 };
  let bestScore = Infinity;
  for (const sample of path) {
    const dist = hypot2(sample.x - fromX, sample.z - fromZ);
    const reach = speed * sample.t + 0.45;
    const score = Math.abs(dist - reach) + sample.t * 0.35;
    if (dist <= reach + 0.8 && score < bestScore) {
      bestScore = score;
      best = sample;
    }
  }
  return best;
}

export { GRAVITY, GROUND_Y, ROLL_KEEP };
