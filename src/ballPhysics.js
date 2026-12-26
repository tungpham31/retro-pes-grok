const GRAVITY = 10.62;
const ROLL_KEEP = 0.9814;
const ROLL_KEEP_WET = 0.9934;
const AIR_DRAG = 0.0052;
const GROUND_Y = 0.13;
const BALL_R = 0.13;
const POST_R = 0.06;
export const RAIN_SKID_FACTOR = 1.16;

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
    bounceCount: 0,
    knuckle: false,
    knuckleT: 0,
    knucklePhase: 0,
    knuckleDip: 0,
    setPieceSwing: false,
    topspinDip: 0,
    loftedThrough: false,
    backspinCheck: 0,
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
  ball.bounceCount = 0;
  ball.knuckle = false;
  ball.knuckleT = 0;
  ball.knucklePhase = 0;
  ball.knuckleDip = 0;
  ball.setPieceSwing = false;
  ball.topspinDip = 0;
  ball.loftedThrough = false;
  ball.backspinCheck = 0;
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
    const setPiece = !!ball.setPieceSwing;
    const magnus = sidespin * horiz * (setPiece ? 0.048 : 0.022);
    const bend = clampBend((horiz * dt) / Math.max(setPiece ? 1.12 : 1.85, (setPiece ? 4.6 : 7.4) / Math.max(0.35, Math.abs(sidespin) * (setPiece ? 0.34 : 0.22))));
    const next = dir + Math.sign(sidespin) * bend * (setPiece ? 1.55 : 1) + magnus * dt * (setPiece ? 0.028 : 0.012);
    ball.vx = Math.cos(next) * horiz;
    ball.vz = Math.sin(next) * horiz;
    ball.curl = sidespin * 0.42;
  }
  if (ball.knuckle) {
    ball.knuckleT = (ball.knuckleT || 0) + dt;
    ball.knucklePhase = (ball.knucklePhase || 0) + dt * 21.5;
    const speedNow = ballSpeed(ball);
    if (speedNow > 3.4) {
      const dir = Math.atan2(ball.vz, ball.vx);
      const wobble = Math.sin(ball.knucklePhase) * 0.038 + Math.sin(ball.knucklePhase * 1.73 + 0.8) * 0.018;
      const next = dir + wobble;
      ball.vx = Math.cos(next) * speedNow;
      ball.vz = Math.sin(next) * speedNow;
    }
    const late = ball.knuckleT > 0.34;
    if (late && ball.y > 0.42) {
      const dip = 8.6 + Math.min(9.8, (ball.knuckleT - 0.32) * 11.4);
      ball.vy -= dip * dt;
    }
    ball.knuckleDip = (ball.knuckleDip || 0) + (late && ball.y > 0.42 ? (8.6 * dt * dt * 0.5) : 0);
    ball.wx *= Math.max(0, 1 - 1.6 * dt);
    ball.wy *= Math.max(0, 1 - 1.8 * dt);
    ball.wz *= Math.max(0, 1 - 1.6 * dt);
    ball.spin *= Math.max(0, 1 - 1.4 * dt);
  }
  const spinAlong = horiz > 0.35 ? (ball.wx * ball.vz - ball.wz * ball.vx) / horiz : 0;
  const lift = (ball.spin || 0) * horiz * horiz * 0.00048 + Math.max(0, -spinAlong) * horiz * 0.00018;
  const topspinDip = Math.max(0, spinAlong) * horiz * 0.00118;
  ball.vy -= (GRAVITY - lift + topspinDip) * dt;
  ball.topspinDip = (ball.topspinDip || 0) + Math.max(0, topspinDip) * dt * dt * 0.5;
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
  const firstBounce = !(ball.bounceCount > 0);
  ball.bounceCount = (ball.bounceCount || 0) + 1;
  if (wetPitch && firstBounce && incoming < 8.2 && horiz > 2.6) {
    ball.vx *= RAIN_SKID_FACTOR;
    ball.vz *= RAIN_SKID_FACTOR;
  } else if (wetPitch && ball.y <= GROUND_Y + 0.02 && horiz > 4.4 && incoming < 2.4) {
    ball.vx *= 1.04;
    ball.vz *= 1.04;
  }
  if (ball.knuckle) {
    ball.knuckle = false;
    ball.knuckleT = 0;
  }
  if (ball.curl) ball.curl += 0.35;
  const horizAfter = ballSpeed(ball);
  if (horizAfter > 0.35) {
    const spinAlong = (ball.wx * ball.vz - ball.wz * ball.vx) / horizAfter;
    const topspin = Math.max(0, spinAlong);
    const backspin = Math.max(0, -spinAlong);
    if (topspin > 0.8) {
      const skip = Math.min(0.24, topspin * 0.014);
      ball.vx *= 1 + skip;
      ball.vz *= 1 + skip;
      ball.vy *= 0.90;
    }
    const lofted = !!ball.loftedThrough;
    const checkCap = lofted ? 0.62 : 0.40;
    const check = Math.min(checkCap, (ball.spin || 0) * (lofted ? 1.85 : 1.55) + backspin * (lofted ? 0.028 : 0.016));
    if (check > 0.02) {
      ball.vx *= 1 - check;
      ball.vz *= 1 - check;
      ball.vy *= lofted ? 1.18 : 1.06;
      if (lofted && firstBounce) {
        ball.backspinCheck = check;
        ball.vx *= 0.78;
        ball.vz *= 0.78;
      }
    }
    const sidespin = ball.wy || 0;
    if (Math.abs(sidespin) > 0.35) {
      const dir = Math.atan2(ball.vz, ball.vx);
      const kick = Math.sign(sidespin) * Math.min(0.32, Math.abs(sidespin) * 0.020);
      const next = dir + kick;
      const spd = ballSpeed(ball);
      ball.vx = Math.cos(next) * spd;
      ball.vz = Math.sin(next) * spd;
    }
  }
  ball.spin *= 0.72;
  ball.wx *= 0.72;
  ball.wy *= 0.78;
  ball.wz *= 0.72;
  if (ball.vy < 1.15) {
    ball.vy = 0;
  }
}

export function collideBallCylinder(ball, ax, ay, az, bx, by, bz, cylR = POST_R, restitution = 0.72) {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const apx = ball.x - ax;
  const apy = ball.y - ay;
  const apz = ball.z - az;
  const abLen2 = abx * abx + aby * aby + abz * abz || 1;
  let t = (apx * abx + apy * aby + apz * abz) / abLen2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const cz = az + abz * t;
  let dx = ball.x - cx;
  let dy = ball.y - cy;
  let dz = ball.z - cz;
  let dist = Math.hypot(dx, dy, dz);
  const hitR = BALL_R + cylR;
  if (dist >= hitR) return null;
  if (dist < 1e-5) {
    dx = Math.abs(abx) < 0.5 ? 1 : 0;
    dy = Math.abs(aby) < 0.5 ? 1 : 0;
    dz = 0;
    dist = Math.hypot(dx, dy, dz) || 1;
  }
  const nx = dx / dist;
  const ny = dy / dist;
  const nz = dz / dist;
  ball.x = cx + nx * hitR;
  ball.y = Math.max(GROUND_Y, cy + ny * hitR);
  ball.z = cz + nz * hitR;
  const vn = ball.vx * nx + ball.vy * ny + ball.vz * nz;
  const approaching = vn < 0;
  if (approaching) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
    ball.vz -= (1 + restitution) * vn * nz;
    ball.wx *= 0.62;
    ball.wy *= 0.7;
    ball.wz *= 0.62;
    ball.spin *= 0.55;
  }
  return { nx, ny, nz, t, approaching, speed: Math.hypot(ball.vx, ball.vy, ball.vz) };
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
    const drop = Math.min(speed, (wetPitch ? 0.08 : 0.26) * dt);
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
    knuckle: !!ball.knuckle,
    knuckleT: ball.knuckleT || 0,
    knucklePhase: ball.knucklePhase || 0,
    knuckleDip: ball.knuckleDip || 0,
    setPieceSwing: !!ball.setPieceSwing,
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

export { GRAVITY, GROUND_Y, ROLL_KEEP, BALL_R, POST_R };
