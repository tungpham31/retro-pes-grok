export const CONDITIONS = {
  peak: { id: 'peak', arrow: '↑', color: '#ef4444', mul: 1.06, label: 'PEAK' },
  good: { id: 'good', arrow: '↗', color: '#f59e0b', mul: 1.03, label: 'GOOD' },
  normal: { id: 'normal', arrow: '→', color: '#22c55e', mul: 1, label: 'NORMAL' },
  poor: { id: 'poor', arrow: '↘', color: '#3b82f6', mul: 0.97, label: 'POOR' },
  slump: { id: 'slump', arrow: '↓', color: '#a855f7', mul: 0.94, label: 'SLUMP' },
};

const XI_BAG = ['peak', 'good', 'good', 'normal', 'normal', 'normal', 'normal', 'normal', 'poor', 'poor', 'slump'];
const BENCH_BAG = ['good', 'normal', 'normal', 'poor', 'normal'];

function shuffle(list, seed) {
  const arr = list.slice();
  let s = (seed >>> 0) || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function conditionOf(id) {
  return CONDITIONS[id] || CONDITIONS.normal;
}

export function applyCondition(player, id) {
  if (!player) return conditionOf('normal');
  const form = conditionOf(id);
  player.form = form.id;
  player.formMul = form.mul;
  player.formArrow = form.arrow;
  player.formColor = form.color;
  player.formLabel = form.label;
  if (player.baseSpeedMul != null) player.speedMul = player.baseSpeedMul * form.mul;
  return form;
}

export function assignSquadConditions(players, seed = 1) {
  const bag = shuffle(XI_BAG, seed);
  players.forEach((p, i) => applyCondition(p, bag[i % bag.length]));
}

export function assignBenchConditions(bench, seed = 3) {
  const bag = shuffle(BENCH_BAG, seed);
  (bench || []).forEach((p, i) => applyCondition(p, bag[i % bag.length]));
}

export function formCard(player) {
  const form = conditionOf(player?.form);
  return {
    form: form.id,
    formArrow: form.arrow,
    formColor: form.color,
    formLabel: form.label,
    formMul: form.mul,
  };
}
