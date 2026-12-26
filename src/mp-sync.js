const BTN = {
  pass: 1,
  shoot: 2,
  lob: 4,
  through: 8,
  sprint: 16,
  skill: 32,
  close: 64,
  cancel: 128,
  rush: 256,
};

function q(n, p = 100) {
  return Math.round((Number(n) || 0) * p) / p;
}

function animState(p) {
  if ((p.bicycleT || 0) > 0) return 8;
  if ((p.diveHeaderT || 0) > 0) return 7;
  if ((p.headerT || 0) > 0) return 6;
  if ((p.volleyT || 0) > 0) return 5;
  if ((p.diveT || 0) > 0) return 4;
  if (p.slide) return 3;
  if ((p.tackleT || 0) > 0) return 2;
  if ((p.kickT || 0) > 0) return 1;
  return 0;
}

function animPhase(p) {
  return q(p.kickT || p.tackleT || p.diveT || p.headerT || p.bicycleT || 0, 50);
}

export function packSnapshot(match, extra = {}) {
  const owner = match.ball.owner;
  return {
    seq: extra.seq || 0,
    t: Date.now(),
    phase: match.phase,
    phaseT: q(match.phaseT, 50),
    elapsed: q(match.elapsed, 20),
    half: match.half,
    score: match.score.slice(),
    message: match.message || '',
    banner: match.banner || '',
    bannerT: q(match.bannerT, 20),
    callout: match.callout || '',
    calloutT: q(match.calloutT, 20),
    commentary: match.commentaryOn ? (match.commentary || '') : '',
    commentaryT: q(match.commentaryT, 20),
    mentality: (match.mentality || [2, 2]).slice(),
    strategies: (match.strategies || [match.strategy || null, null]).slice(),
    keeperUp: match.keeperUp ? { team: match.keeperUp.team, returning: !!match.keeperUp.returning } : null,
    cameraFlashT: q(match.cameraFlashT, 20),
    crowdWaveT: q(match.crowdWaveT, 20),
    fkCurl: q(match.fkCurl, 50),
    fkDip: q(match.fkDip, 50),
    cornerCurl: q(match.cornerCurl, 50),
    offsideTrapT: q(match.offsideTrapT, 20),
    controlled: match.controlled,
    controlledAway: match.controlledAway,
    paused: !!match.paused,
    jumboGoalT: q(match.jumboGoalT, 20),
    scoreFlashTeam: match.scoreFlashTeam ?? null,
    statsTicker: match.statsTickerT > 0 ? (match.statsTicker || '') : '',
    statsTickerT: q(match.statsTickerT, 20),
    sweetHit: (match.sweetSpotGlowT || 0) > 0,
    charge: q(match.gaugePower ? match.gaugePower() : 0, 50),
    charging: !!(match.charging || match.passCharging || match.lobCharging || match.throughCharging),
    ball: [
      q(match.ball.x), q(match.ball.y), q(match.ball.z),
      q(match.ball.vx, 20), q(match.ball.vy, 20), q(match.ball.vz, 20),
      q(match.ball.spin || 0, 20),
      owner ? owner.id : -1,
    ],
    players: match.players.map((p) => [
      q(p.x),
      q(p.z),
      q(p.facing, 50),
      animState(p),
      animPhase(p),
      match.ball.owner === p ? 1 : 0,
      (p.id === match.controlled || p.id === match.controlledAway) ? 1 : 0,
      q(p.stamina, 50),
      q(p.vx, 20),
      q(p.vz, 20),
    ]),
    events: extra.events || [],
  };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function applyAnim(p, state, phase) {
  p.kickT = state === 1 ? Math.max(p.kickT || 0, phase) : Math.max(0, (p.kickT || 0) * 0.6);
  p.tackleT = state === 2 ? Math.max(p.tackleT || 0, phase) : p.tackleT;
  p.slide = state === 3;
  p.diveT = state === 4 ? Math.max(p.diveT || 0, phase) : p.diveT;
  p.volleyT = state === 5 ? Math.max(p.volleyT || 0, phase) : p.volleyT;
  p.headerT = state === 6 ? Math.max(p.headerT || 0, phase) : p.headerT;
  p.diveHeaderT = state === 7 ? Math.max(p.diveHeaderT || 0, phase) : p.diveHeaderT;
  p.bicycleT = state === 8 ? Math.max(p.bicycleT || 0, phase) : p.bicycleT;
}

export function applySnapshot(match, snap, alpha = 1) {
  if (!match || !snap) return;
  const t = Math.max(0, Math.min(1, alpha));
  match.phase = snap.phase || match.phase;
  match.phaseT = snap.phaseT ?? match.phaseT;
  match.elapsed = snap.elapsed ?? match.elapsed;
  match.half = snap.half ?? match.half;
  if (Array.isArray(snap.score)) match.score = snap.score.slice();
  match.message = snap.message || '';
  match.banner = snap.banner || '';
  match.bannerT = snap.bannerT || 0;
  match.callout = snap.callout || '';
  match.calloutT = snap.calloutT || 0;
  if (snap.commentary) {
    match.commentary = snap.commentary;
    match.commentaryT = snap.commentaryT || 0.8;
  }
  if (Array.isArray(snap.mentality)) match.mentality = snap.mentality.slice();
  if (Array.isArray(snap.strategies)) {
    match.strategies = snap.strategies.slice();
    match.strategy = match.strategies[0] || null;
  }
  if ('keeperUp' in snap) match.keeperUp = snap.keeperUp ? { team: snap.keeperUp.team, returning: !!snap.keeperUp.returning } : null;
  if (snap.cameraFlashT != null) match.cameraFlashT = snap.cameraFlashT;
  if (snap.crowdWaveT != null) match.crowdWaveT = snap.crowdWaveT;
  if (snap.fkCurl != null) match.fkCurl = snap.fkCurl;
  if (snap.fkDip != null) match.fkDip = snap.fkDip;
  if (snap.cornerCurl != null) match.cornerCurl = snap.cornerCurl;
  if (snap.offsideTrapT != null) match.offsideTrapT = snap.offsideTrapT;
  if (snap.controlled != null) match.controlled = snap.controlled;
  if (snap.controlledAway != null) match.controlledAway = snap.controlledAway;
  match.jumboGoalT = snap.jumboGoalT || 0;
  if (snap.scoreFlashTeam != null) match.scoreFlashTeam = snap.scoreFlashTeam;
  match.statsTicker = snap.statsTicker || '';
  match.statsTickerT = snap.statsTickerT || 0;
  match.sweetSpotGlowT = snap.sweetHit ? Math.max(match.sweetSpotGlowT || 0, 0.2) : 0;
  if (snap.charging) {
    match.charging = true;
    match.charge = snap.charge || 0;
  } else if (snap.charge != null) {
    match.charging = false;
  }
  const ball = snap.ball || [];
  match.ball.x = lerp(match.ball.x, ball[0] || 0, t);
  match.ball.y = lerp(match.ball.y, ball[1] || 0, t);
  match.ball.z = lerp(match.ball.z, ball[2] || 0, t);
  match.ball.vx = ball[3] || 0;
  match.ball.vy = ball[4] || 0;
  match.ball.vz = ball[5] || 0;
  match.ball.spin = ball[6] || 0;
  const ownerId = ball[7];
  match.ball.owner = ownerId >= 0 ? match.players.find((p) => p.id === ownerId) || null : null;
  const rows = snap.players || [];
  for (let i = 0; i < match.players.length; i++) {
    const p = match.players[i];
    const row = rows[i];
    if (!row) continue;
    p.x = lerp(p.x, row[0], t);
    p.z = lerp(p.z, row[1], t);
    p.facing = lerpAngle(p.facing, row[2], t);
    applyAnim(p, row[3] || 0, row[4] || 0);
    if (row[7] != null) p.stamina = row[7];
    p.vx = row[8] || 0;
    p.vz = row[9] || 0;
  }
}

export function captureButtons(input, slot = 0) {
  const axis = input.axis(slot);
  let buttons = 0;
  if (input.passHeld(slot)) buttons |= BTN.pass;
  if (input.shootHeld(slot)) buttons |= BTN.shoot;
  if (input.lobHeld(slot)) buttons |= BTN.lob;
  if (input.throughHeld(slot)) buttons |= BTN.through;
  if (input.sprint(slot)) buttons |= BTN.sprint;
  if (input.skillHeld(slot)) buttons |= BTN.skill;
  if (input.closeControl(slot)) buttons |= BTN.close;
  if (input.superCancel(slot)) buttons |= BTN.cancel;
  if (input.gkRushHeld(slot)) buttons |= BTN.rush;
  return { dx: axis.x, dy: axis.z, buttons };
}

export function edgeBits(prev, next) {
  return {
    pressed: next & ~prev,
    released: prev & ~next,
  };
}

export class RemotePad {
  constructor() {
    this.dx = 0;
    this.dy = 0;
    this.buttons = 0;
    this.pressed = 0;
    this.released = 0;
    this.seq = 0;
    this.consumed = 0;
    this.mentality = 0;
    this.strategy = null;
    this.trap = false;
  }

  apply(packet = {}) {
    this.dx = Number(packet.dx) || 0;
    this.dy = Number(packet.dy) || 0;
    this.buttons = Number(packet.buttons) || 0;
    this.pressed |= Number(packet.pressed) || 0;
    this.released |= Number(packet.released) || 0;
    this.seq = Number(packet.seq) || this.seq;
    this.mentality = Number(packet.mentality) || 0;
    if (packet.strategy) this.strategy = packet.strategy;
    if (packet.trap) this.trap = true;
  }

  consumeMatchButtons() {
    const pressed = this.pressed;
    const released = this.released;
    this.pressed = 0;
    this.released = 0;
    this.consumed = pressed;
    return {
      pass: !!(pressed & BTN.pass),
      passReleased: !!(released & BTN.pass),
      passHeld: !!(this.buttons & BTN.pass),
      shootPressed: !!(pressed & BTN.shoot),
      shootReleased: !!(released & BTN.shoot),
      shootHeld: !!(this.buttons & BTN.shoot),
      lob: !!(pressed & BTN.lob),
      lobReleased: !!(released & BTN.lob),
      lobHeld: !!(this.buttons & BTN.lob),
      through: !!(pressed & BTN.through),
      throughReleased: !!(released & BTN.through),
      throughHeld: !!(this.buttons & BTN.through),
      superCancel: !!(this.buttons & BTN.cancel),
      skill: !!(pressed & BTN.skill),
      skillHeld: !!(this.buttons & BTN.skill),
      gkRushPressed: !!(pressed & BTN.rush) || !!(pressed & BTN.through),
    };
  }

  asPad() {
    const pad = this;
    return {
      axis: () => ({ x: pad.dx, z: pad.dy, mag: Math.min(1, Math.hypot(pad.dx, pad.dy)) }),
      sprint: () => !!(pad.buttons & BTN.sprint),
      closeControl: () => !!(pad.buttons & BTN.close),
      skillHeld: () => !!(pad.buttons & BTN.skill),
      passHeld: () => !!(pad.buttons & BTN.pass),
      shootHeld: () => !!(pad.buttons & BTN.shoot),
      lobHeld: () => !!(pad.buttons & BTN.lob),
      throughHeld: () => !!(pad.buttons & BTN.through),
      secondManHeld: () => !!(pad.buttons & BTN.shoot),
      superCancel: () => !!(pad.buttons & BTN.cancel),
      gkRushHeld: () => !!(pad.buttons & BTN.rush) || !!(pad.buttons & BTN.through),
      gkRushPressed: () => !!(pad.buttons & BTN.rush) || !!(pad.buttons & BTN.through),
      consumeMatchButtons: () => pad.consumeMatchButtons(),
      mentalityDelta: () => {
        const d = pad.mentality;
        pad.mentality = 0;
        return d;
      },
      strategyPressed: () => {
        const s = pad.strategy;
        pad.strategy = null;
        return s;
      },
      offsideTrapPressed: () => {
        const t = !!pad.trap;
        pad.trap = false;
        return t;
      },
      closePressed: () => !!(pad.consumed & BTN.close),
      sprintPressed: () => !!(pad.pressed & BTN.sprint),
    };
  }
}

export function wrapHostInput(local, remotePad) {
  return {
    axis: (slot = 0) => (slot === 1 ? remotePad.asPad().axis() : local.axis(slot)),
    sprint: (slot = 0) => (slot === 1 ? remotePad.asPad().sprint() : local.sprint(slot)),
    sprintPressed: (slot = 0) => (slot === 1 ? remotePad.asPad().sprintPressed() : local.sprintPressed(slot)),
    closeControl: (slot = 0) => (slot === 1 ? remotePad.asPad().closeControl() : local.closeControl(slot)),
    skillHeld: (slot = 0) => (slot === 1 ? remotePad.asPad().skillHeld() : local.skillHeld(slot)),
    passHeld: (slot = 0) => (slot === 1 ? remotePad.asPad().passHeld() : local.passHeld(slot)),
    shootHeld: (slot = 0) => (slot === 1 ? remotePad.asPad().shootHeld() : local.shootHeld(slot)),
    lobHeld: (slot = 0) => (slot === 1 ? remotePad.asPad().lobHeld() : local.lobHeld(slot)),
    throughHeld: (slot = 0) => (slot === 1 ? remotePad.asPad().throughHeld() : local.throughHeld(slot)),
    secondManHeld: (slot = 0) => (slot === 1 ? remotePad.asPad().secondManHeld() : local.secondManHeld(slot)),
    superCancel: (slot = 0) => (slot === 1 ? remotePad.asPad().superCancel() : local.superCancel(slot)),
    gkRushHeld: (slot = 0) => (slot === 1 ? remotePad.asPad().gkRushHeld() : local.gkRushHeld(slot)),
    gkRushPressed: (slot = 0) => (slot === 1 ? remotePad.asPad().gkRushPressed() : local.gkRushPressed(slot)),
    closePressed: (slot = 0) => (slot === 1 ? remotePad.asPad().closePressed() : local.closePressed(slot)),
    consumeMatchButtons: (slot = 0) => (slot === 1 ? remotePad.consumeMatchButtons() : local.consumeMatchButtons(0)),
    mentalityDelta: () => local.mentalityDelta?.() || 0,
    strategyPressed: () => local.strategyPressed?.() || null,
    offsideTrapPressed: () => local.offsideTrapPressed?.() || false,
    cameraPressed: () => local.cameraPressed?.() || false,
    pausePressed: () => local.pausePressed?.() || false,
    replayPressed: () => local.replayPressed?.() || false,
    just: (code) => local.just(code),
    down: (code) => local.down(code),
    p2: () => remotePad.asPad(),
  };
}

export { BTN };
