import { FORMATIONS, formationById } from './formations.js';
import { assignSquadConditions, formCard } from './condition.js';

const PITCH_X0 = -52.5;
const PITCH_X1 = 8;
const PITCH_Z = 34;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function pitchPoint(x, z, w, h, pad) {
  const nx = (x - PITCH_X0) / (PITCH_X1 - PITCH_X0);
  const nz = (z + PITCH_Z) / (PITCH_Z * 2);
  return {
    x: pad + nz * (w - pad * 2),
    y: pad + (1 - nx) * (h - pad * 2),
  };
}

export function previewFormationPlayers(team, formationId, seed = 19) {
  const form = formationById(formationId);
  const names = team?.names || [];
  const players = form.map((slot, i) => ({
    slot: slot.slot,
    pos: slot.pos,
    name: names[i] || slot.pos,
    number: i + 1,
  }));
  assignSquadConditions(players, seed);
  return players.map((p) => ({ ...p, ...formCard(p) }));
}

export function formationDots(formationId, players = []) {
  const form = formationById(formationId);
  return form.map((slot) => {
    const card = players.find((p) => p.slot === slot.slot) || {};
    return {
      slot: slot.slot,
      pos: card.pos || slot.pos,
      x: slot.x,
      z: slot.z,
      form: card.form || 'normal',
      formArrow: card.formArrow || '→',
      formColor: card.formColor || '#22c55e',
    };
  });
}

function drawPitch(g, w, h, pad) {
  g.fillStyle = '#1b7a38';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#187234';
  for (let i = 0; i < 8; i += 1) {
    if (i % 2 === 0) g.fillRect(0, (h / 8) * i, w, h / 8);
  }
  g.strokeStyle = 'rgba(236, 253, 245, 0.88)';
  g.lineWidth = Math.max(1.2, w * 0.012);
  g.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

  const midY = pad + (h - pad * 2) * ((PITCH_X1 - 0) / (PITCH_X1 - PITCH_X0));
  g.beginPath();
  g.moveTo(pad, midY);
  g.lineTo(w - pad, midY);
  g.stroke();

  const cx = w / 2;
  const circleR = Math.min(w, h) * 0.11;
  g.beginPath();
  g.arc(cx, midY, circleR, 0, Math.PI * 2);
  g.stroke();

  const boxW = (w - pad * 2) * 0.52;
  const boxH = (h - pad * 2) * 0.16;
  g.strokeRect(cx - boxW / 2, h - pad - boxH, boxW, boxH);
  const sixW = boxW * 0.48;
  const sixH = boxH * 0.42;
  g.strokeRect(cx - sixW / 2, h - pad - sixH, sixW, sixH);

  g.fillStyle = 'rgba(236, 253, 245, 0.9)';
  g.fillRect(cx - w * 0.08, h - pad - 2, w * 0.16, 3);
}

export function drawFormationPitch(canvas, formationId, players, anim = 1, fromDots = null) {
  if (!canvas) return [];
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const pad = Math.max(8, Math.round(w * 0.06));
  ctx.clearRect(0, 0, w, h);
  drawPitch(ctx, w, h, pad);

  const dots = formationDots(formationId, players);
  const t = Math.max(0, Math.min(1, anim));
  dots.forEach((dot, i) => {
    const from = fromDots?.[i] || dot;
    const x = lerp(from.x, dot.x, t);
    const z = lerp(from.z, dot.z, t);
    const p = pitchPoint(x, z, w, h, pad);
    const r = Math.max(7, w * 0.055);

    ctx.beginPath();
    ctx.fillStyle = '#0b2a6b';
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#f0c14b';
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold ${Math.max(9, Math.round(w * 0.072))}px Arial Black, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(dot.pos, p.x, p.y + 0.5);

    ctx.fillStyle = dot.formColor;
    ctx.font = `bold ${Math.max(12, Math.round(w * 0.09))}px Arial, sans-serif`;
    ctx.fillText(dot.formArrow, p.x + r + 4, p.y - r - 1);
  });
  return dots;
}

export function drawStartingXiPitch(canvas, formationId, players = [], kit = {}) {
  if (!canvas) return [];
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const pad = Math.max(8, Math.round(w * 0.06));
  ctx.clearRect(0, 0, w, h);
  drawPitch(ctx, w, h, pad);

  const dots = formationDots(formationId, players);
  const fill = kit.fill || '#0b2a6b';
  const ring = kit.ring || '#f0c14b';
  dots.forEach((dot) => {
    const card = players.find((p) => p.slot === dot.slot) || {};
    const p = pitchPoint(dot.x, dot.z, w, h, pad);
    const r = Math.max(8, w * 0.058);

    ctx.beginPath();
    ctx.fillStyle = fill;
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = ring;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold ${Math.max(9, Math.round(w * 0.07))}px Arial Black, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(card.number ?? (dot.slot + 1)), p.x, p.y + 0.4);
  });
  return dots;
}

export function createFormationAnimator() {
  return {
    formationId: '4-4-2',
    from: formationDots('4-4-2'),
    started: 0,
    duration: 220,
  };
}

export function tickFormationAnimator(anim, canvas, formationId, players, now = performance.now()) {
  if (!anim || !canvas) return;
  if (anim.formationId !== formationId) {
    anim.from = anim.current || formationDots(anim.formationId, players);
    anim.formationId = formationId;
    anim.started = now;
  }
  const t = anim.started ? Math.min(1, (now - anim.started) / anim.duration) : 1;
  const eased = 1 - (1 - t) * (1 - t);
  anim.current = drawFormationPitch(canvas, formationId, players, eased, anim.from);
}

export { FORMATIONS };
