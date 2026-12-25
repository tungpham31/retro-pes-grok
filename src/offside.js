import { PITCH } from './stadium.js';

const HALF_LINE = 0.18;
const AHEAD_EPS = 0.12;

export function secondLastLineX(opponents, attackDir) {
  const dir = attackDir >= 0 ? 1 : -1;
  const xs = opponents.map((p) => p.x * dir).sort((a, b) => b - a);
  if (!xs.length) return PITCH.halfL * dir;
  const line = xs.length >= 2 ? xs[1] : xs[0];
  return line * dir;
}

export function isOffsidePosition(player, ball, opponents, attackDir) {
  if (!player || player.role === 'gk') return false;
  const dir = attackDir >= 0 ? 1 : -1;
  const prog = player.x * dir;
  if (prog <= HALF_LINE) return false;
  const ballProg = (ball?.x ?? 0) * dir;
  if (prog <= ballProg + AHEAD_EPS) return false;
  const lineProg = secondLastLineX(opponents, dir) * dir;
  return prog > lineProg + AHEAD_EPS;
}

export function collectOffsideIds(passer, players, ball, attackDir) {
  const opponents = players.filter((p) => p.team !== passer.team);
  const ids = new Set();
  for (const mate of players) {
    if (mate.team !== passer.team || mate === passer) continue;
    if (isOffsidePosition(mate, ball, opponents, attackDir)) ids.add(mate.id);
  }
  return ids;
}

export function isForwardPass(passer, tx, tz, attackDir) {
  const dir = attackDir >= 0 ? 1 : -1;
  const dx = (tx - passer.x) * dir;
  const toward = Math.cos(passer.facing) * dir;
  return dx > 0.55 || toward > 0.28;
}

export function offsideRestartExempt(message) {
  return message === 'THROW IN' || message === 'CORNER KICK' || message === 'GOAL KICK';
}
